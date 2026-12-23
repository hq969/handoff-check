import type {
  BlockerEvaluation,
  EpistemicStatus,
  EvaluatedEvent,
  HandoffEvaluation,
  IncidentData,
  IncidentEvent,
  StructuredFactItem,
  VerificationRuleResult,
} from '../types/incident';

const MIN_VERIFICATION_HASH_LENGTH = 8;

function isValidIsoTimestamp(value: unknown): value is string {
  if (typeof value !== 'string' || value.trim().length === 0) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed);
}

/**
 * Validates whether a single event constitutes authoritative, complete proof
 * that the incident's rollback completed safely and healthy traffic resumed.
 *
 * Returns an array of failed rule descriptions (empty array => valid proof).
 */
export function validateRollbackCompletionEvent(
  event: IncidentEvent,
  incident: IncidentData,
  rollbackInitiatedAtMs: number | null,
): string[] {
  const failures: string[] = [];

  if (!event || typeof event !== 'object') {
    return ['Malformed event record.'];
  }

  const meta = event.evidenceMetadata ?? {};

  if (event.category !== 'rollback_confirmed') {
    failures.push(`Event category is "${event.category}" (requires "rollback_confirmed").`);
  }

  if (event.sourceAuthority !== 'authoritative_system') {
    failures.push(
      `Source "${event.source}" (${event.sourceAuthority}) is non-authoritative; chat messages and human assertions cannot verify rollback completion.`,
    );
  }

  if (meta.isAssumption === true) {
    failures.push('Event is flagged as an assumption and cannot satisfy a mandatory gate.');
  }

  if (meta.isIncomplete === true) {
    failures.push('Event is flagged as incomplete.');
  }

  if (meta.service && meta.service !== incident.rollbackContext.targetService) {
    failures.push(
      `Target service "${meta.service}" does not match expected service "${incident.rollbackContext.targetService}".`,
    );
  }

  if (meta.targetRevision !== incident.rollbackContext.expectedRollbackTarget) {
    failures.push(
      `Target revision "${meta.targetRevision ?? 'missing'}" does not match expected known-good revision "${incident.rollbackContext.expectedRollbackTarget}".`,
    );
  }

  if (meta.deploymentStatus !== 'SUCCEEDED') {
    failures.push(
      `Deployment status is "${meta.deploymentStatus ?? 'missing'}" (requires "SUCCEEDED").`,
    );
  }

  const ready = meta.replicasReady;
  const desired = meta.replicasDesired;
  if (
    typeof ready !== 'number' ||
    typeof desired !== 'number' ||
    !Number.isFinite(ready) ||
    !Number.isFinite(desired) ||
    desired <= 0 ||
    ready !== desired
  ) {
    failures.push(
      `Replica readiness unverified (${ready ?? '?'}/${desired ?? '?'} ready; requires all replicas healthy).`,
    );
  }

  if (!isValidIsoTimestamp(meta.completedAt)) {
    failures.push('Missing or invalid completion timestamp (evidenceMetadata.completedAt).');
  } else if (rollbackInitiatedAtMs !== null && Date.parse(meta.completedAt) < rollbackInitiatedAtMs) {
    failures.push('Completion timestamp precedes the rollback initiation event.');
  }

  if (
    typeof meta.verificationHash !== 'string' ||
    meta.verificationHash.trim().length < MIN_VERIFICATION_HASH_LENGTH
  ) {
    failures.push('Missing authoritative verification hash/digest (min 8 characters).');
  }

  if (meta.rollbackOperationId && meta.rollbackOperationId !== incident.rollbackContext.rollbackOperationId) {
    failures.push(
      `Rollback operation ID "${meta.rollbackOperationId}" does not match initiated operation "${incident.rollbackContext.rollbackOperationId}".`,
    );
  }

  const postErrorRate = meta.postRollbackErrorRatePct;
  const maxAllowed = incident.rollbackContext.maxAcceptableErrorRatePct;
  if (typeof postErrorRate !== 'number' || !Number.isFinite(postErrorRate)) {
    failures.push('Missing post-rollback error rate telemetry.');
  } else if (postErrorRate > maxAllowed) {
    failures.push(
      `Post-rollback error rate ${postErrorRate.toFixed(2)}% exceeds threshold ${maxAllowed.toFixed(2)}%.`,
    );
  }

  if (meta.syntheticCheckoutProbe !== 'PASSED') {
    failures.push(
      `Synthetic checkout canary probe is "${meta.syntheticCheckoutProbe ?? 'missing'}" (requires "PASSED").`,
    );
  }

  return failures;
}

