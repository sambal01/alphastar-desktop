# Patient Records and clinical visits

Patient Records opens a responsive patient header, a Select Services action, and three consistently sized sections: Patient Information, Medical Form, and Medical Record History. Personal/contact details wrap within their cards. Saved form cards and visit history use the available page width without a second nested page scrollbar.

The medical form viewer omits the standalone form-notes disclosure and completed-review card. Long answers and assessment notes remain available on demand through the form's **See details** links; saved answers, review metadata and PDF exports are unchanged. Pending forms retain their approval controls. Patient History uses five wrapping columns (Patient, Form Record, Submitted, Completed Review, Status), without an Actions column or per-row View & Export button. The top-level filtered PDF and Excel exports remain available.

The patient header places the saved patient ID immediately below the name. The account Active badge and Select Services icon are hidden here; account status and permissions are not changed. The directory return button is labeled Back. Medical Form cards use the full Student Medical & Physical Examination or Medical & Physical Examination title and a View Form action, without acronym badges. The form viewer's Back action returns to the same patient's Medical Form tab and preserves the directory search and archive month. Forms opened from approval/history still return to their original directory, and active edits/saves continue to block leaving. Removed or mismatched patient selections fall back to the directory rather than opening a different patient's information.

The Medical Form tab uses the full available content width. Each saved form has its own bordered card in a responsive grid: second and fourth forms fill the right-hand column on typical desktop widths instead of all forms stacking within a narrow left card. Narrow windows stack the same records in one column. Full examination names, references, status, submitted/reviewed dates and each View Form action remain available; this layout does not delete or replace historical records.

Select Services opens a boxed, multi-select service list. Choose one or more active clinic services and Continue to Vital Signs. This is a local preview; Save Record creates the visit and keeps it In progress. Closing an untouched preview creates no visit. Services are named by the backend, never by caller-supplied labels.

## Desktop form authoring

The Medical Form tab shows **Add Form** for an empty patient and **Add New Form** when an active form exists, aligned at the top right. Admin and Staff choose Student (SMAPE) or Non-student (MAPE). Saving creates a separate clinic-entered, reviewed form; it never overwrites a prior form or creates a mobile account. Mobile patients must already be admitted to Patient Records. Desktop-only patients use their saved `clinicRecordId`, never a guessed account/name/email match.

The viewer has **Edit Form** instead of the Previous Forms toolbar button; the inline Edit Vital Signs action is removed. The full editor covers patient and guardian/emergency details, medical history and explanations, all vital signs/assessment remarks, and a square patient photo. Existing PDF geometry is unchanged and uses the saved photo. Saving uses a current-version check and retains the full pre-change snapshot. Old snapshots remain read-only and accessible from the patient's form cards. Pending mobile forms still require normal approval; editing does not approve them. PDF export is hidden during editing.

**Delete Form** requires confirmation and soft-deletes only the selected form. Audits, historical snapshots, the patient profile/admission month, and clinical visits are retained. No live deletion is performed by implementing or testing this feature. Errors retain the in-memory draft; creation retries reuse the same random form reference; late responses from another session cannot update the current account.

Add Patient now uses the **Patient Information** heading without a mobile-account selector or linking helper text. New saves are clinic-only; existing mobile edits retain the saved UID. The immediate save response carries `clinicRegisteredAt`, fixing the disappearing-new-patient issue in the current-month list. A successful new save clears old search/archive filters. The first approval date is also retained when the last mobile form is removed, so form deletion does not delete the Patient Records entry.

## Saved measurements

In Patient Records, both the form cards and the form viewer use uppercase examination titles: STUDENT MEDICAL & PHYSICAL EXAMINATION and MEDICAL & PHYSICAL EXAMINATION. Other workspaces and the original PDF templates retain their existing title formatting.

The backend, not the browser, selects the same patient's latest dated, approved/reviewed/completed form version. It copies only valid saved height, weight, blood pressure, pulse, respiratory rate, and temperature into a newly created draft visit. Pending or rejected versions, deleted forms, other patients, and future/undated measurements are not used. Earlier approved snapshots remain eligible when the current submission is pending.

