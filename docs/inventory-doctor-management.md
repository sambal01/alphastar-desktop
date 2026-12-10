# Manage Medicine and Manage Supply

Local desktop update, November 19, 2026.

Both Manage dialogs show a label and value for each information field, including Medicine name / Supply name. The information boxes retain matching sizes. Add Stock, Remove Stock and Close now have local decorative icons alongside their text; Edit and Delete keep their existing icons.

Admin and Doctor workspaces show Delete Medicine / Delete Supply. Doctor permission includes an explicit saved Doctor role or an active Staff account with a saved Doctor account type. Deletion requires confirmation, removes the active item only after the server confirms its ID, archives the removed item, preserves stock transactions and records the Doctor in the audit log. A cancellation or failed request keeps the item. The backend rechecks saved account permissions inside the transaction. Ordinary Staff cannot delete, and Doctor metadata editing/creation permissions are unchanged.

Verification:

- `npm run verify` passed.
- 43 focused inventory presentation, lifecycle, medicine and supply tests passed.
- `node test/run-inventory-layout-electron.cjs --manage-only` passed 63 workflow checks and 32 layouts across Admin, Staff, explicit Doctor and saved-type Doctor accounts, desktop/narrow widths and light/dark themes. Screenshots under `out/inventory-layout-qa/doctor-manage-*.png` were visually inspected.
- The broader inventory suite timed out during its existing table-scrolling checks, before Manage checks. The targeted Manage run above completed successfully.

The desktop and its local backend need to restart to load these source changes. No live inventory was deleted, installer built or remote backend deployed during verification.
