import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dnd5eItemControls, toggleDnd5eItemState} from '../scripts/adapters/dnd5e-item-state.js';
import {getDnd5ePreparationSummary} from '../scripts/adapters/dnd5e-spells.js';
import {dnd5eAdapter as adapter} from '../scripts/adapters/dnd5e.js';
import {registerSystemAdapter} from '../scripts/adapters/registry.js';

let showUnprepared = true;
globalThis.game = {system:{id:'dnd5e'},user:{isGM:false},settings:{get:(_id,key)=>key==='showUnpreparedSpells'?showUnprepared:true}};
globalThis.foundry={applications:{api:{ApplicationV2:class {},HandlebarsApplicationMixin:Base=>Base}}};
globalThis.ui={notifications:{warn:()=>{}}};
registerSystemAdapter(adapter);
const {ZFTActionHud}=await import('../scripts/core/hud-app.js');
function spell(id, prepared=0, method='spell',level=1,extra={}) {
  const updates=[];
  return {id,name:id,type:'spell',isOwner:true,system:{prepared,method,level,...extra},updates,
    async update(delta){updates.push(delta); if ('system.prepared' in delta) this.system.prepared=delta['system.prepared'];}};
}
const actor=(...items)=>({id:'a',uuid:'Actor.a',name:'Caster',isOwner:true,
  items:new Map(items.map(i=>[i.id,i])),system:{spells:{spell1:{max:3,value:2}}},effects:[],getFlag:()=>undefined});
const controls=(a,s)=>dnd5eItemControls(s,a,true).prepare;
const browser=(a,editing=false)=>adapter.getCategories(a,[],{editPreparation:editing}).find(c=>c.id==='spells');
const cards=c=>c.groups.flatMap(g=>g.items);
const caster=(name,value,max,formula='@levels',progression='full')=>({name,system:{levels:5,spellcasting:{progression}},
  spellcasting:{progression,preparation:{value,max,formula}}});

