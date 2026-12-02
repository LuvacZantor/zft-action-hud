# ZFT Action HUD 14.0.0-dev.2

Status: locally validated development checkpoint; broader live acceptance pending. Source is committed on `develop-v14` under owner approval. See [development handoff](DEVELOPMENT_HANDOFF.md). Target: Foundry 14.371 and D&D5e 6.1.1. No verified manifest field is claimed.

## Scope

The effects row above the HUD now shows applied conditions and temporary buffs/debuffs. Untimed native conditions remain visible. Permanent passive bonuses on Items or Actor features are hidden from that row. Native temporary classification is authoritative, with duration/expiry fallback only when that classification is absent. No display decision uses names such as “Bless” or “Protection.”

All active effects continue to apply normally. Active-source highlights still account for passive Item bonuses. Disabled, suppressed, concealed and inactive effects remain excluded. Native Item-supplied temporary effects remain read-only in the HUD; their source definitions cannot be removed from this row.

The heading now displays V14 using the runtime version's generation, with the exact build version available in its tooltip. This corrects the old fixed V13 label without altering HUD geometry or themes.

## Baseline and preservation

- Previous delivered build: 14.0.0-dev.1, ZIP SHA-256 `a7f35ce54825a4376746fda49698c2219e3da2dae05ccfc1411039ccbf034290`.
- Original repository baseline: `LuvacZantor/zft-action-hud`, `develop-v14`, `853ef7ae845295738c95c2a5d2f3635c54a7b551`, stable 0.1.1.
- Retains all dev.1 native action/roll/Macro workflows, exact Cast references, duration handling, source-safe effect removal, UUID refresh fixes, profiles, Favorites, settings and flags.
- Retains all original files and six original WebP textures. CSS geometry is identical to stable 0.1.1; only the version comment differs.
- No new settings, flags, data migration, effect mutation or server operation. The owner authorized a source checkpoint on `develop-v14` after delivery; no merge, tag or release.
- [Previous build notes](history/BUILD-NOTES-14.0.0-dev.1.md) are preserved as historical evidence, including the broader effect enumeration introduced in that build.

## Reported evidence

The owner supplied a screenshot showing dev.1 rendering on Merrick Clay, with a crowded row of effect icons and the stale V13 label. The source comparison confirmed broader applicable Item-effect enumeration and the fixed label. This does not establish all-feature or multiplayer acceptance. Dev.2 remains pending owner testing.

## Install and quick test

1. Use the independent V14 lab. Keep the dev.1 module folder as a rollback copy outside `Data/modules/`. Stop V14, extract the complete dev.2 ZIP into `Data/modules/`, restart and hard-refresh the browser.
2. Select Merrick. Confirm the header reads `DEVELOPMENT · V14`, with `14.0.0-dev.2` in its tooltip. Permanent equipment/feature bonus icons should no longer fill the row. The row may be empty if no conditions or temporary effects are active.
3. Apply an untimed native condition, then a timed native buff. Both should appear. Clear/expire them normally and confirm the row updates. Item-supplied temporary buffs are visible but cannot delete their source from the HUD.
4. Confirm an existing permanent item's bonus still appears on the native sheet/roll as before. No bonus should be disabled by hiding its icon. Report any missing condition, stale icon, blocked click or red `[ZFT]` console error.

## Validation and remaining limits

Run `python3 tools/build.py` or `node --test tests/v14-compatibility.test.mjs`. The recipe checks baseline/asset/CSS preservation, JS/JSON, imports and archive integrity and runs regression tests from a clean extraction. Tests use actual helpers with native-shaped fixtures and limited application/dialog stubs; they do not run Foundry. Native rendering, GM/Player workflows, 14.371 Macro approval and full automation integration remain live checks. CSS/Handlebars compilation is not performed; stylesheet geometry is protected by its stable baseline hash.

Rollback by restoring the retained dev.1 module folder. No persistent schema changed. Restore a lab data backup as well if testing deliberately edited Actor values. V13 production and the module `main` branch remain unchanged.
