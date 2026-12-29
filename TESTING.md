# Stable V13 0.2.0 acceptance and regression checks

Owner reported that dev.5 appears to be working correctly on December 29, 2026. Stable 0.2.0 is a metadata-only promotion of its runtime. The checks below remain useful for subsequent installs, broader player/native integration testing and V14 porting. The owner did not independently enumerate every test or certify all integrations.

# ZFT Action HUD 0.2.0-dev.5: V13 acceptance

Base: complete local 0.2.0-dev.4 test ZIP (SHA256 f73e05863d3a2c9d188f3d13153d239ad3825b042c8a5fca516cb02faecadc75), from main 853ef7ae845295738c95c2a5d2f3635c54a7b551 (stable 0.1.1, includes the player-click hotfix). Target Foundry V13 Build 351 / D&D5e 5.2.5. No V14 work or runtime verification. Backup the currently installed module directory; retain existing world data and settings. Extract the complete one-folder ZIP to Data/modules/ (replace only the module directory after backup). Restart Foundry if needed for the changed manifest version; hard refresh connected clients. A reload is sufficient for client script/CSS reloads once the server recognizes the package. No world/Actor migration is introduced.

## Local automated checks
Run `node --test tests/*.test.mjs` with Node 24 (ES module syntax auto-detection). Fixtures and lightweight HUD mocks, not live Foundry.

## Historical live checklist (NOT TESTED; preparation editing and header behavior superseded by dev.5 below)
1. GM or player: open Spells on Yynn or Athak, with prepared/unprepared spells at several levels. Show Unprepared initially off; cantrips, prepared, always-prepared, native preparation-independent cast methods and feature casting remain. Pact uses D&D5e 5.2.5's own preparation status. Category/group counts match displayed cards (prior to text search).
2. Toggle on: full existing spell browser restored, explicitly unprepared cards labeled Unprepared. Toggle off: only those cards disappear; spell slot shields remain. If none are visible, Spells still opens with the toggle and empty message. No changes to actual prepared spells or slot totals.
3. Search for an unprepared spell with filter off: no matching actions. Toggle on with same search: match appears, its group opens. Clear search; manual group preferences remain, including those for previously hidden levels. Try narrow HUD and light/dark themes.
4. Prepare/unprepare a spell on the native sheet while Spells is open. Existing updateItem hook refreshes the list and counts. Verify current browser and query stay intact.
5. Add an unprepared spell to Favorites or hotbar with filter on, then turn it off. Shortcuts remain present; actual spell execution is still subject to native D&D5e validation. Confirm prepared spell and feature casting work as before and correct native resources change.
6. Refresh the player client; setting persists. Confirm GM and another browser/client keep their own preference. HUD Settings > Actions and Foundry Module Settings agree with the browser checkbox.
7. Regression: inventory Show Unequipped, Action HUD clicks as a player, macro libraries, hotbar, settings, all six theme textures, search, scroll and slot adjustments. No new console errors. Observe [ZFT] v0.2.0-dev.5 if debug logging enabled.

## New dev.2 live checks (NOT TESTED)
1. Enable Show Unprepared on a player-owned caster. Click the outlined sun on a leveled unprepared spell. It changes to a solid sun and the character sheet reflects the native state. Check per-class count and allowance; no spell slots change.
2. With the filter on, click the solid sun to unprepare; the spell stays visible. Then turn the filter off: unprepared spells disappear, while a pinned shortcut remains and all visible preparation icons are read-only. Native spell use, Favorites and hotbar remain unchanged.
3. Verify Always Prepared is non-editable, cantrips/non-preparation casting and feature/item-linked spells have no preparation editor. Test a multiclass caster to compare native sheet values and an observer if applicable.
4. Expand All and Collapse All are compact icon buttons in the title bar with accessible tooltips. Confirm all displayed groups respond, including empty slot groups, and preferences persist on close/reopen/reload. Search and check narrow HUD width and two contrasting themes.
5. Verify prep changes on the native sheet refresh the HUD's controls/totals and vice versa; test failed updates or rapid duplicate presses. No new console errors.

