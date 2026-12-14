const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.join(__dirname, '..');
function harness(file, exports, extras = {}) {
  let seq = 0, frame;
  const timers = new Map(), elements = new Map();
  const translations = [];
  const ctx = new Proxy({}, { get: (_, key) => key === 'translate' ? (...args) => translations.push(args) : key === 'measureText' ? () => ({width:100}) : key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({addColorStop(){}}) : () => {} });
  class Element {
    constructor() { this.handlers = {}; this.style = {}; this.textContent = ''; this.clientWidth = 390; this.clientHeight = 760; this.classes = new Set(); this.classList = {add: (...xs) => xs.forEach(x=>this.classes.add(x)), remove: (...xs)=>xs.forEach(x=>this.classes.delete(x)), contains:x=>this.classes.has(x), toggle:(x,on)=>on?this.classes.add(x):this.classes.delete(x)}; }
    set innerHTML(s) { this.html = s; for (const m of s.matchAll(/class="([^"]*)" id="([^"]*)"/g)) this.querySelector('#'+m[2]).classes = new Set(m[1].split(' ')); }
    get innerHTML() {return this.html;}
    querySelector(id) {if (!elements.has(id)) elements.set(id, new Element()); return elements.get(id);}
    querySelectorAll() {return [];}
    addEventListener(type, fn) {(this.handlers[type] ||= []).push(fn);}
    fire(type, props={}) {for (const fn of this.handlers[type] || []) fn({type,pointerId:1,clientX:0,clientY:0,preventDefault(){},...props});}
    getBoundingClientRect(){return {left:0,top:0,width:390,height:760};}
    getContext(){return ctx;}
    setPointerCapture(){}
    pause(){} load(){}
  }
  const container = new Element();
  const completions = [];
  const store = {getState:()=>({treePlacements:[],unlockedOrnaments:[]}),isCompleted:()=>false,markCompleted:id=>completions.push(id),saveTreePlacements(){}};
  const audio = new Proxy({}, {get:()=>()=>{}});
  const sandbox = {console,Math,Uint8Array,performance:{now:()=>0},window:{devicePixelRatio:1,addEventListener(){},removeEventListener(){},localStorage:{getItem:()=>null,setItem(){}}}, requestAnimationFrame:fn=>{frame=fn;return 1;},cancelAnimationFrame(){},setTimeout:(fn,ms)=>{timers.set(++seq,{fn,ms});return seq;},clearTimeout:id=>timers.delete(id),audio,dialogue:{toast(){},clear(){},say:()=>Promise.resolve()},store,THEATER_META:{radio:{shortName:'小猫'}},MEDIA_ASSETS:{radioTracks:{},windowVideo:'missing.mp4'},...extras};
  let source = fs.readFileSync(path.join(root,file),'utf8').replace(/^import .*;$/gm,'').replace(/export /g,'');
  vm.runInNewContext(source+'\n;globalThis.result={'+exports+'};',sandbox);
  return {api:sandbox.result,sandbox,container,translations,e:id=>container.querySelector(id),timers,completions,frame:now=>frame(now),runTimer(ms){const item=[...timers].find(([,t])=>t.ms===ms);assert.ok(item,`missing ${ms}ms timer`);timers.delete(item[0]);item[1].fn();}};
}
function radio() {const h=harness('src/scenes/radioTheater.js','mountRadioTheater');h.unmount=h.api.mountRadioTheater({container:h.container});return h;}
function drag(h,from,to) {const el=h.e('#radio-dial-track');el.fire('pointerdown',{clientX:from});el.fire('pointermove',{clientX:to});el.fire('pointerup',{clientX:to});}
test('电台点击目标不跳台，拖动可双向调频，取消手势不吸附',()=>{
 const h=radio();const dial=h.e('#radio-dial-track');dial.fire('pointerdown',{clientX:300});dial.fire('pointerup',{clientX:300});assert.equal(h.e('#radio-freq-num').textContent,'9.20');
 drag(h,20,20+0.6/4.4*362);assert.equal(h.e('#radio-freq-num').textContent,'9.80');
 drag(h,100,100-0.6/4.4*362);assert.equal(h.e('#radio-freq-num').textContent,'9.20');
 dial.fire('pointerdown',{clientX:10});dial.fire('pointercancel',{clientX:300});assert.equal(h.e('#radio-freq-num').textContent,'9.20');h.unmount();
});
test('音频完全不可用时，目标频道仍在两秒后出现修理并两拍通关',()=>{
 const h=radio();drag(h,10,10+3.05/4.4*362);h.runTimer(2000);assert.equal(h.e('#btn-knock-radio').classList.contains('hidden'),false);
 h.e('#btn-knock-radio').fire('click');assert.equal(h.completions.length,0);h.e('#btn-knock-radio').fire('click');assert.deepEqual(h.completions,['radio']);h.unmount();
});
test('离开目标频道或卸载场景会取消故障计时',()=>{
 const h=radio();drag(h,10,10+3.05/4.4*362);drag(h,300,100);assert.equal([...h.timers.values()].some(t=>t.ms===2000),false);h.unmount();
});
test('旧存档迁移星星奖励；只有全部完成才获得飞机且不重复',()=>{
 const h=harness('src/core/storage.js','ProgressStore');let raw=JSON.stringify({completed:{tree:true},unlockedOrnaments:['plane'],treePlacements:[{kind:'bell'}]});
 h.sandbox.window.localStorage.getItem=()=>raw;const store=new h.api.ProgressStore();assert.deepEqual(Array.from(store.getState().unlockedOrnaments),['tree_star']);assert.equal(store.getState().treePlacements.length,1);
 ['drum','radio','window','window'].forEach(id=>store.markCompleted(id));assert.equal(store.getState().unlockedOrnaments.filter(id=>id==='plane').length,1);
 raw=JSON.stringify(store.getState());assert.ok(new h.api.ProgressStore().getState().unlockedOrnaments.includes('plane'));
});
test('重访圣诞树和继续装饰均有下一站入口',()=>{
 const store={getState:()=>({treePlacements:[],unlockedOrnaments:[]}),isCompleted:()=>true};const h=harness('src/scenes/treeTheater.js','mountTreeTheater',{store});const visits=[];
 const unmount=h.api.mountTreeTheater({container:h.container,nextStopId:'radio',onGoNextStop:id=>visits.push(id)});
 assert.equal(h.e('#tree-finish-bar').classList.contains('hidden'),false);h.e('#tree-btn-keep').fire('click');assert.equal(h.e('#tree-basket-panel').classList.contains('hidden'),false);h.e('#tree-edit-next').fire('click');assert.deepEqual(visits,['radio']);unmount();
});
class FakeAudio {
 static all=[];
 constructor(){this.events={};this.duration=20;this.currentTime=0;this.ended=false;FakeAudio.all.push(this);}
 addEventListener(name,fn){this.events[name]=fn;}
 load(){} pause(){} play(){return Promise.resolve();}
}
test('歌曲再次播放续接实际停止位置，尾声回到开头',async()=>{
 const h=harness('src/core/audio.js','audio',{Audio:FakeAudio});const a=h.api.audio;
 let pending=a.playExternalWithFallback('song',null,{continuePlayback:true});let el=FakeAudio.all.at(-1);await el.events.canplay();await pending;el.currentTime=4.7;a.stopExternalAudio();
 pending=a.playExternalWithFallback('song',null,{continuePlayback:true});el=FakeAudio.all.at(-1);await el.events.canplay();await pending;assert.equal(el.currentTime,4.7);el.currentTime=19.8;a.stopExternalAudio();
 pending=a.playExternalWithFallback('song',null,{continuePlayback:true});el=FakeAudio.all.at(-1);await el.events.canplay();await pending;assert.equal(el.currentTime,0);a.stopExternalAudio();
});
test('快速切台取消旧加载，播放失败能够启动兜底',async()=>{
 const h=harness('src/core/audio.js','audio',{Audio:FakeAudio});const a=h.api.audio;let fallbacks=0;
 const first=a.playExternalWithFallback('old',()=>fallbacks++);const old=FakeAudio.all.at(-1);const second=a.playExternalWithFallback('new',()=>fallbacks++);await old.events.canplay();assert.equal((await first).source,'cancelled');assert.equal(fallbacks,0);
 const current=FakeAudio.all.at(-1);current.play=()=>Promise.reject(new Error('blocked'));await current.events.canplay();assert.equal((await second).source,'synth-fallback');assert.equal(fallbacks,1);a.stopExternalAudio();
});