/**
 * Classifies an event strictly into confirmed, unverified, or unknown facts.
 * Assumptions, chat messages, and manual claims are NEVER treated as confirmed facts.
 */
export function classifyEvent(
  event: IncidentEvent,
  rollbackRuleFailures: string[],
): { status: EpistemicStatus; reason: string } {
  if (!event || typeof event !== 'object' || !isValidIsoTimestamp(event.timestamp)) {
    return {
      status: 'unknown',
      reason: 'Event lacks a valid timestamp or structured payload.',
    };
  }

  const meta = event.evidenceMetadata ?? {};

  if (meta.isMissingData === true || event.category === 'telemetry_gap') {
    return {
      status: 'unknown',
      reason: 'Observability data is missing or stale; system state cannot be determined.',
    };
  }

  if (meta.isAssumption === true) {
    return {
      status: 'unverified',
      reason: 'Explicitly classified as an assumption; assumptions are never promoted to confirmed facts.',
    };
  }

  if (event.sourceAuthority === 'chat_message') {
    return {
      status: 'unverified',
      reason: 'Chat message from Slack is informal human communication, not authoritative system evidence.',
    };
  }

  if (event.sourceAuthority === 'human_assertion') {
    return {
      status: 'unverified',
      reason: 'Manual human assertion requires corroborating system telemetry before confirmation.',
    };
  }

  if (event.category === 'rollback_confirmed') {
    if (rollbackRuleFailures.length > 0) {
      return {
        status: 'unverified',
        reason: `Authoritative source reported incomplete/unverified rollback state: ${rollbackRuleFailures[0]}`,
      };
    }
    return {
      status: 'confirmed',
      reason: 'Verified authoritative rollback completion passing all deterministic integrity and health checks.',
    };
  }

  if (event.category === 'rollback_initiated') {
    return {
      status: 'confirmed',
      reason: 'Confirmed by deployment controller that rollback started (does NOT confirm completion).',
    };
  }

  if (meta.isIncomplete === true || meta.deploymentStatus === 'PROGRESSING' || meta.deploymentStatus === 'UNKNOWN') {
    return {
      status: 'unverified',
      reason: 'System reported an in-progress or incomplete state.',
    };
  }

  if (event.sourceAuthority === 'authoritative_system' || event.sourceAuthority === 'observability_telemetry') {
    return {
      status: 'confirmed',
      reason: `Corroborated directly by ${event.source} (${event.sourceAuthority.replace('_', ' ')}).`,
    };
  }

  return {
    status: 'unknown',
    reason: 'Insufficient source authority metadata to classify.',
  };
}

/**
 * Deterministic verification pipeline for a complete incident state.
 * Computes blocker status, clearing evidence, structured handoff facts, and diagnostics.
 */
