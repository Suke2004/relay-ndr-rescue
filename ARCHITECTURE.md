# Architecture — Relay NDR Rescue

```mermaid
flowchart LR
  TMS["Dellivery TMS API (30 rpm, 5xx, paginated)"] -->|POST /api/webhooks/tms or GET /v1/ndr| API["server/api.ts"]
  EVAL["Automated Eval / Customer Chat"] -->|POST /api/eval/conversations| API
  API --> AGENT["domain/agent.ts + intent.ts + copy.ts"]
  AGENT -.->|Unknown phrasing only, maskForLlm| LLM["domain/llm.ts (Optional)"]
  AGENT -->|GET /v1/pincodes/pin| TMS_CLIENT["server/tms.ts"]
  API --> STORE["server/store.ts (SQLite WAL)"]
  STORE -->|Idempotency-Key + read-back verify| TMS_CLIENT
  TMS_CLIENT --> TMS
  WORKER["server/reminders.mjs (15s loop)"] -->|1 reminder + voice escalation| STORE
  WORKER --> VOICE["server/voice.ts (VOICE_WEBHOOK_URL)"]
  UI["React 19 Ops Console (app/)"] <--> API
```

## Key Reliability & Safety Guarantees

1. **Rate-limited, fault-tolerant TMS client (`server/tms.ts`):** Sliding 28 req/min per-key window below the 30 req/min server cap, bounded exponential backoff on HTTP 5xx and 429 (`Retry-After`), pagination loop protection, and short-TTL pincode cache.
2. **Idempotent write-then-verify (`server/store.ts`):** Mutating calls carry `Idempotency-Key: {caseId}.v{version}.{action}` with `noRetry: true` on ambiguous network failures. When a response is dropped or times out, Relay reads `GET /v1/shipments/{awb}` **first** before deciding whether to confirm, retry once with the same key, or escalate to `Review`. Matches real TMS response shapes including `REATTEMPT_SCHEDULED`, updated `address`, `PREPAID_PENDING` (+ `payment_link`), `RTO_CONFIRMED`, and `opted_out: true`.
3. **Deterministic-first multilingual engine (`domain/`):** Handles English, Hinglish, Hindi Devanagari, and Tamil script. Enforces explicit customer confirmation per proposal version, **today to 3 days ahead IST excluding Sundays**, live pincode serviceability checks, polite closure on abuse, off-topic redirects, and strict no-refund/no-discount guardrails.
4. **PII masking & cross-shipment STOP suppression (`domain/intent.ts`, `opt_outs` table):** Phone numbers, emails, unit numbers, pincodes, OTP/CVV, and bearer tokens are redacted before storage or optional LLM calls (`maskForLlm`). Phones are hashed (`SHA-256`) so STOP suppresses future NDR outreach across shipments.
5. **Relay Intelligence (`domain/intelligence.ts`):** Recovery-value priority scoring (`Critical`/`High`/`Normal`), predictive slot-failure warnings (retaining customer agency), and anonymized incident-to-regression testing inside the Replay Lab.
6. **Background reminders & outbound voice (`server/reminders.mjs`, `server/voice.ts`):** Durable SQLite deadlines send at most one reminder and automatically queue/dispatch an outbound voice escalation webhook (`VOICE_WEBHOOK_URL`) when unanswered past threshold.
