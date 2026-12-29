# ZFT Action HUD v0.2.0 | Stable V13

Owner accepted 0.2.0-dev.5 December 29, 2026. Stable promotion retains exactly the tested spell-preparation workflow, visibility, icon controls, repeat-click fix, labeled expand/collapse, resizing and all previous functionality. Only version metadata and documentation differ from dev.5. No V14 change is included in this branch.

# ZFT Action HUD v0.2.0-dev.5 | V13 test build

- Independent Show Unprepared and Edit Preparation controls. Editing automatically shows and locks visibility; ending editing leaves visibility checked and status icons read-only.
- Repeat-click correction uses fresh native Item state, in-place icon synchronization and a mutation-only guard. Pending asynchronous updates remain protected.
- Restore labeled, compact Expand All and Collapse All title-bar buttons with wrap safety. Preserve resizing, existing icons, permissions, native casting, slots and shortcuts.
- Temporary edit mode resets on actor change or HUD closure/reload. V13 live retest pending, V14 and GitHub unchanged.

---

# ZFT Action HUD v0.2.0-dev.4 | V13 test build

- Show Unprepared is the preparation-management gate. Read-only state icons when off; editable ordinary preparation states when on. Protect against delayed, stale and forged HUD clicks. Always Prepared is only configurable on the original Item.
- Replace visible spell preparation words with sheet-style icons and descriptive tooltips.
- Restore compact title-bar Expand All / Collapse All controls; remove full-width toolbar.
- Preserve dev.3 filter reconciliation, resizable browser, native counts and action behavior. V13 live retest pending; no GitHub or V14 changes.

---

# ZFT Action HUD v0.2.0-dev.3 | V13 test build

- Authoritative native preparation-state classifier used for visibility and preparation edits.
- Prepared / Unprepared state labels, not action text. Always Prepared remains read-only.
- Serialized/coalesced HUD refreshes; explicitly re-render after client filter setting commits and native preparation updates.
- Shared client-local vertical category resize handle with viewport and zoom constraints; double-click or Home to reset.
- Preserves dev.2 spell slot controls, group expansion, class totals, Favorites and native casting. V13 live retest pending; no GitHub or V14 changes.

---

# ZFT Action HUD v0.2.0-dev.2 | V13 test build

- Direct owner-only native preparation controls for eligible spells; immutable always-prepared spells identified.
- Native class preparation totals and allowances; no new calculation or custom enforcement.
- Visible labeled Expand All and Collapse All spell-browser buttons.
- Retains dev.1 filter, Favorites, Recent, hotbar, slots and casting behavior. Local package only; V13 live verification pending. V14 unchanged.

---

# ZFT Action HUD v0.2.0-dev.1 | V13 test build

Adds a default-off, client-local Show Unprepared toggle to Spells. See README for scope and TESTING.md for acceptance. Local test build only; no GitHub write, release, or V14 change.

---

# ZFT Action HUD v0.1.1 | Foundry V13

## Patch changes (v0.1.1)

- Fixed a player-client regression where the expanded Foundry V13 scene-navigation interface overlaid and intercepted clicks on the docked Action HUD, custom hotbar and settings window.
- Removed only the `dev.63` `#interface` / `#ui-left` CSS elevation selectors from `styles/hud.css`. Original HUD, custom hotbar and settings window stacking levels (`90`, `92`, and `95`) are unchanged.
- Updated `module.json`, runtime `VERSION` and version-specific console labels to `0.1.1`.
- No Actor data, hotbar profiles, saved settings, action execution, templates, or theme textures were changed.

**Known tradeoff:** Foundry's scene-navigation menu can appear behind the docked Action HUD again. A safer navigation-only stacking fix may be developed and tested separately.

## Validation

- The same CSS regression fix was deployed as `0.1.0-hotfix.1` and confirmed working during the live Foundry V13 session on October 16, 2026.
- Patch promotion and ZIP integrity checks do not independently verify all actions, Macro workflows, or Foundry V14.
- The original hotfix branch remains available for reference.

## Compatibility

- **Foundry VTT:** V13 Build 351 (manifest maximum: V13).
- **D&D5e:** 5.2.5.
- V14 / D&D5e 6.x remains separately unverified.
- Native D&D5e actions continue to drive execution; specific Midi-QOL and Chris's Premades versions are not independently certified.

## Included features (carried forward from v0.1.0)

- Expandable Weapons, Spells, Features, Consumables, Equipment, Inventory, Skills, Abilities, Saves, Tools, Favorites, and Recent menus.
- Character hotbar with Actor-owned Combat, Exploration, Support, and custom profiles, and draggable Item, Macro, Skill, Saving Throw, Ability Check and Tool Check shortcuts.
- Native HP, Inspiration, effects, spell slots, item/activity uses, ammunition and quantity indicators.
- Shared and GM Macro libraries backed by Foundry Macro Directory folders with native sorting.
- Personal themes, positioning, scaling, customizable colors, hover previews, effect tooltips and six packaged WebP theme textures.

## Packaging and installation

The complete `zft-action-hud-v0.1.1.zip` contains a single `zft-action-hud/` top-level directory with all module files, documentation and six theme background WebP images.

Back up the existing module folder, replace it with the complete ZIP's `zft-action-hud/` directory, then restart Foundry if the module version does not update; have all clients hard refresh (`Ctrl+F5`). Avoid merging old hotfix override files into the new installation.

## GitHub release status

`main` now contains the approved `0.1.1` patch source. The `v0.1.1` tag and GitHub Release have **not** been created or published; they require separate owner approval. The previous `v0.1.0` tag remains historical.
