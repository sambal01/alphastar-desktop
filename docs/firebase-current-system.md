# Current Firebase configuration

Alphastar Desktop uses the shared **alpha-star-clinic-mobile** project, matching Mobile and Website. Keep .firebaserc, frontend configuration and backend credentials on that project; do not switch to the separately named old Desktop project.

firebase/database.rules.json and firebase/firestore.rules now mirror the Mobile repository's current rules, including MFA protection and backend-only clinical visits/result metadata. Existing Firestore indexes are retained. Future changes must keep both rules copies aligned; Mobile's test/current-firebase.test.cjs checks this.

For the read-only backup/plan, guarded rules-only deployment, emulator tests and Storage provisioning limitation, see C:/capstone/alphastar-mobile/docs/firebase-current-system.md. This update does not delete accounts, forms, records, projects or old archives. Website Hosting, backend deployments and app builds are separate steps.
