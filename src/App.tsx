import { useCallback, useMemo, useRef, useState } from 'react';
import { AiHandoffAssistant } from './components/AiHandoffAssistant';
import { BlockerBanner } from './components/BlockerBanner';
import { ConventionalSummary } from './components/ConventionalSummary';
import { CustomEventModal } from './components/CustomEventModal';
import { EventTimeline } from './components/EventTimeline';
import { EvidencePanel } from './components/EvidencePanel';
import { Header } from './components/Header';
import { IncidentOverview } from './components/IncidentOverview';
import { ReadinessMetrics } from './components/ReadinessMetrics';
import { StructuredHandoff } from './components/StructuredHandoff';
import { INCIDENT_SCENARIOS } from './data/scenarios';
import { evaluateIncidentHandoff } from './engine/evidenceEngine';
import {
  createRollbackConfirmationEvent,
  createUnverifiedClaimEvent,
} from './engine/rollbackSimulator';
import type { IncidentEvent } from './types/incident';
import { buildMarkdownHandoffBrief } from './utils/formatters';

function getDefaultSelectedEventId(events: IncidentEvent[]): string {
  const incompleteRollback = events.find((e) => e.category === 'rollback_confirmed');
  if (incompleteRollback) return incompleteRollback.id;
  const initRollback = events.find((e) => e.category === 'rollback_initiated');
  if (initRollback) return initRollback.id;
  return events[0]?.id ?? '';
}

