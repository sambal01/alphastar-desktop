# Queue History exports

Admin and Staff can use **Export to Excel** or **Export to PDF** under Queue Monitoring > Queue History. Both formats contain the same matching loaded entries, alphabetically sorted by patient name, as the visible history table. Search, Status and Service filters are included in the export metadata.

- Fields: Queue No., Patient Name, Current Service, Current Floor, Room / Department and Status. The fields reflect the displayed queue record, not a reconstructed historical location.
- Completed/done and cancelled/canceled entries are normalized to Completed or Cancelled. Ongoing entries, action buttons, hidden account/appointment identifiers, contact details, medical answers and authentication fields are not exported.
- Excel is a real `.xlsx` workbook with text queue identifiers, frozen/filterable headers, wrapped rows, repeated print headers and a confidential footer. PDF uses landscape A4 with clinic branding, repeated table headings and page numbering.
- Exports are generated locally. A confirmed Save dialog is required; Cancel writes nothing and reports no success. Empty matches disable both buttons. Invalid or oversized payloads fail instead of silently truncating records (10,000 entries maximum).
- Both controls are disabled while a save is pending. A changed account/session or logout suppresses stale completion messages. Source records and ongoing queue operations are not modified.
- Files include patient names. Choose an appropriate clinic-controlled location; the export does not upload information or change access permissions.

Restart Desktop from the updated source to load the native export bridge. Installed copies require a separately rebuilt installer.

Verification uses synthetic data and blocked external requests:

```powershell
node --test test/queue-history-export.test.js test/queue-history-export-page.test.js
npm run test:queue-history-exports-ui
```
