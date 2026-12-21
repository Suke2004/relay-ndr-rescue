# Evaluation boundary

Run `npm test` for regression and API tests. Run `node tests/evaluate.mjs tests/practice.jsonl` for seven authored examples. They exercise known implementation paths and are unsuitable for estimating performance on customers.

The offline harness uses newline-delimited JSON. Each row contains lang, reason, city, an ISO timestamp with offset, a customer-only text array, and an expected object. Required expected kind is one of Reschedule, Address, Landmark, Prepaid, Return or None. Optional expected day, slot, status, PIN (pin), and language (lang) require exact matches. Use the practice file for examples. Output contains group counts and incorrect field names, without customer text. The mocked receipt matches by construction in this harness. The integration tests separately inject mismatches, lost responses, and duplicate confirmations.

The official release has not been read. Add an adapter only after inspecting its schema, city coverage, label definitions, and whether confirmations are present. Keep private data outside Git. Run `node tests/evaluate.mjs normalized.jsonl --pilot` after verifying the 300 normalized rows. The flag checks the row count only. Add missing cities and action mappings and report unscorable examples explicitly. Never add imagined confirmations to improve an accuracy score.

## Rubric status

| Item | Demonstrated | Needed for the competition |
| --- | --- | --- |
| M1 | Draft discovery and measures | Verify decisions against the client call |
| M2 | Simulated pages, rate limit, backoff, unique carrier writes | Real authenticated ingestion and outage tests |
| M3 | Four language modes, local classifier, confirmation, single reminder on inbox refresh, background check on Node | Official conversation tests, scheduled reminder dispatch on hosted infrastructure |
| M4 | Separate simulated carrier and decision trace | Verify against the organizer’s TMS |
| M5 | Search, filters, takeover, analytics | Run against the pilot event feed |
| M6 | STOP, no model prompt, masked contact patterns, fixed replies | Formal log review, redaction tests and cross-shipment suppression |
| G1 | Practice harness and conditional cost display | Actual 300-row evaluation and measured costs |
| G2 | Three fictional brands, tone, allowed actions and languages | Client-approved configuration |
| Bonus | Hindi and Tamil scripts | Real serviceability and optional consented voice remain out of scope |

## Evidence from 21 December 2026

- The simulator ran in a browser without a login. Its five replay cases produced the expected results. The built-in evaluation check exercised both routes and repeated confirmation.
- The public Python smoke test successfully started and messaged a simulator conversation. Cloudflare responded with HTTP 403 to the separate operator inbox and replay requests. Browser access worked. This leaves a deployment risk for non-browser clients. Test the scoring routes separately from workspace-only calls with the organizer's environment before relying on a submission link.
- The portable edition passed 29 automated tests and seven authored examples. It also passed the local HTTP test and the storage restart check. Two competing reminder checks created one reminder for the waiting case and none for the opted-out case.
- A late change of mind such as “not tomorrow” could previously have created a new proposal for tomorrow. The added tests reject that date in four language modes, withhold the mutation after a stray approval and allow a fresh proposal. An incoming STOP now also preempts an overdue reminder that has not been emitted.
