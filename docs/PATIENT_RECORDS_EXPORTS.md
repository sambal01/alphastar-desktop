# Patient Records exports

Under Medical Records > Patient Records, Admin and Staff can select **Export to Excel** or **Export to PDF**. The exports use the current search and the same alphabetical order as the visible directory, including all matching loaded rows rather than only the currently scrolled rows.

- Fields: Patient ID, Full Name, Age, Sex, Contact and Email Address.
- Not included: login identifiers, passwords, PINs, OTPs, hidden profile fields, addresses, SMPE answers, diagnoses or laboratory results.
- Excel is a real `.xlsx` workbook. Patient IDs and contact numbers remain text, preserving leading zeros. Plain numeric ages are numeric cells; missing ages remain blank and unknown text stays text. Headers are frozen and filterable.
- PDF is an A4 landscape directory with repeated column headers, clinic branding and confidential page footers. It is generated locally without network access or executable page scripts.
- Only a confirmed native Save dialog writes a file. Cancel creates no file. Validation, filesystem failures and canceled dialogs do not produce a success message. Empty matches disable both export buttons.
- Concurrent clicks cannot open duplicate exports. Signed-out, wrong-role, wrong-page or wrong-subview requests are rejected. A changed session/account suppresses stale completion messages.
- Exports contain personal directory information. Save them only to an appropriate clinic-controlled destination. They do not modify source patient records, enable account-management permissions or send information to an external service.

Restart Desktop from the updated source to load the new native export bridge. Installed copies need a separately rebuilt installer; this task does not publish one.

Verification uses synthetic patients and blocks external requests:

```powershell
node --test test/patient-records-export.test.js test/patient-records-export-page.test.js
npm run verify:patient-records-exports
npm run test:patient-records-exports-ui
```