test('擦雾时鹿的位置和步态静止；擦完移动；重玩复位',()=>{
 const h=harness('src/scenes/windowTheater.js','mountWindowTheater');const unmount=h.api.mountWindowTheater({container:h.container});
 const initialX=-32+454*0.18;
 h.frame(50);const still=h.translations.find(([x])=>Math.abs(x-initialX)<0.001);assert.ok(still);h.translations.length=0;
 h.frame(100);assert.ok(h.translations.some(([x,y])=>x===still[0]&&y===still[1]));
 // Use the actual frost canvas ID selected by the scene.
 const target=[...h.container.html.matchAll(/id="([^"]*frost[^"]*)"/g)][0][1];
 const canvas=h.e('#'+target);
 for(let y=20;y<740;y+=45)for(let x=20;x<380;x+=45)canvas.fire('pointerdown',{clientX:x,clientY:y});
 h.translations.length=0;h.frame(150);assert.equal(h.translations.some(([x,y])=>x===still[0]&&y===still[1]),false);
 h.e('#win-btn-replay').fire('click');h.translations.length=0;h.frame(200);assert.ok(h.translations.some(([x,y])=>x===still[0]&&y===still[1]));unmount();
});
test('结局近景停留期间生成烟花，结束后恢复可探索状态',()=>{
 const h=harness('src/scenes/townScene.js','TownScene');const town=new h.api.TownScene({canvas:h.container});
 town.playGrandFinaleBanner();for(let i=0;i<70;i++)town._update(0.05);
 assert.equal(town.mode,'finale');assert.ok(town.finale.fireworks.length>0);assert.ok(Math.abs(town.plane.x-390*0.54)<1);
 town._render();for(let i=0;i<120;i++)town._update(0.05);assert.equal(town.mode,'idle');assert.equal(town.finale,null);
});

