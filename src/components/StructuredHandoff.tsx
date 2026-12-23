import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  HelpCircle,
  ListChecks,
  UserCheck,
} from 'lucide-react';
import type { HandoffEvaluation, IncidentData } from '../types/incident';

interface StructuredHandoffProps {
  incident: IncidentData;
  evaluation: HandoffEvaluation;
  selectedEventId: string | null;
  onSelectEvent: (eventId: string) => void;
}

function EventRefChip({
  eventId,
  selected,
  onClick,
  tone = 'slate',
}: {
  eventId: string;
  selected: boolean;
  onClick: (eventId: string) => void;
  tone?: 'emerald' | 'amber' | 'slate' | 'red';
}) {
  const toneClasses = {
    emerald: selected
      ? 'bg-emerald-700 text-white border-emerald-700'
      : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100',
    amber: selected
      ? 'bg-amber-700 text-white border-amber-700'
      : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100',
    red: selected
      ? 'bg-red-700 text-white border-red-700'
      : 'bg-red-50 text-red-800 border-red-200 hover:bg-red-100',
    slate: selected
      ? 'bg-slate-800 text-white border-slate-800'
      : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200',
  };

  return (
    <button
      type="button"
      onClick={() => onClick(eventId)}
      className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold transition focus:outline-none focus:ring-2 focus:ring-slate-400 ${toneClasses[tone]}`}
      title={`Inspect evidence details for ${eventId}`}
    >
      {eventId}
    </button>
  );
}

export function StructuredHandoff({
  incident,
  evaluation,
  selectedEventId,
  onSelectEvent,
}: StructuredHandoffProps) {
  const { confirmedActions, unverifiedActions, unknownFacts, openQuestions, nextSteps, blocker } =
    evaluation;

  return (
    <section
      aria-label="Structured Handoff"
      className="rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="h-4 w-4 text-slate-700" />
          <h3 className="text-sm font-bold text-slate-900">Structured Evidence Handoff</h3>
        </div>
        <span className="text-[11px] text-slate-500">
          Click any <span className="font-mono font-semibold text-slate-700">EVT-###</span> badge to inspect raw proof
        </span>
      </div>

      <div className="space-y-5 p-4 sm:p-5">
        {/* Two-column epistemic separation: Confirmed vs Unverified */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* Confirmed Actions */}
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-900">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                Confirmed Actions
              </h4>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                {confirmedActions.length}
              </span>
            </div>
            <ul className="space-y-2.5">
              {confirmedActions.map((item) => (
                <li
                  key={item.id}
                  className="rounded-md border border-emerald-100 bg-white p-2.5 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-900">{item.title}</p>
                    <div className="flex shrink-0 gap-1">
                      {item.sourceEventIds.map((evtId) => (
                        <EventRefChip
                          key={evtId}
                          eventId={evtId}
                          selected={selectedEventId === evtId}
                          onClick={onSelectEvent}
                          tone="emerald"
                        />
                      ))}
                    </div>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{item.detail}</p>
                </li>
              ))}
            </ul>
          </div>

          {/* Unverified Actions */}
          <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-900">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                Unverified Actions
              </h4>
              <span className="rounded-full bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-800">
                {unverifiedActions.length}
              </span>
            </div>
            <p className="mb-2 text-[11px] text-amber-900/80">
              Assumptions, Slack notes, and incomplete snapshots are strictly isolated from confirmed facts.
            </p>
            <ul className="space-y-2.5">
              {unverifiedActions.map((item) => (
                <li
                  key={item.id}
                  className="rounded-md border border-amber-200/80 bg-white p-2.5 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-900">{item.title}</p>
                    <div className="flex shrink-0 gap-1">
                      {item.sourceEventIds.map((evtId) => (
                        <EventRefChip
                          key={evtId}
                          eventId={evtId}
                          selected={selectedEventId === evtId}
                          onClick={onSelectEvent}
                          tone="amber"
                        />
                      ))}
                    </div>
                  </div>
                  {item.reason && (
                    <p className="mt-1 text-[11px] leading-relaxed text-amber-800">{item.reason}</p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Unknown Facts & Open Questions */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
          <div className="mb-2.5 flex items-center justify-between">
            <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-800">
              <HelpCircle className="h-3.5 w-3.5 text-slate-600" />
              Unknown Facts &amp; Open Questions
            </h4>
            <span className="rounded-full bg-slate-200 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700">
              {unknownFacts.length + openQuestions.length}
            </span>
          </div>
          <div className="grid gap-2.5 md:grid-cols-2">
            {unknownFacts.map((item) => (
              <div key={item.id} className="rounded-md border border-slate-200 bg-white p-2.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                    UNKNOWN
                  </span>
                  <div className="flex gap-1">
                    {item.sourceEventIds.map((evtId) => (
                      <EventRefChip
                        key={evtId}
                        eventId={evtId}
                        selected={selectedEventId === evtId}
                        onClick={onSelectEvent}
                        tone="slate"
                      />
                    ))}
                  </div>
                </div>
                <p className="mt-1.5 text-xs font-semibold text-slate-900">{item.title}</p>
                <p className="mt-0.5 text-[11px] text-slate-600">{item.detail}</p>
              </div>
            ))}
            {openQuestions.map((q) => (
              <div key={q.id} className="rounded-md border border-slate-200 bg-white p-2.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-700">
                    {q.id}
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {q.sourceEventIds.map((evtId) => (
                      <EventRefChip
                        key={evtId}
                        eventId={evtId}
                        selected={selectedEventId === evtId}
                        onClick={onSelectEvent}
                        tone="slate"
                      />
                    ))}
                  </div>
                </div>
                <p className="mt-1.5 text-xs font-semibold text-slate-900">{q.title}</p>
                <p className="mt-0.5 text-[11px] text-slate-600">{q.detail}</p>
                {q.owner && (
                  <p className="mt-1.5 font-mono text-[10px] text-slate-500">Owner: {q.owner}</p>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Decision Owner + Next Steps */}
        <div className="grid gap-4 lg:grid-cols-5">
          {/* Decision Owner */}
          <div className="rounded-lg border border-slate-200 bg-white p-3.5 lg:col-span-2">
            <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-800">
              <UserCheck className="h-3.5 w-3.5 text-slate-600" />
              Decision Owner Transfer
            </h4>
            <div className="mt-3 space-y-2.5">
              <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5">
                <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  <span>Outgoing</span>
                  <span className="font-mono">{incident.decisionOwner.outgoing.handle}</span>
                </div>
                <p className="mt-0.5 text-xs font-bold text-slate-900">
                  {incident.decisionOwner.outgoing.name}
                </p>
                <p className="text-[11px] text-slate-600">{incident.decisionOwner.outgoing.role}</p>
              </div>

              <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold">
                <ArrowRight
                  className={`h-3.5 w-3.5 ${
                    blocker.isBlocked ? 'text-red-500' : 'text-emerald-600'
                  }`}
                />
                <span className={blocker.isBlocked ? 'text-red-700' : 'text-emerald-700'}>
                  {blocker.isBlocked ? 'Transfer held until gates pass' : 'Eligible for clean transfer'}
                </span>
              </div>

              <div
                className={`rounded-md border p-2.5 ${
                  blocker.isBlocked
                    ? 'border-red-200 bg-red-50/40'
                    : 'border-emerald-200 bg-emerald-50/40'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  <span>Incoming Decision Owner</span>
                  <span className="font-mono">{incident.decisionOwner.incoming.handle}</span>
                </div>
                <p className="mt-0.5 text-xs font-bold text-slate-900">
                  {incident.decisionOwner.incoming.name}
                </p>
                <p className="text-[11px] text-slate-600">{incident.decisionOwner.incoming.role}</p>
              </div>
            </div>
            <p className="mt-2.5 text-[11px] leading-relaxed text-slate-500">
              {incident.decisionOwner.authorityRule}
            </p>
          </div>

          {/* Next Steps */}
          <div className="rounded-lg border border-slate-200 bg-white p-3.5 lg:col-span-3">
            <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-800">
              <ListChecks className="h-3.5 w-3.5 text-slate-600" />
              Next Steps
            </h4>
            <ul className="mt-3 space-y-2.5">
              {nextSteps.map((step) => {
                const isStepBlocked = step.status === 'blocked';
                const isResolved = step.status === 'resolved';
                return (
                  <li
                    key={step.id}
                    className={`rounded-md border p-2.5 transition-colors ${
                      isStepBlocked
                        ? 'border-red-200 bg-red-50/40'
                        : isResolved
                          ? 'border-emerald-200 bg-emerald-50/40'
                          : 'border-slate-200 bg-slate-50/50'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                            isStepBlocked
                              ? 'bg-red-600 text-white'
                              : isResolved
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-800 text-white'
                          }`}
                        >
                          {step.priority}
                        </span>
                        <span className="text-xs font-bold text-slate-900">{step.title}</span>
                      </div>
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                          isStepBlocked
                            ? 'border-red-300 bg-red-100 text-red-800'
                            : isResolved
                              ? 'border-emerald-300 bg-emerald-100 text-emerald-800'
                              : 'border-slate-300 bg-white text-slate-600'
                        }`}
                      >
                        {step.status}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{step.detail}</p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[10px] text-slate-500">
                        Owner: {step.owner}
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {step.sourceEventIds.map((evtId) => (
                          <EventRefChip
                            key={evtId}
                            eventId={evtId}
                            selected={selectedEventId === evtId}
                            onClick={onSelectEvent}
                            tone={isStepBlocked ? 'red' : isResolved ? 'emerald' : 'slate'}
                          />
                        ))}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
