import { CheckCircle2, Code2, PlusCircle, X, XCircle } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { validateRollbackCompletionEvent } from '../engine/evidenceEngine';
import { getCustomEventPresets } from '../engine/rollbackSimulator';
import type { IncidentData, IncidentEvent } from '../types/incident';

interface CustomEventModalProps {
  open: boolean;
  incident: IncidentData;
  existingEvents: IncidentEvent[];
  onClose: () => void;
  onSubmitEvent: (event: IncidentEvent) => void;
}

export function CustomEventModal({
  open,
  incident,
  existingEvents,
  onClose,
  onSubmitEvent,
}: CustomEventModalProps) {
  const presets = useMemo(
    () => getCustomEventPresets(incident, existingEvents),
    [incident, existingEvents],
  );

  const [rawJson, setRawJson] = useState<string>('');
  const [parseError, setParseError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setRawJson(JSON.stringify(presets[1].event, null, 2));
      setParseError(null);
    }
  }, [open, presets]);

  if (!open) return null;

  const rollbackInitEvent = existingEvents.find(
    (e) =>
      e.category === 'rollback_initiated' &&
      e.sourceAuthority === 'authoritative_system' &&
      e.evidenceMetadata?.rollbackOperationId === incident.rollbackContext.rollbackOperationId,
  );
  const rollbackInitiatedAtMs = rollbackInitEvent
    ? Date.parse(rollbackInitEvent.timestamp)
    : null;

  let parsedEvent: IncidentEvent | null = null;
  let liveError: string | null = null;
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      liveError = 'Payload must be a JSON object representing an IncidentEvent.';
    } else {
      const candidate = parsed as Partial<IncidentEvent>;
      if (!candidate.id || !candidate.timestamp || !candidate.source || !candidate.category) {
        liveError = 'Required fields: id, timestamp, source, sourceAuthority, category, summary.';
      } else if (existingEvents.some((e) => e.id === candidate.id)) {
        liveError = `Event ID "${candidate.id}" already exists. Use a unique ID.`;
      } else {
        parsedEvent = {
          ...(candidate as IncidentEvent),
          actor: candidate.actor ?? 'custom-json-import',
          details: candidate.details ?? 'Imported via Custom Event JSON Tester.',
          summary: candidate.summary ?? 'Custom imported event',
          sourceAuthority: candidate.sourceAuthority ?? 'human_assertion',
          evidenceMetadata: candidate.evidenceMetadata ?? {},
          isSimulated: true,
        };
      }
    }
  } catch (err) {
    liveError = err instanceof Error ? err.message : 'Invalid JSON syntax.';
  }

  const ruleFailures =
    parsedEvent && parsedEvent.category === 'rollback_confirmed'
      ? validateRollbackCompletionEvent(parsedEvent, incident, rollbackInitiatedAtMs)
      : [];

  const wouldClearBlocker =
    Boolean(parsedEvent) &&
    parsedEvent?.category === 'rollback_confirmed' &&
    ruleFailures.length === 0;

  function handleApply() {
    if (!parsedEvent || liveError) {
      setParseError(liveError ?? 'Fix JSON errors before submitting.');
      return;
    }
    onSubmitEvent(parsedEvent);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Custom Event JSON Tester"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Code2 className="h-4 w-4 text-slate-700" />
            <h3 className="text-sm font-bold text-slate-900">Custom Event JSON Tester</h3>
            <span className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
              {incident.id}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-500 transition hover:bg-slate-200 hover:text-slate-900"
            aria-label="Close Custom Event Tester"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="sre-scroll flex-1 space-y-4 overflow-y-auto p-5">
          <p className="text-xs text-slate-600">
            Test any custom event JSON against the deterministic rules engine. Select a preset or
            edit fields below to inspect real-time pass/fail validation before appending to the
            timeline.
          </p>

          {/* Preset Buttons */}
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {presets.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setRawJson(JSON.stringify(preset.event, null, 2));
                  setParseError(null);
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-left transition hover:border-slate-400 hover:bg-slate-100"
              >
                <div className="text-xs font-semibold text-slate-900">{preset.label}</div>
                <div className="mt-0.5 text-[10px] leading-snug text-slate-500">
                  {preset.description}
                </div>
              </button>
            ))}
          </div>

          {/* JSON Editor */}
          <div>
            <label
              htmlFor="custom-event-json"
              className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500"
            >
              Event JSON Payload
            </label>
            <textarea
              id="custom-event-json"
              value={rawJson}
              onChange={(e) => {
                setRawJson(e.target.value);
                setParseError(null);
              }}
              spellCheck={false}
              rows={13}
              className="sre-scroll w-full rounded-lg border border-slate-300 bg-slate-950 p-3 font-mono text-xs leading-relaxed text-emerald-300 focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-400"
            />
          </div>

          {/* Live Deterministic Dry-Run Preview */}
          {liveError || parseError ? (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900">
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{parseError ?? liveError}</span>
            </div>
          ) : parsedEvent ? (
            <div
              className={`rounded-lg border p-3 text-xs ${
                wouldClearBlocker
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-amber-200 bg-amber-50 text-amber-900'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold">
                {wouldClearBlocker ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span>Dry-Run Result: PASS — This event will clear the rollback blocker.</span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-4 w-4 text-amber-600" />
                    <span>
                      Dry-Run Result: REJECTED — Event will NOT clear the rollback blocker.
                    </span>
                  </>
                )}
              </div>
              {ruleFailures.length > 0 && (
                <ul className="mt-2 space-y-1 text-[11px] text-red-900">
                  {ruleFailures.map((f) => (
                    <li key={f} className="flex items-start gap-1.5">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApply}
            disabled={Boolean(liveError)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            <span>Append &amp; Evaluate Event</span>
          </button>
        </div>
      </div>
    </div>
  );
}
