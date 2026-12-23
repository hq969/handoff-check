export interface AiAnalysisRequest {
  incidentId: string;
  incidentTitle: string;
  severity: string;
  blockerStatus: 'HANDOFF BLOCKED' | 'HANDOFF READY';
  blockerHeadline: string;
  blockerReason: string;
  conventionalProse: string;
  events: Array<{
    id: string;
    timestamp: string;
    source: string;
    sourceAuthority: string;
    epistemicStatus: 'confirmed' | 'unverified' | 'unknown';
    summary: string;
  }>;
}

export interface AiAnalysisResult {
  executiveBrief: string;
  blindSpots: string[];
  candidateQuestions: string[];
  suggestedNextActions: string[];
  citedEventIds: string[];
  strippedHallucinatedIds: string[];
  model: string;
  generatedAt: string;
}
