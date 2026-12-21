# Discovery | Dellivery failed deliveries

**Decision for this pilot.** Recover shipments where a customer wants the parcel and can make a workable change. Make unwanted contact and wrong reschedules visible even when the overall delivery rate rises.

**Evidence boundary.** The competition brief describes 2,000 brands, about 18% first-attempt failures for COD, and ₹150–₹200 per return. The 18% is a first-attempt failure rate. We do not know the RTO rate. The pilot release, transcript and API contract were unavailable during this build. The simulator uses invented examples. Everything below about the proposed workflow is a design hypothesis until client validation.

## People and workflow

A rider records the failure. Operations staff call customers, investigate the issue, and ask transport staff to reattempt or return the parcel. A customer may be at work, need a different language, or dispute the order. Brand leads care about completed deliveries, contact costs and complaints. Supervisors need to explain why a particular shipment was moved.

In the proposed pilot, the transport management system (TMS) supplies a failure event. Chat asks one question based on the failure, collects missing details and shows the exact action. A correction cancels the old proposal. Explicit approval permits one change. A receipt mismatch sends the case to an operator. Refusal, abuse and opt-out are separate events. Only a confirmed return request can write an RTO.

## Measurement plan

Randomize eligible shipments within brand and failure reason between existing calls and assisted recovery. Keep repeat attempts in their original group. Agree the observation window before launch, follow the initial cohort to final disposition and show pending outcomes separately. Report absolute counts, percentages, uncertainty and language breakdowns.

| Measure | Cohort calculation |
| --- | --- |
| RTO rate | Returned / eligible NDR shipments after follow-up |
| Reattempt success | Delivered on next attempt / shipments with a completed next attempt |
| Contact and reply | Openings / eligible NDRs, then customers replying / contacted |
| Rescue rate | Final delivery scans / contacted NDR shipments, separate from verified requests |
| Harm | Wrong slots, duplicate writes and post-STOP contacts per 1,000 cases, plus raw counts |
| Economics | Channel, model and operator spend / verified deliveries. Estimate incremental avoided returns from the randomized difference, with a ₹150–₹200 range. |

## Pilot limits and open questions

Include four language modes, chat, operator takeover, address and PIN checks, landmarks, prepaid requests, reattempts, and returns. Exclude charging cards, issuing credits, promising refunds and making live phone calls. Freeze automation on disputed state, missing consent or an unexpected carrier revision. Review every incorrect mutation and stop the affected action if a duplicate or post-opt-out contact occurs.

Confirm permissible contact hours and reminder delay, authority for returns and prepaid conversion, approved slots, cross-PIN restrictions, customer-level opt-out scope, history retention, quota scope, final scan availability and carrier idempotency guarantees. Simulator rules, time windows and coverage are examples only.