test('prepare state controls for spell and pact, explicit next state, no accidental cast or slot update',async()=>{
  for(const method of ['spell','pact']){
    const s=spell('s',0,method);const a=actor(s);const before=JSON.stringify(a.system);
    s.use=()=>assert.fail('preparing must not cast');
    assert.deepEqual(controls(a,s),{state:false,always:false,editable:true,desired:1,label:'Unprepared',icon:'fa-regular fa-sun',title:'Unprepared: click to prepare'});
    await toggleDnd5eItemState(a,s.id,'prepare',1,true);
    await toggleDnd5eItemState(a,s.id,'prepare',1,true); // stale duplicate is idempotent
    assert.equal(controls(a,s).label,'Prepared');
    assert.equal(controls(a,s).desired,0);
    await toggleDnd5eItemState(a,s.id,'prepare',0,true);
    assert.deepEqual(s.updates,[{'system.prepared':1},{'system.prepared':0}]);
    assert.equal(JSON.stringify(a.system),before);
  }
});
test('native always-prepared, unknown states, cantrips, independent cast methods, cache and non-spell exclusions',async()=>{
  const always=spell('always',2),nativeNo=spell('nativeNo',0,'spell',1,{canPrepare:false});
  const linked=spell('linked',0,'spell',1,{linkedActivity:{id:'activity'}});
  const cache=spell('cache');cache.flags={dnd5e:{cachedFor:'Item.source.Activity.cast'}};
  const malformed=spell('broken');malformed.flags={dnd5e:{cachedFor:'invalid'}};
  const nonspell={...spell('feat'),type:'feat'};
  const rejected=[spell('cantrip',0,'spell',0),spell('innate',0,'innate'),spell('ritual',0,'ritual'),
    spell('atwill',0,'atwill'),spell('unknown',0,'unknown'),spell('invalid','1'),spell('state',3),
    spell('level',0,'spell',10),nativeNo,linked,cache,malformed,nonspell];
  const a=actor(always,...rejected);
  assert.equal(controls(a,always).label,'Always Prepared');assert.equal(controls(a,always).editable,false);
  await assert.rejects(toggleDnd5eItemState(a,always.id,'prepare',0,true));
  for(const s of rejected){
    assert.equal(controls(a,s),null,s.id);
    await assert.rejects(toggleDnd5eItemState(a,s.id,'prepare',1,true));
    assert.equal(s.updates.length,0);
  }
  const custom=spell('custom',0,'special',1,{canPrepare:true});a.items.set(custom.id,custom);
  assert(controls(a,custom).editable);
});
test('ownership and exact embedded item restrictions, invalid desired values',async()=>{
  const s=spell('s');const a=actor(s);
  a.isOwner=false;assert.equal(controls(a,s).editable,false);
  await assert.rejects(toggleDnd5eItemState(a,s.id,'prepare',1,true),/ownership/);
  a.isOwner=true;s.isOwner=false;assert.equal(controls(a,s).editable,false);
  await assert.rejects(toggleDnd5eItemState(a,s.id,'prepare',1,true),/ownership/);
  s.isOwner=true;assert.equal(controls(a,{...s}).editable,false);
  for(const desired of [undefined,2,'1',NaN])await assert.rejects(toggleDnd5eItemState(a,s.id,'prepare',desired,true),/Invalid/);
  await assert.rejects(toggleDnd5eItemState(a,'missing','prepare',1,true),/ownership/);
  assert.equal(s.updates.length,0);
});
test('class summary uses native class and subclass values, independent of spell list and ownership',()=>{
  const a=actor(spell('s',1));
  const cleric=caster('Cleric',4,7);cleric.system.levels=9;
  const fighter=caster('Fighter',2,3,'@levels','none');
  fighter.spellcasting.progression='third';fighter.subclass={name:'Eldritch Knight'};
  const bard=caster('Bard',8,6),warlock=caster('Warlock',2,0,'');
  const empty=caster('No native count',0,0,'');
  const unknown=caster('Unknown',undefined,7);
  a.spellcastingClasses={cleric,fighter,bard,warlock,empty,unknown};
  a.isOwner=false;
  const prior=JSON.stringify(a.spellcastingClasses);
  const summaries=getDnd5ePreparationSummary(a);
  assert.deepEqual(summaries.map(s=>[s.label,s.display,s.overLimit]),[
    ['Cleric','4/7',false],['Eldritch Knight','2/3',false],['Bard','8/6',true],['Warlock','2',false]]);
  assert.equal(JSON.stringify(a.spellcastingClasses),prior);
  for(const show of [false,true]){showUnprepared=show;assert.deepEqual(browser(a).preparationSummary,summaries);}
  assert.deepEqual(getDnd5ePreparationSummary({}),[]);
});
test('native update reflects under browser filter without modifying favorite, slot pools or feature actions',async()=>{
  const s=spell('s'),prepared=spell('p',1),a=actor(s,prepared);
  a.spellcastingClasses={cleric:caster('Cleric',1,3)};
  // Simulate the native derived-data recomputation; not a live system mock of all hooks.
  s.update=async delta=>{s.updates.push(delta);s.system.prepared=delta['system.prepared'];a.spellcastingClasses.cleric.spellcasting.preparation.value=1+s.system.prepared;};
  showUnprepared=false;
  let c=browser(a);assert.equal(c.count,1);assert.equal(c.quickAccessItems[0].id,'s');assert.equal(c.preparationSummary[0].display,'1/3');
  showUnprepared=true;c=browser(a);assert.equal(c.count,2);assert.equal(cards(c).find(i=>i.id==='s').itemState.prepare.label,'Unprepared');
  await adapter.toggleItemState(a,'s','prepare',1,true);
  showUnprepared=false;c=browser(a);assert.equal(c.count,2);assert.equal(c.preparationSummary[0].display,'2/3');
  const pinned=adapter.getCategories(a,['s']).find(c=>c.id==='spells');assert(cards(pinned).find(i=>i.id==='s').favorite);
  assert.equal(c.groups.find(g=>g.slotPool).slotPool.shields.filter(x=>x.available).length,2);
  await assert.rejects(adapter.toggleItemState(a,'s','prepare',0,true),/Enable Edit Preparation/);
  assert.equal(s.system.prepared,1);assert.equal(s.updates.length,1);
  showUnprepared=true;
  await adapter.toggleItemState(a,'s','prepare',0,true);
  assert(cards(browser(a)).find(i=>i.id==='s')); // full list, never disappears during management
  showUnprepared=false;
  c=adapter.getCategories(a,['s']).find(c=>c.id==='spells');assert.equal(c.count,1);assert.equal(c.quickAccessItems[0].favorite,true);
  assert.equal(c.preparationSummary[0].display,'1/3');
});
test('equip and attune retain native mutations and attunement capacity check',async()=>{
  const edits=[];const gear={id:'gear',name:'Gear',type:'equipment',isOwner:true,system:{equipped:false,attunement:'required',attuned:false},async update(delta){edits.push(delta);}};
  const a=actor(gear);a.system.attributes={attunement:{value:2,max:3}};
  await toggleDnd5eItemState(a,'gear','equip');
  await toggleDnd5eItemState(a,'gear','attune');
  a.system.attributes.attunement.value=3;
  await assert.rejects(toggleDnd5eItemState(a,'gear','attune'),/No available/);
  assert.deepEqual(edits,[{'system.equipped':true},{'system.attuned':true}]);
});
const button=(dataset,panel)=>({dataset,disabled:false,isConnected:true,events:{},attributes:{},classList:{toggle(){}},setAttribute(name,value){this.attributes[name]=value;},querySelector(){return this.icon??=( {className:''} );},addEventListener(name,fn){this.events[name]=fn;},closest:()=>panel});
const click=()=>({preventDefault(){},stopPropagation(){}});
test('HUD dispatches button intent, duplicate in-flight requests suppressed, denial recovers button',async()=>{
  showUnprepared=true;
  const s=spell('s'),a=actor(s),b=button({itemId:'s',hudItemState:'prepare',preparationTarget:'1'});
  let release;const wait=new Promise(r=>{release=r;});
  s.update=async delta=>{s.updates.push(delta);await wait;s.system.prepared=delta['system.prepared'];};
  const hud=Object.assign(Object.create(ZFTActionHud.prototype),{_actor:a,_actorKey:()=>a.uuid,
    _editPreparation:true,_itemStatePending:new Set(),_itemPreview:{wire:()=>{}},element:{querySelectorAll:sel=>sel.startsWith('[data-hud-item-state')?[b]:[],querySelector:()=>null},refresh:async()=>{}});
  hud._wireControls();
  const pending=b.events.click(click());assert.equal(b.disabled,false);assert.equal(b.attributes['aria-busy'],'true');
  await b.events.click(click());assert.equal(s.updates.length,1);
  release();await pending;
  assert.equal(s.system.prepared,1);assert.equal(b.disabled,false);assert.equal(hud._itemStatePending.size,0);assert.equal(b.dataset.preparationTarget,'0');assert.equal(b.attributes['aria-busy'],'false');
  const warn=console.warn;let warnings=0;
  globalThis.ui.notifications.warn=()=>warnings++;
  console.warn=()=>{};
  try {b.dataset.preparationTarget='0';s.update=async()=>{throw new Error('denied');};await b.events.click(click());}
  finally {console.warn=warn;}
  assert.equal(warnings,1);assert.equal(b.disabled,false);assert.equal(hud._itemStatePending.size,0);assert.equal(s.system.prepared,1);
});
test('compact expand and collapse buttons invoke existing group behavior and scoped save',()=>{
  const groups=[{hidden:false,open:false},{hidden:false,open:false},{hidden:true,open:false}];
  const panel={dataset:{categoryPanel:'spells'},querySelectorAll:()=>groups};
  const a=button({hudExpand:'all'},panel),b=button({hudExpand:'none'},panel);
  let captured=0,saved=0;
  const hud=Object.assign(Object.create(ZFTActionHud.prototype),{_activeCategory:'spells',_itemPreview:{wire:()=>{}},
    element:{querySelectorAll:sel=>sel==='[data-hud-expand]'?[a,b]:[],querySelector:()=>null},
    _captureBrowserState:()=>captured++,_saveExpandedGroups:p=>{assert.equal(p,panel);saved++;}});
  hud._wireControls();a.events.click(click());assert.deepEqual(groups.map(g=>g.open),[true,true,false]);
  b.events.click(click());assert.deepEqual(groups.map(g=>g.open),[false,false,false]);
  assert.equal(captured,2);assert.equal(saved,2);
  hud._activeCategory='weapons';a.events.click(click());assert.equal(captured,2);
});
test('template separates icon-only preparation and compact expansion controls from action use',()=>{
  const template=readFileSync(new URL('../templates/hud.hbs',import.meta.url),'utf8');
  const header=template.slice(template.indexOf('<div class="zft-hud-popup-header">'),template.indexOf('{{#if resourceSection.readOnly}}'));
  assert.match(header,/\{\{#if showGroupControls\}\}/);
  assert.match(header,/data-hud-expand="all" title="Expand all groups"[\s\S]*?data-hud-expand="none" title="Collapse all groups"[\s\S]*?data-hud-control="close-browser"/);
  assert.equal((template.match(/data-hud-expand="all"/g)||[]).length,1);
  assert.equal((template.match(/data-hud-expand="none"/g)||[]).length,1);
  assert(!template.includes('zft-hud-spell-group-controls'));
  const prep=template.match(/\{\{#if itemState.prepare\}\}([\s\S]*?)<\/button>\{\{\/if\}\}/)?.[1];
  assert(prep);
  assert.match(prep,/data-hud-item-state="prepare" data-item-id="\{\{itemStateId\}\}" data-preparation-target="\{\{itemState.prepare.desired\}\}"/);
  assert.match(prep,/\{\{#unless itemState.prepare.editable\}\}disabled\{\{\/unless\}\}/);
  assert.match(prep,/title="\{\{itemState.prepare.title\}\}"/);
  assert.match(prep,/<i class="\{\{itemState.prepare.icon\}\}" aria-hidden="true"><\/i>$/);
  assert(!prep.includes('<span>'));
  assert.match(template,/Prepared Spells[\s\S]*?\{\{display\}\}/);
  const css=readFileSync(new URL('../styles/hud.css',import.meta.url),'utf8');
  assert.match(css,/\.zft-hud-popup-header \.zft-hud-group-toggle-all \{\s*flex:0 0 auto;width:auto;height:25px;min-width:25px/);
  assert.match(header,/> Expand All<\/button>/);assert.match(header,/> Collapse All<\/button>/);
  assert.match(template,/data-hud-edit-preparation[\s\S]*?<span>Edit Preparation<\/span>/);
  assert(!css.includes('zft-hud-spell-group-controls'));
});

test('visibility is independent of explicit editing; prepared/always icons stay visible while off',async()=>{
  const ready=spell('ready',1),hidden=spell('hidden',0),always=spell('always',2),a=actor(ready,hidden,always);
  showUnprepared=false;
  let c=browser(a);assert.equal(c.unpreparedFilter.checked,false);
  assert.deepEqual(cards(c).map(i=>i.id).sort(),['always','ready']);
  assert(c.quickAccessItems.find(i=>i.id==='hidden'));
  assert(!c.quickAccessItems.find(i=>i.id==='hidden').itemState.prepare.editable);
  const locked=cards(c).find(i=>i.id==='ready').itemState.prepare;
  assert.equal(locked.icon,'fa-solid fa-sun');assert.equal(locked.editable,false);
  assert.match(locked.title,/Prepared: enable Edit Preparation/);
  await assert.rejects(adapter.toggleItemState(a,'ready','prepare',0,true),/Enable Edit Preparation/);
  await assert.rejects(toggleDnd5eItemState(a,'ready','prepare',0),/Enable Edit Preparation/);
  assert.equal(ready.updates.length,0);assert.equal(ready.system.prepared,1);
  showUnprepared=true;c=browser(a);
  assert.equal(c.preparationEdit.checked,false);assert.equal(c.unpreparedFilter.locked,false);
  assert(cards(c).every(i=>!i.itemState.prepare.editable));
  await assert.rejects(adapter.toggleItemState(a,'ready','prepare',0),/Enable Edit Preparation/);
  c=browser(a,true);assert.equal(c.preparationEdit.checked,true);assert.equal(c.unpreparedFilter.locked,true);
  const byId=Object.fromEntries(cards(c).map(i=>[i.id,i.itemState.prepare]));
  assert.equal(byId.ready.editable,true);assert.equal(byId.hidden.editable,true);
  assert.equal(byId.hidden.icon,'fa-regular fa-sun');
  assert.equal(byId.always.editable,false);assert.equal(byId.always.icon,'fa-solid fa-certificate');
  await adapter.toggleItemState(a,'ready','prepare',0,true);
  assert.equal(ready.system.prepared,0);assert.equal(cards(browser(a)).length,3);
  await adapter.toggleItemState(a,'ready','prepare',1,true);
  assert.equal(ready.system.prepared,1);
  await assert.rejects(adapter.toggleItemState(a,'always','prepare',0,true),/cannot be changed/);
  showUnprepared=false;
  await assert.rejects(adapter.toggleItemState(a,'ready','prepare',0,true),/Enable Edit Preparation/);
  assert.equal(ready.system.prepared,1);
});

test('stale HUD click cannot unprepare during a pending filter change or after it is off',async()=>{
  const s=spell('s',1),a=actor(s);
  let renders=0;
  const hud=Object.assign(Object.create(ZFTActionHud.prototype),{
    _actor:a,_actorKey:()=>a.uuid,_editPreparation:true,_itemStatePending:new Set(),_filterPending:new Set(),
    element:{querySelectorAll:()=>[]},refresh:async()=>renders++
  });
  showUnprepared=true;hud._filterPending.add('showUnpreparedSpells');
  await hud._toggleBrowserItemState(s.id,'prepare',0);
  assert.equal(s.system.prepared,1);assert.equal(s.updates.length,0);
  hud._filterPending.clear();showUnprepared=false;
  await hud._toggleBrowserItemState(s.id,'prepare',0);
  assert.equal(s.system.prepared,1);assert.equal(s.updates.length,0);assert.equal(renders,0);
  showUnprepared=true;
  await hud._toggleBrowserItemState(s.id,'prepare',0);
  assert.equal(s.system.prepared,0);assert.equal(s.updates.length,1);assert.equal(renders,1);
});

test('edit mode forces visibility, locks visibility while enabled, then exits without hiding spells',async()=>{
  showUnprepared=false;
  const s=spell('s'),a=actor(s),visibility={dataset:{hudFilterSetting:'showUnpreparedSpells'},checked:false,disabled:false};
  const input={checked:true,disabled:false};let release;
  const wait=new Promise(r=>release=r),oldSet=game.settings.set;
  game.settings.set=async(_id,key,value)=>{assert.equal(key,'showUnpreparedSpells');await wait;showUnprepared=value;};
  const hud=Object.assign(Object.create(ZFTActionHud.prototype),{_actor:a,_editPreparation:false,
    _itemStatePending:new Set(),_filterPending:new Set(),element:{querySelector:()=>visibility,querySelectorAll:()=>[]},
    refresh:async()=>{}});
  try {
    const enabling=hud._setPreparationEdit(input);
    assert.equal(input.disabled,true);assert.equal(visibility.disabled,true);assert.equal(hud._preparationEditActive(),false);
    await hud._toggleBrowserItemState(s.id,'prepare',1);assert.equal(s.updates.length,0);
    release();await enabling;
    assert.equal(showUnprepared,true);assert.equal(input.checked,true);assert.equal(visibility.checked,true);assert.equal(visibility.disabled,true);
    assert.equal(hud._preparationEditActive(),true);
    visibility.checked=false;await hud._setBrowserFilter(visibility);assert.equal(showUnprepared,true);assert.equal(visibility.checked,true);
    input.checked=false;await hud._setPreparationEdit(input);
    assert.equal(hud._preparationEditActive(),false);assert.equal(visibility.disabled,false);assert.equal(visibility.checked,true);
    await hud._toggleBrowserItemState(s.id,'prepare',1);assert.equal(s.updates.length,0);
  } finally {game.settings.set=oldSet;}
});

test('same stationary preparation button alternates native state before refresh completes, ignoring stale next target',async()=>{
  showUnprepared=true;
  const s=spell('s'),a=actor(s),b=button({itemId:'s',hudItemState:'prepare',preparationTarget:'1'});
  let release,renderStarted;
  const wait=new Promise(r=>release=r),started=new Promise(r=>renderStarted=r);
  let renders=0;
  const hud=Object.assign(Object.create(ZFTActionHud.prototype),{_actor:a,_editPreparation:true,_filterPending:new Set(),
    _itemStatePending:new Set(),_itemPreview:{wire:()=>{}},element:{querySelectorAll:sel=>sel.startsWith('[data-hud-item-state')?[b]:[],querySelector:()=>null},
    async refresh(){if(++renders===1){renderStarted();await wait;}}});
  hud._wireControls();
  const first=b.events.click(click());await started;
  assert.equal(s.system.prepared,1);assert.equal(b.dataset.preparationStatus,'Prepared');
  assert.equal(b.dataset.preparationTarget,'0');assert.equal(b.icon.className,'fa-solid fa-sun');
  assert.equal(b.disabled,false);assert.equal(b.attributes['aria-busy'],'false');assert.equal(hud._itemStatePending.size,0);
  b.dataset.preparationTarget='1'; // reproduce a stale target without pointer movement
  await b.events.click(click());
  assert.equal(s.system.prepared,0);assert.equal(b.dataset.preparationStatus,'Unprepared');
  assert.equal(b.icon.className,'fa-regular fa-sun');
  await b.events.click(click());assert.equal(s.system.prepared,1);
  release();await first;
  assert.deepEqual(s.updates,[{'system.prepared':1},{'system.prepared':0},{'system.prepared':1}]);
});

test('edit-mode visibility failure and observer cannot enable preparation',async()=>{
  showUnprepared=false;
  const s=spell('s'),a=actor(s),input={checked:true,disabled:false};
  const hud=Object.assign(Object.create(ZFTActionHud.prototype),{_actor:a,_editPreparation:false,_filterPending:new Set(),
    _itemStatePending:new Set(),element:{querySelector:()=>null,querySelectorAll:()=>[]},refresh:async()=>{}});
  const oldSet=game.settings.set,warn=console.error;
  game.settings.set=async()=>{throw new Error('denied');};console.error=()=>{};
  try {
    await hud._setPreparationEdit(input);assert.equal(input.checked,false);assert.equal(hud._preparationEditActive(),false);
    a.isOwner=false;input.checked=true;await hud._setPreparationEdit(input);assert.equal(input.checked,false);
    assert.equal(browser(a,true).preparationEdit.disabled,true);
    await hud._toggleBrowserItemState(s.id,'prepare',1);assert.equal(s.updates.length,0);
  } finally {game.settings.set=oldSet;console.error=warn;}
});
