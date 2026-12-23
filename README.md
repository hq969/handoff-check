# HANDOFF CHECK
[![CI](https://github.com/<hq969>/handoff-check/actions/workflows/ci.yml/badge.svg)](https://github.com/<hq969>/handoff-check/actions/workflows/ci.yml)

**Evidence-Based Incident Handoff Verification Platform** — built for **IRYS Challenge 02**.

HANDOFF CHECK helps DevOps engineers, SREs, and on-call responders prevent dangerous shift-handoff blind spots. Instead of trusting prose incident summaries or informal Slack messages like *"rollback looks done"*, it evaluates every incident event through a deterministic TypeScript evidence engine and **blocks handoff until mandatory verification gates pass with authoritative proof**.

> **Live Demo URL:** _Add your Vercel deployment URL here after deploying (e.g. `https://handoff-check.vercel.app`)_

---

## Screenshots

| Initial Blocked State (`HANDOFF BLOCKED`) | Verified Handoff (`HANDOFF READY`) | Advisory AI Analysis (`POST /api/analyze`) |
| --- | --- | --- |
| ![HANDOFF BLOCKED banner above completeness score](./docs/handoff-blocked.png) | ![HANDOFF READY clearing proof and evidence inspector](./docs/handoff-ready.png) | ![AI Handoff Analysis panel with verified citations](./docs/handoff-ai-analysis.png) |

---

## Key Features

- **Critical Blocker First**: Displays `HANDOFF BLOCKED — Rollback completion unverified.` above every diagnostic counter and completeness score. While a mandatory gate fails, the completeness score is hard-capped at `59%`.
- **3 Realistic Production Scenarios** (`src/data/scenarios.ts`):
  - `INC-2026-0418` (`SEV-1`) — Checkout Payment Timeout Spike (`eu-west-1`, `checkout-api` `v2.42.0 → v2.41.3`)
  - `INC-2026-0502` (`SEV-1`) — Auth Token Cache Exhaustion (`us-east-1`, `auth-service` `v4.12.1 → v4.11.9`)
  - `INC-2026-0614` (`SEV-2`) — Search Index Latency Degradation (`ap-south-1`, `search-indexer` `v1.9.4 → v1.9.2`)
- **Custom Event JSON Tester**: Click **`Import Custom Event JSON`** to edit raw JSON or test built-in presets (*Valid Rollback Proof*, *Wrong Revision*, *Partial Replicas*, *Slack Assumption*) with a live deterministic dry-run preview before appending to the timeline.
- **Epistemic Fact Separation**: Strictly classifies every event into **Confirmed**, **Unverified**, or **Unknown**. Informal Slack messages, manual shift notes, and assumptions are never promoted to confirmed facts.
- **Deterministic Evidence Engine** (`src/engine/evidenceEngine.ts`): Independently verifies source authority, target service & revision, 100% replica readiness, monotonic timestamps, rollout operation ID, verification digest (`≥ 8` chars), post-rollback error rate threshold, and synthetic canary probe status.
- **Interactive Simulation**:
  - **`Simulate Rollback Confirmation`**: Appends an authoritative ArgoCD rollback confirmation event, re-runs all verification rules, clears the blocker *only* when every check passes, transitions to `HANDOFF READY`, and displays the exact clearing proof.
  - **`Test Unverified Slack Claim`**: Appends a non-authoritative Slack assumption event to prove assumptions never clear a mandatory blocker.
  - **`Copy Brief`**: Copies a structured Markdown handoff report stamped with live `BLOCKED` or `READY` status and source event IDs.
  - **`Reset`**: Restores the active scenario to its initial blocked state.
- **Optional Server-Side Gemini AI Analysis** (`api/analyze.ts`): Advisory executive brief, blind spots, suggested open questions, and verified clickable event citations—strictly unable to override deterministic handoff gates, with automatic stripping of hallucinated event IDs.
- **Bidirectional Provenance**: Click any `EVT-###` badge anywhere in the Structured Handoff, Rules Checklist, AI Citations, or Timeline to inspect full metadata and deterministic reasoning in the sticky Evidence Details Panel.
- **Audit Exports & Error Resilience**:
  - **`Copy Brief`**: Copies a structured Markdown handoff report stamped with live `BLOCKED` or `READY` status and source event IDs.
  - **`Export JSON`**: Downloads a machine-readable JSON audit snapshot (`handoff-<INC>-<STATUS>.json`) with rules, diagnostics, ownership, and full event provenance.
  - **React ErrorBoundary** (`src/components/ErrorBoundary.tsx`): Graceful recovery UI preventing blank screens on unexpected runtime errors.
  - **GitHub Actions CI** (`.github/workflows/ci.yml`): Runs `typecheck`, `test`, `build`, and `npm audit --omit=dev` on every push and pull request.
- **Zero Production Vulnerabilities**: `npm audit --omit=dev` reports `0` vulnerabilities.

---

## Architecture

```text
api/
└── analyze.ts                     # Standalone Vercel Serverless Function (POST /api/analyze)
docs/
├── handoff-ready.png              # Verified HANDOFF READY screenshot
└── handoff-ai-analysis.png        # Verified AI Handoff Analysis screenshot
src/
├── data/
│   ├── initialIncident.json       # Primary SEV-1 EU-West checkout incident (INC-2026-0418)
│   └── scenarios.ts               # Multi-scenario catalog (3 production incidents)
├── types/
│   ├── incident.ts                # Strict TypeScript domain contracts
│   └── ai.ts                      # Request/response types for optional AI analysis
├── engine/
│   ├── evidenceEngine.ts          # Deterministic rules, epistemic classifier, blocker engine
│   ├── rollbackSimulator.ts       # Synthetic authoritative, unverified & preset generators
│   ├── aiAnalysisValidator.ts     # JSON parser & hallucinated event-ID scrubber
│   ├── evidenceEngine.test.ts     # Vitest unit tests (12 tests covering all 3 scenarios)
│   └── aiAnalysisValidator.test.ts# Vitest unit tests (4 tests for AI response guardrails)
├── utils/
│   └── formatters.ts              # UTC time, duration, badges, Markdown brief builder
├── components/
│   ├── Header.tsx                 # App bar, live status badge, Copy Brief, Reset
│   ├── BlockerBanner.tsx          # Primary critical blocker / cleared proof banner
│   ├── ReadinessMetrics.tsx       # Diagnostic row (strictly below blocker banner)
│   ├── IncidentOverview.tsx       # Scenario switcher, Custom JSON button, impact & context
│   ├── CustomEventModal.tsx       # Interactive raw JSON event tester with dry-run preview
│   ├── StructuredHandoff.tsx      # Confirmed / Unverified / Unknown / Owner / Next Steps
│   ├── ConventionalSummary.tsx    # Traditional prose summary showing blind spots
│   ├── AiHandoffAssistant.tsx     # Optional advisory Gemini panel
│   ├── EventTimeline.tsx          # Filterable chronological timeline
│   └── EvidencePanel.tsx          # Sticky provenance inspector & mandatory gate rules
├── App.tsx                        # Reactive state orchestration
├── index.css                      # Tailwind directives & scrollbar styling
└── main.tsx                       # Entry point
```

### Deterministic Verification Rules (`validateRollbackCompletionEvent`)

Every candidate `rollback_confirmed` event must pass **all** checks:
1. `category === "rollback_confirmed"`
2. `sourceAuthority === "authoritative_system"` (rejects `chat_message` and `human_assertion`)
3. `isAssumption !== true` and `isIncomplete !== true`
4. Matching target service and known-good revision
5. `deploymentStatus === "SUCCEEDED"`
6. Full replica readiness (`replicasReady === replicasDesired > 0`)
7. Valid `completedAt` timestamp not preceding rollback initiation
8. Authoritative verification digest (`≥ 8` chars)
9. Matching `rollbackOperationId`
10. Post-rollback error rate `≤` scenario threshold
11. `syntheticCheckoutProbe === "PASSED"`

---

## Local Setup

### Prerequisites
- Node.js 18+ (LTS recommended)
- npm 9+

### Install & Run

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite dev server (includes local `/api/analyze` middleware) |
| `npm test` | Run Vitest unit tests (`16` deterministic tests) |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run typecheck` | Run strict TypeScript type check (`tsc --noEmit`) |
| `npm run build` | Type-check and build production bundle to `dist/` |
| `npm run preview` | Preview the production build locally |

---

## Optional Server-Side Gemini AI Analysis

HANDOFF CHECK works **100% locally without any API key**. To enable the optional advisory AI panel:

```bash
cp .env.example .env.local
# Add your GEMINI_API_KEY to .env.local (never prefix with VITE_)
```

- `api/analyze.ts` is completely self-contained for zero-config Vercel Serverless deployment.
- Never commit `.env.local` (it is gitignored).
- Never prefix the key with `VITE_` — that would expose it in the browser bundle.

---

## Deployment to Vercel

This repository includes a pre-configured `vercel.json` that keeps `/api/*` routes out of the SPA fallback rewrite.

### Vercel Launch Checklist
1. Push this repository to GitHub, GitLab, or Bitbucket (confirm `.env.local` is **not** committed).
2. Import the repository at [vercel.com/new](https://vercel.com/new) — Vercel auto-detects **Vite** (`npm run build` → `dist`).
3. *(Optional)* In **Project Settings → Environment Variables**, add:
   - `GEMINI_API_KEY`: Your rotated Gemini API key (no `VITE_` prefix)
   - `GEMINI_MODEL`: `gemini-3.5-flash-lite`
4. Click **Deploy**.
5. Smoke-test on the live URL:
   - Confirm initial `HANDOFF BLOCKED` banner renders above Completeness Score.
   - Click **`Test Unverified Slack Claim`** and confirm it stays blocked.
   - Click **`Simulate Rollback Confirmation`** and confirm transition to `HANDOFF READY` with clearing proof.
   - Switch scenarios (`INC-2026-0502`, `INC-2026-0614`) and test **`Import Custom Event JSON`**.
   - *(If `GEMINI_API_KEY` is set)* Click **`Generate AI Handoff Analysis`** and verify `POST /api/analyze` returns HTTP 200.

### Option 2: Vercel CLI
```bash
npm install -g vercel
vercel --prod
```

---

## License

Released under the [MIT License](./LICENSE).
