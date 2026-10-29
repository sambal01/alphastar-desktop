# Home-service appointment Manage

Admin and Staff open **Manage** from Ongoing Appointments. The dialog uses the same bordered details, transparent close button, plain action buttons and in-dialog confirmations as Ongoing Queue Manage.

- Pending requests: **Approve**, Reschedule or Cancel Appointment.
- Approved requests: **Complete Appointment**, Reschedule or Cancel Appointment.
- Reschedule requests: approve the requested time or choose another available time.
- Older Checked In/In Progress records can still be completed. The home-service flow no longer introduces Check In or Start Service.
- The modal's History button is removed. Completed/cancelled records remain available in **Home Service History**.

## History detail view

**Home Service History → View** uses the same shared bordered layout as Ongoing Queue Manage: mint summary, lined detail panels, a transparent X, Contact on the left and Cancel on the right. The old nested History button and action icons are removed. Completed, cancelled, expired and legacy no-show details are read-only for both Admin and Staff, including direct links and unclassified legacy sources. History does not offer approval, rescheduling, cancellation or completion actions. Cancel/X closes only the view without changing the record.

The **History record** panel retains the saved status and recorded booking, outcome and last-update dates. Dates are explicitly Philippine time. A missing completion/cancellation/expiry timestamp or provider is shown as **Not recorded**, never inferred from the last update or a default clinic team. Current linked profile information remains labelled separately from saved appointment details. Viewing history never rewrites or invents missing patient data.

**Contact** opens inside the same Manage/View dialog, for both ongoing home-service appointments and Home Service History. Its Close button, X, Escape and inner backdrop return to the original details and restore focus to Contact. Call/Email use the available contact information shown in the appointment details; missing information never produces a contact link. Keyboard focus stays inside Contact while it is open, and background updates do not replace it. Opening or closing Contact does not update an appointment. A replaced dialog or changed staff session cannot restore old patient details.

Approval/completion/cancellation and rescheduling use the existing authenticated staff endpoints. Home-service requests never create clinic queue tickets. Saved `approved`, `confirmed` and `scheduled` statuses share the Approved display; legacy home-service check-ins also display Approved without rewriting their records just for viewing.

Confirmations remain inside the original Manage dialog. Cancel, Escape or the nested backdrop return to its details without a write. Controls are disabled during saving. Server-confirmed updates refresh the details and list; failures stay inline for retry. Fresh reads reject stale confirmations, and late replies cannot update another session or replacement dialog. These checks do not constitute a cross-client compare-and-swap transaction.

Verification:

```sh
npm run verify
node --test src/js/tests/home-service-appointments.test.cjs test/home-service-booking-http.test.js backend/test/home-service-queue.test.js
npm run test:home-appointment-manage-ui
npm run test:queue-manage-actions-ui
```

HTTP tests use local Express routes with isolated synthetic Auth/database fixtures. UI tests block external network requests and use synthetic patients; they do not edit live clinic data.