The source form reference, revision, and recorded date are stored on the visit. The editor identifies these as **previous form measurements** and asks clinic personnel to verify or update them for the current visit. Missing, cleared, or invalid values stay blank; they are never filled from a different form. Corrections to a form do not retroactively overwrite an existing visit, and repeated create requests return the original saved visit.

Copying is explicitly one-way: MAPE/SMAPE → a new Clinical Visit. The source also records the examination type so the visit identifies the full originating form name. Non-examination records are excluded. Editing, saving, or sending the clinical visit never writes back to the original form or its review/revision history.

## Optional clinical notes

Presenting concern, Findings / results, Clinical assessment, Treatment / instructions, and Follow-up instructions are all optional. Empty notes can be saved as a draft or sent for review. Field limits, measurement validation, role permissions, revision conflicts, private drafts, designated-reviewer release, and read-only released records remain enforced.

## Service-specific records and mobile delivery

Clinical notes remain available for consultations, Pap Smear, circumcision, vaccinations, and School/Buntis/Employment packages. Known lab and imaging services (Complete Laboratory, Digital X-Ray, ECG, 2D Echo, Drug Test, Ultrasound with Transvaginal, Blood Chemistry Promo Package) instead open a six-field Vital Signs Record. Unknown/custom services retain notes by default. The server freezes the mode on creation and rejects hidden note submissions for a new vitals-only record. Existing legacy clinical notes are retained, regardless of the service's new default.

After Save Record, Continue Record opens service add/remove choices, optional notes, service-linked PDF/JPEG/PNG results and vital signs. Save Changes keeps work In progress. Submit for Review remains private. Only a doctor or designated clinical reviewer can Send to Patient on a saved review revision. A wholly empty record cannot be sent, but a reviewed result-file-only visit is allowed. Released visits are immutable, and patient Medical Records cards show service names, date/time, read-only details, image viewing and PDF downloads.

Remove a service's linked files before removing that service. Delete Record confirms and soft-deletes only an unreleased visit, retaining audit snapshots. No implementation/test action deletes live records. Upload failures keep selected files and form values; stable file IDs prevent duplicate retry uploads. The source medical form remains unchanged, and first-save provenance checks detect a changed source form.

New file bytes default to private Firestore manifests/chunks in atomic create-only transactions; RTDB holds metadata only. Existing Storage files retain their original backend and generation-protected path. The authenticated API validates the exact visit/file and patient ownership before serving a released file. Deploy both matching backends and private Firestore Rules to activate the upload fix; a bucket or Mobile APK update is not required for the new default. See private-clinical-result-storage.md for quotas, permissions, verification and deployment steps. No billing or public-file access was enabled.

## Verification and deployment

```powershell
node --test backend/test/clinical-records.test.js src/js/tests/clinical-records.test.cjs src/js/tests/medical-records-navigation.test.cjs test/patient-record-form-navigation.test.js test/patient-records-export-page.test.js
node test/run-clinical-records-electron.cjs
npm run verify
```

The native UI test uses real backend business rules through isolated synthetic IPC, with external requests blocked. It covers multi-service selection, copied vital signs, save/add/remove, file previews, failed-save/upload retries, private review, designated release and 24 responsive dialog layouts. Mobile's separate preview covers 50 list/detail/file/image layouts at 316–768px and 100%/150% text. No live clinic writes, deployment or APK publication are part of verification.

Matching local backend changes are included in both the Desktop backend checkout and AlphaStar Mobile backend. They must be deployed with the desktop changes for hosted visit prefilling and optional-note review to work. This implementation does not resume the suspended Render service, publish an installer/APK, change stored patient forms, or create live clinical visits.

Returning-patient update: Add New Form skips the type chooser and collects only new vital signs; it copies the existing form's patient details, medical history and photo into a separate saved form. Patients with no form still choose Student or Non-student and complete the full form. Avatars use the first and last name initials (Fredilito E. Sambal → FS). Clinical visits copy approved form measurements one-way. Untouched empty drafts can now prefill when opened; saved/partly completed visits keep their values and offer Use saved form vital signs to fill blanks explicitly. No released result or original form is overwritten.
