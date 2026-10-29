# Appointment History exports

Restart Alphastar Desktop after loading this source update so its native export bridge is available.

1. Open **Appointments > Appointment History**.
2. Optionally filter by search, appointment date/range, status or home-service offer.
3. Select **Export to Excel** or **Export to PDF** at the top right.
4. Choose where to save the file. Cancel leaves the history unchanged.

The actions use the same borderless styling as System Logs. Admin and Staff can export the currently loaded, filtered history in its displayed alphabetical order. Ongoing appointments and service slot management do not show these actions.

Files include patient name/ID, appointment ID, home-service offer, appointment date, time slot and status. They do not include contact details, home addresses, clinical notes or medical answers. Treat exported files as confidential patient information.

Excel exports are real `.xlsx` workbooks with text identifiers, sortable dates, frozen headers, filters and print settings. PDFs use a branded landscape A4 table with repeated column headings and numbered pages. Both record the export time and selected filters. Dates/times follow the clinic's Asia/Manila schedule. Exports are limited to 10,000 rows per file; narrow the filters for larger lists. These exports do not fetch additional history beyond the list currently loaded by the app.

Verification uses synthetic data only:

```powershell
npm run verify
npm run test:sync
npm run test:appointment-history-exports-ui
```
