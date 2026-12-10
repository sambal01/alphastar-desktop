# Desktop responsiveness - November 17, 2026

Select Services displays its patient box and disabled service selector before
waiting for the API. A loading notice is replaced in the same dialog when fresh
services arrive. Create visit remains disabled until the read succeeds. Failures
offer Retry without reopening the popup. Reserved status space keeps the popup
stationary when loading completes.

Repeated clicks and a pending clinical-history refresh share one request.
Explicit medical-form invalidation still supersedes an older pending read;
fresh measurements and approval gating are not bypassed. Loading services does
not rebuild the workspace behind the modal. Responses cannot reopen a canceled
popup or update it after changing patient or staff account.

The popup has a short entrance animation and respects reduced-motion settings.
Offline Electron QA holds an API response unresolved and checks that the dialog
is already laid out, triple clicks make one request, and completion updates the
original dialog without a position/height jump. Local synchronous opening time
is logged for diagnostics, not as a production latency or frame-rate guarantee.

Related save, review, release, original-form preservation, responsive layout,
scroll-lock, close, and permissions checks remain in the clinical workflow test.
Source changes require restarting the development app or rebuilding a packaged
desktop app. No backend or database schema changes are needed for this update.

## Inventory list scrolling

Medicine Stock and Supply Inventory have independently scrolling lists capped
at 60% of the viewport height (up to 620px). The vertical scrollbar has a visible
teal thumb and reserved space so columns do not shift when the list grows.
Desktop column headings stay pinned, including the Medicine Actions heading.
Narrow windows retain the existing labelled-card layout within the same
scrolling area. Each list is a labelled, keyboard-focusable region with a visible
focus outline; mouse wheel, scrollbar and native keyboard scrolling need no
per-scroll JavaScript. Searches, filters, exports and Manage actions are unchanged.

The offline inventory UI test checks 45-row lists in both views, three widths,
both themes/roles, independent scrolling, fixed headings and final-row Manage.
