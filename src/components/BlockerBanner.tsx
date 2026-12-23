import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  MessageSquareWarning,
  ShieldCheck,
} from 'lucide-react';
import type { BlockerEvaluation } from '../types/incident';

interface BlockerBannerProps {
  blocker: BlockerEvaluation;
  hasSimulatedConfirmation: boolean;
  lastActionFeedback: string | null;
  onSimulateRollback: () => void;
  onSimulateUnverifiedClaim: () => void;
  onInspectEvent: (eventId: string) => void;
}

export function BlockerBanner({
  blocker,
  hasSimulatedConfirmation,
  lastActionFeedback,
  onSimulateRollback,
  onSimulateUnverifiedClaim,
  onInspectEvent,
}: BlockerBannerProps) {
  const isBlocked = blocker.isBlocked;

  return (
    <section
      aria-label="Handoff Gate Status"
      className={`relative overflow-hidden rounded-xl border-2 shadow-sm transition-all duration-300 ${
        isBlocked
          ? 'border-red-400 bg-red-50'
          : 'animate-pulse-once border-emerald-400 bg-emerald-50'
      }`}
    >
      {/* High-contrast top accent bar */}
      <div className={`h-1.5 w-full ${isBlocked ? 'bg-red-600' : 'bg-emerald-600'}`} />

      <div className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          {/* Left: Status & Exact Blocker Message */}
          <div className="flex flex-1 items-start gap-3.5">
            <div
              className={`mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg shadow-sm ${
                isBlocked ? 'bg-red-600 text-white' : 'bg-emerald-600 text-white'
              }`}
            >
              {isBlocked ? (
                <AlertOctagon className="h-6 w-6" />
              ) : (
                <CheckCircle2 className="h-6 w-6" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`font-mono text-xs font-bold uppercase tracking-wider ${
                    isBlocked ? 'text-red-700' : 'text-emerald-800'
                  }`}
                >
                  {isBlocked ? 'CRITICAL HANDOFF BLOCKER' : 'VERIFICATION GATE PASSED'}
                </span>
                {blocker.blockerCode && (
                  <span className="rounded bg-red-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-red-800">
                    {blocker.blockerCode}
                  </span>
                )}
                {!isBlocked && blocker.clearingEventId && (
                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-900">
                    CLEARED BY {blocker.clearingEventId}
                  </span>
                )}
              </div>

              <h2
                className={`mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl ${
                  isBlocked ? 'text-red-900' : 'text-emerald-900'
                }`}
              >
                {blocker.status}
              </h2>

              <p
                className={`mt-1 text-base font-semibold sm:text-lg ${
                  isBlocked ? 'text-red-800' : 'text-emerald-800'
                }`}
              >
                {blocker.headline}
              </p>

              <p
                className={`mt-1.5 max-w-3xl text-sm leading-relaxed ${
                  isBlocked ? 'text-red-900/85' : 'text-emerald-900/85'
                }`}
              >
                {blocker.reason}
              </p>
            </div>
          </div>

          {/* Right: Interactive Demonstration Controls */}
          <div className="flex shrink-0 flex-col gap-2 sm:flex-row lg:flex-col lg:items-end">
            <button
              type="button"
              onClick={onSimulateRollback}
              disabled={hasSimulatedConfirmation && !isBlocked}
              className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold shadow-sm transition focus:outline-none focus:ring-2 focus:ring-offset-2 ${
                isBlocked
                  ? 'bg-slate-900 text-white hover:bg-slate-800 focus:ring-slate-900'
                  : 'cursor-default border border-emerald-300 bg-emerald-100 text-emerald-900'
              }`}
            >
              {isBlocked ? (
                <>
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  <span>Simulate Rollback Confirmation</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              ) : (
                <>
                  <FileCheck2 className="h-4 w-4 text-emerald-700" />
                  <span>Rollback Evidence Verified</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onSimulateUnverifiedClaim}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-offset-1 ${
                isBlocked
                  ? 'border-red-300 bg-white/80 text-red-900 hover:bg-white focus:ring-red-400'
                  : 'border-emerald-300 bg-white/80 text-emerald-900 hover:bg-white focus:ring-emerald-400'
              }`}
              title="Append an informal Slack claim to prove assumptions never satisfy mandatory evidence gates"
            >
              <MessageSquareWarning className="h-3.5 w-3.5" />
              <span>Test Unverified Slack Claim</span>
            </button>
          </div>
        </div>

        {/* Live Action Feedback Toast */}
        {lastActionFeedback && (
          <div
            className={`mt-3.5 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium animate-slide-in ${
              isBlocked
                ? 'border-amber-300 bg-amber-50 text-amber-900'
                : 'border-emerald-300 bg-white/90 text-emerald-900'
            }`}
            role="status"
          >
            {isBlocked ? (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            )}
            <span>{lastActionFeedback}</span>
          </div>
        )}

        {/* Missing Evidence Checklist (when BLOCKED) */}
        {isBlocked && blocker.missingEvidence.length > 0 && (
          <div className="mt-4 rounded-lg border border-red-200 bg-white/80 p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-red-800">
                Required Evidence Missing to Clear Blocker
              </span>
              <span className="font-mono text-[11px] text-red-700">
                {blocker.missingEvidence.length} criteria unmet
              </span>
            </div>
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {blocker.missingEvidence.map((item) => (
                <li key={item} className="flex items-start gap-2 text-xs text-slate-800">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Clearing Evidence Proof (when READY) */}
        {!isBlocked && blocker.clearingEvent && (
          <div className="mt-4 rounded-lg border border-emerald-200 bg-white/90 p-3.5 animate-slide-in">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-emerald-700" />
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-900">
                  Exact Evidence That Cleared Blocker
                </span>
              </div>
              <button
                type="button"
                onClick={() => onInspectEvent(blocker.clearingEvent!.id)}
                className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800 transition hover:bg-emerald-100"
              >
                <span>Inspect {blocker.clearingEvent.id}</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {blocker.clearingProof.map((line) => (
                <li key={line} className="flex items-start gap-2 font-mono text-[11px] text-slate-800">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
