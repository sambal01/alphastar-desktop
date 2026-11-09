# Doctor workspace

Local changes; not published.

Doctor accounts use the existing staff sign-in/PIN session. Their saved Doctor account type selects a dedicated workspace; administrator access is never inferred from a job title.

- Workspace: Dashboard, Queue Monitoring and Patient Records only.
- Patient Records opens the directory directly, without the SMPE Approval/SMPE History navigation group. Own-profile access remains in the top-right account menu.
- Doctor dashboard: active queue, waiting, called and recorded completions today; queue history by day; interactive queue-distribution doughnut; current queue list. Counts use existing queue records and Philippine date handling, not invented trends.
- Queue-distribution updates retain the existing hover/focus highlights and value/percentage tooltips. Empty states remain zero, and history/date controls continue to open queue history.
- Available Doctors is removed from every dashboard. Other Admin/Staff modules and dashboards remain unchanged.
- Doctor Ongoing Queue omits Add Patient and TV Display, including the empty action-bar container. Queue metrics, patient rows and existing Manage actions remain available. The saved Doctor/Physician account type is checked even when sign-in uses the staff role. Direct/stale Add Patient and TV entry points, plus a stale Add Patient form submission, are blocked in the desktop UI. Admin/Staff/Nurse tools are retained; an administrator's Doctor job label does not downgrade administrator access. Backend authorization is unchanged.
- Navigation/page checks honor the doctor workspace, including hidden-route clicks and stale page selections. This is a desktop workspace change; existing backend authentication and clinical record authorization are unchanged.

Verification uses synthetic records and blocked-network Electron sessions:

```text
npm run verify
node --test test/*.test.js src/js/tests/*.test.cjs
node test/run-dashboard-overview-electron.cjs
node test/run-account-access-electron.cjs
node test/run-profile-section-loading-electron.cjs
node --test test/doctor-queue-tools.test.js
node test/run-queue-workspace-electron.cjs
node test/run-queue-form-electron.cjs
```

Dashboard QA covers Admin/Staff regression layouts and Doctor views at 1280, 1024, 650 and 390 px in light/dark themes. Screenshots are saved under `out/dashboard-overview-qa/doctor-*.png`.

The Doctor queue-tool follow-up passed all 626 desktop Node tests, source syntax/whitespace checks, the real Electron queue-workspace regression and the real Add Patient form regression. Doctor queue screenshots at 1280/860/390px in light/dark themes were reviewed under `out/queue-workspace-qa/queue-doctor-*.png`. Synthetic checks cover saved Doctor/Physician accounts under staff sign-in, explicit doctor roles, unchanged Admin/Staff/Nurse controls, stale clicks and stale form submissions. No real session, patient record, backend change, installer build, GitHub push or publication was performed for this follow-up.
