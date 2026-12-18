# Deltex Link Cargo · Digital service review

## Service promise

Give the shipper one place to see the agreed price, the latest confirmed movement, the person responsible for the next step and any action needed from them. The current portals cover pricing and recorded milestones. Deltex still needs a way to handle exceptions and exchange evidence when the normal sequence breaks down.

This review compares the local applications and their workflows. The priorities below are product recommendations to validate with customers and the operations team.

## What to borrow from KITH

| Reference inspected | Deltex application |
| --- | --- |
| KITH portal overview, quotation detail and commercial journey | Separate requests needing a decision from booked freight. Preserve the original commercial terms through delivery. |
| KITH shipment detail, tracking dashboard and KITHCMS tracking lifecycle | Keep a single customer reference through handoffs. Distinguish planned times, actual events and delivery evidence. |
| KITH shipping calculator, warehouse directory and KITHCMS invoice shipping calculation | Show units, chargeable quantities, minimums, handling fees and exclusions before acceptance. Reconcile changes against the accepted offer. |
| KITH local delivery and support conversations | Let the consignee request delivery, resolve missing documents and contact the assigned operator from a shipment. |
| KITH staff permissions and audit log, KITHCMS permission map and audit events | Assign narrowly scoped roles. Enforce writes on the server. Record the actor, affected record, time and reason for role changes. |

Sourcing, marketplace purchases and loyalty are outside the current forwarding brief. Deltex should concentrate on predictable handoffs for commercial freight.

## Current delivery

The staff and customer dashboards group work by decision and status. The floating menu exposes permitted sections. Customers retain access to their own quote and shipment history and can claim guest requests. Staff can search by route, reference, cargo, milestone or transport reference. The audit module covers customer activation, successful portal sign-ins and sign-outs, team permissions, commercial changes, facilities and shipment events. Separate customer messages cover the quote, booking, transit, customs and warehouse paths. Tracking remains staff-entered. No live carrier position is implied.

## Recommended sequence

| Priority | Customer problem | Build next | Acceptance measure |
| --- | --- | --- | --- |
| 1 | A delay leaves the customer unsure what to do | Add a named coordinator and an exception state alongside normal milestones. Include reason, next action, responsible party, next update time and a reply thread. | Every open exception has an owner and next update time. Measure overdue updates and repeated status enquiries. |
| 1 | A business needs evidence before releasing funds or stock | Add a permission-controlled document area for commercial invoices, packing lists, waybills, customs releases and signed proof of delivery. Include version history and upload checks. | A customer can find the current document for their shipment. A different account cannot retrieve it using a copied URL. |
| 1 | Quotes can be difficult to compare | Add validity, currency, Incoterm, chargeable weight rules, minimum charges and exclusions. Require reapproval for revised terms. | Compare accepted totals to final invoices and track unexplained differences. |
| 2 | Several departments handle a single consignment | Add company workspaces with invited purchasers, approvers, finance readers and consignees. Add recovery, MFA for staff and verified invitations. | Each employee sees only their assigned company and actions. Removing access invalidates active privileges. |
| 2 | A shipment can split or move through several carriers | Model packages and legs, partial receipt, handoff codes, ETA revisions and carrier feeds. Retain the source and timestamps of each event. | The tracker reconciles piece counts, identifies missing items and labels stale carrier information. |
| 2 | Final delivery and billing sit outside the portal | Add delivery slots, consignee approval, proof of receipt, invoices, payment reconciliation and disputes. | Reconcile each invoice and close delivery with recipient evidence. |
| 3 | Returning customers repeat the same work | Add saved lanes, repeat bookings, bulk uploads and scheduled reports. Offer opt-in channel preferences. | Compare repeat booking time, completion rate and notification failures by lane. |

Before automating the two-business-hour response deadline, confirm business hours, timezone and holiday policy. Keep urgent AOG escalation separate. Pilot the workflow with a commercial customer on a lane such as Dubai to Nairobi and include one missing-document case and one partial delivery.
