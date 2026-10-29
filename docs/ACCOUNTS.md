# Desktop accounts

Desktop login accounts are saved in Firebase Authentication and the project's Realtime Database. The values in `.env.example` connect the app to Firebase; they are not admin login credentials.

## Sign in and find your administrator

Choose **Admin Login** or **Staff Login** and enter your registered email and password, then enter your saved 6-digit account PIN. Use **Forgot password?** for password recovery or **Forgot PIN?** for registered-email verification followed by creating a new PIN.

After sign-in, closing the Windows desktop app does not log you out. Reopening shows **Login to Alphastar** for the same account with empty PIN boxes. It never restores an unlocked workspace after a full close. **Remember me** keeps each portal's email preference separate; the saved PIN account is protected independently until **Logout**, or until the server invalidates the sign-in.

The native desktop stores only the account identity and refresh token in `alphastar-pin-account.bin` under Electron's user-data directory, encrypted with OS-provided `safeStorage` (Windows DPAPI). It does not store the entered password, account PIN, emailed recovery code, ID token or an unlocked-session flag in that file. Tokens are not persisted in browser localStorage by the native app. Encryption failure does not fall back to plaintext. Another application running as the same Windows user can still be a threat; use a secured Windows account and log out on shared computers. Logout removes the saved encrypted file. Temporary connection errors keep the PIN screen; revoked or disabled accounts require sign-in again.

**Account Management** shows the signed-in administrator, account ID, and saved clinic accounts. Filter by Admin, Staff, Doctor, or Nurse to find an account. The current account is marked **You**.

## Register an account

1. Sign in as an existing administrator and open **Account Management**.
2. Choose **Add Account**, enter the person's details, and select **Staff**, **Doctor**, or **Admin**.
3. Create and confirm a password meeting all four requirements, then create and confirm the saved 6-digit account PIN.
4. Click **Add Account**. A mobile-style popup sends an email OTP to the **new account holder's email**, not to the signed-in administrator. No account has been created yet.
5. Enter the latest 6-digit email OTP and click **Verify OTP**. Only a valid, unexpired OTP allows the backend to create the account. The **Congrats!** popup shows the saved account type, name, email, and account ID.
6. Click **OK** to return to the account list. **Cancel** before verification keeps the unfinished account form and creates nothing.

The emailed OTP is separate from the saved sign-in PIN. Codes expire after the configured maximum of 10 minutes; resend cooldowns and failed-attempt limits apply. Requesting another OTP replaces the previous code. Passwords and PINs are never included in the OTP email. A short-lived, single-use proof binds the verified email, administrator, and account type; creating an account directly without that proof is rejected by the backend.

An account is reported as saved only after Firebase accepts its login profile and staff profile together. An optional welcome email may follow; if it cannot be delivered, the account still exists and can sign in with the password and PIN set by the administrator. If creation fails, the popup keeps the form and asks for a new OTP; it does not silently retry a possibly completed creation. Public self-registration is disabled.

After this update, **fully exit and reopen Alphastar Desktop** to restart its local backend. Reloading the window alone is insufficient. Hosted desktop backends must also publish the updated backend source. `/api/health` must advertise `capabilities.staffAccountVerification: 1`; older backends are rejected before credentials are sent. Email delivery must already be configured and working on the desktop backend.

Account management preserves the registered sign-in email and access type during profile edits. Administrator accounts and your own account cannot be deactivated through this screen.

## Storage and access

- Firebase Authentication owns the email/password login. Passwords and verification tokens are not copied into account profiles.
- `users/{uid}` stores the login role (`admin` or `staff`), `accountType` (`admin`, `staff`, `doctor`, or `nurse`), public account ID, name, email, and status.
- `staff/{uid}` stores clinic contact details, schedule, job title, and profile details for the same Firebase UID.
- `accountCounters` reserves unique public IDs across registrations. Existing account IDs are retained when editing.
- `auditLogs` records account creation and updates in the same Firebase commit.
- `backend/data/local-store.json` is a local cache and verification store. Firebase remains the account source of truth. The default file location is relative to `backend`, independent of the terminal's current directory.

Creation, editing other accounts, and registration verification require a verified administrator session on the backend. Staff can update their own allowed profile fields.

Frontend connection settings belong in the root `.env`; Firebase Admin credentials and SMTP settings belong in `backend/.env`. Keep those private files out of version control. Restart the desktop and backend after changing configuration or backend code.

## Verification

Run `npm run verify` for syntax checks and `npm run backend:test` for account persistence, authorization, scheduling, queue, and verification-code regression tests. Account tests use in-memory services and do not register real users or send email.

Run `node test/run-account-creation-otp-electron.cjs` for the isolated Add Account UI test. It uses fake email delivery and fake accounts with all external requests blocked, including Staff/Doctor/Admin success, invalid or expired codes, cancellation, resend, failure handling, and layout checks.
