import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {choosePanelPlacement, browserHeightGeometry, dragBrowserHeight} from '../scripts/core/panel-placement.js';
import {dnd5eAdapter as adapter} from '../scripts/adapters/dnd5e.js';
import {getSpellPreparationState} from '../scripts/adapters/dnd5e-spells.js';
import {dnd5eItemControls, toggleDnd5eItemState} from '../scripts/adapters/dnd5e-item-state.js';
import {registerSystemAdapter} from '../scripts/adapters/registry.js';
import {registerSettings, MODULE_ID, VERSION} from '../scripts/core/settings.js';
const defs=new Map(), prefs=new Map(), warnings=[];
globalThis.window={innerHeight:1080,innerWidth:1600};
globalThis.game={system:{id:'dnd5e'},user:{isGM:false},settings:{
  register(id,key,opts){assert.equal(id,MODULE_ID);defs.set(key,opts);},
  get(id,key){assert.equal(id,MODULE_ID);assert(defs.has(key),key);return prefs.has(key)?prefs.get(key):defs.get(key).default;},
  async set(id,key,value){assert.equal(id,MODULE_ID);prefs.set(key,value);defs.get(key).onChange?.(value);}
}};
const registeredSet=game.settings.set;
registerSettings();
registerSystemAdapter(adapter);
globalThis.foundry={applications:{api:{ApplicationV2:class{},HandlebarsApplicationMixin:Base=>Base}}};
globalThis.ui={notifications:{warn:message=>warnings.push(message)}};
const {ZFTActionHud}=await import('../scripts/core/hud-app.js');
const spell=(id,name,prepared,level=1)=>({id,name,type:'spell',isOwner:true,system:{method:'spell',level,prepared,canPrepare:true},_source:{system:{prepared}},updates:[],
  async update(delta){this.updates.push(delta);this.system.prepared=delta['system.prepared'];this._source.system.prepared=this.system.prepared;}});
const actor=(...items)=>({id:'actor',uuid:'Actor.actor',name:'Athak',type:'character',isOwner:true,items:new Map(items.map(i=>[i.id,i])),system:{spells:{spell1:{max:4,value:4}}},effects:[],getFlag:()=>undefined});
const spells=a=>adapter.getCategories(a).find(c=>c.id==='spells');
const ids=c=>c.groups.flatMap(g=>g.items.map(i=>i.id)).sort();
const mkHud=props=>Object.assign(Object.create(ZFTActionHud.prototype),props);

