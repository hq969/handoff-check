import type { IncidentData, IncidentEvent } from '../types/incident';

function getDefaultReplicaCount(incident: IncidentData): number {
  const withReplicas = incident.events.find(
    (e) =>
      typeof e.evidenceMetadata?.replicasDesired === 'number' &&
      e.evidenceMetadata.replicasDesired > 0,
  );
  return withReplicas?.evidenceMetadata.replicasDesired ?? 12;
}

function getDefaultTimestamp(existingEvents: IncidentEvent[], offsetSeconds = 120): string {
  const maxMs = existingEvents.reduce((acc, e) => {
    const ms = Date.parse(e.timestamp);
    return Number.isFinite(ms) && ms > acc ? ms : acc;
  }, Date.parse('2026-12-23T14:34:00Z'));
  return new Date(maxMs + offsetSeconds * 1000).toISOString().replace('.000Z', 'Z');
}

function getDefaultCluster(incident: IncidentData): string {
  const withCluster = incident.events.find(
    (e) => typeof e.evidenceMetadata?.cluster === 'string' && e.evidenceMetadata.cluster.length > 0,
  );
  return withCluster?.evidenceMetadata.cluster ?? `prod-${incident.region}`;
}

/**
 * Creates a deterministic, authoritative rollback confirmation event matching
 * the incident's rollback context. The evidence engine still independently
 * validates every field before clearing any blocker.
 */
export function createRollbackConfirmationEvent(
  incident: IncidentData,
  existingEvents: IncidentEvent[],
): IncidentEvent {
  const nextNumber = getNextEventSequence(existingEvents);
  const id = `EVT-${String(nextNumber).padStart(3, '0')}`;
  const replicas = getDefaultReplicaCount(incident);
  const confirmedTimestamp = getDefaultTimestamp(existingEvents, 172);
  const cluster = getDefaultCluster(incident);

  return {
    id,
    timestamp: confirmedTimestamp,
    source: 'argocd',
    sourceAuthority: 'authoritative_system',
    actor: 'argocd-sync-controller',
    category: 'rollback_confirmed',
    summary: `Rollback verified: ${incident.rollbackContext.targetService} at ${incident.rollbackContext.expectedRollbackTarget} (${replicas}/${replicas} ready)`,
    details: `ArgoCD operation ${incident.rollbackContext.rollbackOperationId} finalized rollout to ${incident.rollbackContext.expectedRollbackTarget}. All ${replicas}/${replicas} replicas reported READY, post-rollback error rate stabilized at 0.18% (threshold ≤ ${incident.rollbackContext.maxAcceptableErrorRatePct.toFixed(2)}%), and synthetic canary probe PASSED in ${incident.region}.`,
    evidenceMetadata: {
      service: incident.rollbackContext.targetService,
      cluster,
      rollbackOperationId: incident.rollbackContext.rollbackOperationId,
      previousRevision: incident.rollbackContext.badRevision,
      targetRevision: incident.rollbackContext.expectedRollbackTarget,
      deploymentStatus: 'SUCCEEDED',
      replicasReady: replicas,
      replicasDesired: replicas,
      completedAt: confirmedTimestamp,
      postRollbackErrorRatePct: 0.18,
      p95LatencyMs: 286,
      syntheticCheckoutProbe: 'PASSED',
      verificationHash: 'sha256:9f3c7e2b4d8a1b4f',
    },
    isSimulated: true,
  };
}

/**
 * Creates an informal, unverified chat claim to demonstrate that the evidence
 * engine strictly refuses to clear mandatory blockers based on human assumptions.
 */
