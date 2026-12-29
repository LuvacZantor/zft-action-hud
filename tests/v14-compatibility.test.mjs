import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { describeDuration, compactEffectDuration, getActiveEffects, effectBelongsInStrip } from '../scripts/adapters/dnd5e-effects.js';
import { collectSpellActions } from '../scripts/adapters/dnd5e-spells.js';
import { dnd5eAdapter } from '../scripts/adapters/dnd5e.js';
import { collectActivitySummaries } from '../scripts/adapters/dnd5e-activity-preview.js';
import { rollDnd5eCheck } from '../scripts/adapters/dnd5e-checks.js';
import { adjustDnd5eHp, calculateHpUpdate } from '../scripts/adapters/dnd5e-hp.js';
import { setDnd5eInspiration } from '../scripts/adapters/dnd5e-inspiration.js';
import { adjustDnd5eSpellSlot } from '../scripts/adapters/dnd5e-spell-slots.js';
import { remainingUses } from '../scripts/adapters/dnd5e-visibility.js';
import { registerSettings, VERSION } from '../scripts/core/settings.js';
import { sameActor, effectAffectsActor } from '../scripts/core/document-context.js';
import { actionReference, resolveActionReference, resolveFavoriteIds, saveFavorites,
  hotbarProfiles, saveHotbarDimensions, ensureHotbarProfiles } from '../scripts/core/actor-quick-access.js';
import { CombatProfileCoordinator } from '../scripts/core/combat-profile.js';
import { executeHotbarMacro } from '../scripts/core/macro-hotbar.js';
import { registerSystemAdapter } from '../scripts/adapters/registry.js';

// Only the AppV2 class declaration and dialog boundary are stubbed. These tests
// exercise actual module helpers; they do not run Foundry or certify integrations.
globalThis.foundry = { applications: { api: {
  ApplicationV2: class { async _prepareContext() { return {}; } }, HandlebarsApplicationMixin: Base => Base,
  DialogV2: { confirm: async () => true }
} } };
const { ZFTActionHud } = await import('../scripts/core/hud-app.js');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const baselineSettings = JSON.parse(fs.readFileSync(path.join(root, 'tests/fixtures/v13-settings.json')));
const buildInputs = JSON.parse(fs.readFileSync(path.join(root, 'tools/build-inputs.json')));
let settings, writes, warnings;
beforeEach(() => {
  settings = new Map(baselineSettings.map(x => [x.key, structuredClone(x.default)]));
  writes = []; warnings = [];
  globalThis.game = { system: { id: 'dnd5e' }, user: { id: 'player', isGM: false },
    settings: { get: (_, key) => settings.get(key), set: async (_, key, value) => {
      writes.push({ key, value }); settings.set(key, value);
    } }, i18n: { localize: x => x } };
  globalThis.CONFIG = { statusEffects: [], DND5E: {} };
  globalThis.ui = { notifications: { warn: x => warnings.push(x), error: x => warnings.push(x) } };
  globalThis.canvas = { tokens: { controlled: [] } };
  globalThis.foundry.applications.api.DialogV2.confirm = async () => true;
  registerSystemAdapter(dnd5eAdapter);
});

function actor(overrides = {}) {
  return { id: 'pc', uuid: 'Actor.pc', isOwner: true, items: new Map(), effects: new Map(),
    statuses: new Set(), system: {}, getRollData: () => ({}), ...overrides };
}
function effect(owner, id, overrides = {}) {
  return { id, uuid: `${owner.uuid}.ActiveEffect.${id}`, parent: owner, actor: owner,
    name: 'Effect', active: true, isTemporary: true, disabled: false, isSuppressed: false, isConcealed: false,
    duration: {}, statuses: new Set(), ...overrides };
}
function castingFixture() {
  const a = actor();
  const cast = { id: 'cast1', type: 'cast', name: 'Granted spell', canUse: true,
    isHidden: false, displayInSpellbook: true, spell: { spellbook: true }, uses: {} };
  const source = { id: 'feature', uuid: `${a.uuid}.Item.feature`, isOwner: true,
    name: 'Feature', type: 'feat', img: 'feature.webp', system: { activities: new Map([['cast1', cast]]) } };
  const cached = { id: 'cached', isOwner: true, name: 'Granted spell', type: 'spell', img: 'spell.webp',
    flags: { dnd5e: { cachedFor: 'Item.feature.Activity.cast1' } }, system: { prepared: 1, level: 1 } };
  a.items.set(source.id, source); a.items.set(cached.id, cached);
  return { a, cast, source, cached, id: 'cast:feature:cast1' };
}

