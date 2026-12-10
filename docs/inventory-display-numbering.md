# Inventory display numbering

Local desktop UI correction, November 18, 2026.

Medicine Inventory and Supply Inventory have no separate No. column. Their existing ID columns show consecutive visible-row labels: MED-001, MED-002, and SUP 001, SUP 002. The sequence starts at one for the current filtered list and closes gaps when the displayed rows change.

This is display reseeding only, following the confirmed requirement to preserve IDs. Saved identifiers remain in cell tooltips and action targets. Manage/edit/stock/delete operations, history links and exports retain their saved identifiers. No database keys or counters are reset. Numbering in Mobile Accounts, Patient Records, Patient Approval and Patient History is unchanged.

Verification: 27 inventory/numbering/navigation unit tests pass. The offline inventory layout suite checks both tables at 1600, 1240, 1024 and 390 px, including reseeded ID cells, no No. column, scrollbars, keyboard scrolling, pinned desktop headers, all 45 records and the final Manage button. Desktop and narrow screenshots were visually checked. No installer was built or published.
