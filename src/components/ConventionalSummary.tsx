import { AlertCircle, FileText, Hash } from 'lucide-react';
import type { IncidentData } from '../types/incident';
import { formatUtcTime } from '../utils/formatters';

interface ConventionalSummaryProps {
  incident: IncidentData;
  isBlocked: boolean;
}

export function ConventionalSummary({ incident, isBlocked }: ConventionalSummaryProps) {
  const { conventionalSummary } = incident;

  return (
    <section
      aria-label="Conventional Incident Summary"
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-slate-500" />
          <h3 className="text-sm font-bold text-slate-900">Conventional Incident Summary</h3>
          <span className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600">
            PROSE / UNSTRUCTURED
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1 font-mono">
            <Hash className="h-3 w-3" />
            {conventionalSummary.channel.replace(/^#/, '')}
          </span>
          <span>·</span>
          <span className="font-mono">{formatUtcTime(conventionalSummary.writtenAt)}</span>
        </div>
      </div>

      <blockquote className="mt-3 rounded-lg border-l-4 border-slate-300 bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-700">
        “{conventionalSummary.prose}”
        <footer className="mt-2 text-[11px] font-medium text-slate-500">
          — {conventionalSummary.author}
        </footer>
      </blockquote>

      <div
        className={`mt-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
          isBlocked
            ? 'border-amber-200 bg-amber-50 text-amber-900'
            : 'border-slate-200 bg-slate-50 text-slate-700'
        }`}
      >
        <AlertCircle
          className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
            isBlocked ? 'text-amber-600' : 'text-slate-500'
          }`}
        />
        <p>
          <span className="font-semibold">Why prose alone is unsafe: </span>
          {conventionalSummary.riskNote}
        </p>
      </div>
    </section>
  );
}