export default function App() {
  const [scenarioId, setScenarioId] = useState<string>(INCIDENT_SCENARIOS[0].id);
  const activeIncident = useMemo(
    () => INCIDENT_SCENARIOS.find((s) => s.id === scenarioId) ?? INCIDENT_SCENARIOS[0],
    [scenarioId],
  );

  const [events, setEvents] = useState<IncidentEvent[]>(() => [...activeIncident.events]);
  const [selectedEventId, setSelectedEventId] = useState<string>(() =>
    getDefaultSelectedEventId(activeIncident.events),
  );
  const [lastActionFeedback, setLastActionFeedback] = useState<string | null>(null);
  const [copiedBrief, setCopiedBrief] = useState<boolean>(false);
  const [customModalOpen, setCustomModalOpen] = useState<boolean>(false);
  const evidencePanelRef = useRef<HTMLDivElement | null>(null);

  // Deterministic evaluation recomputed whenever incident or event stream changes
  const evaluation = useMemo(
    () => evaluateIncidentHandoff(activeIncident, events),
    [activeIncident, events],
  );

  const selectedEvaluatedEvent = useMemo(
    () => evaluation.evaluatedEvents.find((e) => e.event.id === selectedEventId) ?? null,
    [evaluation.evaluatedEvents, selectedEventId],
  );

  const hasSimulatedChanges = events.length !== activeIncident.events.length;
  const hasSimulatedConfirmation = Boolean(evaluation.blocker.clearingEventId);

  const handleSelectScenario = useCallback((nextId: string) => {
    const nextScenario = INCIDENT_SCENARIOS.find((s) => s.id === nextId);
    if (!nextScenario) return;
    setScenarioId(nextScenario.id);
    setEvents([...nextScenario.events]);
    setSelectedEventId(getDefaultSelectedEventId(nextScenario.events));
    setLastActionFeedback(`Loaded scenario ${nextScenario.id} (${nextScenario.title}).`);
    setCopiedBrief(false);
  }, []);

  const handleInspectEvent = useCallback((eventId: string) => {
    setSelectedEventId(eventId);
    if (window.innerWidth < 1024 && evidencePanelRef.current) {
      evidencePanelRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleSimulateRollback = useCallback(() => {
    if (evaluation.blocker.clearingEventId) {
      setSelectedEventId(evaluation.blocker.clearingEventId);
      return;
    }

    const confirmationEvent = createRollbackConfirmationEvent(activeIncident, events);
    const nextEvents = [...events, confirmationEvent];
    const nextEval = evaluateIncidentHandoff(activeIncident, nextEvents);

    setEvents(nextEvents);
    setSelectedEventId(confirmationEvent.id);

    if (!nextEval.blocker.isBlocked) {
      setLastActionFeedback(
        `Appended ${confirmationEvent.id} (ArgoCD authoritative confirmation). Deterministic engine verified all mandatory gates — blocker cleared.`,
      );
    } else {
      setLastActionFeedback(
        `Appended ${confirmationEvent.id}, but mandatory verification still failed: ${nextEval.blocker.reason}`,
      );
    }
  }, [activeIncident, evaluation.blocker.clearingEventId, events]);

  const handleSimulateUnverifiedClaim = useCallback(() => {
    const claimEvent = createUnverifiedClaimEvent(activeIncident, events);
    const nextEvents = [...events, claimEvent];
    const nextEval = evaluateIncidentHandoff(activeIncident, nextEvents);

    setEvents(nextEvents);
    setSelectedEventId(claimEvent.id);

    setLastActionFeedback(
      nextEval.blocker.isBlocked
        ? `Appended ${claimEvent.id} (Slack assumption). Engine REJECTED it as non-authoritative — handoff remains BLOCKED.`
        : `Appended ${claimEvent.id} (Slack assumption). Classified as UNVERIFIED and excluded from confirmed facts.`,
    );
  }, [activeIncident, events]);

  const handleAppendCustomEvent = useCallback(
    (customEvent: IncidentEvent) => {
      const nextEvents = [...events, customEvent];
      const nextEval = evaluateIncidentHandoff(activeIncident, nextEvents);

      setEvents(nextEvents);
      setSelectedEventId(customEvent.id);

      setLastActionFeedback(
        !nextEval.blocker.isBlocked && evaluation.blocker.isBlocked
          ? `Imported ${customEvent.id}. All deterministic rules PASSED — blocker cleared to HANDOFF READY.`
          : `Imported ${customEvent.id}. Re-evaluated deterministically — status remains ${nextEval.blocker.status}.`,
      );
    },
    [activeIncident, evaluation.blocker.isBlocked, events],
  );

  const handleReset = useCallback(() => {
    setEvents([...activeIncident.events]);
    setSelectedEventId(getDefaultSelectedEventId(activeIncident.events));
    setLastActionFeedback(null);
    setCopiedBrief(false);
  }, [activeIncident]);

  const handleCopyBrief = useCallback(async () => {
    const brief = buildMarkdownHandoffBrief(activeIncident, evaluation);
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(brief);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = brief;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedBrief(true);
      setLastActionFeedback(
        `Copied structured Markdown handoff brief (${evaluation.blocker.status}) to clipboard.`,
      );
      window.setTimeout(() => setCopiedBrief(false), 2500);
    } catch {
      setLastActionFeedback('Clipboard write failed in this browser context.');
    }
  }, [activeIncident, evaluation]);

  const handleExportJson = useCallback(() => {
    const statusTag = evaluation.blocker.isBlocked ? 'BLOCKED' : 'READY';
    const report = {
      schemaVersion: '1.0.0',
      exportedAt: new Date().toISOString(),
      incidentId: activeIncident.id,
      incidentTitle: activeIncident.title,
      severity: activeIncident.severity,
      handoffStatus: evaluation.blocker.status,
      blocker: {
        isBlocked: evaluation.blocker.isBlocked,
        headline: evaluation.blocker.headline,
        reason: evaluation.blocker.reason,
        clearingEventId: evaluation.blocker.clearingEventId,
        clearingProof: evaluation.blocker.clearingProof,
        rules: evaluation.blocker.rules,
      },
      diagnostics: evaluation.diagnostics,
      decisionOwner: activeIncident.decisionOwner,
      events,
    };

    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `handoff-${activeIncident.id}-${statusTag}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setLastActionFeedback(
      `Exported audit report handoff-${activeIncident.id}-${statusTag}.json.`,
    );
  }, [activeIncident, evaluation, events]);

  return (
    <div className="min-h-screen bg-slate-100/80 text-slate-900">
      <Header
        incident={activeIncident}
        blocker={evaluation.blocker}
        canReset={hasSimulatedChanges}
        copiedBrief={copiedBrief}
        onReset={handleReset}
        onCopyBrief={handleCopyBrief}
        onExportJson={handleExportJson}
      />

      <main className="mx-auto max-w-[1440px] space-y-5 px-4 py-5 sm:px-6">
        {/* 1. CRITICAL BLOCKER BANNER — strictly ABOVE any diagnostic or completeness score */}
        <BlockerBanner
          blocker={evaluation.blocker}
          hasSimulatedConfirmation={hasSimulatedConfirmation}
          lastActionFeedback={lastActionFeedback}
          onSimulateRollback={handleSimulateRollback}
          onSimulateUnverifiedClaim={handleSimulateUnverifiedClaim}
          onInspectEvent={handleInspectEvent}
        />

        {/* 2. Diagnostic & Completeness Score Row (always secondary to the blocker) */}
        <ReadinessMetrics evaluation={evaluation} />

        {/* 3. Incident Overview + Multi-Scenario Switcher + Custom JSON Tester */}
        <IncidentOverview
          incident={activeIncident}
          scenarios={INCIDENT_SCENARIOS}
          evaluation={evaluation}
          onSelectScenario={handleSelectScenario}
          onOpenCustomEventModal={() => setCustomModalOpen(true)}
        />

        {/* 4. Main Two-Column SRE Workspace */}
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left Primary Workspace */}
          <div className="space-y-5 lg:col-span-8">
            <StructuredHandoff
              incident={activeIncident}
              evaluation={evaluation}
              selectedEventId={selectedEventId}
              onSelectEvent={handleInspectEvent}
            />

            <ConventionalSummary
              incident={activeIncident}
              isBlocked={evaluation.blocker.isBlocked}
            />

            <AiHandoffAssistant
              incident={activeIncident}
              evaluation={evaluation}
              eventSignature={`${activeIncident.id}:${events.map((e) => e.id).join(',')}`}
              onSelectEvent={handleInspectEvent}
            />

            <EventTimeline
              evaluatedEvents={evaluation.evaluatedEvents}
              selectedEventId={selectedEventId}
              onSelectEvent={handleInspectEvent}
            />
          </div>

          {/* Right Sticky Evidence Details Panel */}
          <div ref={evidencePanelRef} className="lg:col-span-4">
            <EvidencePanel
              selectedEvaluatedEvent={selectedEvaluatedEvent}
              evaluation={evaluation}
              onSelectEvent={handleInspectEvent}
            />
          </div>
        </div>

        {/* Footer */}
        <footer className="border-t border-slate-200 pb-6 pt-4 text-center text-[11px] text-slate-500 sm:flex sm:items-center sm:justify-between sm:text-left">
          <p>
            <strong className="font-semibold text-slate-700">HANDOFF CHECK</strong> · Open-source MIT · Built for{' '}
            <span className="font-mono text-slate-600">IRYS Challenge 02</span>
          </p>
          <p className="mt-1 font-mono sm:mt-0">
            {INCIDENT_SCENARIOS.length} synthetic scenarios · Deterministic rule engine · Optional server-side Gemini
          </p>
        </footer>
      </main>

      <CustomEventModal
        open={customModalOpen}
        incident={activeIncident}
        existingEvents={events}
        onClose={() => setCustomModalOpen(false)}
        onSubmitEvent={handleAppendCustomEvent}
      />
    </div>
  );
}
