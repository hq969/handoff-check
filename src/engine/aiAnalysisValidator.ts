import type { AiAnalysisResult } from '../types/ai';

function sanitizeStringArray(value: unknown, maxItems = 6): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim())
    .slice(0, maxItems);
}

/**
 * Extracts JSON from raw model text, handling optional markdown ```json fences.
 */
export function parseModelJsonPayload(rawText: string): Record<string, unknown> {
  const trimmed = rawText.trim();
  const fencedMatch = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  const parsed: unknown = JSON.parse(candidate);

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Model returned JSON that is not an object.');
  }
  return parsed as Record<string, unknown>;
}

/**
 * Validates AI analysis output against the authoritative incident event IDs.
 * Any event ID invented/hallucinated by the model is stripped and reported.
 */
export function validateAiAnalysisResponse(
  rawObject: Record<string, unknown>,
  validEventIds: string[],
  model: string,
): AiAnalysisResult {
  const validSet = new Set(validEventIds);

  const executiveBrief =
    typeof rawObject.executiveBrief === 'string' && rawObject.executiveBrief.trim().length > 0
      ? rawObject.executiveBrief.trim()
      : 'No advisory brief generated.';

  const rawCited = sanitizeStringArray(rawObject.citedEventIds, 25);
  const citedEventIds: string[] = [];
  const strippedHallucinatedIds: string[] = [];

  for (const id of rawCited) {
    if (validSet.has(id)) {
      if (!citedEventIds.includes(id)) citedEventIds.push(id);
    } else if (!strippedHallucinatedIds.includes(id)) {
      strippedHallucinatedIds.push(id);
    }
  }

  return {
    executiveBrief,
    blindSpots: sanitizeStringArray(rawObject.blindSpots, 6),
    candidateQuestions: sanitizeStringArray(rawObject.candidateQuestions, 6),
    suggestedNextActions: sanitizeStringArray(rawObject.suggestedNextActions, 6),
    citedEventIds,
    strippedHallucinatedIds,
    model,
    generatedAt: new Date().toISOString(),
  };
}