export function evaluateIncidentHandoff(
  incident: IncidentData,
  eventsOverride?: IncidentEvent[],
): HandoffEvaluation {
  const rawEvents = Array.isArray(eventsOverride ?? incident.events)
    ? [...(eventsOverride ?? incident.events)]
    : [];

  // Sort chronologically without mutating input
  const sortedEvents = rawEvents
    .filter((evt): evt is IncidentEvent => Boolean(evt && typeof evt === 'object' && evt.id))
    .sort((a, b) => {
      const ta = isValidIsoTimestamp(a.timestamp) ? Date.parse(a.timestamp) : 0;
      const tb = isValidIsoTimestamp(b.timestamp) ? Date.parse(b.timestamp) : 0;
      if (ta !== tb) return ta - tb;
      return a.id.localeCompare(b.id);
    });

  // Locate authoritative rollback initiation event
  const rollbackInitEvent =
    sortedEvents.find(
      (evt) =>
        evt.category === 'rollback_initiated' &&
        evt.sourceAuthority === 'authoritative_system' &&
        evt.evidenceMetadata?.rollbackOperationId === incident.rollbackContext.rollbackOperationId,
    ) ??
    sortedEvents.find(
      (evt) => evt.category === 'rollback_initiated' && evt.sourceAuthority === 'authoritative_system',
    ) ??
    null;

  const rollbackInitiatedAtMs =
    rollbackInitEvent && isValidIsoTimestamp(rollbackInitEvent.timestamp)
      ? Date.parse(rollbackInitEvent.timestamp)
      : null;

  // Evaluate each event deterministically (pure, side-effect-free pass)
  const preliminaryEvaluated: EvaluatedEvent[] = sortedEvents.map((event) => {
    const rollbackRuleFailures =
      event.category === 'rollback_confirmed'
        ? validateRollbackCompletionEvent(event, incident, rollbackInitiatedAtMs)
        : [];

    const satisfiesRollbackCompletion =
      event.category === 'rollback_confirmed' && rollbackRuleFailures.length === 0;

    const { status, reason } = classifyEvent(event, rollbackRuleFailures);

    return {
      event,
      epistemicStatus: status,
      classificationReason: reason,
      satisfiesRollbackCompletion,
      rollbackRuleFailures,
      isBlockerClearingEvent: false,
    };
  });

  // Identify the first authoritative event that satisfies rollback completion
  const clearingEvaluated =
    preliminaryEvaluated.find((e) => e.satisfiesRollbackCompletion) ?? null;
  const clearingEvent: IncidentEvent | null = clearingEvaluated ? clearingEvaluated.event : null;
  const clearingProof: string[] = clearingEvent
    ? [
        `Authoritative source: ${clearingEvent.source} (${clearingEvent.actor})`,
        `Operation ID matched: ${clearingEvent.evidenceMetadata.rollbackOperationId ?? incident.rollbackContext.rollbackOperationId}`,
        `Revision verified: ${clearingEvent.evidenceMetadata.targetRevision} (${clearingEvent.evidenceMetadata.replicasReady}/${clearingEvent.evidenceMetadata.replicasDesired} replicas READY)`,
        `Deployment status: ${clearingEvent.evidenceMetadata.deploymentStatus} at ${clearingEvent.evidenceMetadata.completedAt}`,
        `Post-rollback error rate: ${clearingEvent.evidenceMetadata.postRollbackErrorRatePct?.toFixed(2)}% (≤ ${incident.rollbackContext.maxAcceptableErrorRatePct.toFixed(2)}% threshold)`,
        `Synthetic checkout probe: ${clearingEvent.evidenceMetadata.syntheticCheckoutProbe}`,
        `Verification digest: ${clearingEvent.evidenceMetadata.verificationHash}`,
      ]
    : [];

  const evaluatedEvents: EvaluatedEvent[] = preliminaryEvaluated.map((item) => ({
    ...item,
    isBlockerClearingEvent: clearingEvent !== null && item.event.id === clearingEvent.id,
  }));

  // Build mandatory verification rules checklist
  const rollbackCandidateEvents = evaluatedEvents.filter(
    (e) => e.event.category === 'rollback_confirmed',
  );
  const rejectedCandidate = rollbackCandidateEvents.find((e) => !e.satisfiesRollbackCompletion);

  const hasValidOwner =
    Boolean(incident.decisionOwner?.incoming?.name?.trim()) &&
    Boolean(incident.decisionOwner?.outgoing?.name?.trim());

  const rules: VerificationRuleResult[] = [
    {
      id: 'RULE-RBK-01',
      label: 'Rollback Initiation Logged',
      description: 'Authoritative CD controller logged rollback start with expected operation ID.',
      passed: Boolean(rollbackInitEvent),
      required: true,
      evidenceEventIds: rollbackInitEvent ? [rollbackInitEvent.id] : [],
      failureReason: rollbackInitEvent
        ? undefined
        : 'No authoritative rollback initiation event found.',
    },
    {
      id: 'RULE-RBK-02',
      label: 'Authoritative Rollback Completion',
      description: `Authoritative system confirmed ${incident.rollbackContext.expectedRollbackTarget} SUCCEEDED with 100% replicas ready and valid verification digest.`,
      passed: Boolean(clearingEvent),
      required: true,
      evidenceEventIds: clearingEvent
        ? [clearingEvent.id]
        : rejectedCandidate
          ? [rejectedCandidate.event.id]
          : [],
      failureReason: clearingEvent
        ? undefined
        : 'No authoritative rollback completion event passed integrity, revision, and replica readiness checks.',
    },
    {
      id: 'RULE-HLT-01',
      label: 'Post-Rollback Health & Canary Verification',
      description: `Error rate ≤ ${incident.rollbackContext.maxAcceptableErrorRatePct.toFixed(2)}% and synthetic checkout probe PASSED after rollback.`,
      passed: Boolean(clearingEvent),
      required: true,
      evidenceEventIds: clearingEvent ? [clearingEvent.id] : [],
      failureReason: clearingEvent
        ? undefined
        : 'No post-rollback synthetic checkout probe or error-rate recovery bound confirmed.',
    },
    {
      id: 'RULE-OWN-01',
      label: 'Named Decision Owner Assigned',
      description: 'Outgoing Incident Commander and Incoming On-Call Decision Owner are explicitly designated.',
      passed: hasValidOwner,
      required: true,
      evidenceEventIds: sortedEvents
        .filter((e) => e.source === 'pagerduty')
        .map((e) => e.id),
      failureReason: hasValidOwner ? undefined : 'Missing outgoing or incoming decision owner.',
    },
  ];

  const requiredRules = rules.filter((r) => r.required);
  const failedRequiredRules = requiredRules.filter((r) => !r.passed);
  const isRollbackGateFailed = !clearingEvent;
  const isBlocked = failedRequiredRules.length > 0;

  const desiredReplicas =
    sortedEvents.find(
      (e) =>
        typeof e.evidenceMetadata?.replicasDesired === 'number' &&
        e.evidenceMetadata.replicasDesired > 0,
    )?.evidenceMetadata.replicasDesired ?? null;

  const missingEvidence: string[] = [];
  if (isRollbackGateFailed) {
    missingEvidence.push(
      `Authoritative deployment-controller confirmation showing ${incident.rollbackContext.expectedRollbackTarget} SUCCEEDED`,
      desiredReplicas
        ? `100% replica readiness (${desiredReplicas}/${desiredReplicas} pods READY, 0 pods draining on ${incident.rollbackContext.badRevision})`
        : `100% replica readiness (0 pods draining on ${incident.rollbackContext.badRevision})`,
      'Cryptographic / rollout verification digest (SHA-256 or rollout UID)',
      `Post-rollback error rate ≤ ${incident.rollbackContext.maxAcceptableErrorRatePct.toFixed(2)}% with PASSED synthetic canary probe`,
    );
  }
  if (!rollbackInitEvent) {
    missingEvidence.push('Authoritative rollback initiation event');
  }
  if (!hasValidOwner) {
    missingEvidence.push('Explicit incoming decision owner assignment');
  }

  const blocker: BlockerEvaluation = {
    isBlocked,
    status: isBlocked ? 'HANDOFF BLOCKED' : 'HANDOFF READY',
    headline: isRollbackGateFailed
      ? 'Rollback completion unverified.'
      : isBlocked
        ? failedRequiredRules[0].label
        : 'All mandatory handoff gates verified.',
    reason: isRollbackGateFailed
      ? `Rollback to ${incident.rollbackContext.expectedRollbackTarget} was initiated (${rollbackInitEvent?.id ?? 'unknown'}), but no authoritative completion event with full replica readiness and passing post-rollback checkout probes exists. Informal chat messages and human assertions are rejected.`
      : isBlocked
        ? failedRequiredRules[0].failureReason ?? 'Mandatory verification rule failed.'
        : `Authoritative event ${clearingEvent!.id} verified rollback to ${incident.rollbackContext.expectedRollbackTarget} succeeded with healthy checkout telemetry.`,
    blockerCode: isRollbackGateFailed ? 'BLOCKER-RBK-UNVERIFIED' : isBlocked ? failedRequiredRules[0].id : null,
    missingEvidence,
    clearingEventId: clearingEvent ? clearingEvent.id : null,
    clearingEvent,
    clearingProof,
    rules,
  };

  // Partition events cleanly into confirmed actions, unverified actions, and unknown facts
  const confirmedActions: StructuredFactItem[] = evaluatedEvents
    .filter((e) => e.epistemicStatus === 'confirmed')
    .map((e) => ({
      id: `CF-${e.event.id}`,
      title: e.event.summary,
      detail: e.event.details,
      sourceEventIds: [e.event.id],
      status: 'resolved',
    }));

  const unverifiedActions: StructuredFactItem[] = evaluatedEvents
    .filter((e) => e.epistemicStatus === 'unverified')
    .map((e) => ({
      id: `UV-${e.event.id}`,
      title: e.event.summary,
      detail: e.event.declaredClaim ?? e.event.details,
      sourceEventIds: [e.event.id],
      reason: e.classificationReason,
      status: 'blocked',
    }));

  const unknownFacts: StructuredFactItem[] = evaluatedEvents
    .filter((e) => e.epistemicStatus === 'unknown')
    .map((e) => ({
      id: `UK-${e.event.id}`,
      title: e.event.summary,
      detail: e.event.details,
      sourceEventIds: [e.event.id],
      reason: e.classificationReason,
      status: 'pending',
    }));

  // Resolve next steps dynamically based on blocker state
  const nextSteps: StructuredFactItem[] = incident.handoffItems.nextSteps.map((step) => {
    if (!isBlocked && step.dynamicWhenReady) {
      return {
        ...step,
        title: step.dynamicWhenReady.title,
        detail: step.dynamicWhenReady.detail,
        status: step.dynamicWhenReady.status,
        sourceEventIds: clearingEvent
          ? Array.from(new Set([...step.sourceEventIds, clearingEvent.id]))
          : step.sourceEventIds,
      };
    }
    return step;
  });

  // Build reverse index: eventId -> list of handoff item labels referencing it
  const referencedByEventId: Record<string, string[]> = {};
  const addRef = (eventId: string, label: string) => {
    if (!referencedByEventId[eventId]) referencedByEventId[eventId] = [];
    if (!referencedByEventId[eventId].includes(label)) {
      referencedByEventId[eventId].push(label);
    }
  };

  confirmedActions.forEach((item) => item.sourceEventIds.forEach((id) => addRef(id, 'Confirmed Action')));
  unverifiedActions.forEach((item) => item.sourceEventIds.forEach((id) => addRef(id, 'Unverified Action')));
  unknownFacts.forEach((item) => item.sourceEventIds.forEach((id) => addRef(id, 'Unknown Fact')));
  incident.handoffItems.openQuestions.forEach((item) =>
    item.sourceEventIds.forEach((id) => addRef(id, `Open Question (${item.id})`)),
  );
  nextSteps.forEach((item) =>
    item.sourceEventIds.forEach((id) => addRef(id, `Next Step (${item.id})`)),
  );
  rules.forEach((rule) =>
    rule.evidenceEventIds.forEach((id) => addRef(id, `Gate ${rule.id} (${rule.passed ? 'PASS' : 'FAIL'})`)),
  );

  // Diagnostics (always rendered strictly BELOW the blocker banner)
  const mandatoryGatesPassed = requiredRules.filter((r) => r.passed).length;
  const mandatoryGatesTotal = requiredRules.length;

  // Weighted raw completeness: confirmed events + rules passed (never counts assumptions!)
  const totalEvents = evaluatedEvents.length;
  const confirmedRatio = totalEvents > 0 ? confirmedActions.length / totalEvents : 0;
  const ruleRatio = mandatoryGatesTotal > 0 ? mandatoryGatesPassed / mandatoryGatesTotal : 0;
  const rawEvidenceScorePct = Math.round((confirmedRatio * 0.4 + ruleRatio * 0.6) * 100);

  // Hard cap: when a mandatory blocker is active, effective readiness can never exceed 59%
  const scoreCappedByBlocker = isBlocked && rawEvidenceScorePct > 59;
  const effectiveScorePct = isBlocked ? Math.min(rawEvidenceScorePct, 59) : rawEvidenceScorePct;

  return {
    blocker,
    evaluatedEvents,
    confirmedActions,
    unverifiedActions,
    unknownFacts,
    openQuestions: incident.handoffItems.openQuestions,
    nextSteps,
    diagnostics: {
      confirmedCount: confirmedActions.length,
      unverifiedCount: unverifiedActions.length,
      unknownCount: unknownFacts.length,
      totalEvents,
      mandatoryGatesPassed,
      mandatoryGatesTotal,
      rawEvidenceScorePct,
      effectiveScorePct,
      scoreCappedByBlocker,
    },
    operationalStatus: isBlocked
      ? 'MITIGATING — ROLLBACK UNVERIFIED'
      : 'MITIGATED — HANDOFF READY',
    referencedByEventId,
  };
}
