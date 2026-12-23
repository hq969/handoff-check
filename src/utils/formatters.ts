import type { EpistemicStatus, EventSource, HandoffEvaluation, IncidentData } from '../types/incident';

export function formatUtcTime(isoString: string): string {
  const ms = Date.parse(isoString);
  if (!Number.isFinite(ms)) return 'INVALID UTC';
  const d = new Date(ms);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  const ss = String(d.getUTCSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}Z`;
}

export function formatDurationMinutes(startIso: string, endIso: string): string {
  const start = Date.parse(startIso);
  const end = Date.parse(endIso);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return '—';
  const totalMinutes = Math.floor((end - start) / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
}

export function formatSourceLabel(source: EventSource): string {
  const labels: Record<EventSource, string> = {
    prometheus: 'Prometheus',
    pagerduty: 'PagerDuty',
    argocd: 'ArgoCD',
    kubernetes: 'Kubernetes',
    slack: 'Slack',
    github: 'GitHub',
    datadog: 'Datadog',
    'synthetic-probe': 'Synthetic Probe',
    'oncall-manual': 'Manual Note',
  };
  return labels[source] ?? source;
}

export function getEpistemicBadgeStyles(status: EpistemicStatus): {
  bg: string;
  text: string;
  border: string;
  dot: string;
  label: string;
} {
  switch (status) {
    case 'confirmed':
      return {
        bg: 'bg-emerald-50',
        text: 'text-emerald-800',
        border: 'border-emerald-200',
        dot: 'bg-emerald-500',
        label: 'CONFIRMED',
      };
    case 'unverified':
      return {
        bg: 'bg-amber-50',
        text: 'text-amber-800',
        border: 'border-amber-200',
        dot: 'bg-amber-500',
        label: 'UNVERIFIED',
      };
    case 'unknown':
    default:
      return {
        bg: 'bg-slate-100',
        text: 'text-slate-700',
        border: 'border-slate-300',
        dot: 'bg-slate-500',
        label: 'UNKNOWN',
      };
  }
}

export function buildMarkdownHandoffBrief(
  incident: IncidentData,
  evaluation: HandoffEvaluation,
): string {
  const { blocker, confirmedActions, unverifiedActions, unknownFacts, openQuestions, nextSteps } =
    evaluation;

  const lines: string[] = [
    `# HANDOFF CHECK — ${incident.id}`,
    `**Status:** ${blocker.status} (${blocker.headline})`,
    `**Severity:** ${incident.severity} | **Region:** ${incident.region} | **Environment:** ${incident.environment}`,
    `**Incident:** ${incident.title}`,
    `**Outgoing IC:** ${incident.decisionOwner.outgoing.name} (${incident.decisionOwner.outgoing.handle})`,
    `**Incoming Decision Owner:** ${incident.decisionOwner.incoming.name} (${incident.decisionOwner.incoming.handle})`,
    '',
  ];

  if (blocker.isBlocked) {
    lines.push('## Critical Blocker');
    lines.push(`- **${blocker.headline}**`);
    lines.push(`- ${blocker.reason}`);
    blocker.missingEvidence.forEach((m) => lines.push(`  - Missing: ${m}`));
    lines.push('');
  } else {
    lines.push('## Blocker Cleared — Authoritative Proof');
    lines.push(`- **Clearing Event:** ${blocker.clearingEventId}`);
    blocker.clearingProof.forEach((p) => lines.push(`  - ${p}`));
    lines.push('');
  }

  lines.push('## Confirmed Facts');
  confirmedActions.forEach((a) => lines.push(`- [${a.sourceEventIds.join(', ')}] ${a.title}`));
  lines.push('');

  lines.push('## Unverified Actions (Not Treated as Confirmed)');
  unverifiedActions.forEach((a) => lines.push(`- [${a.sourceEventIds.join(', ')}] ${a.title}`));
  lines.push('');

  lines.push('## Unknown Facts & Open Questions');
  unknownFacts.forEach((a) => lines.push(`- [${a.sourceEventIds.join(', ')}] ${a.title}`));
  openQuestions.forEach((q) => lines.push(`- (${q.id}) [${q.sourceEventIds.join(', ')}] ${q.title}`));
  lines.push('');

  lines.push('## Next Steps');
  nextSteps.forEach((s) =>
    lines.push(`- [${(s.status ?? 'pending').toUpperCase()}] (${s.priority}) ${s.title} — ${s.owner}`),
  );

  return lines.join('\n');
}
