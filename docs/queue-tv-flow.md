# Ongoing Queue and TV flow

The TV has separate 1st, 2nd and 3rd Floor panels. Each shows the current room, queue number and service under Now Serving, Called and Patients Waiting. Other saved floors and unassigned destinations are shown separately, never guessed. Missing destinations direct patients to reception.

## Staff workflow

1. Add/check in the clinic patient with their actual service, floor and room.
2. In Manage, choose Call Patient when that destination is ready. The TV says Please proceed. Calling reserves that floor and room, including while the patient is proceeding to the floor.
3. Start Service when the patient arrives. Other rooms and floors can operate at the same time.
4. Complete the service. If the visit already has an ordered service plan, Complete & Send to Next Service moves the same ticket to its saved next service/floor/room and the back of that destination's waiting line. Otherwise Complete Visit ends the visit.

Patients do not automatically visit every floor or necessarily travel 1st → 2nd → 3rd. The saved service plan determines the route. No floor assignments were changed by this UI update. Home-service appointments remain outside the clinic queue.

## Automatic behavior

- Existing authenticated live synchronization refreshes the queue and TV after saved staff actions, without manually reopening TV Display.
- Next in line is calculated per available floor-and-room destination using the saved arrival time/order. It is not a call to proceed.
- A called or serving patient holds that destination. Conflicting simultaneous staff calls are rejected transactionally. Completion, transfer, cancellation or removal releases the old destination.
- Long serving/called/waiting lists rotate through pages every 10 seconds. Counters show the full totals and current page; rotation does not change records or call anyone.
- Staff must still call, start and complete services. No timer declares a patient present or a clinical service complete.

## Verification

Offline Electron checks cover three floor panels, all tickets across rotating pages, live status movement, next-floor transfer, seven viewport/theme layouts and TV exit/PIN protection. Backend tests cover independent destinations, conflicting simultaneous calls, release and an explicitly configured three-floor visit with one ticket.

These are local changes and tests. The running desktop app must reload/restart, and the matching backend changes must be deployed before the server-side call-reservation protection is live.
