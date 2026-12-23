import { Clock, ShieldCheck, Sparkles } from 'lucide-react';
import { useState } from 'react';
import type { EvaluatedEvent } from '../types/incident';
import {
  formatSourceLabel,
  formatUtcTime,
  getEpistemicBadgeStyles,
} from '../utils/formatters';

type TimelineFilter = 'all' | 'confirmed' | 'unverified' | 'unknown' | 'rollback';

interface EventTimelineProps {
  evaluatedEvents: EvaluatedEvent[];
  selectedEventId: string | null;
  onSelectEvent: (eventId: string) => void;
}

export function EventTimeline({
  evaluatedEvents,
  selectedEventId,
  onSelectEvent,
}: EventTimelineProps) {
  const [filter, setFilter] = useState<TimelineFilter>('all');

  const filtered = evaluatedEvents.filter((item) => {
    if (filter === 'all') return true;
    if (filter === 'rollback') {
      return (
        item.event.category === 'rollback_initiated' ||
        item.event.category === 'rollback_confirmed'
      );
    }
    return item.epistemicStatus === filter;
  });

  const filters: { id: TimelineFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: evaluatedEvents.length },
    {
      id: 'confirmed',
      label: 'Confirmed',
      count: evaluatedEvents.filter((e) => e.epistemicStatus === 'confirmed').length,
    },
    {
      id: 'unverified',
      label: 'Unverified',
      count: evaluatedEvents.filter((e) => e.epistemicStatus === 'unverified').length,
    },
    {
      id: 'unknown',
      label: 'Unknown',
      count: evaluatedEvents.filter((e) => e.epistemicStatus === 'unknown').length,
    },
    {
      id: 'rollback',
      label: 'Rollback',
      count: evaluatedEvents.filter(
        (e) =>
          e.event.category === 'rollback_initiated' ||
          e.event.category === 'rollback_confirmed',
      ).length,
    },
  ];

  return (
    <section
      aria-label="Chronological Event Timeline"
      className="rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-slate-600" />
          <h3 className="whitespace-nowrap text-sm font-bold text-slate-900">
            Chronological Event Timeline
          </h3>
          <span className="shrink-0 whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
            {evaluatedEvents.length} events
          </span>
        </div>

        {/* Filter Chips */}
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter timeline events">
          {filters.map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(f.id)}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                  active
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-slate-100'
                }`}
              >
                <span>{f.label}</span>
                <span
                  className={`font-mono text-[10px] ${
                    active ? 'text-slate-300' : 'text-slate-400'
                  }`}
                >
                  {f.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Timeline List */}
      <div className="p-4 sm:p-5">
        {filtered.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500">
            No events match this filter.
          </p>
        ) : (
          <ol className="relative space-y-2.5 border-l-2 border-slate-200 pl-4">
            {filtered.map((item) => {
              const { event, epistemicStatus, isBlockerClearingEvent } = item;
              const isSelected = selectedEventId === event.id;
              const badge = getEpistemicBadgeStyles(epistemicStatus);

              return (
                <li
                  key={event.id}
                  className={`relative ${event.isSimulated ? 'animate-slide-in' : ''}`}
                >
                  {/* Timeline Node Dot */}
                  <span
                    className={`absolute -left-[23px] top-4 h-3 w-3 rounded-full border-2 border-white shadow-sm ${
                      isBlockerClearingEvent
                        ? 'bg-emerald-600 ring-2 ring-emerald-200'
                        : badge.dot
                    }`}
                  />

                  <button
                    type="button"
                    onClick={() => onSelectEvent(event.id)}
                    className={`w-full rounded-lg border p-3 text-left transition focus:outline-none focus:ring-2 focus:ring-slate-400 ${
                      isBlockerClearingEvent
                        ? isSelected
                          ? 'border-emerald-600 bg-emerald-50 shadow-sm ring-1 ring-emerald-500'
                          : 'border-emerald-400 bg-emerald-50/70 hover:bg-emerald-50'
                        : isSelected
                          ? 'border-slate-900 bg-slate-50 shadow-sm ring-1 ring-slate-900'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[11px] font-bold text-slate-900">
                          {event.id}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">
                          {formatUtcTime(event.timestamp)}
                        </span>
                        <span className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-700">
                          {formatSourceLabel(event.source)}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${badge.bg} ${badge.text} ${badge.border}`}
                        >
                          {badge.label}
                        </span>
                        {event.isSimulated && (
                          <span className="inline-flex items-center gap-1 rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-700">
                            <Sparkles className="h-2.5 w-2.5" />
                            SIMULATED
                          </span>
                        )}
                        {isBlockerClearingEvent && (
                          <span className="inline-flex items-center gap-1 rounded bg-emerald-700 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                            <ShieldCheck className="h-2.5 w-2.5" />
                            CLEARED BLOCKER
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[10px] uppercase tracking-wide text-slate-400">
                        {event.category.replace('_', ' ')}
                      </span>
                    </div>

                    <p className="mt-1.5 text-xs font-semibold text-slate-900 sm:text-sm">
                      {event.summary}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-slate-600">
                      {event.details}
                    </p>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
}
