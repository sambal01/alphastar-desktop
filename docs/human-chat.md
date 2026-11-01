# Human Chat

The sidebar contains Human Chat for staff/admin. The inbox lists saved Tawk visitors and their contact email. Select a conversation to view its initial message or completed transcript. **Open Tawk.to Dashboard** opens only `https://dashboard.tawk.to/` in the system browser; staff use their own Tawk agent login to reply live. A visitor widget is not used for staff replies.

Notifications with `referenceType: humanChats` use **Open this Chat** and select the correct saved conversation. The backend accepts only signed events for the configured property, keeps alerts idempotent, and protects inbox endpoints using the existing saved-role/revocation checks. Website-provided names/emails are not proof of patient identity. Active conversations are handled live in Tawk; the full transcript is received after the session ends.

Source changes are local. Before release, follow [the shared activation checklist](../../alphastar-mobile/docs/human-chat-integration.md). It documents backend deployment, server-only Tawk secrets, webhook registration, privacy review and synthetic end-to-end verification.

Verification: `node test/run-human-chat-electron.cjs`, `node --test test/human-chat.test.js`, and `npm --prefix backend test`.
