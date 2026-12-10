# Previous SMAPE/MAPE forms

Pending saves update the same application. The desktop no longer presents each internal save counter as “Revision 2” or “Revision 3”; approval lists, patient cards and review details use the record reference and saved/submitted dates. The numeric `revision` remains an internal optimistic-concurrency token for existing clients, approvals, notifications and audit records. Do not remove it or reuse a stale approval token.

The form toolbar now has **Edit Form**. Earlier completed snapshots remain available through **Previous form** entries on the patient's Medical Form cards, scoped to the same patient and examination type. They include older separate record keys and never turn unfinished pending edits into completed forms. Dates distinguish the original review from later clinic corrections. The legacy Previous Forms helper remains available to older navigation paths, but is no longer a toolbar button.

Previous forms are read-only. **Back to Current Form** restores the exact original selection and any unfinished review remarks/acknowledgment. Vital-sign editing disables Previous Forms navigation until Save or Cancel, so opening history cannot discard clinical edits. Returning after a live update uses the existing stale-version guard rather than silently approving different answers.

The existing transactional backend already stores immutable completed snapshots before a later patient resubmission or staff correction. There is no five-month or one-year expiration. Tests simulate both return intervals for both examination types and confirm that the original answers/measurements remain unchanged while the current submission is Pending. No backend data migration, deletion or live clinical write is part of this UI change.

Mobile Medical History details also provide Previous Forms / Current Form controls. Only the signed-in patient's matching type is included, and opening a previous snapshot never changes a patient draft.

Checks:

- Desktop: `node --test test/previous-medical-forms.test.js`
- Isolated real renderer: launch `test/previous-medical-forms.electron.cjs` with the project's Electron. All network requests are blocked and only synthetic records are used.
- Mobile: `node --test test/examination-history.test.cjs test/medical-history-layout.test.cjs`
- Mobile types: `npx tsc --noEmit`

This updates source code, not an installed APK or published website download. Reload the development desktop and rebuild the mobile app to distribute the UI.