## New dev.3 live checks (NOT TESTED)
1. Athak: native D&D5e 5.2.5 Healing Word is state 0, Mass Healing Word state 2. With Show Unprepared off, Healing Word must be absent and Mass Healing Word visible. With it on, both visible. Repeat on/off several times without a reload; checkbox and list must agree immediately after each update. Search and collapsed groups may independently hide rows.
2. With Show Unprepared on, click the outlined sun on Healing Word. It should become Prepared (native state 1), not Always Prepared (2). Click the solid sun to return to 0. With the filter on the spell stays visible; with the filter off, preparation cannot be changed from the HUD. Native sheet and counts must match with no slot change. Always Prepared must remain locked.
3. Drag the bottom grip with docked HUD; category lists should grow vertically while width stays unchanged, with all controls accessible. Switch categories, close/reopen, refresh client; height retained. Drag top grip with HUD floating near bottom. Test zoom, small window, viewport resize, active effects strip, minimum and maximum size; ensure no clipping beyond available viewport. Double-click or Home resets automatic size. Arrow keys resize.
4. Repeat ordinary Cast, Favorites, Recent, Equip, Attune, hotbar, slot shields and group visibility checks as a GM and player. Confirm no new console errors.
5. If observed filtering still differs from native state, report checkbox state, native stored/effective values, any [ZFT] Spell browser did not synchronize after retry warning, and whether manual window.ZFTActionHud.refresh() corrects it. Local testing cannot prove the live cause.

## New dev.4 live checks (NOT TESTED)
1. With Show Unprepared off, verify ordinary prepared spells have a solid sun icon and Always Prepared has a certificate. Click a prepared spell's status icon; it must remain prepared and visible. Tooltip must explain how to enable editing. Native character sheet and counts must be unchanged.
2. Turn Show Unprepared on. Leveled ordinary spells show a solid or outlined sun. Toggle a spell both ways; it stays visible and the icon, native data and counters change together. Always Prepared remains locked. With Show Unprepared off, unprepared spells disappear and prepared status is read-only.
3. Try a rapid filter change followed by an old status click; no hidden-spell preparation change may occur. Player ownership and other controls remain unchanged.
4. Expand All and Collapse All are icon-only compact 25px title-bar controls, with accessible tooltips. Verify familiar order, group persistence, search, category switching, browser height resizing and unchanged width. No standalone full-width expansion row.
5. Retest Favorites, hotbar, native casting, slots and equipment controls; no new console errors.

## Current dev.5 live checks (NOT TESTED)

1. V13 Build 351 / D&D5e 5.2.5, owned caster: enable Show Unprepared only. Both prepared and unprepared spells are visible; all preparation icons read-only. Uncheck again, then check Edit Preparation. Show Unprepared must check automatically and be disabled until editing ends. Always Prepared remains locked.
2. While editing, click one eligible spell icon, wait for its state to update, and click it again with the cursor held at exactly the same location. Repeat at least four times; expected native states alternate 0/1, the icon changes without a pointer leave, the class preparation total follows, no slots are spent, and the spell remains visible. Try one click while the previous update is still pending; the duplicate must not trigger an additional write. Confirm native character sheet matches.
3. Uncheck Edit Preparation; Show Unprepared remains checked and usable, but icons cannot change state. Now turn Show Unprepared off; only unprepared spells vanish. Reload with visibility on: editing must be off. Switch Actors or close the HUD while editing: must reset to off. Observer must not be able to enter edit mode. If visibility is turned off externally from Module Settings while editing, mode locks.
4. Expand All and Collapse All show their labels and icons in the header; no full-width row. Test both, a small HUD/zoom and vertical resizing. Continue existing group persistence, search, native casting, favorites, hotbar and slot/equipment regression checks.
5. If stationary-pointer behavior still fails, report the native Item prepared value, whether icon changes, whether the next click works after the first state visibly changes, and any [ZFT] browser-console warning. The local tests do not run Foundry AppV2 or actual game-system hooks.

Rollback: restore backed-up dev.4, dev.3, dev.2, dev.1 or stable 0.1.1. No new Actor flags or world-level settings. Native spell preparation changes made during testing remain on the character; reverse them in the native sheet if desired.