for (const [units, remaining, expected] of [['minutes', 2, '2m'], ['rounds', 3, '3r'],
  ['turns', 2, '2t'], ['hours', 2, '2h'], ['days', 4, '4d'], ['months', 1, '1mo'], ['years', 1, '1y']]) {
  test(`V14 duration ${units} retains its native unit and localized label`, () => {
    const e = { duration: { units, remaining, value: remaining, label: 'Localized native label' } };
    assert.equal(compactEffectDuration(e), expected);
    assert.equal(describeDuration(e), 'Localized native label');
  });
}
test('V14 seconds use calendar-aware compact formatting', () => {
  game.time = { calendar: { days: { secondsPerMinute: 100, minutesPerHour: 10, hoursPerDay: 10 } } };
  assert.equal(compactEffectDuration({ duration: { units: 'seconds', remaining: 200 } }), '2m');
});
test('event-only expiry keeps its native description without a fake countdown', () => {
  const e = { duration: { units: 'turns', value: null, remaining: Infinity, expiry: 'targetTurnEnd',
    expired: false, label: 'End of Your Next Turn' } };
  assert.equal(describeDuration(e), 'End of Your Next Turn');
  assert.equal(compactEffectDuration(e), '');
});
test('zero countdown awaiting an expiry event is not called expired', () => {
  const e = { duration: { units: 'turns', remaining: 0, expired: false, expiry: 'turnEnd' } };
  assert.equal(describeDuration(e), 'Awaiting expiry event');
  assert.equal(compactEffectDuration(e), '');
});
test('native expired state and absent remaining never show a total as a countdown', () => {
  assert.equal(describeDuration({ duration: { units: 'minutes', remaining: 2, expired: true } }), 'Expired');
  assert.equal(compactEffectDuration({ duration: { units: 'minutes', remaining: 2, expired: true } }), '');
  assert.equal(compactEffectDuration({ duration: { units: 'minutes', value: 5 } }), '');
});
test('legacy second durations retain their existing formatting', () => {
  const e = { duration: { type: 'seconds', remaining: 120, seconds: 180 } };
  assert.equal(describeDuration(e), '2m left'); assert.equal(compactEffectDuration(e), '2m');
});
for (const state of [{ isConcealed: true }, { isSuppressed: true }, { disabled: true }, { active: false }]) {
  test(`effect ${Object.keys(state)[0]} cannot reappear through status fallback`, () => {
    const a = actor({ statuses: new Set(['hidden-status']) });
    const e = effect(a, 'hidden', { ...state, statuses: new Set(['hidden-status']) });
    a.effects.set(e.id, e);
    const result = getActiveEffects(a, [{ id: 'hidden-status', img: 'icons/svg/aura-other.svg', name: 'Hidden' }]);
    assert.deepEqual(result.effects, []);
  });
}
test('direct Actor effects retain IDs and native Item effects are read-only and deduplicated', () => {
  const a = actor(); const direct = effect(a, 'direct');
  const item = { id: 'host', uuid: `${a.uuid}.Item.host`, actor: a, name: 'Host' };
  a.items.set(item.id, item);
  const granted = effect(a, 'granted', { parent: item, item, uuid: `${item.uuid}.ActiveEffect.granted` });
  a.effects.set(direct.id, direct); a.allApplicableEffects = () => [direct, granted];
  const result = getActiveEffects(a);
  assert.equal(result.effects.length, 2);
  assert.equal(result.effects[0].id, 'effect:direct'); assert.equal(result.effects[0].canRemove, true);
  assert.equal(result.effects[1].canRemove, false);
  assert.ok(result.activeItemIds.has('host'));
});
test('reading native applicable effects does not mutate an array-backed Actor collection', () => {
  const a = actor({ effects: [] }); const item = { uuid: `${a.uuid}.Item.host`, actor: a };
  a.allApplicableEffects = () => [effect(a, 'granted', { parent: item })];
  getActiveEffects(a); assert.equal(a.effects.length, 0);
});
test('structured native origins highlight the correct local source, not a colliding foreign ID', () => {
  const a = actor(); a.items.set('same', { id: 'same', name: 'Local' });
  const e = effect(a, 'origin', { system: { origin: { item: 'Actor.other.Item.same' } } });
  a.effects.set(e.id, e); assert.equal(getActiveEffects(a).activeItemIds.size, 0);
  e.system.origin.item = `${a.uuid}.Item.same`;
  assert.ok(getActiveEffects(a).activeItemIds.has('same'));
});
test('removing an Item-granted effect never opens confirmation or deletes its definition', async () => {
  const a = actor(); let deleted = 0, confirmed = 0;
  const item = { uuid: `${a.uuid}.Item.host`, actor: a };
  const e = effect(a, 'granted', { parent: item, uuid: `${item.uuid}.ActiveEffect.granted`, delete: async () => deleted++ });
  a.allApplicableEffects = () => [e];
  foundry.applications.api.DialogV2.confirm = async () => { confirmed++; return true; };
  const key = getActiveEffects(a).effects[0].id;
  assert.equal(await ZFTActionHud.prototype._removeEffect.call({ _actor: a }, key), false);
  assert.equal(deleted, 0); assert.equal(confirmed, 0);
});
test('effect removal cancel and expiration during confirmation make no mutation', async () => {
  const a = actor(); let deleted = 0;
  const e = effect(a, 'direct', { delete: async () => deleted++ }); a.effects.set(e.id, e);
  const hud = { _actor: a, refresh: async () => {} };
  foundry.applications.api.DialogV2.confirm = async () => false;
  assert.equal(await ZFTActionHud.prototype._removeEffect.call(hud, 'effect:direct'), false);
  foundry.applications.api.DialogV2.confirm = async () => { a.effects.delete('direct'); return true; };
  assert.equal(await ZFTActionHud.prototype._removeEffect.call(hud, 'effect:direct'), false);
  assert.equal(deleted, 0);
});
test('an owned direct effect is deleted once after confirmation', async () => {
  const a = actor(); let deleted = 0;
  const e = effect(a, 'direct', { delete: async () => { deleted++; a.effects.delete('direct'); } });
  a.effects.set(e.id, e);
  assert.equal(await ZFTActionHud.prototype._removeEffect.call({ _actor: a, refresh: async () => {} }, 'effect:direct'), true);
  assert.equal(deleted, 1);
});
test('hidden item and hidden Cast disappear without showing their cached spell as orphaned', () => {
  const { a, source, cast } = castingFixture();
  source.isHidden = true; assert.deepEqual(collectSpellActions([...a.items.values()]), []);
  source.isHidden = false; cast.isHidden = true;
  assert.deepEqual(collectSpellActions([...a.items.values()]), []);
});
test('native spellbook preference is respected and ordinary spells remain', () => {
  const { a, cast } = castingFixture(); cast.displayInSpellbook = false;
  assert.deepEqual(collectSpellActions([...a.items.values()]), []);
  a.items.set('ordinary', { id: 'ordinary', type: 'spell', name: 'Ordinary', system: { level: 1, method: 'spell' } });
  assert.equal(collectSpellActions([...a.items.values()])[0].id, 'ordinary');
});
test('saved Cast Favorites survive temporary hiding and another Favorite edit', async () => {
  const { a, cast, id } = castingFixture(); const ref = actionReference(a, id, dnd5eAdapter);
  const flags = { favorites: [ref] }; a.getFlag = (_, key) => flags[key];
  a.setFlag = async (_, key, value) => { flags[key] = value; };
  cast.isHidden = true;
  assert.equal(dnd5eAdapter.getItemPreview(a, id), null);
  assert.equal(resolveActionReference(a, ref, dnd5eAdapter), id);
  assert.deepEqual(resolveFavoriteIds(a, dnd5eAdapter), [id]);
  await saveFavorites(a, resolveFavoriteIds(a, dnd5eAdapter), dnd5eAdapter);
  assert.equal(flags.favorites[0].id, id);
  cast.isHidden = false; assert.equal(dnd5eAdapter.getItemPreview(a, id).id, id);
});
test('hidden ordinary items are absent from categories and cannot be used', async () => {
  const a = actor(); let uses = 0;
  const item = { id: 'hidden', type: 'feat', isOwner: true, isHidden: true,
    name: 'Hidden rider', system: {}, use: async () => { uses++; } };
  a.items.set(item.id, item);
  assert.equal(dnd5eAdapter.getCategories(a).flatMap(c => c.groups).flatMap(g => g.items).length, 0);
  assert.equal((await dnd5eAdapter.executeItem(a, item.id)).status, 'unavailable');
  assert.equal(uses, 0);
});
test('all unavailable activities do not fall through to a misleading native card', async () => {
  const a = actor(); let uses = 0;
  a.items.set('item', { id: 'item', isOwner: true, system: { activities: [{ isHidden: true, canUse: false }] },
    use: async () => { uses++; } });
  assert.equal((await dnd5eAdapter.executeItem(a, 'item')).status, 'unavailable'); assert.equal(uses, 0);
});
test('normal Item use and Cast use delegate exactly once and preserve native cancellation', async () => {
  const { a, cast, source, id } = castingFixture(); let itemUses = 0, castUses = 0;
  cast.use = async () => { castUses++; return {}; };
  source.use = async () => { itemUses++; return {}; };
  assert.equal((await dnd5eAdapter.executeItem(a, source.id)).status, 'used');
  assert.equal((await dnd5eAdapter.executeItem(a, id)).status, 'used');
  assert.equal(itemUses, 1); assert.equal(castUses, 1);
  cast.use = async () => undefined;
  assert.equal((await dnd5eAdapter.executeItem(a, id)).status, 'cancelled');
});
test('a missing Cast source never makes a cached clone independently executable', async () => {
  const { a, cached } = castingFixture(); a.items.delete('feature'); let uses = 0;
  cached.use = async () => { uses++; };
  assert.equal((await dnd5eAdapter.executeItem(a, cached.id)).status, 'source-missing'); assert.equal(uses, 0);
});
test('activity previews omit hidden rider details', () => {
  const item = { system: { activities: [{ id: 'hidden', type: 'utility', isHidden: true }, { id: 'visible', type: 'utility' }] } };
  assert.deepEqual(collectActivitySummaries(item).map(x => x.id), ['visible']);
});
test('UUID comparisons separate synthetic Actors sharing one base ID', () => {
  const a = actor({ uuid: 'Scene.s.Token.a.Actor.pc' }), b = actor({ uuid: 'Scene.s.Token.b.Actor.pc' });
  assert.equal(sameActor(a, b), false);
  assert.equal(effectAffectsActor({ parent: { actor: a } }, a), true);
  assert.equal(effectAffectsActor({ actor: b, parent: b }, a), false);
});
test('combat auto-profile ignores a different unlinked token from the same base Actor', async () => {
  const a = actor({ isToken: true, uuid: 'Scene.s.Token.a.Actor.pc' }); let switches = 0;
  game.combat = { id: 'combat', started: true, combatants: [{ actor: actor({ isToken: true, uuid: 'Scene.s.Token.b.Actor.pc' }) }] };
  const coordinator = new CombatProfileCoordinator({ actor: a, switchForCombat: async () => switches++ });
  await coordinator.sync(); assert.equal(switches, 0);
});
test('temp-HP-first damage writes only native HP fields and respects ownership', async () => {
  const changes = []; const a = actor({ system: { attributes: { hp: { value: 10, max: 20, temp: 4, tempmax: 0 } } }, update: async patch => changes.push(patch) });
  await adjustDnd5eHp(a, 'damage', 7);
  assert.deepEqual(changes, [{ 'system.attributes.hp.temp': 0, 'system.attributes.hp.value': 7 }]);
  a.isOwner = false; assert.equal((await adjustDnd5eHp(a, 'zero')).status, 'denied'); assert.equal(changes.length, 1);
  assert.equal(calculateHpUpdate(a.system.attributes.hp, 'damage', NaN), null);
});
test('native spell-slot bounds and spent/max resource values remain intact', async () => {
  const changes = []; const a = actor({ system: { spells: { spell1: { max: 4, value: 0 } } }, update: async x => changes.push(x) });
  assert.equal(await adjustDnd5eSpellSlot(a, 'spell1', -1), false);
  await adjustDnd5eSpellSlot(a, 'spell1', 1);
  assert.deepEqual(changes, [{ 'system.spells.spell1.value': 1 }]);
  assert.deepEqual(remainingUses({ spent: 2, max: 5 }), { remaining: 3, maximum: 5 });
});
test('players can spend Inspiration but cannot grant it', async () => {
  const changes = []; const a = actor({ system: { attributes: { inspiration: false } }, update: async x => changes.push(x) });
  assert.equal((await setDnd5eInspiration(a, true)).status, 'denied');
  a.system.attributes.inspiration = true;
  assert.equal((await setDnd5eInspiration(a, false)).status, 'updated'); assert.equal(changes.length, 1);
});
test('ability/save/skill/tool checks keep object-form native dispatch', async () => {
  const calls = []; const a = actor({ system: { abilities: { str: {} }, skills: { ath: {} }, tools: { smith: {} } } });
  for (const method of ['rollAbilityCheck', 'rollSavingThrow', 'rollSkill', 'rollToolCheck'])
    a[method] = async config => { calls.push({ method, config }); return []; };
  for (const [kind, id] of [['ability', 'str'], ['save', 'str'], ['skill', 'ath'], ['tool', 'smith']]) await rollDnd5eCheck(a, kind, id);
  assert.deepEqual(calls, [{ method: 'rollAbilityCheck', config: { ability: 'str' } }, { method: 'rollSavingThrow', config: { ability: 'str' } },
    { method: 'rollSkill', config: { skill: 'ath' } }, { method: 'rollToolCheck', config: { tool: 'smith' } }]);
});
test('profile shrink/re-expand retains slot 399, divider labels, colors and built-ins', async () => {
  const flags = { hotbarProfiles: { schema: 2, active: 'custom', profiles: [{ id: 'custom', name: 'Custom', rows: 20, columns: 20,
    slots: Array.from({ length: 400 }, (_, n) => ({ id: `item${n}` })), dividers: [1], rowDividers: [1],
    dividerLabels: { columns: { 1: 'Column' }, rows: { 1: 'Row' } }, colors: { 399: '#ABCDEF' }, accent: '#123456' }] } };
  const a = actor({ getFlag: (_, key) => flags[key], setFlag: async (_, key, value) => { flags[key] = structuredClone(value); } });
  const before = JSON.stringify(flags); hotbarProfiles(a); assert.equal(JSON.stringify(flags), before);
  await saveHotbarDimensions(a, { rows: 1, columns: 1 }); await saveHotbarDimensions(a, { rows: 20, columns: 20 });
  const state = hotbarProfiles(a), p = state.profiles.find(p => p.id === 'custom');
  assert.equal(p.slots[399].id, 'item399'); assert.equal(p.colors[399], '#ABCDEF');
  assert.equal(p.dividerLabels.columns[1], 'Column'); assert.equal(p.dividerLabels.rows[1], 'Row');
  assert.deepEqual(state.profiles.slice(0, 3).map(p => p.id), ['combat', 'exploration', 'support']);
  assert.equal(await ensureHotbarProfiles(a), false);
});
test('ambiguous imported references stay unresolved', () => {
  const a = actor({ items: new Map([['a', { id: 'a', name: 'Duplicate', type: 'weapon', img: 'same' }],
    ['b', { id: 'b', name: 'Duplicate', type: 'weapon', img: 'same' }]]) });
  assert.equal(resolveActionReference(a, { id: 'lost', name: 'Duplicate', type: 'weapon', img: 'same' }, { hasAction: () => false }), null);
});
test('Macro execution remains native and cannot bypass native execution denial', async () => {
  let calls = 0; const a = actor(); const macro = { canExecute: false, testUserPermission: () => true,
    execute: async context => { calls++; assert.equal(context.actor, a); } };
  globalThis.fromUuidSync = () => macro; globalThis.fromUuid = async () => macro;
  const ref = { kind: 'macro', id: 'macro:Macro.example', uuid: 'Macro.example' };
  assert.equal((await executeHotbarMacro(ref, { actor: a })).ok, false); assert.equal(calls, 0);
  macro.canExecute = true; assert.equal((await executeHotbarMacro(ref, { actor: a })).ok, true); assert.equal(calls, 1);
});
test('original 49 settings remain byte-for-byte equivalent; 2 client-local preferences added', () => {
  const actual = []; game.settings.register = (module, key, options) => actual.push({ module, key,
    scope: options.scope, type: options.type.name, default: options.default });
  registerSettings();
  const keys = new Set(baselineSettings.map(x => x.key));
  assert.deepEqual(actual.filter(x => keys.has(x.key)), baselineSettings);
  assert.deepEqual(actual.filter(x => !keys.has(x.key)), [
    {module:'zft-action-hud', key:'browserHeight', scope:'client', type:'Number', default:0},
    {module:'zft-action-hud', key:'showUnpreparedSpells', scope:'client', type:'Boolean', default:false}
  ]);
});
test('complete baseline, protected source, theme assets and CSS geometry are preserved', () => {
  for (const file of buildInputs.baselineFiles) {
    const full = path.join(root, file.path); assert.ok(fs.existsSync(full), file.path);
    if (!buildInputs.allowedChangedFiles.includes(file.path)) {
      assert.equal(createHash('sha256').update(fs.readFileSync(full)).digest('hex'), file.sha256, file.path);
    }
  }
  for (const file of buildInputs.portBaselineFiles) {
    const full = path.join(root, file.path); assert.ok(fs.existsSync(full), file.path);
    if (!buildInputs.portChangedFiles.includes(file.path)) {
      assert.equal(createHash('sha256').update(fs.readFileSync(full)).digest('hex'), file.sha256, file.path);
    }
  }
  const cssBody = fs.readFileSync(path.join(root, 'styles/hud.css'), 'utf8').split('\n').slice(1).join('\n');
  assert.equal(createHash('sha256').update(cssBody).digest('hex'), buildInputs.cssBodySha256);
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'module.json')));
  assert.equal(manifest.version, VERSION); assert.equal(VERSION, '14.0.0-dev.4');
  assert.equal(manifest.compatibility.verified, undefined);
  assert.equal(manifest.relationships.systems[0].compatibility.verified, undefined);
});

