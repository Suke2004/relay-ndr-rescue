# Relay architecture

The browser uses a single HTTP service. The hosted simulator uses a Worker and D1. The portable edition uses Node and SQLite. No language provider, real messaging channel, payment service or external TMS is connected.

```mermaid
flowchart LR
    A[Demo NDR or evaluation POST] --> B[Check session and validate input]
    B --> C[Conversation state]
    C --> D[Classify topic locally]
    D --> E[Check business rules]
    E --> F[Show proposed change]
    F -->|Correction| C
    F -->|Explicit yes| G[Save confirmed version]
    G --> H[Simulated carrier]
    H --> I[Read back actual fields]
    I -->|Match| J[Verified update]
    I -->|Different| K[Operator review]
    J --> L[Separate delivery scan]
    C --> M[Ops inbox and timeline]
    K --> M
```

## What is durable

- `workspaces` holds the hash of a random simulator key and brand settings. The browser retains the original capability locally. A conversation ID is a bearer capability for evaluation messages. Treat both as private. Use only synthetic data.
- `cases` enforces unique workspace and AWB. Its JSON holds a bounded transcript, timeline, active proposal, confirmation version, reminder due time, receipt and scan. Each revision update compares the previous revision in SQL. This fits a small demo. Production must deduplicate by the NDR occurrence, separate out long histories, authenticate staff and avoid returning entire transcripts on refresh.
- `carrier` has a unique row per case. Its operation combines case ID and signed version. It is independent of the conversation record, within the same database for demonstration. Production requires a remote adapter and independent verification.
- `calls` enforces a rolling allowance with a conditional insert. The simulator charges each catalog page, mutation and read-back. Reaching 30 returns HTTP 429. Real quota scope needs confirmation.

## Walk through a write

1. The agent parses text locally. Character trigrams and cosine similarity suggest a topic. Strict confirmations, time checks in IST, address checks, opt-out and brand rules have final authority.
2. The active proposal is versioned. A correction invalidates the previous version. UI confirmations include the current version. The specified text-only evaluation route can only bind to the current proposal when it receives a message. It cannot identify an arbitrarily delayed older “yes” without reply metadata.
3. A conditional update durably checkpoints the approval before the carrier call. The simulated carrier accepts at most one row per case. A dropped response is injected *after* that insert. Read-back compares operation and each field. Only a match becomes a verified update. The wrong-slot test deliberately changes the saved slot under the same operation ID.
4. A restart can leave a pending case. Inbox refresh checks the record again. If absent after the short waiting window, require manual review. It never resubmits an uncertain write automatically. Read retries use exponential backoff and jitter. A real TMS may offer weaker guarantees. An internal key alone cannot give an external system exactly-once semantics.
5. An operator takeover invalidates an unsigned draft. STOP cancels future reminders on that conversation regardless of who is replying. A return needs its own confirmation. A recorded delivery alone changes the rescue count.

## Deliberate limits

The inbox polls every 20 seconds while visible and shows the latest 120 cases. The hosted simulator shows a due reminder when the inbox refreshes. The Node edition also runs server/reminders.mjs at startup and every 15 seconds, even with the browser closed. It checks persisted deadlines and uses the same revision guard as the conversation. A previous reply, takeover or opt-out cancels the reminder. Neither version sends a real notification. Production needs a hosted scheduler and a durable message queue. The sample city and PIN list is illustrative. Cross-city changes require a real serviceability decision. There is no raw customer logging or model prompt. Customer text and corrected addresses do persist in the synthetic case, so real PII must stay out. Production needs encrypted fields, a retention policy, stronger access control, bounded abuse protection and secure credentials.
