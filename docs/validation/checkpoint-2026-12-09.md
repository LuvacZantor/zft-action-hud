# December 9 V14 development source checkpoint

Repository: `LuvacZantor/zft-action-hud`. Branch: `develop-v14`. Version: `14.0.0-dev.3`.
Date: 2026-12-09 (America/New_York). This document owns the source-checkpoint closeout; [the build-time handoff](../DEVELOPMENT_HANDOFF.md) retains the original implementation and test details. Read the actual branch HEAD for this commit identity. No stable promotion, tag, release, installation or production change is included.

## Delivered build and evidence

- Complete manual-install archive: `zft-action-hud-v14.0.0-dev.3.zip`.
- Size: 2,405,202 bytes; 62 files.
- SHA-256: `38c0efed05f03558210af6c63c8886daab52f4445516ed9200dce5290830759b`.
- Source and clean extracted ZIP suites: 61 passed, zero failures. The paired check exercised actual Critical Fumbles effect construction through the HUD adapter for target, roller, ally and fumble recipients. Local fixtures do not establish live Foundry acceptance.
- Target: Core 14.371 / D&D5e 6.1.1 / Node 24.22.3. No fresh runtime diagnostics or production package inventory were captured for this checkpoint.
- [Frozen archive inventory/build report](delivered-14.0.0-dev.3.json) retains packaged hashes and build-time results. Build-time statements that changes were not remote remain historical evidence.

All delivered runtime code, manifest, settings, assets, tests, build recipes and original/reference files are retained exactly. The only edits to delivered paths for this checkpoint are README navigation. Added checkpoint documentation means a fresh all-files ZIP of the repository is not claimed to have the delivered archive hash. The delivered ZIP remains unchanged; no replacement archive is issued under the same version.

## Implemented scope

The effects adapter includes owned managed Critical Fumbles reminders, including existing crits and fumbles without a native duration or condition. Disabled, suppressed, concealed and inactive effects remain excluded. Recipient ownership, native confirmation/removal, permanent-passive filtering, settings, profiles, themes, stylesheet geometry and all six texture assets are retained. No fake duration, status, effect change or data migration is introduced.

## Resume and remaining acceptance

The owner screenshot shows Chat, Combat Log, Raised Hands and Crits fitting one horizontal row. It does not establish every button, native popout, keyboard, badge or player control works. No native Chat width change was made. Test actual critical/fumble recipient HUD display, tooltip and confirmed removal, then the retained history/permissions and native Chat controls with GM/player clients in the V14 lab. Broader integrations and multiple real clients remain pending.

Raised Hands 14.0.0-dev.3 has a separate owner-reported width defect: its embedded content shrinks to contents and leaves unused space on the left. A full-width queue correction is queued, not coded or built. Its module handoff records the next scope. Do not fold an untested width change into these delivered versions.

Combat Log 14.0.0-dev.5, Raised Hands 14.0.0-dev.3 and Round Initiative 14.0.0-dev.2 were already committed on their develop-v14 branches on December 7. Preserve their existing source checkpoints. The initiative-history screenshot explicitly withdrawn by the owner supplies no new defect or acceptance claim.

Future runtime changes require a new dev number. Preserve all historical versions, main/V13, IDs/UUIDs, flags/settings, history, user content and original source. Further GitHub operations require their own scoped authorization.
