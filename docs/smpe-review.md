# SMPE review workflow

Patient Records is a standalone workspace destination. The separate Medical Records menu contains SMAPE Approval and MAPE Approval; each approval section includes its own history view. The Patient Records directory keeps its patient profile and submitted medical-form details.

F5/Ctrl+R keeps the selected Medical Records section for the signed-in account.
Cached forms remain viewable while the connection is restored. A patient missing
from refreshed data shows a safe unavailable message with a directory back button;
the app never substitutes another patient's details. Changing accounts or signing
out clears the previous frozen SMPE selection and resets medical-record data.

## Using it

1. Open Medical Records > SMPE Approval, or open an SMPE submission notification.
2. Select Review Form for the patient. Check personal background, all 25 medical-history
   answers and details, and submitted vital signs/physical assessment.
3. Add optional review remarks and tick the acknowledgment for that revision.
4. Select Approve & Complete. The approved version moves to SMPE History and the
   owning patient's mobile account receives an approval notification.
5. In SMPE History, select View & Download, then Download PDF. Choose the destination
   in the native Save dialog. The PDF contains that version's answers and review details.

Approval records review of a submitted form. It does not produce a signed physician's
medical clearance, prove that measurements were taken at the clinic, or certify fitness.
Blank or unrecognized history answers are displayed as Not provided, not No.
Information from older removed questions remains readable as additional information;
no current question 26 is added.

## Data and safety

- Firebase Realtime Database medicalRecords is canonical; the database key is kept
  separately from the record's embedded ID.
- PATCH /api/staff/medical-records/:recordId/review requires verified, unrevoked staff
  authentication and a currently active saved clinic role. Body-supplied identities,
  reviewer names, patient IDs, answers, and approval timestamps are ignored.
- A review must match both expectedRevision and expectedSubmittedAt. A newer
  patient revision returns 409 SMPE_STALE and must be opened/reviewed explicitly.
- Approval stores a complete version in reviewHistory, with authenticated reviewer and
  server timestamp. Duplicate completion cannot replace the first review.
- Patient edits are constructed inside a transaction against the latest record. They
  preserve completed snapshots and revisionHistory, increment revision, and reset the
  current version to Pending Review. Both transaction orders are tested.
- New mobile submissions/revisions create separate owner and staff notifications.
  Staff notification IDs are stable per canonical key and revision. Notifications and
  audit entries do not contain medical answers.
- Earlier backends without staff notices still get a deduplicated desktop alert
  derived from each current pending record.
- PDF generation uses a hidden sandboxed Electron renderer without JavaScript,
  preload, Node access, or network access. Only the trusted main frame can request an
  export. Patient values are escaped, payloads are bounded, and a native Save dialog
  controls the destination. Exports are marked confidential.

## Verification and rollout

Run from the desktop project:

    npm run verify
    npm run test:sync
    npm run backend:test
    npm run test:smpe-ui

The last command uses synthetic records and an isolated, network-blocked window.
It tests real renderer actions and creates synthetic PDF/layout examples in the
ignored out/smpe-qa directory. Optional PDF QA (requires Python and PyMuPDF):

    py test/inspect-smpe-pdf.py

Run npm --prefix backend run check and npm --prefix backend test from
C:\capstone\alphastar-mobile for the shared mobile-backend submission/review routes.
The two backend copies of smpe-routes.js must remain identical.

This change does not alter database rules, app versions, existing patient data, or
installed APKs/EXEs. Restart the development desktop/backend to load the source changes.
Before production testing, deploy the updated mobile backend to the API used by both
clients, and rebuild/install the desktop application. Existing mobile builds already
understand Approved status and medical-record notifications; these backend changes
do not require a mobile UI/APK change. No live records are approved by the tests.