test('飞行虚线固定原位，不随时间滚动；仅飞过的段落原地淡出',()=>{
 const h=harness('src/scenes/townScene.js','TownScene');const town=new h.api.TownScene({canvas:h.container});
 town.mode='flying';town.flight={points:[{x:0,y:0},{x:6,y:0},{x:12,y:0},{x:18,y:0}],cursor:1};
 function capture(){
  const strokes=[];let from,to,dash;
  const ctx={save(){},restore(){},beginPath(){},moveTo(x,y){from=[x,y];},lineTo(x,y){to=[x,y];},setLineDash(d){dash=d;},stroke(){if(dash.length)strokes.push({from,to,offset:this.lineDashOffset,alpha:this.globalAlpha});}};
  town._drawFlightPath(ctx);return strokes;
 }
 const before=capture();town.time+=20;assert.deepEqual(capture(),before);
 town.flight.cursor=10;const faded=capture();assert.deepEqual(faded.map(s=>[s.from,s.to,s.offset]),before.map(s=>[s.from,s.to,s.offset]));assert.ok(faded[0].alpha<before[0].alpha);
 town.flight.cursor=22;assert.equal(capture().length,0);
});

test('结局横幅由飞机从屏外带入、停留，再完整带出；绳索始终接在横幅上',()=>{
 const h=harness('src/scenes/townScene.js','TownScene');const town=new h.api.TownScene({canvas:h.container});
 function capture(){
  let rect;const ropes=[];
  const ctx={save(){},restore(){},beginPath(){},moveTo(){},lineTo(x,y){ropes.push([x,y]);},stroke(){},fill(){},fillText(){},roundRect(x,y,w,height){rect={x,y,w,height};}};
  town._drawFinaleBanner(ctx);return {rect,ropes};
 }
 town.playGrandFinaleBanner();let shot=capture();assert.ok(shot.rect.x+shot.rect.w<0);
 town._update(0.9);shot=capture();assert.ok(shot.rect.x+shot.rect.w>0);
 town._update(1.9);const held=capture().rect;assert.ok(Math.abs(held.x+held.w/2-195)<0.001);
 town._update(3);assert.equal(capture().rect.x,held.x);
 town._update(2.6);shot=capture();assert.ok(shot.rect.x>held.x);
 assert.ok(Math.abs((shot.rect.x+shot.rect.w/2)-town.plane.x+town.width*0.04)<0.001);
 assert.deepEqual(shot.ropes,[[shot.rect.x+14,shot.rect.y],[shot.rect.x+shot.rect.w-14,shot.rect.y]]);
 town._update(0.59);shot=capture();assert.ok(shot.rect.x>town.width);
 town._update(0.02);assert.equal(town.mode,'idle');
});