test('permanent Item bonuses leave the strip while their source stays active', () => {
  const a = actor(); const item = { id: 'ring', uuid: `${a.uuid}.Item.ring`, actor: a, name: 'Ring' };
  a.items.set(item.id, item);
  const passive = effect(a, 'bonus', { parent: item, item, isTemporary: false,
    uuid: `${item.uuid}.ActiveEffect.bonus`, name: 'Permanent resistance' });
  a.allApplicableEffects = () => [passive];
  const result = getActiveEffects(a);
  assert.deepEqual(result.effects, []); assert.ok(result.activeItemIds.has(item.id));
});
test('permanent Actor feature bonuses are hidden without changing their state', () => {
  const a = actor(); const passive = effect(a, 'feat', { isTemporary: false, name: 'Passive feat bonus' });
  a.effects.set(passive.id, passive);
  assert.deepEqual(getActiveEffects(a).effects, []);
  assert.equal(a.effects.get(passive.id), passive); assert.equal(passive.active, true); assert.equal(passive.disabled, false);
});
test('untimed native conditions remain visible', () => {
  const a = actor(); const condition = effect(a, 'poisoned', { type: 'condition', isTemporary: false, duration: {} });
  a.effects.set(condition.id, condition);
  assert.deepEqual(getActiveEffects(a).effects.map(e => e.id), ['effect:poisoned']);
});
test('registered applied statuses remain visible without a temporary duration', () => {
  const a = actor({ statuses: new Set(['poisoned']) });
  const e = effect(a, 'status', { isTemporary: false, statuses: new Set(['poisoned']) });
  a.effects.set(e.id, e);
  const result = getActiveEffects(a, [{ id: 'poisoned', name: 'Poisoned', img: 'icons/svg/poison.svg' }]);
  assert.deepEqual(result.effects.map(e => e.id), ['effect:status']);
});
test('temporary Item buffs remain visible and read-only', () => {
  const a = actor(); const item = { id: 'wand', uuid: `${a.uuid}.Item.wand`, actor: a };
  const buff = effect(a, 'buff', { parent: item, item, uuid: `${item.uuid}.ActiveEffect.buff`,
    isTemporary: true, duration: { units: 'minutes', remaining: 2, label: '2 minutes' } });
  a.allApplicableEffects = () => [buff];
  const result = getActiveEffects(a);
  assert.equal(result.effects.length, 1); assert.equal(result.effects[0].canRemove, false);
  assert.equal(result.effects[0].durationShort, '2m');
});
test('native temporary classification wins over duration guesses and names', () => {
  assert.equal(effectBelongsInStrip({ isTemporary: true, duration: {} }), true);
  assert.equal(effectBelongsInStrip({ isTemporary: false, name: 'Bless', duration: { value: 10 } }), false);
  assert.equal(effectBelongsInStrip({ name: 'Bless', duration: {} }), false);
  assert.equal(effectBelongsInStrip({ duration: { units: 'turns', value: null, expiry: 'targetTurnEnd' } }), true);
  assert.equal(effectBelongsInStrip({ duration: { units: 'minutes', value: 10 } }), true);
  assert.equal(effectBelongsInStrip({ duration: { value: Infinity, seconds: null } }), false);
});
test('informational passive statuses do not become condition tiles', () => {
  const a = actor({ statuses: new Set(['magical']) });
  const passive = effect(a, 'magic', { isTemporary: false, statuses: new Set(['magical']) });
  a.effects.set(passive.id, passive);
  assert.deepEqual(getActiveEffects(a, [{ id: 'magical', name: 'Magical', img: 'icons/svg/aura.svg' }]).effects, []);
});
test('HUD heading gets the current generation and version from runtime context', async () => {
  const hud = Object.assign(Object.create(ZFTActionHud.prototype), { _migrateFavorites: async () => {}, _favoriteIds: () => [], _recentIds: () => [],
    _macroLibraries: { configured: () => false }, _activeCategory: null });
  const context = await ZFTActionHud.prototype._prepareContext.call(hud, {});
  assert.equal(context.foundryGeneration, '14'); assert.equal(context.moduleVersion, '14.0.0-dev.4');
  const template = fs.readFileSync(path.join(root, 'templates/hud.hbs'), 'utf8');
  assert.ok(template.includes('DEVELOPMENT · V{{foundryGeneration}}'));
  assert.ok(!template.includes('DEVELOPMENT · V13'));
});

