# Project structure

```text
alphastar-desktop/
  main.js                       Electron window and local API startup
  preload.js                    Desktop bridge and runtime configuration
  forge.config.js               Electron packaging configuration
  package.json                  Desktop commands and dependencies
  .env.example                  Public Firebase connection settings
  src/
    index.html                  Desktop entry page
    app.js                      Screens, account forms, and UI events
    styles.css                  Desktop styles
    js/
      firebase-config.js        Firebase runtime configuration
      firebase-service.js       Authentication, Realtime Database, and API client
      firestore-appointments.js Firestore appointment integration
    assets/                     Clinic images and logos
  backend/
    .env.example                Server Firebase Admin and SMTP settings
    package.json                Backend commands and dependencies
    src/
      server.js                 API, email verification, and account endpoints
      account-service.js        Account persistence and allowed profile updates
      scheduling-routes.js      Appointment routes and capacity rules
      queue-routes.js           Queue routes and verified staff access
    test/                       Isolated backend regression tests
    data/                       Private local cache and verification state
  firebase/
    firestore.rules             Firestore access rules
    firestore.indexes.json      Firestore indexes
    schema.md                   Firestore schema reference
    seed-data.json              Reference seed data
  docs/
    ACCOUNTS.md                 Account registration, saving, and access
    LIVE_QUEUE.md               Queue behavior and integration
    PROJECT_STRUCTURE.md       This guide
```

Run `npm start` for the Electron app. It starts the local API if needed. Use `npm run backend:start` to run the backend separately.

Desktop accounts use Firebase Authentication and Realtime Database. See [ACCOUNTS.md](ACCOUNTS.md) for their current storage structure; `firebase/schema.md` documents the separate Firestore collections.
