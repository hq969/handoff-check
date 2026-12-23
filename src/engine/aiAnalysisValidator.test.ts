import { describe, expect, it } from 'vitest';
import {
  parseModelJsonPayload,
  validateAiAnalysisResponse,
} from './aiAnalysisValidator';

describe('AI Handoff Analysis Validator', () => {
  it('parses plain JSON and markdown-fenced JSON from model output', () => {
    const plain = parseModelJsonPayload('{"executiveBrief":"Summary text"}');
    expect(plain.executiveBrief).toBe('Summary text');

    const fenced = parseModelJsonPayload('```json\n{"executiveBrief":"Fenced summary"}\n```');
    expect(fenced.executiveBrief).toBe('Fenced summary');
  });

  it('throws cleanly on invalid JSON or non-object payloads', () => {
    expect(() => parseModelJsonPayload('not json')).toThrow();
    expect(() => parseModelJsonPayload('["array"]')).toThrow();
  });

  it('strips hallucinated event IDs not present in the authoritative event stream', () => {
    const result = validateAiAnalysisResponse(
      {
        executiveBrief: 'Rollback completion remains unverified.',
        blindSpots: ['Slack message treated as completion proof'],
        candidateQuestions: ['Are webhook retries draining?'],
        suggestedNextActions: ['Verify ArgoCD rollout digest'],
        citedEventIds: ['EVT-006', 'EVT-008', 'EVT-999', 'EVT-FAKE', 'EVT-006'],
      },
      ['EVT-006', 'EVT-008', 'EVT-010'],
      'gemini-2.5-flash',
    );

    expect(result.citedEventIds).toEqual(['EVT-006', 'EVT-008']);
    expect(result.strippedHallucinatedIds).toEqual(['EVT-999', 'EVT-FAKE']);
    expect(result.model).toBe('gemini-2.5-flash');
  });

  it('handles missing or malformed array fields gracefully', () => {
    const result = validateAiAnalysisResponse(
      {
        executiveBrief: '   ',
        blindSpots: 'invalid-string',
        candidateQuestions: ['', null, 42, 'Check DLQ depth'],
        citedEventIds: null,
      },
      ['EVT-001'],
      'gemini-2.5-flash',
    );

    expect(result.executiveBrief).toBe('No advisory brief generated.');
    expect(result.blindSpots).toEqual([]);
    expect(result.candidateQuestions).toEqual(['Check DLQ depth']);
    expect(result.citedEventIds).toEqual([]);
  });
});