for (const [outcome, recipient] of [['critical','target'], ['critical','roller'], ['critical','ally'], ['fumble','roller']]) {
  test(`untimed ${outcome} reminder is displayed on its ${recipient} recipient without changing data`, () => {
    const a = actor({uuid:`Scene.lab.Token.${recipient}.Actor.pc`});
    const e = effect(a, 'reminder', {isTemporary:false,duration:{},changes:[],transfer:false,
      flags:{'zft-critical-fumbles':{managed:true,reminderEffect:true,outcome,effectTarget:recipient}}});
    a.effects.set(e.id,e); const before=JSON.stringify(e, (key,value)=>['parent','actor'].includes(key)?undefined:value);
    const result=getActiveEffects(a);
    assert.equal(result.effects.length,1);assert.equal(result.effects[0].id,'effect:reminder');
    assert.equal(result.effects[0].canRemove,true);assert.equal(result.effects[0].durationShort,'');
    assert.equal(JSON.stringify(e, (key,value)=>['parent','actor'].includes(key)?undefined:value),before);
  });
}
for (const state of [{disabled:true},{isSuppressed:true},{isConcealed:true},{active:false}]) {
  test(`owned reminder flags do not bypass ${Object.keys(state)[0]}`,()=>{
    const a=actor();const e=effect(a,'reminder',{isTemporary:false,flags:{'zft-critical-fumbles':{managed:true,reminderEffect:true}},...state});
    a.effects.set(e.id,e);assert.deepEqual(getActiveEffects(a).effects,[]);
  });
}
test('reminder names or partial/foreign flags cannot expose unrelated passive effects',()=>{
  for(const flags of [{},{'other-module':{managed:true,reminderEffect:true}},{'zft-critical-fumbles':{reminderEffect:true}},{'zft-critical-fumbles':{managed:true,reminderEffect:1}}]) {
    assert.equal(effectBelongsInStrip({name:'Critical: Opening',isTemporary:false,flags,duration:{}}),false);
  }
});
test('reminder refresh follows recipient synthetic Actor UUID rather than its source or base ID',()=>{
  const source=actor({uuid:'Actor.roller'}),target=actor({uuid:'Scene.s.Token.target.Actor.pc'}),other=actor({uuid:'Scene.s.Token.other.Actor.pc'});
  const e=effect(target,'reminder',{isTemporary:false,flags:{'zft-critical-fumbles':{managed:true,reminderEffect:true,sourceActorUuid:source.uuid}}});
  assert.equal(effectAffectsActor(e,target),true);assert.equal(effectAffectsActor(e,source),false);assert.equal(effectAffectsActor(e,other),false);
});
test('reminder removal deletes only the displayed recipient instance, with native confirmation',async()=>{
  const a=actor(),other=actor({uuid:'Actor.other'});let deleted=0;
  const flags={'zft-critical-fumbles':{managed:true,reminderEffect:true}};
  const e=effect(a,'reminder',{isTemporary:false,flags,delete:async()=>{deleted++;a.effects.delete('reminder');}});
  a.effects.set(e.id,e);other.effects.set('reminder',effect(other,'reminder',{isTemporary:false,flags}));
  const hud={_actor:a,refresh:async()=>{}};
  foundry.applications.api.DialogV2.confirm=async()=>false;
  assert.equal(await ZFTActionHud.prototype._removeEffect.call(hud,'effect:reminder'),false);assert.equal(deleted,0);
  foundry.applications.api.DialogV2.confirm=async()=>true;
  assert.equal(await ZFTActionHud.prototype._removeEffect.call(hud,'effect:reminder'),true);
  assert.equal(deleted,1);assert.equal(other.effects.size,1);
});
test('an unowned recipient reminder remains protected against HUD removal',async()=>{
  const a=actor({isOwner:false});let deleted=0;
  const e=effect(a,'reminder',{isTemporary:false,flags:{'zft-critical-fumbles':{managed:true,reminderEffect:true}},delete:async()=>deleted++});
  a.effects.set(e.id,e);assert.equal(await ZFTActionHud.prototype._removeEffect.call({_actor:a},'effect:reminder'),false);assert.equal(deleted,0);
});

