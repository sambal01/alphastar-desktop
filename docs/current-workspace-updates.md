# Current workspace updates

Updated locally on November 19, 2026. This change does not publish an installer, change billing/storage, delete audit records, or write to live patient accounts during testing.

## Review Form validation

- Patient Approval's full Edit Form validates answers before saving and focuses the first invalid field with an inline message. It scrolls that field into view rather than returning to the top.
- Correcting a field clears its error. A failed server save keeps the draft and scroll position; recognized server field errors focus the relevant control.
- Returning-patient, vital-sign-only forms retain their existing scope. Saving corrections does not approve a pending form. Revision, session, ownership and role checks remain in place.

## System Logs

- Desktop Logs and Mobile Logs now show only the corresponding platform's recorded login/sign-in events, including failed login events when recorded. PIN checks, sign-outs, security changes and operational events do not appear in these login-only lists.
- Activity Logs is the complete recorded current-platform stream: Desktop and Mobile logins, sign-outs, PIN/security changes, registrations, medical forms, patient visits/results, inventory, account updates and support. Legacy Website/unknown-source events remain stored but are not misclassified into either current platform.
- Retired appointment, queue and scheduling events are omitted from these views and their exports, not deleted from storage.
- Search, role and Manila-date filters apply to all three sections; action/category and source choices appear only in Activity Logs. Platform summaries show Total/Successful/Failed Logins and Logins Today; Activity summaries show Total/Desktop/Mobile Activities and Activities Today. Counts and export rows reflect the same displayed scope. Date changes replace rows and metrics without replacing the native date input or losing focus. The table supports keyboard focus and horizontal/vertical scrolling.
- Existing administrator-only access and safe native Excel/PDF export checks remain unchanged.

### System Logs workspace submenu (November 19)

Latest categorization verification: 41 focused log/profile/navigation/native-export unit tests passed, plus 71 offline renderer workflow assertions and 42 responsive/theme layouts (including both login-only pages). Real native XLSX/PDF downloads passed with matching action/source/search/role/date filters, cancellation and access guards. Tests cover recognized sign-in aliases, excluding non-login security/PIN events from platform lists, full combined activity, retained legacy records, failed-login counts and Manila-date row/metric/export consistency without calendar focus loss. No stored audit data was modified or deleted and no installer was published.

The visual check also caught the logs page retaining a light background under dark-theme text. Its content background now uses the dark theme token, export labels use the readable accent, and the native date control uses the dark color scheme. The renderer verifies at least 4.5:1 heading/export-label contrast in all dark log layouts. Login/activity screenshots were visually inspected in addition to layout checks.

System Logs is now a collapsible workspace parent containing Desktop Logs, Mobile Logs and Activity Logs, each with its local monitor/phone/activity icon. The selected child is highlighted, the parent stays neutral, and the duplicated section buttons above the log page have been removed. Opening/collapsing the menu does not navigate away or discard a form; choosing a child opens the same existing logs page and closes the narrow-window drawer.

Section switching retains log search/role/date filters within the logs page, resets the source choice, and sets the action scope to login for platform sections or All actions for Activity Logs. Exports still match the displayed scope. Entering from another page clears that page's unrelated search. Pending exports disable the three choices. Unsaved edits require confirmation, cancelled navigation preserves inputs, and stale-account confirmations cannot discard a new session's draft. System Logs remains Admin-only; the new menu is not added to Staff/Doctor workspaces.

Verification: 31 log/navigation/native-export tests passed, plus 15 inventory/notification navigation tests. The integrated offline renderer passed 65 workflow assertions and 30 responsive/theme layouts, including the expanded workspace menu at 1280, 860 and 390 pixels. Screenshots are under `out/current-workspace-updates-qa/logsNav-*.png`. The four previously documented retired-Appointments navigation assertions remain unchanged; no appointment route was restored. No audit rows were deleted, and no installer was published.

## My Profile photo

