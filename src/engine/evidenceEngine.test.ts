import { describe, expect, it } from 'vitest';
import rawIncident from '../data/initialIncident.json';
import { INCIDENT_SCENARIOS } from '../data/scenarios';
import type { IncidentData, IncidentEvent } from '../types/incident';
import {
  evaluateIncidentHandoff,
  validateRollbackCompletionEvent,
} from './evidenceEngine';
import {
  createRollbackConfirmationEvent,
  createUnverifiedClaimEvent,
  getCustomEventPresets,
} from './rollbackSimulator';

const initialIncident = rawIncident as unknown as IncidentData;

describe('HANDOFF CHECK — Deterministic Evidence Engine', () => {
  it('blocks handoff initially because rollback completion is unverified', () => {
    const result = evaluateIncidentHandoff(initialIncident);

    expect(result.blocker.isBlocked).toBe(true);
    expect(result.blocker.status).toBe('HANDOFF BLOCKED');
    expect(result.blocker.headline).toBe('Rollback completion unverified.');
    expect(result.blocker.clearingEventId).toBeNull();
    expect(result.blocker.missingEvidence.length).toBeGreaterThanOrEqual(3);

    // Diagnostics must reflect hard cap while blocked
    expect(result.diagnostics.scoreCappedByBlocker || result.diagnostics.effectiveScorePct <= 59).toBe(true);
    expect(result.diagnostics.confirmedCount).toBe(6);
    expect(result.diagnostics.unverifiedCount).toBe(3);
    expect(result.diagnostics.unknownCount).toBe(1);
  });

  it('never treats Slack chat claims or assumptions as confirmed facts or blocker clearances', () => {
    const unverifiedEvent = createUnverifiedClaimEvent(initialIncident, initialIncident.events);
    const result = evaluateIncidentHandoff(initialIncident, [
      ...initialIncident.events,
      unverifiedEvent,
    ]);

    expect(result.blocker.isBlocked).toBe(true);
    expect(result.blocker.status).toBe('HANDOFF BLOCKED');
    expect(result.blocker.clearingEventId).toBeNull();

    const evaluatedClaim = result.evaluatedEvents.find((e) => e.event.id === unverifiedEvent.id);
    expect(evaluatedClaim?.epistemicStatus).toBe('unverified');
    expect(evaluatedClaim?.satisfiesRollbackCompletion).toBe(false);
    expect(evaluatedClaim?.rollbackRuleFailures.length).toBeGreaterThan(0);
    expect(result.confirmedActions.some((a) => a.sourceEventIds.includes(unverifiedEvent.id))).toBe(
      false,
    );
  });

  it('clears the blocker and sets HANDOFF READY when valid authoritative rollback evidence arrives', () => {
    const confirmationEvent = createRollbackConfirmationEvent(
      initialIncident,
      initialIncident.events,
    );
    const result = evaluateIncidentHandoff(initialIncident, [
      ...initialIncident.events,
      confirmationEvent,
    ]);

    expect(result.blocker.isBlocked).toBe(false);
    expect(result.blocker.status).toBe('HANDOFF READY');
    expect(result.blocker.clearingEventId).toBe(confirmationEvent.id);
    expect(result.blocker.clearingProof.length).toBeGreaterThanOrEqual(5);
    expect(result.diagnostics.mandatoryGatesPassed).toBe(result.diagnostics.mandatoryGatesTotal);
    expect(result.diagnostics.scoreCappedByBlocker).toBe(false);

    const evaluated = result.evaluatedEvents.find((e) => e.event.id === confirmationEvent.id);
    expect(evaluated?.epistemicStatus).toBe('confirmed');
    expect(evaluated?.isBlockerClearingEvent).toBe(true);
  });

  it('rejects rollback confirmation targeting the wrong revision', () => {
    const badRevisionEvent = createRollbackConfirmationEvent(
      initialIncident,
      initialIncident.events,
    );
    badRevisionEvent.evidenceMetadata.targetRevision = 'v2.42.0';

    const result = evaluateIncidentHandoff(initialIncident, [
      ...initialIncident.events,
      badRevisionEvent,
    ]);

    expect(result.blocker.isBlocked).toBe(true);
    expect(
      validateRollbackCompletionEvent(
        badRevisionEvent,
        initialIncident,
        Date.parse('2026-12-23T14:24:02Z'),
      ).some((msg) => msg.includes('Target revision')),
    ).toBe(true);
  });

  it('rejects rollback confirmation with partial replica readiness', () => {
    const partialEvent = createRollbackConfirmationEvent(
      initialIncident,
      initialIncident.events,
    );
    partialEvent.evidenceMetadata.replicasReady = 10;
    partialEvent.evidenceMetadata.replicasDesired = 12;

    const result = evaluateIncidentHandoff(initialIncident, [
      ...initialIncident.events,
      partialEvent,
    ]);

    expect(result.blocker.isBlocked).toBe(true);
  });

  it('rejects rollback confirmation when post-rollback error rate exceeds threshold', () => {
    const highErrorEvent = createRollbackConfirmationEvent(
      initialIncident,
      initialIncident.events,
    );
    highErrorEvent.evidenceMetadata.postRollbackErrorRatePct = 4.25;

    const result = evaluateIncidentHandoff(initialIncident, [
      ...initialIncident.events,
      highErrorEvent,
    ]);

    expect(result.blocker.isBlocked).toBe(true);
    const failures = validateRollbackCompletionEvent(
      highErrorEvent,
      initialIncident,
      Date.parse('2026-12-23T14:24:02Z'),
    );
    expect(failures.some((msg) => msg.includes('error rate'))).toBe(true);
  });

  it('rejects rollback confirmation missing synthetic probe pass or verification hash', () => {
    const missingProofEvent = createRollbackConfirmationEvent(
      initialIncident,
      initialIncident.events,
    );
    missingProofEvent.evidenceMetadata.syntheticCheckoutProbe = 'PENDING';
    delete missingProofEvent.evidenceMetadata.verificationHash;

    const failures = validateRollbackCompletionEvent(
      missingProofEvent,
      initialIncident,
      Date.parse('2026-12-23T14:24:02Z'),
    );

    expect(failures.some((msg) => msg.includes('Synthetic checkout'))).toBe(true);
    expect(failures.some((msg) => msg.includes('verification hash'))).toBe(true);
  });

  it('rejects rollback confirmation timestamp earlier than rollback initiation', () => {
    const outOfOrderEvent = createRollbackConfirmationEvent(
      initialIncident,
      initialIncident.events,
    );
    outOfOrderEvent.evidenceMetadata.completedAt = '2026-12-23T14:20:00Z';

    const result = evaluateIncidentHandoff(initialIncident, [
      ...initialIncident.events,
      outOfOrderEvent,
    ]);

    expect(result.blocker.isBlocked).toBe(true);
  });

  it('rejects rollback confirmation flagged with mismatched operation ID', () => {
    const wrongOpEvent = createRollbackConfirmationEvent(
      initialIncident,
      initialIncident.events,
    );
    wrongOpEvent.evidenceMetadata.rollbackOperationId = 'rbk-other-9999';

    const result = evaluateIncidentHandoff(initialIncident, [
      ...initialIncident.events,
      wrongOpEvent,
    ]);

    expect(result.blocker.isBlocked).toBe(true);
  });

  it('handles malformed or unexpected events defensively without throwing or false-passing', () => {
    const malformed = {
      id: 'EVT-999',
      timestamp: 'not-a-timestamp',
      source: 'argocd',
      sourceAuthority: 'authoritative_system',
      actor: 'broken-agent',
      category: 'rollback_confirmed',
      summary: 'Corrupted payload',
      details: 'Missing metadata',
      evidenceMetadata: {},
    } as IncidentEvent;

    const result = evaluateIncidentHandoff(initialIncident, [
      ...initialIncident.events,
      malformed,
    ]);

    expect(result.blocker.isBlocked).toBe(true);
    const evaluated = result.evaluatedEvents.find((e) => e.event.id === 'EVT-999');
    expect(evaluated?.epistemicStatus).toBe('unknown');
  });

  it('dynamically updates next step NS-01 to resolved only after rollback verification', () => {
    const blockedEval = evaluateIncidentHandoff(initialIncident);
    expect(blockedEval.nextSteps.find((s) => s.id === 'NS-01')?.status).toBe('blocked');

    const readyEval = evaluateIncidentHandoff(initialIncident, [
      ...initialIncident.events,
      createRollbackConfirmationEvent(initialIncident, initialIncident.events),
    ]);
    expect(readyEval.nextSteps.find((s) => s.id === 'NS-01')?.status).toBe('resolved');
  });

  it('starts every built-in scenario blocked and clears only with valid authoritative evidence', () => {
    expect(INCIDENT_SCENARIOS.length).toBeGreaterThanOrEqual(3);

    for (const scenario of INCIDENT_SCENARIOS) {
      const blocked = evaluateIncidentHandoff(scenario);
      expect(blocked.blocker.isBlocked).toBe(true);
      expect(blocked.blocker.status).toBe('HANDOFF BLOCKED');

      const presets = getCustomEventPresets(scenario, scenario.events);
      const validPreset = presets[0].event;
      const ready = evaluateIncidentHandoff(scenario, [...scenario.events, validPreset]);
      expect(ready.blocker.isBlocked).toBe(false);
      expect(ready.blocker.status).toBe('HANDOFF READY');
      expect(ready.blocker.clearingEventId).toBe(validPreset.id);

      // Every negative preset must fail and keep the scenario blocked
      for (const failPreset of presets.slice(1)) {
        const stillBlocked = evaluateIncidentHandoff(scenario, [
          ...scenario.events,
          failPreset.event,
        ]);
        expect(stillBlocked.blocker.isBlocked).toBe(true);
      }
    }
  });
});
