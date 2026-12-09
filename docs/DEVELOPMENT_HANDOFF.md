# ZFT Action HUD V14 dev.3 handoff

Date: 2026-12-09, America/New_York. Active local candidate: 14.0.0-dev.3. Intended source branch: develop-v14. No remote write, installation, promotion, release or production change.

Current branch HEAD was verified as e8a08ba7ce76a36d1145703bfbf39582142a8b0b, 14.0.0-dev.2. All 60 repository paths were acquired at that immutable commit using the connected GitHub tools with Git-blob checks. All six WebP assets were acquired as exact bytes. The older original V13 0.1.1 preservation baseline at 853ef7ae845295738c95c2a5d2f3635c54a7b551 is still recorded in tools/build-inputs.json.

The dev.2 adapter excluded untimed informational reminders. The only functional runtime change is an explicit owned Critical Fumbles reminder classification in scripts/adapters/dnd5e-effects.js. All existing active/concealed/suppressed and ownership/removal logic remains unchanged. Source Actor, recipient and effect IDs are not rewritten. Both critical and fumble reminders, including existing instances, are supported without assigning fake mechanics or durations.

Version fields, current documentation, tests, the CSS version comment and build metadata/recipe are updated to 14.0.0-dev.3. The original dev.2 build notes and handoff are preserved under docs/history. Frozen reports, other runtime source, templates, theme geometry, settings, profiles, flag namespaces and six textures remain unchanged.

The local suite has 61 passing tests, up from 49. Additional cases cover target, roller and ally reminders, fumbles, suppression/concealment/disabled states, flag/name false positives, synthetic Actor UUID refresh, confirmation/cancellation and recipient-only removal. The build validates JSON, JS syntax, imports, templates/assets, protected settings/CSS/asset bytes, archive CRC and extracted-source tests. The external paired delivery report records final ZIP hashes and file inventories.

Target: Core 14.371 / D&D5e 6.1.1 / Node 24.22.3. Evidence is locally-validated. Actual Foundry GM/player, native automation and rendered UI acceptance remain pending. No new runtime dependency, world/client setting, data schema or storage mechanism.

The accompanying Critical Fumbles 14.0.0-dev.2 adds an independent Sidebar Tab / Within Chat client setting and a compact Crits provider. The HUD fix is independent: it can display correctly flagged reminders created by earlier Critical Fumbles builds. Existing Combat Log and Raised Hands builds do not require modification for that provider.

Next: install both complete development ZIPs only in the V14 lab and test existing/new critical and fumble reminders on the selected recipient's HUD; then test the four-view Chat row and all retained history/permission controls. Main/V13 remains untouched. Any later GitHub checkpoint requires fresh explicit repo/branch/path approval.