- Add, change and confirmed removal use the existing authenticated own-profile endpoint. A valid saved photo appears in My Profile and the topbar and survives in-place refreshes. Initials remain the fallback.
- JPEG, PNG and WebP files up to 8 MB are decoded and compressed locally to a bounded JPEG (maximum 256-pixel dimensions). Only bounded raster data URIs are displayed; remote URLs and SVGs are not loaded as profile photos.
- Unsaved personal/security changes are not silently submitted with a photo. In-progress account switches cannot send a queued photo update with a different account's token or apply an old response to the new account.

### Profile photo crop (November 19)

Choosing a photo through Add Profile Photo or Change Profile Photo now opens a native modal crop preview before any profile update is sent. Dragging pans the photo; keyboard-accessible zoom/horizontal/vertical sliders provide the same control. The circle previews the avatar inside the square crop. Crop & Save compresses the selected source region and saves it through the existing own-profile endpoint. Cancel or Escape leaves the saved photo unchanged and restores the prior sync status rather than claiming a new connection.

The crop preview closes on a changed session, leaving My Profile, inactivity lock or workspace reset. It does not upload original files or add image-processing dependencies. Existing format/8 MB limits remain; decoded images over 40 megapixels are rejected. The saved JPEG is square, bounded to 256 pixels, and retains the existing data-URL size limit. Native modal focus isolation prevents interaction with the workspace behind the preview.

Verification: 39 focused Node tests passed. The current-workspace Electron check passed 47 workflow assertions and 24 light/dark layouts, plus real pointer-drag and Escape assertions. Tests confirm no upload before approval, no upload on cancellation/session changes, exact selected-region pixels and output dimensions, saved-photo display after refresh, and prior-photo preservation on cancelled changes. The Admin/Staff profile-save regression also passed. All images/accounts were synthetic and external network was blocked.

Additional unrelated test debt identified during this check: five login/logout transition assertions still expect the old `medicalRecordsView: patients` reset rather than the current `approval` reset. An in-memory run removing only the new crop-cancel hooks reproduces those same five failures; production reset defaults and those old tests were not changed.

## Workspace icons

All current workspace parent and submenu entries use local inline SVG icons, including active states and dropdown indicators. Existing navigation and permissions are unchanged; these icons need no external font download.

### Action icons

The View, Review Form, Edit, Manage and Delete actions now also have matching decorative local SVG icons. This covers patient/form records, account editing, clinical visit opening, logs and inventory management. Labels, action selectors, confirmation flows and permissions are unchanged. Compact inventory/account button padding accommodates the icon without clipping the label, and old font icons are hidden where replaced.

Additional verification: 24 targeted profile/log/inventory tests passed. `node test/run-action-button-icons-electron.cjs` passed 43 icon/decode/dialog assertions and 36 layouts across six real list screens, three window sizes and both themes, with external network blocked. Screenshots are under `out/action-button-icons-qa/`.

Edit Form and Delete Form in the form toolbar now use the same primary button background/text as Add Patient. Their existing local pencil/trash icons inherit the white label color. The separate destructive confirmation stays red; deletion logic, role checks and form state are unchanged. Reverification passed 34 form/navigation/validation tests, 45 action-icon/dialog checks, 36 list layouts and 12 student/non-student form-action layouts matching Add Patient across three sizes and both themes. No live form was deleted during verification.

### Consistent Back arrows (November 19)

All 17 Desktop Back/Inventory-return controls now opt into the same decorative, local 16-pixel left-arrow mask with centered alignment and seven-pixel icon/label spacing. This includes account/patient forms, patient details, medical forms and returning to the current form, medicine/supply forms, supply stock, Record Vital Signs, password reset and PIN recovery. Old font arrows are hidden to avoid duplicate icons, while existing labels, button colors, handlers and discard/save guards are preserved. Cancel, Close and Keep chatting are not changed. This replaces the earlier text-only Back appearance in Record Vital Signs at the user's latest request. No Mobile code, records or installer were changed.

