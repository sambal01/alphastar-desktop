# System Log downloads

Administrators can use **Download Excel** or **Download PDF** at the top-right of System Logs. The actions have no surrounding border or background box.

Both downloads use the current search, role, action, source, and date filters, in the same newest-first order as the table. They include every matching loaded row, not only the rows currently visible in the scrolling table. Clear the filters to download all loaded logs. Empty results disable the download actions.

- Excel is a native `.xlsx` workbook with typed, sortable timestamps, frozen headers/identifying columns, wrapped summaries, and column filters. Text remains text, including values beginning with `=`. The file contains no formulas or macros.
- PDF is landscape A4 with the Alphastar logo, full activity text, repeated column headings, record count, filter context, and page numbers.
- Both formats display timestamps in **Asia/Manila (UTC+08:00)**. The existing table's filter behavior is unchanged.
- Only the displayed audit fields and log ID are exported. Raw nested audit details, credentials, and tokens are not included.

Choose the destination in the native Save dialog. Cancel saves nothing. Only one download can run at a time. Exports stay on this computer; no external document service is used. Keep exported logs private. Each download supports up to 10,000 matching rows; narrow the filters for a larger log collection.

Fully close and reopen Alphastar Desktop after installing this source update, because the download bridge runs in the native main process. No backend configuration or new dependency is required.

Verification: `node --test test/system-logs-export.test.js src/js/tests/system-log-export.test.cjs src/js/tests/system-log-search.test.cjs` and `npm run test:system-log-downloads-ui`. The UI test uses synthetic logs, blocks external traffic, and verifies real Excel/PDF downloads, filter parity, responsive borderless actions, cancellation, and access restrictions.
