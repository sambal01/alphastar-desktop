# Patient record account linking

Patient Records use the registered mobile patient's Firebase UID, not a generated `PAT-...` display number. Names, email addresses, phone numbers, and display numbers must never be guessed into a UID.

## Local save contract

`PATCH /api/staff/patients/:userId` requires the verified desktop staff session and a currently active saved administrator account. The target must already be a registered patient in Firebase Auth and in the canonical `users` collection. It does not create, enable, disable, or migrate an Auth account.

Allowed fields are `fullName`, `birthDate`, `gender`, `phone`, and `address`. Names/contact/address are bounded plain text, birth dates must be valid and not in the future in Manila, and sex uses the displayed choices. Email, UID, role, patient number, password, PIN, authenticator, SMPE answers, and vital signs are not writable by this route. A successful response is `{ ok: true, profile }` after an atomic profile/audit commit. The audit contains field names, not contact values or medical answers.

Responses are non-cacheable: 400 invalid input/reference, 401 missing session, 403 non-admin/inactive actor, 404 unregistered/non-patient target, 409 concurrent update conflict, and 503 unavailable storage/verification. Errors must preserve the form and never report a cloud save as successful.

Add Patient requires explicitly selecting an existing registered patient. A legacy local-only record requires an explicit same-patient confirmation before linking. The original local record is retained in the same account's local link archive. Local-only drafts are labeled and preserved across refresh; they never become mobile accounts and must not block unrelated clinic saves.

If the person has no patient account, have them register in Alphastar Mobile first, then select that account. Do not create a fake UID or attach a record merely because a name matches. Changes remain local until the desktop app/backend is restarted or deployed separately; no real account/data migration is performed by tests.

## Repair an already-registered patient's local record

1. Close and reopen the local desktop app so its bundled local backend restarts with the new route. If you run the backend in a separate terminal, stop that process with Ctrl+C and run `npm run backend:start` from `C:\capstone\alphastar-desktop`, then reopen/reload the desktop app. Do not uninstall the app, clear browser/app data, or delete the patient record.
2. Sign in as Admin, open Medical Records > Patient Records, and click View on the local-only record. Its linking form explains that it is currently saved only on this computer.
3. In Registered patient account, explicitly choose the correct existing mobile account. Confirm the email shown belongs to that patient; identical names do not identify an account safely.
4. Review the contact fields, tick the same-patient confirmation, and save. Failed saves keep the form and record intact. A confirmed successful save links the directory entry and retains the original local record/history in `patientLinkArchive` within that administrator's existing account-scoped local cache. It does not automatically upload old local clinical history as a patient-submitted SMPE form.
5. Reopen the record after the automatic refresh and check the saved details. If the registered account is missing from the selector, reconnect and reload the directory; do not choose a different person or type a made-up UID.

The local desktop configuration was checked to use localhost; no hosted deployment was performed. An already running backend must be restarted before this endpoint exists. Live registration, profile changes, and account linking still require the administrator's explicit selection/save; no live `haha` record was changed automatically.

## Verification

- 210 backend tests passed, including real localhost HTTP calls from the actual desktop Firebase service into the new route with synthetic Auth/RTDB stand-ins. Cases cover explicit UID routing, missing/non-patient targets, inactive or stale-role administrators, field injection, storage failure, conflicts, sanitized errors, and wrong-account success responses.
- 335 desktop synchronization/UI unit tests passed. Additional focused reruns verified local-draft preservation, original-record archiving, duplicate-submit prevention, account-switch isolation, and failed-save retry behavior.
- `npm run verify` passed, including syntax checks for the new route.
- The hidden real-Electron patient-link test passed with all external requests blocked. It exercised View, explicit selection, required confirmation, failure, retry, successful linking, untouched same-name accounts, local-history backup, and final label layout. The existing Medical Records/SMPE navigation and responsive light/dark regression test also passed.
- One pre-existing PIN-capability assertion was adjusted to accept the backend's already present account-verification capability; no PIN behavior or health capability was changed by this repair.

Postman CLI was unavailable, so the existing offline fixtures and a real localhost HTTP server were used instead of creating a Postman workspace or installing global tooling. These are local/synthetic results, not Firebase emulator or live-account proof. No Render, GitHub, Firebase rules, authentication settings, keys, roles, passwords, PINs, or real patient records were changed during verification.
