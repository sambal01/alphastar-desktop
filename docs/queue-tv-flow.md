# Ongoing Queue and TV flow

The public TV has two equal panels on the left: Called and Patients Waiting. Tickets run downward in one column per panel. The right panel displays the existing Alphastar Offer 1, 2 and 3 posters. There is no Now Serving panel. Tickets show only the queue number, actual floor and room. Patient names, booked services, providers and medical information are never included in queue markup. Missing floor/room details direct the patient to reception rather than exposing a department/service fallback.

## Display limits and flow

1. A newly added waiting entry appears in Patients Waiting in saved arrival/order sequence.
2. After the server accepts the staff's Call Patient action, that ticket leaves Waiting and appears in Called.
3. Each panel shows at most 15 tickets per page, with fewer entries when needed to fit the available height and keep text readable. Overflow rotates every 10 seconds and does not reject, delete or complete queue entries.
4. A called announcement expires after 60 seconds, measured from its saved call time when available. Existing records without a dedicated call timestamp use their saved update time on first observation; timestamp-free legacy records start on first observation. Polling, rerenders, proceeding to a floor, changing a wait estimate or reopening the TV do not restart the same announcement. A new call after waiting/service transfer starts a new announcement.
5. Expiry removes the ticket from the TV only. It never changes queue status, releases a floor/room reservation, completes a visit or moves a record into History. An expired called ticket does not return to Waiting.
6. After calling, the only progress action in Manage is Complete Queue. Confirming it saves the queue as completed and removes it from Ongoing, making it available in Queue History. Existing legacy in-service/proceeding entries use the same Complete Queue action. There is no Start Service or Proceed to Floor button. Existing staff cancellation/history behavior is unchanged.

The call-display cache is tab-local and scoped to the signed-in staff account. It stores only entry/service identifiers and timestamps, not names, contact details or services. When storage is blocked, the timer still operates in memory. A reload retains the cached expiry. No new API, scheduler, database writes or server deployment is needed for this TV-only timeout.

For linked service plans, Complete Queue explicitly confirms completion of the whole queue, including remaining services. The existing authenticated queue PATCH receives `status: "done"`, `completeQueue: true` and the current `appointmentServiceId`. The matching backend completes all remaining steps and the linked appointment in one transaction, without inventing service start times or transferring the patient to another floor. The request is staff/admin-only, checks the current service ID and rejects completion before calling. Concurrent retries retain one ticket and one completion notice. Existing older per-service clients retain their previous behavior unless they explicitly send `completeQueue: true`.

The matching backend update must be deployed before live linked-service queues can use this new one-step completion. An old server response that transfers to another service is not shown as a successful Complete Queue. Ordinary unlinked queues already accept the existing saved `done` status. These changes have been tested locally, not published.

## Presentation and security

The two panels and ticket cards have matching sizes and outline-only styling. New or moved tickets fade in smoothly from the left, including their number badge and destination. Existing tickets retain their elements during polling and workspace redraws, so their animations do not restart. Reduced-motion disables the entry effects. The bottom instruction is restored: "Wait for your number to be called. Proceed to the floor and room shown." There is no manual scrolling. The Manila date remains centered below the clock. After three seconds without input, X fades out and the existing circular transparent Alphastar icon fades in. Movement/keyboard input reveals X again. Existing staff PIN/idle protection remains intact.

The three offer images are bundled under `src/assets/offers` and work offline. Posters rotate in order every 10 seconds with a 650 ms crossfade and subtle horizontal movement, without cropping their contents. All three share one borderless 4:5 portrait frame with rounded corners and balanced inner spacing, without jumping between offers. On desktop/TV screens, the frame sits toward the queue panels with a 10 px gap between their containers. Queue refreshes do not restart the carousel or replace its elements. Reduced-motion retains rotation but disables transitions. Queue panels and the right-side poster area remain aligned and equal-height on desktop/TV screens. At widths of 900 px or less, the poster moves below the queue panels and stays horizontally centered to preserve readable ticket sizes without scrolling.

Patients are directed to their saved floor and room; they are not assumed to visit 1st, 2nd and 3rd Floor in order. Calling/destination reservations are unchanged. Home-service appointments remain outside the clinic queue.

## Verification

Offline tests use synthetic records and block live network access. Coverage includes 15-ticket display limits, overflow paging, immediate Waiting-to-Called movement, the exact 60-second boundary, no expiry writes or automatic completion, Ongoing/History separation, repeated refreshes, account-scoped expiry persistence, privacy, eight viewport/theme layouts, left-aligned vertical lists, matching panel/card sizes, native left-fade animations, stable elements across redraws, bundled poster loading, exact 10-second offer rotation, smooth crossfades, reduced motion, no scrolling and native X/PIN/idle behavior. Reload/restart the local desktop app to use these changes.
