# ZFT Action HUD V14 development handoff

Checkpoint: December 2, 2026 (America/New_York). Root README owns module branch routing. Active branch: `develop-v14`; version `14.0.0-dev.2`. Owner authorized this development commit and the corresponding migration-list update. This is not a stable release or production qualification.

## Source and artifact

- Base commit: `853ef7ae845295738c95c2a5d2f3635c54a7b551`, stable V13 0.1.1. Preserve `main` and historical V13 releases.
- Delivered manual-install archive: `zft-action-hud-v14.0.0-dev.2.zip`, 2,391,487 bytes, 58 files.
- Archive SHA-256: `1eef0126bc97b83a5fec9f2698ae1f36b4dec23dd39f6c28bb6d2d02e1d0e53a`.
- All runtime code, manifest, templates, stylesheet, settings definitions and six texture assets in this checkpoint match that delivered archive byte-for-byte. Post-delivery changes only refresh README/roadmap/release/build-note checkpoint wording and add this handoff and the frozen validation report.
- The original archive is retained as delivered. This source checkpoint adds documentation, so a fresh archive containing all checkpoint documentation is not claimed to have the original archive hash. No replacement ZIP was generated under the same dev number.
- See [frozen build report](validation/14.0.0-dev.2-build-report.json) for all 58 packaged source hashes, 49 test results and build provenance. Build-time statements in that report and historical notes predate this source commit.

## Implemented

V14 native duration units and expiry labels; concealment/suppression/hidden-action handling; stable saved references while actions are temporarily hidden; safe read-only native Item effects; full Actor UUID matching; accurate native HP side-effect wording. Native Item/Activity/check/Macro execution and resource ownership remain authoritative.

Dev.2 narrows the icon row to applied conditions and temporary buffs/debuffs. Untimed conditions remain visible; permanent passive bonuses continue applying but no longer occupy the row. Active Item highlights still include those bonuses. The heading derives its V14 generation and exact version tooltip from runtime VERSION.

## Evidence and next action

- Local validation PASS: 49 regression tests against clean extracted ZIP, 36 JS/module syntax checks, 81 relative imports, JSON/manifest/version/archive integrity and baseline preservation.
- Owner screenshot showed dev.1 HUD rendering on Merrick and identified passive-effect crowding plus stale V13 text. Dev.2 addresses both; its live retest has not been explicitly reported in this conversation.
- Next: owner retest of dev.2 effects row, untimed condition, timed buff, passive bonus still applying, and V14 heading. Broader GM/player/native-automation acceptance remains pending.
- Target: Foundry 14.371 / D&D5e 6.1.1. No manifest `verified` value is claimed. No live server operation or world migration was performed.

## Preservation

Retain module ID, all 49 setting keys/scopes/defaults, schema-2 profiles, Favorites, Recent, exact Cast references, macro/check shortcuts, hidden slots, colors, divider labels, themes, textures and public `window.ZFTActionHud` API. CSS geometry retains stable 0.1.1's player-click fix. Source effects must not be deleted to hide their icons. No new data migration.

Continue with a new `-dev.N` for future runtime changes. Do not overwrite the delivered dev.2 archive, promote `main`, tag or publish without separate task-specific authorization. Migration evidence and the resulting source commit link are recorded in `LuvacZantor/zri-infrastructure/main/projects/foundry-v14-migration/`.