test('exact reported 5.2.5 Healing Word and Mass Healing Word reproduce correct off/on filter and labels',async()=>{
  const healing=spell('heal','Healing Word',0),mass=spell('mass','Mass Healing Word',2,3);
  const a=actor(healing,mass);
  for(const show of [false,true,false,true]){
    prefs.set('showUnpreparedSpells',show);
    const c=spells(a);assert.equal(c.unpreparedFilter.checked,show);
    assert.deepEqual(ids(c),show?['heal','mass']:['mass']);
    assert.equal(c.groups.flatMap(g=>g.items).find(i=>i.id==='mass').itemState.prepare.label,'Always Prepared');
  }
  assert.equal(getSpellPreparationState(healing),'unprepared');
  await adapter.toggleItemState(a,healing.id,'prepare',1,true);
  assert.equal(getSpellPreparationState(healing),'prepared');
  assert.equal(healing._source.system.prepared,1);
  prefs.set('showUnpreparedSpells',false);assert.deepEqual(ids(spells(a)),['heal','mass']);
  assert.equal(dnd5eItemControls(healing,a).prepare.label,'Prepared');
  await assert.rejects(adapter.toggleItemState(a,healing.id,'prepare',0,true),/Enable Edit Preparation/);
  assert.equal(healing.system.prepared,1);
  prefs.set('showUnpreparedSpells',true);
  await adapter.toggleItemState(a,healing.id,'prepare',0,true);
  assert.deepEqual(ids(spells(a)),['heal','mass']);
  prefs.set('showUnpreparedSpells',false);assert.deepEqual(ids(spells(a)),['mass']);
  prefs.set('showUnpreparedSpells',true);
  await assert.rejects(adapter.toggleItemState(a,mass.id,'prepare',0,true));
  assert.equal(mass.updates.length,0);
  assert.deepEqual(healing.updates,[{'system.prepared':1},{'system.prepared':0}]);
});
test('effective overrides protect Item-level Always Prepared and divergent source data',async()=>{
  const s=spell('s','Spell',2);s.system.prepared=0;
  const a=actor(s);assert.equal(dnd5eItemControls(s,a,true).prepare.editable,false);
  assert.equal(getSpellPreparationState(s),'unprepared');
  await assert.rejects(toggleDnd5eItemState(a,s.id,'prepare',1,true));
  s._source.system.prepared=0;s.system.prepared=1;
  assert.equal(dnd5eItemControls(s,a,true).prepare.editable,false);
  await assert.rejects(toggleDnd5eItemState(a,s.id,'prepare',0,true));
  assert.equal(s.updates.length,0);
});
test('unexpected native result is detected, not rewritten or silently accepted',async()=>{
  const s=spell('s','Spell',0);const a=actor(s);
  s.update=async delta=>{s.updates.push(delta);s.system.prepared=2;s._source.system.prepared=2;};
  await assert.rejects(toggleDnd5eItemState(a,s.id,'prepare',1,true),/did not reach/);
  assert.deepEqual(s.updates,[{'system.prepared':1}]);
  assert.equal(s.system.prepared,2);
});
test('checkbox change renders committed setting even if onChange renders old state before persistence',async()=>{
  const s=spell('heal','Healing Word',0),mass=spell('mass','Mass Healing Word',2,3);const a=actor(s,mass);
  prefs.set('enabled',true);prefs.set('showUnpreparedSpells',false);
  const history=[], current={dataset:{hudFilterSetting:'showUnpreparedSpells'},checked:false,disabled:false};
  const hud=mkHud({_refreshRequested:false,_refreshPromise:null,_filterPending:new Set(),
    _captureBrowserState(){},element:{querySelectorAll:()=>[current]},
    async render(){const c=spells(a);history.push([c.unpreparedFilter.checked,ids(c)]);}});
  // Model a setting callback which renders before persistence completes.
  game.settings.set=async(id,key,value)=>{await hud.refresh();prefs.set(key,value);};
  try {
    const input={dataset:{hudFilterSetting:'showUnpreparedSpells'},checked:true,disabled:false};
    await hud._setBrowserFilter(input);
    assert.deepEqual(history,[[false,['mass']],[true,['heal','mass']]]);
    assert.equal(current.checked,true);assert.equal(current.disabled,false);
    input.checked=false;
    await hud._setBrowserFilter(input);
    assert.deepEqual(history.slice(-2),[[true,['heal','mass']],[false,['mass']]]);
    assert.equal(current.checked,false);assert.equal(input.disabled,false);
  } finally {game.settings.set=registeredSet;}
});
test('refresh serialization coalesces concurrent requests and re-renders after a mid-render Item change',async()=>{
  prefs.set('enabled',true);prefs.set('showUnpreparedSpells',false);
  const s=spell('heal','Healing Word',1);const a=actor(s);
  let release,started,concurrent=0,peak=0;
  const startedPromise=new Promise(r=>started=r),wait=new Promise(r=>release=r),history=[];
  const hud=mkHud({_refreshRequested:false,_refreshPromise:null,_captureBrowserState(){},
    async render(){concurrent++;peak=Math.max(peak,concurrent);history.push(ids(spells(a)));if(history.length===1){started();await wait;}concurrent--;}});
  const p1=hud.refresh();const p2=hud.refresh();assert.equal(p1,p2);
  await startedPromise;
  s.system.prepared=0;s._source.system.prepared=0;
  const p3=hud.refresh();assert.equal(p3,p1);release();await p3;
  assert.deepEqual(history,[['heal'],[]]);assert.equal(peak,1);assert.equal(hud._refreshPromise,null);
});
test('height geometry keeps default auto cap, clamps custom size with zoom and small viewport',()=>{
  assert.deepEqual(browserHeightGeometry(0,900,1),{min:260,max:900,custom:false,height:null,maxHeight:480});
  assert.deepEqual(browserHeightGeometry(700,900,1.25),{min:260,max:720,custom:true,height:700,maxHeight:700});
  assert.equal(browserHeightGeometry(1000,900,1.25).height,720);
  assert.equal(browserHeightGeometry(130,900,1).height,260);
  assert.deepEqual(browserHeightGeometry(1000,200,1.25),{min:160,max:160,custom:true,height:160,maxHeight:160});
  assert.equal(browserHeightGeometry(700,0,1).height,0);
  assert.equal(browserHeightGeometry(0,750,1.25).maxHeight,384);
  assert.equal(browserHeightGeometry(NaN,500,1).custom,false);
});
test('drag delta grows away from anchor in both directions; clamp, zoom, effects allowance',()=>{
  assert.equal(dragBrowserHeight(400,100,'bottom',1,260,800),500);
  assert.equal(dragBrowserHeight(400,-100,'top',1,260,800),500);
  assert.equal(dragBrowserHeight(400,100,'top',1.25,260,800),320);
  assert.equal(dragBrowserHeight(400,-500,'bottom',1,260,800),260);
  assert.equal(dragBrowserHeight(400,-500,'top',1,260,800),800);
  const below=choosePanelPlacement({hudTop:50,hudBottom:150,viewportHeight:1000,bottomOffset:50,gap:10,maximumHeight:1000});
  assert.deepEqual(below,{side:'bottom',available:782,maxHeight:782});
  const above=choosePanelPlacement({hudTop:700,hudBottom:800,viewportHeight:1000,bottomOffset:100,maximumHeight:1000});
  assert.equal(above.side,'top');assert.equal(above.available,684);
});
function makeLayout({top=80,bottom=180,scale=1,below=0}={}){
  const attrs={};const handle={setAttribute(k,v){attrs[k]=v;}};
  const popup={style:{},dataset:{},querySelector:()=>handle,getBoundingClientRect(){
    const height=Math.min(parseFloat(this.style.maxHeight)||480,parseFloat(this.style.height)||350)*scale;
    return {height,width:(parseFloat(this.style.width)||500)*scale};
  }};
  const hudFrame={getBoundingClientRect:()=>({left:100,right:600,width:500})};
  const root={dataset:{},classList:{toggle(){}},style:{getPropertyValue:k=>k==='--zft-scale'?String(scale):k==='--zft-effects-bottom-offset'?String(below):''},
    getBoundingClientRect:()=>({top,bottom,left:100,right:600}),
    querySelector(sel){if(sel==='[data-hud-main]')return hudFrame;if(sel==='[data-hud-browser]')return popup;
      if(sel==='.zft-hud-effects-strip[data-side="below"]'&&below)return {};return null;}};
  const hud=mkHud({element:root,_browserOpen:true,_browserHeightPreview:null,_browserHeightSave:Promise.resolve(),_browserResize:null,_itemPreview:{hide(){}}});
  const listeners=new Map();
  globalThis.document={addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:(name,fn)=>listeners.delete(name)};
  hud._boundBrowserResizeMove=hud._moveBrowserResize.bind(hud);hud._boundBrowserResizeEnd=hud._endBrowserResize.bind(hud);
  return {hud,popup,root,attrs,listeners};
}
const pointer=(id,y,type='pointermove')=>({pointerId:id,clientY:y,type,button:0,preventDefault(){},stopPropagation(){}});
test('actual HUD placement does not change width with vertical height, persists shared client preference and resets',async()=>{
  prefs.set('browserHeight',0);window.innerHeight=1080;
  const {hud,popup,root,attrs}=makeLayout({scale:1.25,below:40});
  hud._placeBrowser();assert.equal(popup.style.height,'');assert.equal(popup.style.maxHeight,'384px');assert.equal(root.dataset.panelSide,'bottom');
  const width=popup.style.width;
  await hud._saveBrowserHeight(900);
  assert.equal(prefs.get('browserHeight'),900);
  assert.equal(popup.style.height,'665px');assert.equal(popup.style.width,width);
  assert.equal(popup.dataset.resized,'true');assert.equal(attrs['aria-valuenow'],'665');
  window.innerHeight=900;hud._placeBrowser();assert.equal(popup.style.height,'521px');assert.equal(prefs.get('browserHeight'),900);
  window.innerHeight=1080;hud._placeBrowser();assert.equal(popup.style.height,'665px');
  await hud._saveBrowserHeight(0);assert.equal(popup.style.height,'');assert.equal(popup.dataset.resized,'false');assert.equal(popup.style.width,width);
});
test('pointer drag, wrong pointer protection, cancel and commit work above and below the HUD',async()=>{
  for(const side of ['bottom','top']){
    prefs.set('browserHeight',0);window.innerHeight=1080;
    const {hud,popup,listeners}=makeLayout(side==='top'?{top:850,bottom:950}:{top:60,bottom:160});
    hud._placeBrowser();assert.equal(hud._browserPlacement.side,side);
    hud._startBrowserResize(pointer(1,400,'pointerdown'));
    assert(listeners.has('pointermove'));hud._moveBrowserResize(pointer(2,600));assert.equal(hud._browserHeightPreview,null);
    const y=side==='top'?250:550;hud._moveBrowserResize(pointer(1,y));assert.equal(popup.style.height,'500px');
    hud._endBrowserResize(pointer(1,y,'pointercancel'));assert.equal(popup.style.height,'');assert.equal(prefs.get('browserHeight'),0);assert.equal(listeners.size,0);
    hud._startBrowserResize(pointer(1,400,'pointerdown'));hud._moveBrowserResize(pointer(1,y));
    hud._endBrowserResize(pointer(1,y,'pointerup'));await hud._browserHeightSave;
    assert.equal(prefs.get('browserHeight'),500);assert.equal(popup.style.height,'500px');assert.equal(listeners.size,0);
  }
});
test('keyboard height adjustment, Home reset, and setting commits remain ordered',async()=>{
  prefs.set('browserHeight',0);window.innerHeight=1080;
  const {hud,popup}=makeLayout();hud._placeBrowser();
  const key=k=>({key:k,preventDefault(){},stopPropagation(){}});
  hud._keyBrowserResize(key('ArrowDown'));await hud._browserHeightSave;
  assert.equal(prefs.get('browserHeight'),374);assert.equal(popup.style.height,'374px');
  const first=hud._saveBrowserHeight(550),second=hud._saveBrowserHeight(650);
  await Promise.all([first,second]);assert.equal(prefs.get('browserHeight'),650);assert.equal(hud._browserHeightPreview,null);assert.equal(popup.style.height,'650px');
  hud._keyBrowserResize(key('Home'));await hud._browserHeightSave;assert.equal(prefs.get('browserHeight'),0);assert.equal(popup.style.height,'');
});
test('one handle outside category loop and client-only preference; synchronized version',()=>{
  const t=readFileSync(new URL('../templates/hud.hbs',import.meta.url),'utf8');
  assert.equal((t.match(/data-hud-browser-resize/g)||[]).length,1);
  assert.match(t,/\{\{\/each\}\}\s*<div class="zft-hud-browser-resize"/);
  assert.equal(defs.get('browserHeight').scope,'client');assert.equal(defs.get('browserHeight').default,0);
  const m=JSON.parse(readFileSync(new URL('../module.json',import.meta.url),'utf8'));assert.equal(m.version,VERSION);
});


