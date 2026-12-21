# Walkthrough notes

## Open with an incident

“The customer asked for tomorrow morning, then changed to evening. They approved evening. The carrier saved the morning slot. We caught the mismatch and held the case for review. I’d contact dispatch to check whether the route can still be changed, apologise to the customer, and offer only slots operations can honour. I’d report back after verifying the corrected carrier record.”

Open Replay lab, choose Wrong slot, then Run replay. Show the matching operation reference and the mismatched values. The simulator shows the review path. It cannot actually contact dispatch or undo an external action. To investigate a real incident, preserve the masked timeline, determine how many cases share the defect, pause the affected adapter, and add a regression test before resuming.

## A twenty-minute route through the code

| Time | Demonstration |
| --- | --- |
| 0–3 min | Explain who uses the inbox and the difference between a failed first attempt and a return. |
| 3–7 min | Change the slot. Explain why only the latest signed version may be submitted. Open domain/agent.ts. |
| 7–11 min | Compare Lost response with Wrong slot. Show the conditional save, unique carrier record and read-back in server/store.ts. |
| 11–14 min | Use the inbox to demonstrate human takeover and STOP. Explain local text classification and why only a narrow confirmation can change a shipment. |
| 14–17 min | Run npm test. Show the concurrent confirmation test. Then try “Tomorrow evening”, “Not tomorrow”, “Yes”. There must be no carrier write until a new proposal is confirmed. |
| 17–20 min | Explain week-one measurement, simulator limitations and what must be integrated before submission. |

## Week one

Track all eligible failures by brand, language and reason. Report daily active cases, contact and reply rates, intervention time, policy blocks, ambiguous writes, opt-outs and complaints. Review every wrong-slot event and post-STOP contact. Follow shipments until final scan. Compare return rates and cost per incremental delivery with the randomized manual-call group. A reschedule is an intermediate result.
