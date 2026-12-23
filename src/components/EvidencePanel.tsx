import {
  CheckCircle2,
  Database,
  Link2,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { EvaluatedEvent, HandoffEvaluation } from '../types/incident';
import {
  formatSourceLabel,
  formatUtcTime,
  getEpistemicBadgeStyles,
} from '../utils/formatters';

interface EvidencePanelProps {
  selectedEvaluatedEvent: EvaluatedEvent | null;
  evaluation: HandoffEvaluation;
  onSelectEvent: (eventId: string) => void;
}

export function EvidencePanel({
  selectedEvaluatedEvent,
  evaluation,
  onSelectEvent,
}: EvidencePanelProps) {
  const { blocker, referencedByEventId } = evaluation;

  return (
    <aside aria-label="Evidence Details Panel" className="space-y-4 lg:sticky lg:top-[76px]">
      {/* Selected Event Inspector */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-3">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-slate-600" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Evidence Details Panel
            </h3>
          </div>
          {selectedEvaluatedEvent && (
            <span className="font-mono text-[11px] font-bold text-slate-900">
              {selectedEvaluatedEvent.event.id}
            </span>
          )}
        </div>

        {!selectedEvaluatedEvent ? (
          <div className="p-6 text-center text-xs text-slate-500">
            Select an event from the timeline or click any source reference chip to inspect provenance.
          </div>
        ) : (
          <div className="space-y-4 p-4">
            {/* Classification Header */}
            {(() => {
              const badge = getEpistemicBadgeStyles(selectedEvaluatedEvent.epistemicStatus);
              const { event } = selectedEvaluatedEvent;
              const refs = referencedByEventId[event.id] ?? [];

              return (
                <>
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${badge.bg} ${badge.text} ${badge.border}`}
                      >
                        {badge.label}
                      </span>
                      {selectedEvaluatedEvent.isBlockerClearingEvent && (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                          <ShieldCheck className="h-3 w-3" />
                          BLOCKER CLEARED
                        </span>
                      )}
                    </div>
                    <h4 className="mt-2 text-sm font-bold leading-snug text-slate-900">
                      {event.summary}
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">{event.details}</p>
                  </div>

                  {/* Provenance Metadata Grid */}
                  <dl className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px]">
                    <div>
                      <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        Source System
                      </dt>
                      <dd className="mt-0.5 font-mono font-semibold text-slate-800">
                        {formatSourceLabel(event.source)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        Timestamp (UTC)
                      </dt>
                      <dd className="mt-0.5 font-mono font-semibold text-slate-800">
                        {formatUtcTime(event.timestamp)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        Authority Tier
                      </dt>
                      <dd className="mt-0.5 font-mono text-[10px] font-semibold text-slate-700">
                        {event.sourceAuthority}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        Actor
                      </dt>
                      <dd className="mt-0.5 truncate font-mono text-[10px] text-slate-700">
                        {event.actor}
                      </dd>
                    </div>
                  </dl>

                  {/* Rule Engine Assessment */}
                  <div
                    className={`rounded-lg border p-3 text-xs ${
                      selectedEvaluatedEvent.satisfiesRollbackCompletion
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                        : selectedEvaluatedEvent.epistemicStatus === 'unverified'
                          ? 'border-amber-200 bg-amber-50 text-amber-900'
                          : 'border-slate-200 bg-slate-50 text-slate-800'
                    }`}
                  >
                    <div className="mb-1 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider">
                      {selectedEvaluatedEvent.satisfiesRollbackCompletion ? (
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                      ) : (
                        <ShieldAlert className="h-3.5 w-3.5 text-amber-700" />
                      )}
                      <span>Engine Classification</span>
                    </div>
                    <p className="text-[11px] leading-relaxed">
                      {selectedEvaluatedEvent.classificationReason}
                    </p>

                    {selectedEvaluatedEvent.rollbackRuleFailures.length > 0 && (
                      <div className="mt-2.5 border-t border-amber-200/80 pt-2">
                        <p className="mb-1 font-mono text-[10px] font-bold uppercase text-red-800">
                          Why this event did NOT clear blocker:
                        </p>
                        <ul className="space-y-1">
                          {selectedEvaluatedEvent.rollbackRuleFailures.map((reason) => (
                            <li
                              key={reason}
                              className="flex items-start gap-1.5 text-[11px] text-red-900"
                            >
                              <XCircle className="mt-0.5 h-3 w-3 shrink-0 text-red-600" />
                              <span>{reason}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {/* Referenced By Handoff Items */}
                  <div>
                    <h5 className="mb-1.5 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      <Link2 className="h-3 w-3" />
                      Referenced By
                    </h5>
                    {refs.length === 0 ? (
                      <p className="text-[11px] text-slate-500">No direct handoff references.</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {refs.map((ref) => (
                          <span
                            key={ref}
                            className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-700"
                          >
                            {ref}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Raw Structured Metadata JSON */}
                  <div>
                    <h5 className="mb-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Structured Evidence Payload
                    </h5>
                    <pre className="sre-scroll max-h-56 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-emerald-300">
                      {JSON.stringify(event.evidenceMetadata, null, 2)}
                    </pre>
                  </div>
                </>
              );
            })()}
          </div>
        )}
      </div>

      {/* Deterministic Verification Rules Checklist */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
            Mandatory Gate Rules
          </h3>
          <span
            className={`font-mono text-[10px] font-bold ${
              blocker.isBlocked ? 'text-red-700' : 'text-emerald-700'
            }`}
          >
            {blocker.rules.filter((r) => r.passed).length}/{blocker.rules.length} PASS
          </span>
        </div>

        <ul className="divide-y divide-slate-100">
          {blocker.rules.map((rule) => (
            <li key={rule.id} className="p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  {rule.passed ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  )}
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] font-bold text-slate-500">
                        {rule.id}
                      </span>
                      <span className="text-xs font-semibold text-slate-900">{rule.label}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-600">
                      {rule.passed ? rule.description : rule.failureReason}
                    </p>
                    {rule.evidenceEventIds.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {rule.evidenceEventIds.map((evtId) => (
                          <button
                            key={evtId}
                            type="button"
                            onClick={() => onSelectEvent(evtId)}
                            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold transition ${
                              rule.passed
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                : 'border-red-200 bg-red-50 text-red-800 hover:bg-red-100'
                            }`}
                          >
                            {evtId}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                    rule.passed
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-red-100 text-red-800'
                  }`}
                >
                  {rule.passed ? 'PASS' : 'FAIL'}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
