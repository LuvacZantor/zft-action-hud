# ZFT Action HUD 14.0.0-dev.3

Local V14 candidate. Target Core 14.371 / D&D5e 6.1.1. No GitHub write, deployment, tag or stable release. Base: develop-v14 e8a08ba7ce76a36d1145703bfbf39582142a8b0b (14.0.0-dev.2).

## Correction

Dev.2's effect strip accepts native conditions and temporary effects and hides permanent passive bonuses. Critical Fumbles reminders deliberately have no mechanical changes or duration, so that filter excluded them. This affected target/roller/ally critical reminders and fumbles.

Dev.3 recognizes the existing flags.zft-critical-fumbles.managed === true and reminderEffect === true values as an informational reminder. It does not depend on Critical Fumbles being enabled, modify existing effects, add a condition or duration, or make every permanent effect visible. Existing reminders become eligible for display on their recipient Actor.

Native active, disabled, suppressed and concealed checks remain authoritative. Native Item-supplied effects remain read-only. Right-click removal still requires ownership, checks the exact displayed Actor/effect ID and asks for confirmation. Selecting a different token still selects that Actor's HUD; merely targeting a creature does not switch the HUD's Actor.

## Preservation

All prior action/Item/Activity/roll workflows, settings, profiles, Favorites, source highlights, tooltip enrichment, document UUID refresh, themes, six texture assets and public APIs remain. CSS geometry and theme bytes are unchanged apart from the version comment. No Actor/world migration or new setting/dependency.

The historical dev.2 build notes and handoff are copied byte-for-byte under docs/history. Existing frozen reports and V13 baseline metadata remain. See DEVELOPMENT_HANDOFF.md for provenance.

## Install and first tests

1. Back up the existing V14 lab module. Extract the complete zft-action-hud-v14.0.0-dev.3.zip into that lab's Data/modules, restart V14 for the manifest and refresh clients. Confirm version 14.0.0-dev.3.
2. Select the token that actually received a critical reminder. The reminder icon should appear in that token's Action HUD. Test existing and newly created target/roller/ally reminders.
3. Trigger a fumble and select its rolling token. Its reminder should appear too. Hover should retain its description, with no invented countdown or mechanical effect.
4. Disable/suppress/conceal a test effect through the native controls and verify it disappears appropriately. Ordinary permanent Item bonuses should remain hidden while still applying; native conditions and timed effects should remain visible.
5. As an owner, cancel then confirm right-click removal of a test reminder. Only that recipient's effect may be removed. Player permissions and Critical Fumbles' existing history-removal prompt remain intact.

## Evidence

61 local regression tests pass, including the previous 49 cases and reminders on all recipient types, synthetic Actor identity, visibility guards, exact-instance removal and ownership. Tests exercise actual adapters/control methods with native-shaped fixtures. The build runs the same suite from the extracted ZIP.

Native Foundry GM/player rendering and current automation integration remain NOT TESTED. No fresh browser layout pass is claimed; the HUD's original stylesheet geometry is protected by hash. Roll back by restoring the previous V14 module. If testing deliberately changes Actor data, restore its matching lab backup as needed.
