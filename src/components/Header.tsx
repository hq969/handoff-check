import { Check, Copy, Download, RotateCcw, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { BlockerEvaluation, IncidentData } from '../types/incident';

interface HeaderProps {
  incident: IncidentData;
  blocker: BlockerEvaluation;
  canReset: boolean;
  copiedBrief: boolean;
  onReset: () => void;
  onCopyBrief: () => void;
  onExportJson: () => void;
}

export function Header({
  incident,
  blocker,
  canReset,
  copiedBrief,
  onReset,
  onCopyBrief,
  onExportJson,
}: HeaderProps) {
  const isBlocked = blocker.isBlocked;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-slate-950 text-white shadow-sm">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
              isBlocked
                ? 'border-red-500/50 bg-red-500/15 text-red-400'
                : 'border-emerald-500/50 bg-emerald-500/15 text-emerald-400'
            }`}
          >
            {isBlocked ? <ShieldAlert className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-extrabold tracking-tight text-white sm:text-base">
                HANDOFF CHECK
              </h1>
              <span className="hidden rounded border border-slate-700 bg-slate-800/80 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-300 sm:inline-block">
                IRYS Challenge 02
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Evidence-Based Incident Handoff Verification ·{' '}
              <span className="font-mono text-slate-300">{incident.id}</span>
            </p>
          </div>
        </div>

        {/* Status Pill & Utility Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold tracking-wide transition-colors ${
              isBlocked
                ? 'border-red-500/60 bg-red-500/20 text-red-200'
                : 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200'
            }`}
            aria-live="polite"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isBlocked ? 'animate-pulse bg-red-400' : 'bg-emerald-400'
              }`}
            />
            {blocker.status}
          </div>

          <button
            type="button"
            onClick={onCopyBrief}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-700 hover:text-white focus:outline-none focus:ring-2 focus:ring-slate-400"
          >
            {copiedBrief ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span>Copied Brief</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Copy Brief</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-700 hover:text-white focus:outline-none focus:ring-2 focus:ring-slate-400"
            title="Download machine-readable JSON handoff audit report"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Export JSON</span>
          </button>

          <button
            type="button"
            onClick={onReset}
            disabled={!canReset}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-800 hover:text-white focus:outline-none focus:ring-2 focus:ring-slate-400 disabled:cursor-not-allowed disabled:border-slate-800 disabled:text-slate-400 disabled:opacity-75"
            title="Reset scenario back to initial unverified rollback state"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>
        </div>
      </div>
    </header>
  );
}
