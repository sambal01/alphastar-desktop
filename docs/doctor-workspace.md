# Doctor workspace

Local changes; not published.

Doctor accounts use the existing staff sign-in/PIN session. Their saved Doctor account type selects a dedicated workspace; administrator access is never inferred from a job title.

- Doctor workspace, in order: Dashboard, Medical Forms, Patient Records, Medicines & Supplies. Medical Forms expands to Patient Approval and Patient History; inventory expands to Medicine Inventory and Supply Inventory. Date/month/type/search filters and available history exports work for explicit Doctor roles as well as saved Doctor accounts using staff sign-in.
- Staff workspace, in order: Dashboard, Chat Support, Patient Records, Medical Forms, Medicines & Supplies. Generate Reports is no longer a Staff workspace route. Admin keeps its existing workspace, including Generate Reports, User Accounts and System Logs. Own-profile access remains in the top-right account menu.
- Doctor dashboard keeps the welcome header, Clinic performance with real current examination/inventory counts, and role-scoped Today's activity at the bottom. It has no top patient-count metric grid, Monthly clinic activity or the old Today's form reviews panel. Today's activity includes daily counts and clearly labeled outstanding forms across all dates.
- Admin and Staff keep their summary metrics, Clinic performance and Monthly clinic activity, followed by Today's activity. Registered Clinic Accounts combines clinic and mobile patient accounts with a visible breakdown; desktop-only patient records are excluded. The old Today's form reviews card remains removed for all three roles. Available Doctors remains removed.
- Explicit Doctor accounts can view forms without approval/full-edit controls; existing Admin/Staff actions and clinical-release authorization are unchanged. The saved Doctor/Physician account type still selects the Doctor workspace under staff sign-in; an administrator's Doctor job label does not downgrade administrator access. The November 19 inventory update additionally permits active, saved Doctor accounts to delete medicines and supplies with confirmation and preserved stock history; see [Manage Medicine and Manage Supply](inventory-doctor-management.md).
- Navigation/page checks honor the doctor workspace, including hidden-route clicks and stale page selections. Backend authentication and clinical record authorization are unchanged; inventory deletion now checks Doctor permission inside the server transaction.

Verification uses synthetic records and blocked-network Electron sessions:

```text
npm run verify
node --test src/js/tests/dashboard-branding.test.cjs src/js/tests/dashboard-monthly.test.cjs src/js/tests/medical-records-navigation.test.cjs src/js/tests/smpe-history-download.test.cjs
node --test --test-name-pattern="saved Doctor accounts|Staff workspace contains|Generate Reports follows|renderPage allows" src/js/tests/account-access-navigation.test.cjs
node test/run-dashboard-overview-electron.cjs
node test/run-patient-forms-navigation-electron.cjs
```

Dashboard QA covers 32 Admin/Staff regression layouts and 12 Doctor views at 1280, 650 and 390 px in light/dark themes, for both explicit Doctor roles and Doctor accounts under staff sign-in. Screenshots are saved under `out/dashboard-overview-qa/doctor-performance-*.png`.

Current verification is scoped to the commands above. The older account-access test file also contains obsolete Appointment navigation expectations for modules removed before this change; its four legacy Appointment cases are not passing and are not claimed as part of this update. No real session, patient record, backend change, installer build, GitHub push or publication was performed.
