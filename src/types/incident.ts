export type Severity = 'SEV-1' | 'SEV-2' | 'SEV-3';

export type EpistemicStatus = 'confirmed' | 'unverified' | 'unknown';

export type EventSource =
  | 'prometheus'
  | 'pagerduty'
  | 'argocd'
  | 'kubernetes'
  | 'slack'
  | 'github'
  | 'datadog'
  | 'synthetic-probe'
  | 'oncall-manual';

export type SourceAuthority =
  | 'authoritative_system'
  | 'observability_telemetry'
  | 'chat_message'
  | 'human_assertion';

export type EventCategory =
  | 'deployment'
  | 'detection'
  | 'triage'
  | 'root_cause'
  | 'rollback_initiated'
  | 'rollback_confirmed'
  | 'health_verification'
  | 'communication'
  | 'telemetry_gap';

export interface EvidenceMetadata {
  service?: string;
  cluster?: string;
  namespace?: string;
  rollbackOperationId?: string;
  previousRevision?: string;
  targetRevision?: string;
  deploymentStatus?: 'PROGRESSING' | 'SUCCEEDED' | 'FAILED' | 'DEGRADED' | 'UNKNOWN';
  replicasReady?: number;
  replicasDesired?: number;
  completedAt?: string;
  errorRatePct?: number;
  postRollbackErrorRatePct?: number;
  p95LatencyMs?: number;
  syntheticCheckoutProbe?: 'PASSED' | 'FAILED' | 'PENDING';
  verificationHash?: string;
  commitSha?: string;
  diffSummary?: string;
  alertName?: string;
  incidentKey?: string;
  scrapeGapSeconds?: number;
  isAssumption?: boolean;
  isIncomplete?: boolean;
  isMissingData?: boolean;
  [key: string]: string | number | boolean | undefined;
}

export interface IncidentEvent {
  id: string;
  timestamp: string;
  source: EventSource;
  sourceAuthority: SourceAuthority;
  actor: string;
  category: EventCategory;
  summary: string;
  details: string;
  declaredClaim?: string;
  evidenceMetadata: EvidenceMetadata;
  isSimulated?: boolean;
}

export interface PersonRef {
  name: string;
  role: string;
  handle: string;
  shift: string;
}

export interface StructuredFactItem {
  id: string;
  title: string;
  detail: string;
  sourceEventIds: string[];
  owner?: string;
  reason?: string;
  priority?: 'P0' | 'P1' | 'P2';
  status?: 'blocked' | 'ready' | 'pending' | 'resolved';
  dynamicWhenReady?: {
    title: string;
    detail: string;
    status: 'resolved' | 'pending';
  };
}

export interface IncidentData {
  id: string;
  title: string;
  severity: Severity;
  environment: string;
  region: string;
  startedAt: string;
  handoffAt: string;
  affectedServices: string[];
  customerImpact: string;
  rollbackContext: {
    targetService: string;
    badRevision: string;
    expectedRollbackTarget: string;
    rollbackOperationId: string;
    maxAcceptableErrorRatePct: number;
  };
  conventionalSummary: {
    author: string;
    writtenAt: string;
    channel: string;
    prose: string;
    riskNote: string;
  };
  decisionOwner: {
    outgoing: PersonRef;
    incoming: PersonRef;
    authorityRule: string;
  };
  handoffItems: {
    openQuestions: StructuredFactItem[];
    nextSteps: StructuredFactItem[];
  };
  events: IncidentEvent[];
}

export interface EvaluatedEvent {
  event: IncidentEvent;
  epistemicStatus: EpistemicStatus;
  classificationReason: string;
  satisfiesRollbackCompletion: boolean;
  rollbackRuleFailures: string[];
  isBlockerClearingEvent: boolean;
}

export interface VerificationRuleResult {
  id: string;
  label: string;
  description: string;
  passed: boolean;
  required: boolean;
  evidenceEventIds: string[];
  failureReason?: string;
}

export interface BlockerEvaluation {
  isBlocked: boolean;
  status: 'HANDOFF BLOCKED' | 'HANDOFF READY';
  headline: string;
  reason: string;
  blockerCode: string | null;
  missingEvidence: string[];
  clearingEventId: string | null;
  clearingEvent: IncidentEvent | null;
  clearingProof: string[];
  rules: VerificationRuleResult[];
}

export interface HandoffEvaluation {
  blocker: BlockerEvaluation;
  evaluatedEvents: EvaluatedEvent[];
  confirmedActions: StructuredFactItem[];
  unverifiedActions: StructuredFactItem[];
  unknownFacts: StructuredFactItem[];
  openQuestions: StructuredFactItem[];
  nextSteps: StructuredFactItem[];
  diagnostics: {
    confirmedCount: number;
    unverifiedCount: number;
    unknownCount: number;
    totalEvents: number;
    mandatoryGatesPassed: number;
    mandatoryGatesTotal: number;
    rawEvidenceScorePct: number;
    effectiveScorePct: number;
    scoreCappedByBlocker: boolean;
  };
  operationalStatus: string;
  referencedByEventId: Record<string, string[]>;
}
