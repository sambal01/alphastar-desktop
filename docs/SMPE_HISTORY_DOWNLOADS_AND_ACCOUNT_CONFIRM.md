# Desktop SMPE date filters and staged account changes

## SMPE directories

- SMPE Approval and SMPE History now have a compact calendar field on the right of their search input. They keep separate filters and use Asia/Manila calendar days.
- Approval filters submission dates. History filters completed-review dates; legacy completed versions without a review timestamp fall back to their submission date. Blank calendars show all loaded versions. Search and alphabetical ordering still apply.
- History has top-right Export to Excel and Export to PDF actions using the same borderless controls as System Logs. They export the currently filtered history directory, not every patient's full medical form.
- Both files contain patient name/ID, SMPE record ID, revision, submission date, completed-review date, reviewer and status. They exclude medical answers, contact data, PINs, passwords and other hidden record fields. Approved individual-form PDF download remains unchanged.
- Excel is a genuine `.xlsx` with typed dates/revisions, frozen identifying columns/headers and table filters. User text is stored as literal text, not executable formulas. PDF uses the existing clinic brand, landscape A4, repeated headings and page numbers.
- Invalid/empty/oversized requests are rejected. Cancel writes no file, double-clicks cannot open duplicate dialogs, exports require the trusted top-level desktop renderer, and PDF rendering is sandboxed/offline. The 10,000-row limit asks users to narrow filters rather than truncating records.

## Edit Clinic Account

- Confirm checks the password requirements and matching password/PIN fields without saving credentials. Edit Clinic Account and Update Profile show the same green checkmark, **Verified** state, and "Requirements verified. Click Save Changes to apply." message. The accessible label explicitly says the change is not saved yet.
- Editing any field in that credential section clears only its confirmation. Checks are kept in that form's memory and bound to the signed-in administrator and selected account. They are not stored in form drafts.
- Save Changes applies confirmed PIN/password and personal edits. The backend still verifies administrator PIN authorization; a local requirements check does not claim that the current PIN was server-verified.
- Enter in an Edit Clinic Account security field now verifies that section, matching Update Profile, instead of implicitly saving it. Only submission through the Save Changes footer can commit the account edit. Add Account keeps its separate creation/OTP flow.
- Unchanged forms cannot save. Missing/stale confirmations stop the entire save before any update. Controls, including Cancel, lock during Save to prevent double submissions.
- Cancel or navigating away without Save does not apply checked security changes. Failed writes keep remaining inputs for retry. Since the existing password/PIN endpoints are separate, a partial failure explicitly identifies the successfully saved part and does not repeat it on retry.
- Account/selection/session guards prevent late responses from changing another account's form. No account roles or backend authentication rules changed.

To use it: fill the Change Password or Account PIN fields, click that section's Confirm button, check for the green Verified state, then click Save Changes. Cancel and confirm discarding the form to leave the existing account unchanged. Editing a verified security field requires confirming that section again.

The follow-up checks passed all 368 desktop synchronization/unit tests and a full-app offline Electron test for Verified feedback, Enter/implicit-submit protection, invalidation, Cancel, and save-only writes. The full Update Profile regression also passed for Admin and Staff. Tests use synthetic accounts and block external requests; no live password or PIN was changed.

## Verification and activation

- All 352 desktop synchronization/unit tests passed, including 17 new date/export/staged-save tests.
- Existing account-access Electron checks passed for staged Confirm/Save, duplicate prevention, errors, stale target/session handling and responsive light/dark layouts.
- New actual-app Electron checks passed for date selection, independent filters, correct download payloads, cancellation and borderless control layout at 1280, 860 and 390 pixels. All external requests were blocked and all patients were synthetic.
- The runtime produced an actual XLSX and a 55-row PDF. Artifact Tool imported, inspected and rendered the workbook with correct typed cells and no formula errors. The PDF was reopened, checked for all rows/repeated headings and rendered for visual inspection across four landscape pages.
- `npm run verify` and a separate syntax check of `smpe-history-export.js` passed. Existing SMPE review/vital-editor/native-PDF regression checks passed.

Restart Alphastar Desktop to load the new native download bridge. Source changes are local: no installer/APK build, GitHub push, Render deployment, Firebase publication, live account edit or real patient-data export was performed.
