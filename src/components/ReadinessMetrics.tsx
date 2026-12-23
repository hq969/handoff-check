import { AlertTriangle, CheckCircle2, HelpCircle, Lock, ShieldCheck } from 'lucide-react';
import type { HandoffEvaluation } from '../types/incident';

interface ReadinessMetricsProps {
  evaluation: HandoffEvaluation;
}

/**
 * Diagnostic & completeness metrics.
 * Intentionally rendered strictly BELOW the Critical Blocker Banner so a numeric
 * score can never visually obscure an unverified rollback blocker.
 */
export function ReadinessMetrics({ evaluation }: ReadinessMetricsProps) {
  const { diagnostics, blocker } = evaluation;
  const isBlocked = blocker.isBlocked;

  return (
    <section
      aria-label="Diagnostic Readiness Metrics"
      className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5"
    >
      {/* Completeness Score (hard-capped while blocked) */}
      <div className="col-span-2 rounded-lg border border-slate-200 bg-white p-3.5 shadow-sm md:col-span-2 lg:col-span-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Completeness Score
          </span>
          {isBlocked && (
            <span
              className="inline-flex items-center gap-1 rounded bg-red-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-red-700"
              title="Score is hard-capped while a mandatory blocker is active"
            >
              <Lock className="h-2.5 w-2.5" />
              CAPPED
            </span>
          )}
        </div>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span
            className={`font-mono text-2xl font-bold ${
              isBlocked ? 'text-red-700' : 'text-emerald-700'
            }`}
          >
            {diagnostics.effectiveScorePct}%
          </span>
          {diagnostics.scoreCappedByBlocker && (
            <span className="font-mono text-[11px] text-slate-400 line-through">
              {diagnostics.rawEvidenceScorePct}%
            </span>
          )}
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              isBlocked ? 'bg-red-500' : 'bg-emerald-500'
            }`}
            style={{ width: `${diagnostics.effectiveScorePct}%` }}
          />
        </div>
      </div>

      {/* Mandatory Gates */}
      <div className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Mandatory Gates
          </span>
          <ShieldCheck
            className={`h-4 w-4 ${isBlocked ? 'text-red-500' : 'text-emerald-600'}`}
          />
        </div>
        <div className="mt-1.5 flex items-baseline gap-1 font-mono text-2xl font-bold text-slate-900">
          <span className={isBlocked ? 'text-red-700' : 'text-emerald-700'}>
            {diagnostics.mandatoryGatesPassed}
          </span>
          <span className="text-sm font-medium text-slate-400">
            / {diagnostics.mandatoryGatesTotal}
          </span>
        </div>
        <p className="mt-1 text-[11px] text-slate-500">
          {isBlocked ? 'Rollback & probe failing' : 'All deterministic gates pass'}
        </p>
      </div>

      {/* Confirmed Facts */}
      <div className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Confirmed Facts
          </span>
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
        </div>
        <div className="mt-1.5 font-mono text-2xl font-bold text-emerald-700">
          {diagnostics.confirmedCount}
        </div>
        <p className="mt-1 text-[11px] text-slate-500">Authoritative / telemetry</p>
      </div>

      {/* Unverified Actions */}
      <div className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Unverified
          </span>
          <AlertTriangle className="h-4 w-4 text-amber-500" />
        </div>
        <div className="mt-1.5 font-mono text-2xl font-bold text-amber-700">
          {diagnostics.unverifiedCount}
        </div>
        <p className="mt-1 text-[11px] text-slate-500">Excluded from proof</p>
      </div>

      {/* Unknown / Open Gaps */}
      <div className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Unknown Gaps
          </span>
          <HelpCircle className="h-4 w-4 text-slate-500" />
        </div>
        <div className="mt-1.5 font-mono text-2xl font-bold text-slate-700">
          {diagnostics.unknownCount}
        </div>
        <p className="mt-1 text-[11px] text-slate-500">Missing observability</p>
      </div>
    </section>
  );
}