test('V14 hidden native spells remain excluded and cannot be prepared with edit mode active', async () => {
  const a = actor();
  const visible = {id:'visible', name:'Visible spell', type:'spell', isOwner:true, system:{prepared:0,method:'spell',level:1,canPrepare:true}};
  const hidden = {...visible,id:'hidden',name:'Hidden spell',isHidden:true,
    update: async () => assert.fail('hidden spell must not be edited')};
  a.items.set(visible.id,visible); a.items.set(hidden.id,hidden);
  settings.set('showUnpreparedSpells',true);
  const c = dnd5eAdapter.getCategories(a,[],{editPreparation:true}).find(c=>c.id==='spells');
  assert.ok(c.groups.flatMap(g=>g.items).some(i=>i.id===visible.id));
  assert.ok(!c.groups.flatMap(g=>g.items).some(i=>i.id===hidden.id));
  await assert.rejects(dnd5eAdapter.toggleItemState(a,hidden.id,'prepare',1,true));
});
test('V14 preparation edit visibility cannot revive a hidden feature casting or its cached spell', () => {
  const {a,source,cast,cached,id} = castingFixture();
  settings.set('showUnpreparedSpells',true);
  for (const target of [source,cast]) {
    target.isHidden=true;
    const c=dnd5eAdapter.getCategories(a,[],{editPreparation:true}).find(c=>c.id==='spells');
    const ids=c?.groups.flatMap(g=>g.items.map(i=>i.id))??[];
    assert.ok(!ids.includes(id)); assert.ok(!ids.includes(cached.id));
    target.isHidden=false;
  }
});
