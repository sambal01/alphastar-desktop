# Desktop access policy

Admin controls accounts, roles, account status, audit logs, clinic settings, service slot configuration and medicine settings. Staff handles appointments, queue operations, medical records, patient information viewing and stock movements. Both Admin and Staff can use Generate Reports to generate daily, weekly and monthly aggregate reports and export them to PDF only. Other pages retain their existing export formats. Account Access navigation is admin-only; own-profile API cannot change roles or account status.

Queue Monitoring, Queue History and TV Display remain available for in-clinic and walk-in operations. Mobile Book Appointment requests are home services, not clinic queue entries: confirming, rescheduling or starting a home-service visit must not create a queue number. Existing clinic queue records and history are preserved.

Admin and Staff can export the filtered loaded Queue History list to Excel or PDF. Only the six displayed history fields are included, with completed/cancelled statuses; no ongoing entries, hidden identifiers or medical answers are exported. A confirmed local Save dialog is required. Exports do not modify queue records or grant new operational permissions.

The Admin sidebar groups Account Management, Patient Accounts and Update Profile under Account Access. The Staff sidebar replaces Patient Accounts with Generate Reports; the separate Patient Accounts page is now Admin-only. Staff still views clinical patient information under Medical Records and can update their own profile. Time In / Time Out and Print DTR remain hidden, and saved attendance data is not deleted. System Logs and account-management controls remain Admin-only.

Medical Records > Patient Records lets both Admin and Staff export the filtered, alphabetically sorted loaded directory to Excel or PDF. Exports contain only Patient ID, Full Name, Age, Sex, Contact and Email Address, not SMPE answers, hidden profile fields or authentication details. The local Save dialog must be confirmed; cancellation writes nothing. This does not grant Staff any patient-account management permission.

Account Management includes an Admin-only + Add Account action. It opens the Staff/Doctor/Admin registration form and requires a password plus a matching saved six-digit PIN, not an emailed OTP. Staff users cannot open the creation form or use account-management APIs. Profile PIN changes require the current PIN; resetting a managed account PIN requires the signed-in administrator's PIN. PINs are hashed in a backend-only collection and never stored in profiles, logs, drafts or emails.

Backend authorization uses saved account roles, not stale admin token claims. Inactive/missing accounts cannot pass staff guards. Booking schedule writes and clinic-settings writes require Admin. Account management already requires Admin. Live audit-log subscriptions are Admin-only.

## Deployment and validation

Run npm run verify and npm --prefix backend test. Deploy firebase/database.rules.json and firebase/firestore.rules with the backend changes. The live database is NOT changed by editing these files. Firebase emulator validation and an Admin/Staff smoke test are required before production deployment.

The database rules are shared with the mobile project; keep its deployment configuration synchronized before future releases. Staff views patient information through Medical Records rather than the separate patient-account directory. Stock changes are daily-operation permissions; medicine metadata remains Admin-only. Generate Reports uses the existing authorized clinic-data reads and session-bound aggregate snapshots; this change introduces no database-rule changes or additional write permissions.
