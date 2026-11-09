# Update Profile confirmation

Local changes, not published.

- Confirm validates the new values, then verifies the current password through the existing rate-limited staff login or the current PIN through `POST /api/staff-auth/pin/check`.
- Password verification must return the signed-in Firebase UID. It does not persist a temporary login or replace the desktop's two-factor session.
- The PIN check uses the authenticated staff UID and existing persistent PIN attempt limits. It never changes the PIN or issues an unlock token/change grant. New PIN enrollment still requires a fresh password login.
- Only a successful check displays Verified. Errors, failed/network responses, edits, Cancel, unmounts and account changes cannot leave a successful confirmation behind. Save is unavailable while checks are pending.
- Save Changes still rechecks credentials on the server. Failed saves invalidate the unfinished security sections; successful partial saves are not repeated.
- Visibility controls use fixed centering rather than the transform removed by global disabled-button styling. Confirmation/footer buttons retain fixed sizes. Same-account background profile refreshes preserve the form, shell and icons instead of rebuilding them.

Verification:

```text
npm run verify
node --test test/*.test.js src/js/tests/*.test.cjs
node --test backend/test/staff-pin-routes.test.js
node test/run-profile-section-loading-electron.cjs
```

Tests use synthetic accounts/credentials and block external network in the Electron fixture. No real account password or PIN was changed. The updated desktop backend must be restarted/deployed together with the desktop code before PIN Confirm can use the new route; older backends fail closed.
