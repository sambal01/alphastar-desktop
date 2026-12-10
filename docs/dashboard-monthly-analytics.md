# Dashboard analytics

The Admin and Staff dashboards show Clinic performance first, followed by compact monthly analytics. Doctor shows Clinic performance only, using the same current form and inventory data and responsive chart grid, without a patient-count metric grid or monthly section. Today's form reviews is removed for all three roles. Requested patient, examination, and stock chart labels remain uppercase.

## Monthly clinic activity

- The default year follows the current Asia/Manila calendar. Previous/next year and the year selector allow archive comparisons. The This year button and its button background are removed.
- All twelve months appear, including months with zero activity. A change of month/year never removes patient records or form history.
- Total activity beside the year selector sums the selected year's patient registrations and completed examination reviews. Each month also shows its combined activity total below its label. These are activity totals, not unique patient totals; the three separate category counts remain visible. Totals update with live data and year changes, exclude invalid/undated records, and show zero for empty months/years.
- Patient Records counts each eligible patient once, using the first approved patient form or clinic-only registration date. Both examination types for one patient do not create two patient registrations. Pending mobile accounts are excluded.
- Examination series count completed review versions, including rejections, by completed-review date. Duplicate copies of a record/version do not inflate the graph. These are form-review counts, not unique patient counts.
- The long chart-use/counting explanation is removed. Undated registrations/reviews remain excluded from the graph, with a short data-quality count only when needed. Missing dates are never replaced with today's date.
- Patient bars open Patient Records for that month. Examination bars open the matching type in Patient History for the month, without retaining an unrelated daily filter.
- Narrow layouts scroll horizontally, initially showing the current month. Live updates preserve the selected year, calendar focus, and a manually scrolled comparison.

## Clinic performance

The four normal-sized doughnut charts show the current status of submitted student examinations, general examinations, medicine inventory, and supply inventory. Their graphic width is capped at 176 pixels, and the monthly plot height is 180 pixels. They are all-record/current-stock snapshots, not historical stock balances for the analytics year. Form names are written in full. Status counts and rounded percentages are available in the legends and keyboard/pointer tooltips.

## Verification

```powershell
node --test src/js/tests/dashboard-monthly.test.cjs src/js/tests/dashboard-overview.test.cjs src/js/tests/dashboard-branding.test.cjs test/record-month-archives.test.js
node test/run-dashboard-overview-electron.cjs
npm run verify
```

The native UI checks use synthetic clinic records, an isolated Electron session, and blocked external requests. They cover monthly archive navigation, live registrations and year rollover, empty states, chart interactions, Admin/Staff responsive light/dark layouts, and Doctor's performance-only dashboard and expanded workspace. Backend write and clinical-release permissions are unchanged.
