import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isUnpreparedSpell, collectSpellActions } from '../scripts/adapters/dnd5e-spells.js';
import { dnd5eAdapter as adapter } from '../scripts/adapters/dnd5e.js';
import { registerSettings, MODULE_ID, VERSION } from '../scripts/core/settings.js';
import { registerSystemAdapter } from '../scripts/adapters/registry.js';
import { actionReference, resolveActionReference, resolveFavoriteIds } from '../scripts/core/actor-quick-access.js';

const registered = new Map();
let prefs = new Map();
let refreshes = 0;
globalThis.window = { ZFTActionHud: { refresh: () => refreshes++ } };
globalThis.game = { system: { id:'dnd5e' }, user: { isGM:false }, settings: {
  register(id, key, opts) { assert.equal(id,MODULE_ID); registered.set(key,opts); },
  get(id, key) { assert.equal(id,MODULE_ID); assert(registered.has(key),key); return prefs.has(key) ? prefs.get(key) : registered.get(key).default; },
  async set(id,key,value) { assert.equal(id,MODULE_ID); prefs.set(key,value); registered.get(key).onChange?.(value); }
} };
registerSettings();
registerSystemAdapter(adapter);
const show = value => prefs.set('showUnpreparedSpells',value);
const item = (id, method='spell', level=1, prepared=0, extra={}) => ({
  id, name:id, type:'spell', img:'icons/svg/item-bag.svg', isOwner:true,
  system:{method,level,prepared,...extra}
});
const actor = (items, system={}, isOwner=true) => ({
  id:'actor', uuid:'Actor.actor', name:'Caster', type:'character', isOwner, items:new Map(items.map(i=>[i.id,i])),
  system, effects:[], getFlag:()=>undefined
});
const spells = a => adapter.getCategories(a,['unprepared']).find(c=>c.id==='spells');
const ids = c => c.groups.flatMap(g=>g.items.map(i=>i.id)).sort();