test('DOM reconciliation retries stale membership or locked preparation icons and respects collapsed/search-hidden cards',async()=>{
  const healing=spell('heal','Healing Word',0),mass=spell('mass','Mass Healing Word',2,3),a=actor(healing,mass);
  prefs.set('showUnpreparedSpells',true);
  let rendered=['mass'],checked=false,renders=0,staleLock=true;
  const panel={querySelectorAll:sel=>{
    if(sel==='[data-hud-action-card]')return rendered.map(id=>({dataset:{hudActionCard:id},hidden:true}));
    if(sel==='[data-hud-item-state="prepare"]')return rendered.map(id=>{
      const item=a.items.get(id),control=dnd5eItemControls(item,a,checked&&!staleLock).prepare;
      return {disabled:!control.editable,dataset:{itemId:id,preparationStatus:control.label,preparationTarget:String(control.desired)}};
    });
    return [];
  },querySelector:selector=>({checked:selector.includes('edit-preparation') ? checked : checked})};
  const hud=mkHud({_actor:a,_activeCategory:'spells',_browserOpen:true,_editPreparation:true,
    element:{querySelector:()=>panel},
    async refresh(){renders++;if(renders===1){rendered=['heal','mass'];checked=true;}if(renders===2)staleLock=false;}});
  await hud._refreshSpellBrowser();
  assert.equal(renders,2);assert.equal(hud._spellBrowserMismatch(),null);
  // When the filter is off, an extra stale hidden card is still a mismatch.
  prefs.set('showUnpreparedSpells',false);checked=false;
  assert.equal(hud._spellBrowserMismatch().extraCount,1);
  rendered=['mass'];assert.equal(hud._spellBrowserMismatch(),null);
  // Matching card membership and checkbox still isn't sufficient if an
  // ordinary prepared card has an incorrect disabled/editable state.
  healing.system.prepared=1;healing._source.system.prepared=1;rendered=['heal','mass'];
  prefs.set('showUnpreparedSpells',true);checked=true;staleLock=true;
  assert.equal(hud._spellBrowserMismatch().preparationMismatchCount,1);
  staleLock=false;assert.equal(hud._spellBrowserMismatch(),null);
});
