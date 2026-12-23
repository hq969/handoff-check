import { Activity, Clock, Code2, Globe, Layers, Server } from 'lucide-react';
import type { HandoffEvaluation, IncidentData } from '../types/incident';
import { formatDurationMinutes, formatUtcTime } from '../utils/formatters';

interface IncidentOverviewProps {
  incident: IncidentData;
  scenarios: IncidentData[];
  evaluation: HandoffEvaluation;
  onSelectScenario: (scenarioId: string) => void;
  onOpenCustomEventModal: () => void;
}

export function IncidentOverview({
  incident,
  scenarios,
  evaluation,
  onSelectScenario,
  onOpenCustomEventModal,
}: IncidentOverviewProps) {
  const isBlocked = evaluation.blocker.isBlocked;

  return (
    <section
      aria-label="Incident Overview"
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      {/* Scenario Switcher & Custom JSON Tester */}
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <Layers className="h-3.5 w-3.5" />
            Scenario:
          </span>
          {scenarios.map((s) => {
            const active = s.id === incident.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelectScenario(s.id)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                  active
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                }`}
              >
                <span className="font-mono font-bold">{s.id}</span>
                <span className={`hidden sm:inline ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                  {s.rollbackContext.targetService}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onOpenCustomEventModal}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-slate-500 hover:bg-slate-50 hover:text-slate-900"
        >
          <Code2 className="h-3.5 w-3.5" />
          <span>Import Custom Event JSON</span>
        </button>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-red-600 px-2 py-0.5 font-mono text-[11px] font-bold tracking-wide text-white">
              {incident.severity}
            </span>
            <span className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
              {incident.id}
            </span>
            <span
              className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                isBlocked
                  ? 'border-amber-300 bg-amber-50 text-amber-800'
                  : 'border-emerald-300 bg-emerald-50 text-emerald-800'
              }`}
            >
              {evaluation.operationalStatus}
            </span>
          </div>
          <h2 className="mt-2 text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
            {incident.title}
          </h2>
          <p className="mt-1 text-sm text-slate-600">{incident.customerImpact}</p>
        </div>

        <div className="flex shrink-0 flex-col gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 sm:min-w-[205px]">
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-slate-500">
              <Clock className="h-3.5 w-3.5" />
              Started
            </span>
            <span className="font-mono font-semibold text-slate-800">
              {formatUtcTime(incident.startedAt)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-slate-500">
              <Activity className="h-3.5 w-3.5" />
              Duration
            </span>
            <span className="font-mono font-semibold text-slate-800">
              {formatDurationMinutes(incident.startedAt, incident.handoffAt)} at handoff
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-slate-500">
              <Globe className="h-3.5 w-3.5" />
              Region
            </span>
            <span className="font-mono font-semibold text-slate-800">
              {incident.region} ({incident.environment})
            </span>
          </div>
        </div>
      </div>

      {/* Affected Services + Rollback Target Context */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <Server className="h-3 w-3" />
            Services:
          </span>
          {incident.affectedServices.map((svc) => (
            <span
              key={svc}
              className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-700"
            >
              {svc}
            </span>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
          <span className="text-slate-500">Rollback target:</span>
          <span className="rounded bg-red-50 px-1.5 py-0.5 text-red-700 line-through">
            {incident.rollbackContext.badRevision}
          </span>
          <span className="text-slate-400">→</span>
          <span
            className={`rounded px-1.5 py-0.5 font-semibold ${
              isBlocked ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800'
            }`}
          >
            {incident.rollbackContext.expectedRollbackTarget}
          </span>
          <span className="text-slate-400">|</span>
          <span className="text-slate-600">op: {incident.rollbackContext.rollbackOperationId}</span>
        </div>
      </div>
    </section>
  );
}
