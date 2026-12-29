# V14 dev.4 build and live validation

Target: Foundry 14.371 / D&D5e 6.1.1–6.1.2. Source: immutable develop-v14 dev.3 checkpoint 722d26defd02cd687c35f26308a514f2d74371d7. V13 dev.5 owner accepted December 29; no live V14 testing yet.

Install the complete ZIP in the V14 lab only, replacing the module directory after backup. Reload first for runtime testing; restart only if manifest/server metadata must be reread. Roll back using the known dev.3 package. The module ID and all 49 existing settings are retained; two client settings are added (Show Unprepared off, browser height automatic). Edit mode is transient.

Required functional checks:
1. With Show Unprepared off, confirm unprepared leveled spells are hidden while prepared, always-prepared, cantrips and independent casting remain visible. Native hidden items/activities remain hidden.
2. Enable Edit Preparation; Show Unprepared must automatically check and lock. Toggle an eligible owned spell repeatedly without moving the cursor; wait for each native edit to complete and confirm the icon and native class count follow. Always Prepared remains read-only. Turn editing off and verify icons cannot mutate spells; Show Unprepared is still checked. Uncheck that filter to hide unprepared spells.
3. Confirm actor switching, closing, reload, and permission changes disable edit mode; verify another player cannot edit an unowned spell. Check unlinked/hidden feature casts are not resurrected.
4. Expand/collapse all using labeled compact header buttons. Resize vertically with the handle, double-click/Home to reset. Check upward/downward placement, narrow viewport, search and group state.
5. Confirm native spell use, slot controls, favorites/recent/hotbars, feature casting, and other category browsers remain intact. Recheck the V14 dev.3 effect/critical reminder behavior and synthetic actors, including GM/player use.

Offline tests cover actual source helpers with mocks; they do not prove Foundry rendering or live integrations. See paired build report for full exact extracted-suite output and archive checks.