Verification: 40 focused Node tests passed. Offline Electron checks passed 45 action-icon/dialog assertions, 42 list-action layouts, 12 form-action layouts and 60 Back-button layouts across three widths and both themes. The clinical regression also passed 43 workflow/privacy checks and 24 layouts, including Back restoring selected services without creating an unfinished visit. The shared rule explicitly outranks the medical-form toolbar's previous spacing; flex-item blockification is accepted while checking actual alignment and gap. Desktop/narrow-form/PIN screenshots were visually inspected. No live account data or external network was used.

### Patient record section icons (November 19)

Patient Information, Medical Form and Patient Visit History now use distinct person, clipboard and history icons beside their existing labels. The decorative 18-pixel SVG masks are local, inherit each tab's active/inactive color and use eight-pixel spacing without shrinking or replacing the text. Existing pressed states, patient selection, tab handlers and narrow-window stacking remain unchanged. This is a Desktop CSS-only presentation change; no Mobile code, data or installer was updated.

Verification: 28 focused patient/navigation tests passed, including all three selected states and the unchanged labels and selection semantics. The offline renderer passed 18 patient-tab layouts/switches at 1280, 860 and 390 pixels in both themes, checking distinct decoded local icons, inherited colors, fitting labels, active states and preserved patient selection. All existing action/form/Back layout checks also passed. Screenshots under `out/action-button-icons-qa/patient-tabs-*.png` were visually inspected; all records were synthetic and external network was blocked.

### Patient Visit History cards (November 19)

Patient Visit History now shares the Medical Form cards' solid theme-aware background, border, 14-pixel rounding, shadow, 360-pixel-minimum responsive grid and 16-pixel grid spacing. Each service/visit card uses 20-pixel padding and matching title typography, with its original Continue Record/View Record action styled like View Form at the bottom-left. Service names, visit times, counts and statuses are unchanged; long names wrap and records fill successive grid positions. Empty history messages span the available row. No visit lifecycle, permissions or saved data changed.

Verification: 21 focused clinical/form-navigation tests passed. The offline renderer passed 44 clinical workflow/privacy checks, 24 dialog layouts and six direct Medical Form/visit-card comparisons across three widths and both themes. The comparisons check background, border, radius, shadow, padding, grid/width, title type, action color/alignment and fitting content, while preserving the patient and original forms. Screenshots under `out/clinical-records-qa/visit-cards-*.png` were visually inspected. No installer or backend deployment was published for this UI change.

### Current chats / Chats history buttons

The chat-view switch now uses the same primary teal background and white text in either direction, with a local 18-pixel conversation/history SVG beside the destination label. The shared minimum width keeps the button stable while switching. Existing history indicators, search, drafts, read acknowledgements and chat behavior are unchanged.

Verification: 42 chat unit/interaction tests and the complete offline Electron chat regression passed. Additional checks covered both destinations at three widths and in both themes (12 layouts), equal button color/width, icon visibility and clicking the SVG itself. The existing Electron assertions for notification Open and the SMAPE / MAPE PDF suggestion were aligned with the current labels, not changed in production. Screenshots are under `out/human-chat-qa/toggle-*.png`. No installer was built or published.

## Verification

Passed:

- 51 focused Node tests across profile avatars, form authoring/validation, log search/filtering and safe native exports.
- `node test/run-current-workspace-updates-electron.cjs`: 38 synthetic offline workflow assertions and 18 layout checks (1280, 860 and 390 pixels, light/dark, logs/profile/form). Screenshots are under `out/current-workspace-updates-qa/`.
- `node test/run-profile-section-loading-electron.cjs`: Admin/Staff credential-validation, duplicate-save, draft-preservation and stable-icon-position regression checks.
- JavaScript syntax checks and scoped `git diff --check` (only existing line-ending warnings).

One repeated Electron run completed all assertions but returned a native Windows `PostQueuedCompletionStatus` invalid-handle error during shutdown. An unchanged rerun completed with exit code 0; no runner rule was added to ignore nonzero exits.

Known unrelated test debt: `src/js/tests/account-access-navigation.test.cjs` passes 16/20; four assertions still expect retired Appointments destinations. A read-only in-memory run replacing the new workspace SVG output with the previous font-icon markup produces the same four failures. Appointment navigation was not reintroduced or changed to satisfy those obsolete assertions.
