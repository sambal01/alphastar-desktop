# Alphastar Desktop

Private source repository for the existing Electron clinic workspace. It includes the current dashboard, queue/TV display, home-service appointment management, SMPE review, history/export screens and Medicine Inventory UI.

## Clone and run

The backend is a Git submodule pointing to the separately maintained private `sambal01/alphastar-desktop-backend` repository. Access to both repositories is required.

```powershell
git clone --recurse-submodules https://github.com/sambal01/alphastar-desktop.git
cd alphastar-desktop
npm ci
npm --prefix backend ci
```

For an existing clone, run `git submodule update --init --recursive` after pulling. Copy `.env.example` and `backend/.env.example` to local `.env` files with your editor, then supply the existing settings privately. Never commit filled environment files, service-account keys or signing credentials. `npm start` opens Electron and starts its local API when needed. Do not launch a second backend on the same port.

```powershell
npm start
```

Publishing this source does not install or restart the desktop app, deploy Firebase rules, migrate clinic data, or create a hosted desktop backend. Fully exit and reopen the local app to load backend changes; a renderer-only reload is insufficient. The website's Android download is released separately from the mobile project.

## Verification

```powershell
npm run verify
node --test test/*.test.js src/js/tests/*.test.cjs
npm run backend:test
npm run test:inventory-ui
```

The current release checks passed 545 desktop unit tests, 281 backend tests and the offline inventory/calculator workflow and responsive-layout checks. They use synthetic data and do not establish real-device push delivery. Additional targeted UI commands are listed in `package.json`.

Medicine Inventory displays the saved Medicine ID and uses a Home Service-style Manage dialog. Admin/Staff stock forms remain inside Manage; X returns to Manage. Stock saves wait for the server and are transactional/idempotent. Delete and stock Remarks are absent from this UI; audit history is preserved.

See [project structure](docs/PROJECT_STRUCTURE.md), [home-service flow](docs/home-service-appointment-flow.md), [queue/TV flow](docs/queue-tv-flow.md), and [inventory contract](backend/docs/inventory-management.md).

Only source, reference assets and synthetic tests belong here. Local account/patient stores, filled environment files, private keys, dependencies, generated builds and test screenshots are excluded from Git. Reference seed data is demonstration material and is not automatically imported.
