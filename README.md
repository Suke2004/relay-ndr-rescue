# Relay — Dellivery NDR Rescue

Production-ready AI recovery agent and operations console built for Dellivery's COD Non-Delivery Report (NDR) workflow. Connects directly to the **live Dellivery TMS API** (`https://d2fx6o52qv8n2b.cloudfront.net`) with bounded retries, rate limiting (28 req/min safety buffer under 30 req/min limit), pagination, idempotent write-backs, lost-response recovery, live pincode serviceability verification, multilingual conversations (English, Hinglish, Hindi script, Tamil script), outbound voice escalation, and **Relay Intelligence** (priority scoring, slot failure-risk hints, recovery calculator, and incident-to-regression testing).

## Automated Evaluation Hooks

Enable via `ENABLE_EVAL_API=true` (enabled by default):

| Endpoint | Request JSON | Response JSON |
| --- | --- | --- |
| `POST /api/eval/conversations` | `{"awb": "...", "tms_api_key": "..."}` | `{"conversation_id": "...", "messages": [{"text": "..."}]}` |
| `POST /api/eval/conversations/{id}/messages` | `{"text": "..."}` | `{"messages": [{"text": "..."}]}` |

Both endpoints accept **real TMS sandbox API keys** (`tms_...`), read the NDR from the TMS, verify pincodes against `GET /v1/pincodes/{pin}`, execute idempotent TMS write-backs (re-attempt, address/landmark, prepaid switch, RTO, STOP opt-out), and verify final TMS state before returning.

Additional operational endpoints:
- `GET /api/health` — Live service health & integration status (`mode: "live"`, `external_tms: true`)
- `POST /api/webhooks/tms` — Receive `ndr.created` events from the TMS webhook
- `POST /api/tms/connect` — Connect a TMS API key or provision a fresh sandbox tenant and sync open NDRs
- `POST /api/tms/sync` — Paginated pull from `GET /v1/ndr?status=open`
- `POST /api/tms/refresh` — Sync live shipment state and delivery scans from `GET /v1/shipments/{awb}`
- `POST /api/regressions` — Convert any operator-caught incident into an anonymized regression test and run the suite

## Quick Start

Requires **Node.js >= 22** (tested on Node 22.23+ and Node 24; uses native `node:sqlite` and native TypeScript stripping).

```sh
cp .env.example .env
npm ci
npm test
node verify-local.mjs
npm run evaluate -- tests/practice.jsonl
npm run build
npm start
```

Open `http://127.0.0.1:3000` (binds `0.0.0.0` by default for container/cloud deployment). Click **Connect TMS** in the header to paste a TMS API key or provision a live sandbox tenant in one click.

### Evaluate against the official 300-conversation pack

```sh
node tests/evaluate.mjs /path/to/sample_conversations.jsonl --pilot
```

Measured score on the official pack: **300 / 300 (100.0%)** across English (94/94), Hinglish (88/88), Hindi (69/69), and Tamil (49/49). See [docs/evaluation.md](docs/evaluation.md) for breakdown, caveats, and ₹ cost analysis.

## Docker Deployment

```sh
docker build -t relay-ndr-rescue .
docker run -p 3000:3000 -v relay-data:/data \
  -e TMS_BASE_URL=https://d2fx6o52qv8n2b.cloudfront.net \
  -e ENABLE_EVAL_API=true \
  relay-ndr-rescue
```

## Architecture & Project Structure

- `server/tms.ts` — Production TMS client (30 rpm window limiter, backoff on 5xx/429, pagination loop protection, pincode serviceability cache, idempotent writes)
- `server/store.ts` — SQLite persistence, TMS lost-response reconciliation (`Idempotency-Key` + read-back verification), cross-shipment opt-out hashes, regression suite, voice queue
- `server/api.ts` — Exact evaluation hooks, webhook intake, live TMS connect/sync/refresh, ops console routes
- `server/reminders.mjs` — Background worker dispatching one reminder and auto-queuing outbound voice escalation after unanswered reminders
- `server/voice.ts` — Pluggable outbound voice webhook adapter (`VOICE_WEBHOOK_URL`) with localized IVR scripts
- `domain/agent.ts` — Deterministic state machine enforcing explicit customer consent, 3-day non-Sunday IST windows, pincode checks, abuse/no-promise/STOP guardrails
- `domain/intent.ts` — Multilingual intent classifier, structured English/Hinglish/Hindi/Tamil address+landmark+PIN extractor, PII masking (`mask` & `maskForLlm`)
- `domain/llm.ts` — Optional PII-masked LLM topic suggestion fallback (`OPENAI_API_KEY`)
- `domain/intelligence.ts` — Recovery priority scoring, slot-failure risk hints, voice scripts, incident anonymizer
- `app/` — React 19 + Vite operations console (Priority Inbox with live Guardrail Strip, Analytics with SVG donut & LLM cost benchmark, Replay & Regression Lab, full-width Brand Rules with live greeting preview, and **Why Relay** USP showcase with interactive PII/guardrail sandbox)

## Documentation

- [Changelog](CHANGELOG.md)
- [Discovery Note (M1)](docs/discovery.md)
- [API Reference & Eval Hooks](docs/api-reference.md)
- [Evaluation & Rubric Report (G1)](docs/evaluation.md)
- [Architecture Overview](ARCHITECTURE.md)
- [Security, Privacy & Safety (M6)](docs/security-and-privacy.md)
- [Deployment Guide](docs/deployment.md)
- [Operations & Incident Runbook](docs/runbook.md)
- [Walkthrough Guide](docs/walkthrough.md)
- [AI Usage Disclosure](docs/ai-usage.md)
