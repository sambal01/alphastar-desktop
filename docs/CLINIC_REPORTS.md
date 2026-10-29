# Daily, weekly and monthly clinic reports

Sign in as Admin or Staff and choose **Generate Reports** in the workspace. It follows Medicine Inventory. System Logs remains the last Admin item and is not available to Staff. Generate Reports replaces the Staff Patient Accounts sidebar entry; Admin retains Patient Accounts under Account Access.

1. Choose Daily Report, Weekly Report or Monthly Report.
2. Pick a date or month. Weeks run Monday through Sunday. All report dates use Asia/Manila.
3. Select Generate Report. It refreshes the clinic data before producing a snapshot. A failed refresh displays an error; it does not invent fresh zero totals.
4. Review the four summaries and Daily Activity table. Changing the selection requires generating that new report before exporting.
5. Choose Export to Excel or Export to PDF and select a destination in the native Save dialog. Cancel creates no file. Exports contain aggregate counts only, without patient identities, contact details, medical answers or security credentials.

## Definitions and limits

- Appointments are grouped by their scheduled appointment date, with their current saved status. Explicit business dates are retained; timestamp-based dates are converted to Asia/Manila.
- Queue tickets are grouped by check-in date, falling back to ticket creation date, with their current status. A ticket is counted once, not once per service or floor.
- SMPE submissions count unique form versions by submission date. Completed reviews use their actual review date. An approved legacy form without a valid review date is not assigned a made-up approval day. Saved revision/review snapshots are consolidated by version.
- Inventory activity counts stock transactions during the period. Quantities in unlike units are not added together. Item, low-stock and out-of-stock counts describe the inventory at generation time, not a reconstructed historical closing balance. Unknown stock is listed separately.
- Deleted records are excluded. Duplicate stable IDs use the latest record. Missing IDs and invalid/ambiguous dates are disclosed under Data notes and excluded from applicable totals. A date-time without a timezone is not guessed using the computer's timezone.
- Reports reflect records available to the desktop at generation time, including currently loaded legacy appointment data. They do not reconstruct deleted history, historical status changes or past inventory balances. Snapshot time and source-read time are included in the files.

The Excel workbook has Summary and Daily Activity worksheets, typed counts/dates, frozen headers, filters, print headings and recalculating daily total formulas. The PDF includes the same definitions, aggregate summaries, calendar-day activity and numbered pages.

Reports are available to authorized Admin and Staff accounts and remain session-bound. Both roles can choose the period/date, generate aggregate snapshots and export PDF/Excel files. Other roles cannot view, generate or export reports; a session/account change invalidates the previous snapshot. System Logs, account controls, booking-slot configuration and medicine settings remain Admin-only. This uses existing authorized clinic-data reads and introduces no backend writes, automatic emails, scheduled exports, cloud services, database-rule changes or patient migrations.

## Activation and verification

Restart the desktop app from the updated project to load the new scripts and native export bridge. Installed copies require a separately rebuilt installer; this change does not publish or install one automatically.

```powershell
npm run verify
npm run verify:reports
npm run test:sync
npm run test:reports-ui
```

The offline checks use synthetic records and block external requests. They cover Manila midnight boundaries, calendar-month/leap-year and week boundaries, all source domains, duplicate/revision handling, missing-data notes, totals reconciliation, role/session isolation, error/cancel behavior, responsive layouts and actual PDF/XLSX output. Real patient data is not used by these tests.
