# Home-service schedule flow

## Edit Appointment Schedule — Admin

Select a service and date, close or reopen its fixed booking windows, then save. The windows remain 7–9 AM, 9–11 AM and 1–3 PM, in Asia/Manila, with one patient per window and three patients per day across all home services.

All services is a read-only overview. Select a service name to edit that service's windows. View appointments opens Home Service Appointments filtered to the chosen service and date; its History tab retains these filters.

Changing availability does not move, cancel, approve or delete an existing patient appointment. A reserved window stays reserved even if closed to new requests. Capacity and time-window definitions cannot be edited here.

The calendar month, selected date and loaded windows stay aligned. Re-selecting the current date does not reload it. Same-month selections reuse the calendar while refreshing that day's authoritative slot data. Live appointment events refresh availability, with a 30-second fallback while the editor is visible. Refreshes do not overwrite unsaved changes; failed saves retain the draft and allow retry.

## Home Service Appointments — Admin/Staff

- A patient submits an available window; the request is Pending and reserves its slot.
- Manage allows authorized staff to Approve, choose a different available time for a pending request, or Cancel.
- Approval is displayed as Approved (the backend may store scheduled).
- On the scheduled day, On the Way records departure and notifies the patient. Contact and Send Appointment Update remain available for coordination.
- Complete Appointment moves the record to Home Service History. Cancellation also goes to history and releases the reservation. Completed home visits still count toward that day's three-patient workload.

Individual reschedules use live home-service availability, excluding only that appointment's own reservation. The backend rechecks conflicts in its transaction; the desktop also sends the saved appointment version so another staff member's newer update cannot be overwritten.

No clinic floor, room or queue ticket is required for home services.

## Existing reschedule policy awaiting confirmation

The existing backend automatically approves a patient-requested reschedule after 15 minutes if its requested time remains bookable. This behavior was not changed by the editor fixes. Waiting exclusively for staff approval would be a separate policy change.

## Verification

Local tests cover matching dates/month ends, shared limits, read-only All services, live refresh and draft preservation, save confirmation/version checks, stale reschedule conflicts, Manila Today/Tomorrow filters, and responsive light/dark layouts. No production appointments or booking settings were changed.
