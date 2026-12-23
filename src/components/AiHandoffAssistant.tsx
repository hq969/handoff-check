import {
  AlertTriangle,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import type { AiAnalysisRequest, AiAnalysisResult } from '../types/ai';
import type { HandoffEvaluation, IncidentData } from '../types/incident';
import { formatUtcTime } from '../utils/formatters';

interface AiHandoffAssistantProps {
  incident: IncidentData;
  evaluation: HandoffEvaluation;
  eventSignature: string;
  onSelectEvent: (eventId: string) => void;
}

export function AiHandoffAssistant({
  incident,
  evaluation,
  eventSignature,
  onSelectEvent,
}: AiHandoffAssistantProps) {
  const [result, setResult] = useState<AiAnalysisResult | null>(null);
  const [analyzedSignature, setAnalyzedSignature] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isStale = Boolean(result && analyzedSignature && analyzedSignature !== eventSignature);

  async function handleAnalyze() {
    setLoading(true);
    setError(null);

    const requestBody: AiAnalysisRequest = {
      incidentId: incident.id,
      incidentTitle: incident.title,
      severity: incident.severity,
      blockerStatus: evaluation.blocker.status,
      blockerHeadline: evaluation.blocker.headline,
      blockerReason: evaluation.blocker.reason,
      conventionalProse: incident.conventionalSummary.prose,
      events: evaluation.evaluatedEvents.map((item) => ({
        id: item.event.id,
        timestamp: item.event.timestamp,
        source: item.event.source,
        sourceAuthority: item.event.sourceAuthority,
        epistemicStatus: item.epistemicStatus,
        summary: item.event.summary,
      })),
    };

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });

      const data = (await response.json().catch(() => ({}))) as Partial<AiAnalysisResult> & {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(data.error || `Server returned HTTP ${response.status}.`);
      }

      if (!data.executiveBrief) {
        throw new Error('Server returned an incomplete AI analysis response.');
      }

      setResult(data as AiAnalysisResult);
      setAnalyzedSignature(eventSignature);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to reach server-side /api/analyze endpoint.',
      );
    } finally {
      setLoading(false);
    }
  }

  function handleClear() {
    setResult(null);
    setAnalyzedSignature(null);
    setError(null);
  }

  return (
    <section
      aria-label="Optional AI Handoff Assistant"
      className="rounded-xl border border-indigo-200/80 bg-white shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-100 bg-indigo-50/40 px-4 py-3.5 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <Sparkles className="h-4 w-4 text-indigo-600" />
          <h3 className="text-sm font-bold text-slate-900">AI Handoff Analysis</h3>
          <span className="rounded border border-indigo-200 bg-indigo-100/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-800">
            OPTIONAL · SERVER-SIDE GEMINI
          </span>
        </div>

        <div className="flex items-center gap-2">
          {result && (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleAnalyze}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Analyzing...</span>
              </>
            ) : result ? (
              <>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{isStale ? 'Re-analyze Updated Events' : 'Regenerate Analysis'}</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                <span>Generate AI Handoff Analysis</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="space-y-3 p-4 sm:p-5">
        <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
          <p>
            <strong className="font-semibold text-slate-800">Advisory only:</strong> Runs through{' '}
            <code className="rounded bg-slate-200/70 px-1 font-mono text-[10px]">
              POST /api/analyze
            </code>{' '}
            so your API key never enters the browser. AI output{' '}
            <strong>cannot</strong> override deterministic{' '}
            <code className="font-mono text-[10px]">HANDOFF BLOCKED</code> /{' '}
            <code className="font-mono text-[10px]">HANDOFF READY</code> gates, and hallucinated
            event IDs are automatically stripped.
          </p>
        </div>

        {isStale && (
          <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            <span>
              The event timeline changed since this analysis was generated. Re-analyze to reflect
              the latest evidence.
            </span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-900"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <div>
              <p className="font-semibold">AI analysis unavailable</p>
              <p className="mt-0.5 text-red-800">{error}</p>
            </div>
          </div>
        )}

        {result && (
          <div className="space-y-4 animate-slide-in">
            <div className="rounded-lg border border-indigo-100 bg-indigo-50/30 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-indigo-800">
                <span>Advisory Executive Brief</span>
                <span className="font-mono font-normal text-slate-500">
                  {result.model} · {formatUtcTime(result.generatedAt)}
                </span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
                {result.executiveBrief}
              </p>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-3">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-amber-900">
                  Blind Spots
                </h4>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-800">
                  {result.blindSpots.map((item) => (
                    <li key={item} className="flex items-start gap-1.5">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-indigo-200 bg-indigo-50/40 p-3">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-indigo-900">
                  Suggested Questions
                </h4>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-800">
                  {result.candidateQuestions.map((item) => (
                    <li key={item} className="flex items-start gap-1.5">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-800">
                  Recommended Next Checks
                </h4>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-800">
                  {result.suggestedNextActions.map((item) => (
                    <li key={item} className="flex items-start gap-1.5">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-500" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {result.citedEventIds.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Verified Citations:
                </span>
                {result.citedEventIds.map((evtId) => (
                  <button
                    key={evtId}
                    type="button"
                    onClick={() => onSelectEvent(evtId)}
                    className="rounded border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-800 transition hover:bg-indigo-100"
                  >
                    {evtId}
                  </button>
                ))}
              </div>
            )}

            {result.strippedHallucinatedIds.length > 0 && (
              <p className="font-mono text-[10px] text-amber-800">
                Guardrail stripped ungrounded event IDs:{' '}
                {result.strippedHallucinatedIds.join(', ')}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
