# Private clinical result files

Local fix prepared November 19, 2026. No hosted backend, Firebase Rules, installer or APK was published; no live patient/file data was written, no bucket was created and billing was not enabled.

## Why form photos worked but results failed

Form ID photos use bounded image data stored with the medical form. Visit results previously always used Cloud Storage. The November 18 audit found no provisioned bucket; that independent upload path therefore returned CLINICAL_STORAGE_UNAVAILABLE after saving the visit draft. Cloud Storage now requires a Blaze plan: https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024.

## Updated behavior

- New PDF/JPEG/PNG results default to the existing Firestore database. CLINICAL_FILE_STORAGE=firestore is optional because it is the built-in default. A read-only diagnostic confirmed that the existing database is reachable; it did not read patient rows or upload a production file.
- Private clinicalResultBlobs documents contain a fingerprint, hash, MIME, size and chunk count. Bytes use clinicalResultChunks subdocuments of at most 256 KiB. One atomic create-only transaction writes the manifest and chunks; identical retries do not overwrite or duplicate them. A 2 MiB file uses nine document writes. No new query indexes or database are needed.
- These bounded chunks respect Firestore's 1 MiB document limit. Firestore is quota-limited, not unlimited file hosting: monitor storage, document operations and transfer. See https://firebase.google.com/docs/firestore/quotas. No billing setting is changed by this code.
- Existing limits remain: 2 MiB per file, eight files and 8 MiB per visit, supported basic signatures, safe filenames and 12-megapixel image limit. This is not malware scanning or clinical validation.
- RTDB keeps only internal attachment metadata and a server-selected storageBackend pointer; normal visit/revision/audit payloads never carry file bytes. Patient projections omit storage paths, backend pointers, fingerprints, hashes and uploader IDs.
- Every read still goes through the authenticated clinical API. Active-account/MFA, exact patient ownership, attachment membership and released-visit checks occur before bytes are read. Doctors/designated reviewers retain the existing completion authority. Patients cannot edit results or read another patient's file.
- Client Firestore access to both new collections is explicitly denied in both rules copies. The read-only live Rules plan confirmed the previous Rules already contain the same default-deny catch-all; only the new explanatory deny block differs. No permissions were relaxed or published.
- New uploads are immutable and hash-checked when read. Missing/corrupt chunks, quota exhaustion or denied/unavailable access fail closed. Failed uploads preserve the draft. Metadata commit rechecks permissions and revision after upload. An unreferenced private upload may remain after a racing permission/revision change; retain it pending a reference/retention audit, not an automatic broad cleanup.
- Legacy files without a storageBackend marker still read from their original private Storage object. Explicit CLINICAL_FILE_STORAGE=storage allows new Storage uploads only when a private bucket and its permissions/billing are already configured; FIREBASE_STORAGE_BUCKET remains the bucket override. Changing configuration does not redirect existing file pointers. This fix cannot recover an inaccessible legacy bucket without operator action.

## Activate the fix

1. Deploy the updated Mobile backend to the configured Render service, alphastar-mobile. Include src/private-clinical-files.js, src/clinical-files.js and src/clinical-records.js. The runtime's existing Firebase Admin identity needs Firestore read/write access. Do not add service-account secrets to either client.
2. Deploy/restart the matching Desktop backend. The source environment currently uses http://127.0.0.1:4100/api; the Mobile environment uses https://alphastar-mobile.onrender.com/api. Both must understand the private storage pointer. An installed Desktop using an older bundled backend needs the updated backend/application build, not just a page refresh. Do not force-exit an app with unsaved clinical work.
3. Deploy the matching deny-only Firestore Rules through the existing reviewed Rules workflow. RTDB Rules/indexes, public Hosting and Cloud Storage provisioning do not need changes.
4. Retry the pending attachment in the saved visit, Save Draft, Finish & Request Review, then complete/send through an authorized clinical reviewer. Verify the correct patient can open the released PDF/image. No Mobile APK change is required for this backend-compatible file format/API fix.

## Verification

Both backend copies contain matching source/tests. Desktop backend: 39 focused file/visit tests passed. Mobile backend plus current-Firebase checks: 44 passed. The Mobile history suite passed 19 tests, including image/PDF viewing, read-only patient results, account-switch privacy and notifications. The offline Desktop renderer passed 44 workflow/privacy checks and 24 responsive layouts.

File tests cover PNG/JPEG/PDF, a complete 2 MiB PDF, shuffled chunk reads, immutable/conflicting/concurrent retries, partial-write prevention, quota/permission failures, corruption, legacy Storage compatibility, server-selected storage pointers, doctor release and patient ownership/MFA. All uploads and workflow records used isolated synthetic stores; the Desktop renderer blocked external network. The only live checks were read-only Firestore metadata and Rules diagnostics.