export function createUnverifiedClaimEvent(
  incident: IncidentData,
  existingEvents: IncidentEvent[],
): IncidentEvent {
  const nextNumber = getNextEventSequence(existingEvents);
  const id = `EVT-${String(nextNumber).padStart(3, '0')}`;
  const timestamp = getDefaultTimestamp(existingEvents, 48);

  return {
    id,
    timestamp,
    source: 'slack',
    sourceAuthority: 'chat_message',
    actor: '@oncall-observer',
    category: 'rollback_confirmed',
    summary: `Unverified Slack claim: "${incident.rollbackContext.expectedRollbackTarget} looks green to me"`,
    details:
      'Engineer posted in incident channel that rollback appeared complete based on a dashboard screenshot. No deployment-controller digest, replica readiness count, or synthetic probe result was attached.',
    declaredClaim: 'Assumes rollback succeeded without authoritative system confirmation.',
    evidenceMetadata: {
      service: incident.rollbackContext.targetService,
      targetRevision: incident.rollbackContext.expectedRollbackTarget,
      isAssumption: true,
    },
    isSimulated: true,
  };
}

/**
 * Generates preset JSON event templates for the interactive Custom Event Tester.
 */
export function getCustomEventPresets(
  incident: IncidentData,
  existingEvents: IncidentEvent[],
): Array<{ label: string; description: string; event: IncidentEvent }> {
  const replicas = getDefaultReplicaCount(incident);
  const nextId = `EVT-${String(getNextEventSequence(existingEvents)).padStart(3, '0')}`;
  const ts = getDefaultTimestamp(existingEvents, 120);
  const cluster = getDefaultCluster(incident);

  const valid = createRollbackConfirmationEvent(incident, existingEvents);

  const wrongRevision: IncidentEvent = {
    id: nextId,
    timestamp: ts,
    source: 'argocd',
    sourceAuthority: 'authoritative_system',
    actor: 'argocd-sync-controller',
    category: 'rollback_confirmed',
    summary: `Rollback reported on WRONG revision ${incident.rollbackContext.badRevision}`,
    details: 'Controller reported SUCCEEDED, but target revision still matches the faulty release.',
    evidenceMetadata: {
      service: incident.rollbackContext.targetService,
      cluster,
      rollbackOperationId: incident.rollbackContext.rollbackOperationId,
      targetRevision: incident.rollbackContext.badRevision,
      deploymentStatus: 'SUCCEEDED',
      replicasReady: replicas,
      replicasDesired: replicas,
      completedAt: ts,
      postRollbackErrorRatePct: 0.22,
      syntheticCheckoutProbe: 'PASSED',
      verificationHash: 'sha256:badrev12345678',
    },
  };

  const partialReplicas: IncidentEvent = {
    id: nextId,
    timestamp: ts,
    source: 'kubernetes',
    sourceAuthority: 'authoritative_system',
    actor: 'kube-controller-manager',
    category: 'rollback_confirmed',
    summary: `Incomplete rollout: ${Math.max(1, replicas - 2)}/${replicas} replicas ready`,
    details: 'Pods are still terminating on the previous faulty revision.',
    evidenceMetadata: {
      service: incident.rollbackContext.targetService,
      cluster,
      rollbackOperationId: incident.rollbackContext.rollbackOperationId,
      targetRevision: incident.rollbackContext.expectedRollbackTarget,
      deploymentStatus: 'SUCCEEDED',
      replicasReady: Math.max(1, replicas - 2),
      replicasDesired: replicas,
      completedAt: ts,
      postRollbackErrorRatePct: 0.4,
      syntheticCheckoutProbe: 'PASSED',
      verificationHash: 'sha256:partial98765432',
    },
  };

  const slackAssumption = createUnverifiedClaimEvent(incident, existingEvents);

  return [
    {
      label: 'Valid Rollback Proof',
      description: 'Passes every deterministic rule and clears blocker.',
      event: valid,
    },
    {
      label: 'Wrong Revision (Fail)',
      description: 'Targets bad release — engine rejects it.',
      event: wrongRevision,
    },
    {
      label: 'Partial Replicas (Fail)',
      description: 'Missing ready pods — engine stays blocked.',
      event: partialReplicas,
    },
    {
      label: 'Slack Assumption (Fail)',
      description: 'Non-authoritative chat message — never clears blocker.',
      event: slackAssumption,
    },
  ];
}

export function getNextEventSequence(events: IncidentEvent[]): number {
  let max = 0;
  for (const evt of events) {
    const match = /^EVT-(\d+)$/.exec(evt.id);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (Number.isFinite(n) && n > max) max = n;
    }
  }
  return max + 1;
}
