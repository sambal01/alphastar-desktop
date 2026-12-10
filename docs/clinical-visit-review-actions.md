# Clinical visit review actions

Updated locally on November 19, 2026 (Asia/Manila).

- Record Vital Signs and Select Services share the same responsive 720px maximum width, boxed styling and outer-scroll behavior on small windows.
- Back on Record Vital Signs returns to Select Services. The selected services, entered measurements, original form-source reference and visit identity are retained. Continuing does not create a record; Save creates or updates the same visit. Back also retains unsaved-change protection and handles a failed initial update without creating a duplicate visit.
- In progress visits show Save Draft and Finish & Request Review. They do not show Complete & Send to Patient, even to an authorized reviewer.
- Awaiting clinical review replaces Finish & Request Review with Complete & Send to Patient for a doctor or designated clinical reviewer. Clinic-only patients retain Complete Record because no mobile account is linked. Other staff can save a draft but cannot release the visit.
- Save Draft returns the visit to In progress and restores Finish & Request Review. A failed completion upload also updates the displayed status/actions to the last server-confirmed stage while keeping entered fields and pending files available for retry.
- Completed records remain read-only. Existing server-side reviewer permissions, patient ownership, private result-file storage, and the patient's original medical form are unchanged. This UI change does not configure Firebase Storage or enable billing.

Verification uses only synthetic patients and files, with external network blocked:

1. `node --test src/js/tests/clinical-workspace.test.cjs src/js/tests/clinical-records.test.cjs src/js/tests/clinical-backend-version.test.cjs` — 15 passed.
2. `node --test backend/test/clinical-records.test.js backend/test/clinical-services-files.test.js` — 31 passed.
3. `node test/run-clinical-records-electron.cjs` — 41 workflow checks and 24 responsive light/dark layouts passed, including matching dialog widths at 1280px, 860px and 390px.

Screenshots are generated under `out/clinical-records-qa`. This is a local source update, not a published Desktop installer or APK release.

November 19 UI follow-up: Select Services now has a local checklist icon, the service dialog's next action reads Continue, and Record Vital Signs uses the shared local Back arrow requested in the subsequent update. Existing selections, back/continue behavior, saving and review permissions are unchanged. The offline clinical workflow passed 43 business-rule checks and 24 responsive layouts. Action-icon QA passed 45 checks, 42 list/patient-action layouts (including Select Services), and 12 form-action layouts.

The Record Vital Signs button now reads Save instead of Save Record, and its helper text uses the same label. Only this initial-step label changed; the button still submits the draft action and later Visit Record controls retain Save Draft. Verification passed all 10 clinical workspace unit tests and 44 offline clinical workflow checks plus 24 responsive layouts. No installer was published.
