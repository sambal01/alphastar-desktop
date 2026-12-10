# Dashboard accounts, activity and notification details

Local desktop source update, November 18, 2026. No installer build or publication.

Registered Clinic Accounts includes the clinic account list and mobile patient accounts, including inactive/disabled accounts. Its caption separates clinic and patient counts. The Mobile Accounts directory predicate is reused: desktop-only patient records (`clinicRecordId`) are not counted as accounts. Directory searches/month selections do not change this total. Existing account/patient IDs and records are untouched.

Today's activity appears below the existing dashboard content for Admin, Staff and Doctor. Its Philippine-time date and daily counts refresh with live data, at day rollover, and when the app becomes visible again. It shows pending forms across all dates (with today's pending-submission count), patient form submissions today, completed patient form reviews today, and first patient registrations today. Daily submission/review/registration counting reuses the clinic report rules. View pending forms opens Patient Approval for both form types and clears stale approval date filters, without bypassing role or unsaved-edit guards.

The compact icon-row presentation replaces the four tall summary tiles. Pending forms appears first in a mint-highlighted row with its count and View pending forms action. All four counts align on the right; rows use two columns on larger dashboard areas and one column on narrow areas. Summary and update icons are inline SVGs, so they remain visible when external icon-font requests are unavailable. The bounded updates list stays keyboard-scrollable. No counting, data, routing or role-permission behavior changed with this presentation update.

Today's updates shows up to six accessible notifications dated today in Asia/Manila, not unrestricted audit logs. Earlier/future/undated notices are excluded from this panel, not deleted. All notifications opens the full list including earlier updates. Recipient/read/deletion handling is unchanged. The bounded update list supports keyboard scrolling, preserves scroll during live refresh, and has an explicit empty-today state. Pending forms from earlier days remain visible and are clearly labeled All dates.

Clicking either a notification row or an activity item opens its title, message, timestamp, category/source and an About this update explanation. Close and Open are consistently positioned in the footer. Closing an activity detail returns focus to that activity item; closing a bell-notification detail returns to the notification list and preserves its scroll/focus.

Open uses existing workspace permissions and blocks navigation during unsaved edits or inventory saves. Medical forms retain exact-record links and review/history routing. Medicine/supply and account updates open their corresponding directories. Clinical-visit notifications open Patient Records rather than an unrelated medical form. General updates open Dashboard. Unavailable/retired destinations have a disabled Open button and explanation; deleted form/appointment links keep the popup open and explain that the record is unavailable. No new backend permissions or clinical-release authority are granted.

Verification (synthetic/offline records only):

```text
node --test src/js/tests/dashboard-branding.test.cjs src/js/tests/dashboard-today-activity.test.cjs src/js/tests/dashboard-overview.test.cjs src/js/tests/dashboard-monthly.test.cjs test/notification-record-links.test.js test/notifications.test.js
node test/run-dashboard-overview-electron.cjs
node test/run-notification-record-links-electron.cjs
node test/run-notifications-electron.cjs
node --check src/app.js
```

45 unit tests pass, including Manila midnight boundaries, earlier pending forms, daily counts, pending-form routing, empty states, safe inline icons and rollover guards. Dashboard regression checks cover 32 Admin/Staff layouts and 12 Doctor layouts. Notification/activity checks cover 75 navigation assertions and 14 responsive/theme layouts, including positive daily counts, icons rendered with external requests blocked, and update-list scrolling. Activity/popup screenshots were visually inspected under `out/notification-record-links-qa/`. External requests are blocked in these tests; no live clinic data is written. Dark-mode CSS is stress-tested directly; this does not enable a new theme setting in the application.

Reverified November 19, 2026 after the workspace/action-icon updates: the requested compact icon UI and highlighted pending row were already present, so no duplicate layout was added. All 45 unit tests, 75 notification/activity assertions, 14 activity/popup layouts, 32 Admin/Staff dashboard layouts and 12 Doctor dashboard layouts passed again. The updated light/narrow screenshots were visually checked. This remains a local source change; no new installed Desktop build was produced.
