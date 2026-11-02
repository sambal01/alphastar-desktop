# Human Chat

**Current — November 2, 2026:** new Alphastar conversations have a working reply box inside this desktop screen. Replies stay inside the patient's mobile Chat with Us or the website's chat panel. No Tawk dashboard or branding is used. Existing Tawk records are retained separately under **Previous chats**, read-only. See [the native chat architecture and verification](../../alphastar-mobile/docs/native-staff-chat.md). Fully restart the desktop/local backend after installing the update.

## Previous Tawk integration

The sidebar contains Human Chat for staff/admin. The inbox lists saved Tawk visitors and their contact email. Select a conversation to view its initial message or completed transcript. **Open Tawk.to Dashboard** opens only `https://dashboard.tawk.to/` in the system browser; staff use their own Tawk agent login to reply live. A visitor widget is not used for staff replies.

Notifications with `referenceType: humanChats` use **Open this Chat** and select the correct saved conversation. The backend accepts only signed events for the configured property, keeps alerts idempotent, and protects inbox endpoints using the existing saved-role/revocation checks. Website-provided names/emails are not proof of patient identity. Active conversations are handled live in Tawk; the full transcript is received after the session ends.

The inbox and backend sources are published to their existing GitHub `main` branches. The shared hosted webhook receiver is configured and verified. Fully exit and reopen Alphastar Desktop to load the new main-process launcher and local backend; reloading the window is not enough. This workstation has `TAWK_WEBHOOK_RECEIVER_CONFIGURED=true` in its ignored backend environment file; no Tawk secret is needed in the distributed desktop app. See [the shared activation checklist](../../alphastar-mobile/docs/human-chat-integration.md) for deployment status and remaining live-chat verification.

Verification: `node test/run-human-chat-electron.cjs`, `node --test test/human-chat.test.js`, and `npm --prefix backend test`.

The inbox requires the Realtime Database index `humanChats/.indexOn: ["updatedAt"]`. Both chat collections stay server-only; do not grant client access to resolve a query error. The missing index was repaired live on November 1, 2026 without changing unrelated rules, and the running desktop inbox loaded successfully. The index is included in this project's database rules and regression tests. An empty inbox is expected until the webhook receives a supported conversation event.
