# ZFT Action HUD 14.0.0-dev.1

Evidence: locally validated development build; live acceptance pending.

## Source and target

- Base: `LuvacZantor/zft-action-hud`, `develop-v14`, commit `853ef7ae845295738c95c2a5d2f3635c54a7b551` (stable V13 0.1.1 with player-click fix).
- Target: Foundry 14.371, Node 24.22.3, D&D5e 6.1.1. No verified manifest field is claimed before live testing.
- ZIP channel: complete manual extraction; `zft-action-hud/module.json` is inside one wrapper directory.
- All 50 original paths are retained. Six WebP textures are byte-for-byte preserved. CSS changes only its version comment. Settings, flag schema, module ID, public API, native execution and existing historical documentation remain.
- Local work only. No GitHub commit, push, merge, tag, release, server deployment or production-data operation was performed.

## Runtime changes

1. V14 duration units, native localized descriptions and event-only expiry labels. Time reaching zero does not independently expire/delete an effect.
2. Concealed, disabled, inactive and suppressed effects are excluded, including the generic status fallback. Native applicable Item effects can appear read-only; source definitions cannot be deleted from the HUD.
3. Typed native origin references cannot highlight a coincidentally matching Item ID on another Actor. Effect descriptions receive relative document/roll data during native enrichment; the existing sanitizer remains.
4. Hidden Items/Activities and the native Cast spellbook preference govern browser/preview visibility. Temporarily hidden shortcuts keep their stored identities. Cached spell clones do not become standalone casts when their source is hidden or missing.
5. Unavailable Item/Activity actions cannot fall through to posting a misleading native card. Available actions still delegate to native Item/Activity methods, with native cancellation and resource consumption.
6. Actor/Item/effect refresh and combat-profile matching use full Actor UUIDs where available, distinguishing unlinked tokens from the same base Actor.
7. HP confirmation describes native condition, concentration and death-save behavior. HP calculations and native Actor updates remain unchanged.

Macro execution remains native, with existing native permissions. Foundry 14.371 approval behavior must be checked live; the HUD neither grants approvals nor evaluates command strings separately. An undefined Macro return remains valid because ordinary script macros need not return a value.

## Installation and first test

Use the independent V14 lab and its existing V14 Actors. Keep the current module folder as a rollback copy outside `Data/modules/`. Stop the V14 instance before replacing its module folder, extract this ZIP into `Data/modules/`, restart V14 and hard-refresh each browser. Confirm ZFT Action HUD shows version `14.0.0-dev.1`. Do not install this build in V13.

Start with these checks, in order:

1. Select an owned V14 character token. Confirm the HUD, categories and custom hotbar appear. Open settings and click several controls. Repeat as a Player; report any blocked click or red `[ZFT]` console error.
2. Use a weapon and an ordinary spell. Confirm the native workflow opens and resources are consumed once. Cancel another use and confirm no spending or false Recent entry.
3. Check an existing Favorite and profile, switch profiles, reload, and confirm assignments, colors, divider labels and theme remain. With an unlocked hotbar, drag one item/check/macro and test it.
4. Apply a timed native effect. Confirm minutes, rounds and turns are labeled correctly. Test native turn-boundary expiry. Right-click an owned Actor effect and cancel, then confirm removal. Item-supplied effects should identify their source and refuse removal from the HUD.
5. Open Shared/GM macro libraries. Test a permitted macro and a Player-authored script macro requiring native approval on 14.371. Confirm denied execution remains denied.

Broader acceptance remains: all seven themes/textures and scales, GM/Player clients, linked/unlinked Actors, assigned-character fallback, antimagic/attunement/identification/rider changes, HP at zero and healing, inspiration permissions, normal/pact slots, custom resources, combat-profile transitions, maintenance backup/cancel, and the pinned automation stack. DAE 14.6.10, Midi-QOL 14.7.1, CAT 0.1.11, CPR V14 beta 2.1.11, SocketLib 1.1.4 and libWrapper 1.13.5.1 are lab integration targets, not new HUD dependencies.

## Validation and reproduction

Run `node --test tests/v14-compatibility.test.mjs` or `python3 tools/build.py` from the module directory. Python 3 and Node 24 are sufficient; no runtime npm installation is needed. The build recipe verifies baseline preservation, imports, versions, JS/JSON, assets and ZIP integrity, then runs the tests against a clean ZIP extraction. Its adjacent machine-readable report records source and archive hashes.

Tests use actual module code with source/API-shaped fixtures and limited Foundry boundary stubs. They do not simulate the full engine, prove browser rendering, certify 14.371 approvals, or establish gameplay acceptance. CSS geometry is checked against the exact stable baseline. A full standalone CSS/Handlebars compiler is not bundled; native Foundry rendering remains a live check.

No new persistent schema or data migration was introduced. Existing idempotent legacy Favorites/hotbar migration remains as in 0.1.1. Roll back by restoring the saved module folder in the V14 lab; restore a lab data backup as well if testing deliberately changed Actor values or profiles. V13 production is unaffected.

## References

- [V14 duration contract](https://foundryvtt.com/api/v14/interfaces/foundry.documents.types.ActiveEffectDuration.html)
- [Foundry 14.371 changes](https://foundryvtt.com/releases/14.371)
- [Pinned official D&D5e 6.1.1 implementation](https://github.com/foundryvtt/dnd5e/tree/bc1b2c921e2f306dc5079f8de883ad64607118a6)
- [Stable source baseline](https://github.com/LuvacZantor/zft-action-hud/tree/853ef7ae845295738c95c2a5d2f3635c54a7b551)
