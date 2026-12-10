# Generate Reports

Available to authorized desktop administrators and clinic staff. Choose Daily, Weekly (Monday through Sunday), or Monthly, choose the date/month, and click Generate Report. A successful current-data read is required; a failed refresh is reported instead of presenting cached data as fresh. Export to PDF becomes available after generation.

Reports now renew/check the current session and read a fresh Firebase source snapshot directly. They do not depend on the boolean result of a workspace refresh, which may defer applying data during background synchronization or while a date field is focused. Report reads do not replace workspace data or pending edits. Genuine offline, quota-pause, permission and server errors remain explicit; cached or malformed data is not relabeled as current.

## Current report contents

- Patient Records: first approval of a mobile patient's form or creation of a clinic-only patient record, matching the monthly Patient Records directory. Pending mobile accounts are not registered patient records. A returning patient is not a new registration.
- Medical Forms: SMAPE and MAPE submissions, current pending submissions, and completed reviews by review date. Saved form history remains included. Clinic corrections with an unchanged submission timestamp do not inflate submission or review counts.
- Medicine Inventory and Supply Inventory: separate additions, removals, and other stock transactions during the selected period. Transactions are counts, not mixed units of medicines or supplies.
- Current stock: separate in-stock, low-stock, out-of-stock, and unknown stock/threshold summaries for medicine and supplies. These are current snapshots, not reconstructed balances for a historical reporting month.
- Daily activity: every calendar day is shown, including days with no events; weekly/monthly totals reconcile to the summary.

Appointment and queue sections are no longer generated. No existing clinic records or history are deleted. Invalid/undated records receive completeness warnings; patient names, medical answers, photos, tokens and other raw records are excluded from the aggregate report and PDF bridge payload.

Verification uses isolated synthetic fixtures, session/role/cancellation/error tests, desktop renderer layouts, and actual offline PDF generation. It does not modify live patient or inventory data.