test('native numeric preparation and casting method classification', () => {
  for(const [method,level,prepared,expected] of [
    ['spell',1,0,true],['spell',9,0,true],['spell',1,1,false],['spell',1,2,false],
    ['spell',0,0,false],['pact',1,0,true],['pact',3,1,false],['pact',3,2,false],
    ['atwill',1,0,false],['innate',1,0,false],['ritual',1,0,false],
    ['unknown',1,0,false],['spell',1,null,false],['spell',1,'',false],['spell',-1,0,false]
  ]) assert.equal(isUnpreparedSpell(item('a',method,level,prepared)),expected,JSON.stringify([method,level,prepared]));
  assert.equal(isUnpreparedSpell(item('custom','custom',1,0,{canPrepare:true})),true);
  assert.equal(isUnpreparedSpell(item('noprep','spell',1,0,{canPrepare:false})),false);
  const missing=item('missing');delete missing.system.prepared;assert.equal(isUnpreparedSpell(missing),false);
});
test('default off, personal persistence, onChange and settings option',async()=>{
  prefs = new Map();refreshes=0;
  const setting=registered.get('showUnpreparedSpells');
  assert.equal(setting.default,false);assert.equal(setting.scope,'client');assert.equal(setting.config,true);
  assert.equal(setting.type,Boolean);assert(adapter.inventorySettings.includes('showUnpreparedSpells'));
  assert(adapter.inventoryFilterOptions.some(o=>o.key==='showUnpreparedSpells'));
  await game.settings.set(MODULE_ID,'showUnpreparedSpells',true);assert.equal(refreshes,1);
  assert.equal(game.settings.get(MODULE_ID,'showUnpreparedSpells'),true);
  prefs=new Map();assert.equal(game.settings.get(MODULE_ID,'showUnpreparedSpells'),false);
});
test('mixed casters: filtered counts, groups, labels and slot pools',()=>{
  const a=actor([item('unprepared'),item('prepared','spell',1,1),item('always','spell',2,2),
    item('cantrip','spell',0,0),item('atwill','atwill'),item('innate','innate'),item('ritual','ritual'),
    item('pact','pact',3,1),item('pactUnprepared','pact',3,0)],
    {spells:{spell1:{max:4,value:2},spell3:{max:2,value:0},pact:{max:2,value:1,level:3}}});
  const before=JSON.stringify([...a.items.values()]);
  show(false);let c=spells(a);assert.equal(c.count,7);assert.equal(c.unpreparedFilter.checked,false);
  assert.deepEqual(ids(c),['always','atwill','cantrip','innate','pact','prepared','ritual']);
  assert.deepEqual(c.quickAccessItems.map(i=>i.id),['unprepared','pactUnprepared']);
  assert.equal(c.quickAccessItems[0].sourceLabel,'Unprepared');assert.equal(c.quickAccessItems[0].favorite,true);
  assert.equal(c.groups.find(g=>g.id==='level-1').slotPool.shields.length,4);
  assert.equal(c.groups.find(g=>g.id==='level-3').items.length,0);
  assert.equal(c.groups.find(g=>g.id==='pact-slots').slotPool.shields.filter(s=>s.available).length,1);
  show(true);c=spells(a);assert.equal(c.count,9);assert.equal(c.quickAccessItems.length,0);
  assert.equal(c.unpreparedFilter.checked,true);assert(ids(c).includes('unprepared'));assert(ids(c).includes('pactUnprepared'));
  assert.equal(c.groups.flatMap(g=>g.items).find(i=>i.id==='pactUnprepared').sourceLabel,'Unprepared');
  assert.equal(JSON.stringify([...a.items.values()]),before);
});
test('all-hidden, no-slots caster never loses the filter or spell category',()=>{
  const a=actor([item('only')]);show(false);
  let c=spells(a);assert.equal(c.count,0);assert.equal(c.groups.length,0);assert(c.unpreparedFilter);
  show(true);c=spells(a);assert.equal(c.count,1);assert.deepEqual(ids(c),['only']);
  assert.equal(spells(actor([])),undefined);
  const c2=spells(actor([],{spells:{spell1:{max:1,value:1}}}));assert(c2.unpreparedFilter);assert.equal(c2.count,0);
});
test('feature and item cached cast boundaries unchanged; native execution owns safety',async()=>{
  let calls=0;
  const feature={id:'feature',type:'feat',name:'Feature',isOwner:true,system:{activities:[{id:'cast',type:'cast',use:async()=>{calls++;return true;}}]}};
  const gear={id:'gear',type:'equipment',name:'Wand',system:{activities:[{id:'cast',type:'cast'}]}};
  const cache={...item('cached'),flags:{dnd5e:{cachedFor:'Item.feature.Activity.cast'}}};
  const cache2={...item('gearCache'),flags:{dnd5e:{cachedFor:'Item.gear.Activity.cast'}}};
  const broken={...item('broken','spell',1,1),flags:{dnd5e:{cachedFor:'Item.missing.Activity.cast'}}};
  const brokenHidden={...item('brokenHidden'),flags:{dnd5e:{cachedFor:'Item.invalid.Activity.cast'}}};
  const a=actor([feature,gear,cache,cache2,broken,brokenHidden]);
  for(const value of [false,true]){show(value);assert.deepEqual(ids(spells(a)),['broken','cast:feature:cast']);}
  assert.equal((await adapter.executeItem(a,'cached')).status,'used');assert.equal(calls,1);
  assert.equal((await adapter.executeItem(a,'broken')).status,'source-missing');assert.equal(calls,1);
  assert.equal(collectSpellActions([...a.items.values()]).length,2);
});
test('newly prepared spell shows immediately and re-unpreparing hides it without changing native IDs',()=>{
  const s=item('spell');const a=actor([s]);show(false);assert.equal(spells(a).count,0);
  s.system.prepared=1;assert.equal(spells(a).count,1);s.system.prepared=2;assert.equal(spells(a).count,1);
  s.system.prepared=0;assert.equal(spells(a).count,0);assert.equal(spells(a).quickAccessItems[0].id,s.id);
});
test('existing favorite and hotbar references and execution remain valid',async()=>{
  let calls=0;const s=item('unprepared');s.use=async()=>{calls++;return true;};
  const a=actor([s]);const ref=actionReference(a,s.id,adapter);a.getFlag=()=>[ref];
  for(const value of [false,true]){
    show(value);assert.equal(resolveActionReference(a,ref,adapter),s.id);
    assert.deepEqual(resolveFavoriteIds(a,adapter),[s.id]);assert(adapter.hasAction(a,s.id));
  }
  show(false);assert.equal((await adapter.executeItem(a,s.id)).status,'used');
  s.isOwner=false;assert.equal((await adapter.executeItem(a,s.id)).status,'denied');assert.equal(calls,1);
});
test('inventory visibility remains independent and read-only actors cannot adjust slots',()=>{
  const weapon={id:'weapon',name:'Weapon',type:'weapon',system:{equipped:false}};
  const a=actor([weapon,item('unprepared')],{spells:{spell1:{max:2,value:1}}},false);
  prefs.set('showUnequippedWeapons',false);
  for(const value of [false,true]){show(value);
    const cats=adapter.getCategories(a);assert.equal(cats.find(c=>c.id==='weapons').count,0);
    assert(cats.find(c=>c.id==='spells').groups.find(g=>g.slotPool).slotPool.shields.every(s=>s.disabled));
  }
  prefs.set('showUnequippedWeapons',true);assert.equal(adapter.getCategories(a).find(c=>c.id==='weapons').count,1);
});
test('HUD context preserves hidden shortcuts and active browser, search matches visible cards',async()=>{
  globalThis.foundry={applications:{api:{ApplicationV2:class{async _prepareContext(){return{};}},HandlebarsApplicationMixin:Base=>Base}}};
  const {ZFTActionHud}=await import('../scripts/core/hud-app.js');
  const a=actor([item('unprepared'),item('prepared','spell',1,1)]);
  globalThis.canvas={tokens:{controlled:[{actor:a}]}};
  const hud=Object.create(ZFTActionHud.prototype);
  Object.assign(hud,{_migrateFavorites:async()=>{},_favoriteIds:()=>['unprepared'],_recentIds:()=>['unprepared'],
    _activeCategory:'spells',_browserOpen:true,_macroLibraries:{configured:()=>false}});
  show(false);let context=await hud._prepareContext({});
  assert.deepEqual(context.favorites.map(i=>i.id),['unprepared']);assert.deepEqual(context.recent.map(i=>i.id),['unprepared']);
  assert.equal(context.categories.find(c=>c.id==='spells').count,1);assert.equal(context.categories.find(c=>c.id==='spells').showGroupControls,true);assert.equal(hud._browserOpen,true);
  const makePanel=(names,query)=>{const cards=names.map(n=>({dataset:{filterName:n},hidden:false}));
    const group={querySelectorAll:()=>cards,querySelector:()=>null,hidden:false,open:false};
    const empty={hidden:true};
    return {cards,group,empty,querySelector:s=>s==='[data-hud-search]'?{value:query}:empty,querySelectorAll:()=>[group]};};
  hud._browserSearchQueries=new Map();
  let panel=makePanel(ids(spells(a)),'unprepared');hud.element={querySelector:()=>panel};
  hud._filterActiveCategory(true);assert.equal(panel.empty.hidden,false);assert(panel.cards.every(c=>c.hidden));
  show(true);panel=makePanel(ids(spells(a)),'unprepared');hud.element={querySelector:()=>panel};
  hud._filterActiveCategory(true);assert.equal(panel.empty.hidden,true);assert.equal(panel.group.open,true);
  assert.deepEqual(panel.cards.filter(c=>!c.hidden).map(c=>c.dataset.filterName),['unprepared']);
});
test('templates expose toggle and counts; matching version',()=>{
  const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
  const template=read('templates/hud.hbs');assert.match(template,/\{\{#if unpreparedFilter\}\}[\s\S]*?data-hud-filter-setting="\{\{unpreparedFilter.setting\}\}"[\s\S]*?Show Unprepared/);
  assert.match(template,/\{\{count\}\}/);assert.match(read('templates/settings.hbs'),/\{\{#each inventoryFilters\}\}/);
  const m=JSON.parse(read('module.json'));assert.equal(m.version,VERSION);assert.equal(m.compatibility.maximum,'13');assert(!m.compatibility.verified);
});
test('saving visible spell groups does not discard hidden level group preferences',async()=>{
  const {ZFTActionHud}=await import('../scripts/core/hud-app.js');
  const hud=Object.create(ZFTActionHud.prototype);
  const a=actor([item('a')]);
  hud._actor=a;hud._expandedSave=Promise.resolve();
  prefs.set('browserExpandedGroups',{[a.uuid]:{spells:{'level-1':true,'level-2':true},weapons:{equipped:true}}});
  const panel={dataset:{categoryPanel:'spells'},querySelectorAll:()=>[{dataset:{groupId:'level-1'},open:false}]};
  await hud._saveExpandedGroups(panel);
  assert.deepEqual(game.settings.get(MODULE_ID,'browserExpandedGroups')[a.uuid],{spells:{'level-1':false,'level-2':true},weapons:{equipped:true}});
});
