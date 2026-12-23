import type { IncomingMessage, ServerResponse } from 'node:http';

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';

interface AiEventInput {
  id: string;
  timestamp: string;
  source: string;
  sourceAuthority: string;
  epistemicStatus: 'confirmed' | 'unverified' | 'unknown';
  summary: string;
}

interface AiAnalysisRequestPayload {
  incidentId: string;
  incidentTitle: string;
  severity: string;
  blockerStatus: 'HANDOFF BLOCKED' | 'HANDOFF READY';
  blockerHeadline: string;
  blockerReason: string;
  conventionalProse: string;
  events: AiEventInput[];
}

function sendJson(res: ServerResponse, statusCode: number, body: Record<string, unknown>) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function sanitizeStringArray(value: unknown, maxItems = 6): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim())
    .slice(0, maxItems);
}

function parseModelJsonPayload(rawText: string): Record<string, unknown> {
  const trimmed = rawText.trim();
  const fencedMatch = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  const parsed: unknown = JSON.parse(candidate);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Model returned JSON that is not an object.');
  }
  return parsed as Record<string, unknown>;
}

function validateResponse(
  rawObject: Record<string, unknown>,
  validEventIds: string[],
  model: string,
) {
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

async function readRequestBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')));
    req.on('error', reject);
  });
}

function buildPrompt(payload: AiAnalysisRequestPayload): string {
  const eventLines = payload.events
    .map(
      (e) =>
        `- ${e.id} [${e.timestamp}] (${e.source} | ${e.sourceAuthority} | ${e.epistemicStatus.toUpperCase()}): ${e.summary}`,
    )
    .join('\n');

  return [
    'You are an advisory SRE incident handoff analyst inside HANDOFF CHECK.',
    'STRICT RULES:',
    '1. NEVER override or contradict the deterministic gate status provided below.',
    '2. NEVER treat unverified Slack messages, assumptions, or human notes as confirmed facts.',
    '3. ONLY cite event IDs that literally appear in the event list below.',
    '4. Return ONLY valid JSON matching the exact schema below.',
    '',
    `INCIDENT: ${payload.incidentId} (${payload.severity}) — ${payload.incidentTitle}`,
    `DETERMINISTIC GATE STATUS: ${payload.blockerStatus}`,
    `GATE HEADLINE: ${payload.blockerHeadline}`,
    `GATE REASON: ${payload.blockerReason}`,
    '',
    'CONVENTIONAL PROSE SUMMARY:',
    payload.conventionalProse,
    '',
    'AUTHORITATIVE EVENT STREAM:',
    eventLines,
    '',
    'Return JSON with keys:',
    '{',
    '  "executiveBrief": "2-3 concise sentences summarizing real status without promoting assumptions",',
    '  "blindSpots": ["up to 4 concrete risks or mismatches between prose summary and verified facts"],',
    '  "candidateQuestions": ["up to 4 specific open questions for the incoming SRE"],',
    '  "suggestedNextActions": ["up to 4 concrete next actions referencing real event IDs"],',
    '  "citedEventIds": ["only valid EVT-### IDs from the stream"]',
    '}',
  ].join('\n');
}

export async function handleAnalyzeRequest(
  req: IncomingMessage,
  res: ServerResponse,
  env: Record<string, string | undefined> = process.env,
) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { error: 'Method not allowed. Use POST.' });
  }

  const apiKey = env.GEMINI_API_KEY?.trim();
  const model = env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;

  if (!apiKey) {
    return sendJson(res, 503, {
      error:
        'GEMINI_API_KEY is not configured on the server. Add it to .env.local (local dev) or Vercel Environment Variables (production).',
    });
  }

  let payload: AiAnalysisRequestPayload;
  try {
    const rawBody = await readRequestBody(req);
    payload = JSON.parse(rawBody) as AiAnalysisRequestPayload;
    if (!payload || !Array.isArray(payload.events) || payload.events.length === 0) {
      return sendJson(res, 400, { error: 'Request must include a non-empty events array.' });
    }
  } catch {
    return sendJson(res, 400, { error: 'Invalid JSON request body.' });
  }

  const validEventIds = payload.events
    .map((e) => e.id)
    .filter((id): id is string => typeof id === 'string');

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model,
  )}:generateContent`;

  try {
    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: buildPrompt(payload) }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    });

    const data = (await upstream.json().catch(() => ({}))) as {
      error?: { message?: string };
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };

    if (!upstream.ok) {
      const upstreamMsg = data.error?.message || `Gemini API returned HTTP ${upstream.status}.`;
      return sendJson(res, 502, {
        error: `Gemini API request failed: ${upstreamMsg}`,
      });
    }

    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return sendJson(res, 502, { error: 'Gemini returned an empty response.' });
    }

    const parsed = parseModelJsonPayload(rawText);
    const validated = validateResponse(parsed, validEventIds, model);
    return sendJson(res, 200, validated);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error.';
    return sendJson(res, 500, { error: `AI analysis failed: ${message}` });
  }
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  return handleAnalyzeRequest(req, res, process.env);
}
