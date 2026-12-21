# Relay | Dellivery NDR Rescue simulator

[Open the demo](https://relay-ndr-rescue.tanzebu17.chatgpt.site/) · [Replay a failure](https://relay-ndr-rescue.tanzebu17.chatgpt.site/#replay)

This is a simulator built from the brief. It uses fictional people, brands, service zones, shipments and delivery scans. **Do not enter customer data, payment details or real API keys.** It is not connected to the organizer’s TMS. A simulator alone cannot meet the competition’s final submission requirements.

No login is required. Each fresh browser gets a separate workspace. Select **Simulator** in the navigation to test the evaluation routes or reload a new sample workspace. Restarting a workspace discards the browser’s reference to the previous one. Data is persisted server-side.

## Try it

1. Open Replay lab and run Lost response. Confirm that the evening change is saved once despite a missing response and a duplicate approval.
2. Run Wrong slot. Compare what the customer approved and what the carrier saved under the same operation ID. The result must be held for review.
3. In the inbox, choose a shipment, change the requested slot and approve the updated summary. A carrier update increments resolved. Simulate a delivery scan to see the rescue count change.
4. Take over an active conversation, switch between operator and customer, then try STOP. Use Brand rules to disable an action and create a fresh case for that brand.

## Run locally

Use Node 24 and npm. The portable edition starts a single Node process serving the React client and JSON routes. SQLite persists the simulator under data/relay.sqlite. There is no external database or AI key to configure. Use a clean local directory, keep .env untracked, and run the following commands.

```sh
npm ci
npm test
node verify-local.mjs
npm run evaluate -- tests/practice.jsonl
npm run build
npm start
```

Open http://127.0.0.1:3000. For optional settings copy .env.example to .env before startup. On a Windows machine with PowerShell, use `Copy-Item .env.example .env`. The demo routes default to enabled in this local edition. Set ENABLE_EVAL_API=false to turn them off. Rebuild after changing the browser client. Keep the generated database on persistent storage. The portable server binds to loopback by default. Publishing it separately would require a host with Node 24, TLS, a persistent volume and suitable access controls.

The verification script uses a temporary database to test restarts, all five replays, and two competing checks for the same reminder. With the server running, use a second terminal to run `python tests/smoke.py http://127.0.0.1:3000` if Python 3 is installed. It sends synthetic data only.

The local server checks pending reminders every 15 seconds, even with the browser closed. The hosted simulator checks them on inbox refresh. In both versions the reminder appears only in the simulated chat. No phone receives a real message.

### Where to read the code

- app/page.tsx controls the inbox, navigation and calls to the backend.
- app/view.tsx and app/tools.tsx contain chat, operator actions, analytics, replays and brand rules.
- domain/agent.ts authorizes state transitions, domain/intent.ts recognizes messages and domain/copy.ts supplies the four language modes.
- server/api.ts owns the HTTP contracts. server/store.ts coordinates durable writes and read-back. sqlite.mjs implements the database adapter. main.mjs serves only files in dist and the API.
- tests/relay.test.mjs covers the simulator. tests/evaluate.mjs is a separate offline scorer. The CI definition runs tests and the build on GitHub.

This portable project is a separate local edition. It uses Vite and Node in place of the hosted framework shell. The domain logic, React views, and API handlers are shared. server/reminders.mjs is specific to this edition. Its files contain no hosting credentials or account configuration. A local edit does not deploy to the demo.

## Simulator API

Use JSON POST. Obtain a temporary workspace key with `POST /api/demo` and `{"empty":true}`. The result has a `key` field. The app also exposes a built-in smoke test in the Simulator menu. No permanent test credentials are needed.

| Endpoint | Input | Response |
| --- | --- | --- |
| /api/eval/conversations | `{"awb":"SIM1001","tms_api_key":"<demo key>"}` | `{"conversation_id":"…","messages":[{"text":"…"}]}` |
| /api/eval/conversations/{id}/messages | `{"text":"Tomorrow evening"}`, then `{"text":"Yes, confirm"}` | `{"messages":[{"text":"…"}]}` |
| /api/inbox | `{}`, Authorization Bearer with demo key | Workspace cases, events and policies |
| /api/replay | `{"scenario":"lost"}`, same authorization | Isolated test, case and stored receipt count |

SIM1001 through SIM1018 resolve against the synthetic directory. Opaque conversation IDs act as capabilities. Reopening a shipment returns the existing ID. Real sandbox keys are rejected and never forwarded. GET /api/health reports the mode. Inputs are limited to 500 characters per message.

## Evidence and limits

Read [discovery](docs/discovery.md), [architecture](ARCHITECTURE.md), [evaluation and feature status](docs/evaluation.md), [AI usage](docs/ai-usage.md), and [walkthrough notes](docs/walkthrough.md). No official pilot accuracy, savings, uptime guarantee or production readiness is claimed. The agent is a small nearest-neighbour intent classifier with hand-authored extraction and language templates. It will miss some paraphrases. Review failures with human operators before live use.

The Inter typeface is shipped under the license included in public/inter-LICENSE.txt.
