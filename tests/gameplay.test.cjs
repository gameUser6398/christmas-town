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
    setAttribute(name,value){(this.attributes ||= {})[name]=value;}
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
  const sandbox = {console,Math,Uint8Array,performance:{now:()=>0},window:{devicePixelRatio:1,addEventListener(){},removeEventListener(){},localStorage:{getItem:()=>null,setItem(){}}}, requestAnimationFrame:fn=>{frame=fn;return 1;},cancelAnimationFrame(){},setTimeout:(fn,ms)=>{timers.set(++seq,{fn,ms});return seq;},clearTimeout:id=>timers.delete(id),audio,dialogue:{toast(){},clear(){},say:()=>Promise.resolve()},store,THEATER_META:{radio:{shortName:'小猫'}},MEDIA_ASSETS:{radioTracks:{love_119:'love.m4a',tokyo_miao:'tokyo.m4a',zaifeixing:'star.m4a',borrowed_cat:'cat.m4a',montagem_miau:'miau.m4a'},windowVideo:'missing.mp4'},...extras};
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
 constructor(){this.events={};this.duration=20;this.currentTime=0;this.readyState=1;this.ended=false;this.playCalls=0;FakeAudio.all.push(this);}
 addEventListener(name,fn){(this.events[name] ||= new Set()).add(fn);}
 removeEventListener(name,fn){this.events[name]?.delete(fn);}
 emit(name){if(name==='ended')this.ended=true;for(const fn of [...(this.events[name]||[])])fn();}
 load(){} pause(){} play(){this.playCalls++;this.ended=false;return Promise.resolve();}
}
test('原录音续播，不因最后半秒提前重置，整段结束才从头开始',async()=>{
 const h=harness('src/core/audio.js','audio',{Audio:FakeAudio});const a=h.api.audio;
 await a.playRadioRecording('song');let el=a.activeHtmlAudio;el.currentTime=4.7;a.stopExternalAudio();
 await a.playRadioRecording('song');assert.equal(a.activeHtmlAudio.currentTime,4.7);el.currentTime=19.8;a.stopExternalAudio();
 await a.playRadioRecording('song');assert.equal(a.activeHtmlAudio.currentTime,19.8);el.emit('ended');
 await a.playRadioRecording('song');assert.equal(a.activeHtmlAudio.currentTime,0);a.stopExternalAudio();
});
test('立即在手势内发起播放；静音也建立播放器，取消静音能恢复',async()=>{
 const h=harness('src/core/audio.js','audio',{Audio:FakeAudio});const a=h.api.audio;a.setMuted(true);
 const result=a.playRadioRecording('song');assert.equal(a.activeHtmlAudio.playCalls,1);assert.equal(a.activeHtmlAudio.muted,true);
 a.setMuted(false);assert.equal(a.activeHtmlAudio.muted,false);await result;a.stopExternalAudio();
});
test('慢加载不会在1.5秒后变成合成曲，切台取消旧加载，失败可重试',async()=>{
 const h=harness('src/core/audio.js','audio',{Audio:FakeAudio});const a=h.api.audio;let errors=0,ended=0;
 a.preloadRadioTracks(['old','new']);const old=a.radioAudioCache.get('old');let resolveOld;old.play=()=>new Promise(r=>resolveOld=r);
 const pending=a.playRadioRecording('old',{onError:()=>errors++,onEnded:()=>ended++});assert.equal([...h.timers.values()].some(t=>t.ms===1500),false);
 await a.playRadioRecording('new');assert.equal((await pending).source,'cancelled');resolveOld();old.emit('ended');old.emit('error');await Promise.resolve();assert.equal(ended,0);assert.equal(errors,0);
 const next=a.radioAudioCache.get('new');next.play=()=>Promise.reject(new Error('blocked'));
 assert.equal((await a.playRadioRecording('new',{onError:()=>errors++})).source,'error');assert.equal(errors,1);
 next.play=()=>Promise.resolve();assert.equal((await a.playRadioRecording('new')).source,'local-file');a.stopExternalAudio();
});
test('加载未完成时退出不丢续播位置；短片段播完停止且保存位置',async()=>{
 const h=harness('src/core/audio.js','audio',{Audio:FakeAudio});const a=h.api.audio;
 a.preloadRadioTracks(['song']);const el=a.radioAudioCache.get('song');el.readyState=0;a.clipOffsets.set('song',7);
 const pending=a.playRadioRecording('song');a.stopExternalAudio();await pending;assert.equal(a.clipOffsets.get('song'),7);
 let clipped=0;el.readyState=1;await a.playRadioRecording('song',{onClipEnd:()=>clipped++});assert.equal(el.currentTime,7);
 el.currentTime=12;h.runTimer(5000);assert.equal(a.activeHtmlAudio,null);assert.equal(a.clipOffsets.get('song'),12);assert.equal(clipped,1);assert.equal(h.timers.size,0);
 el.emit('playing');assert.equal(a.activeHtmlAudio,null);assert.equal(clipped,1);
});
test('借来的猫独占录音：合成总线关闭，静音切换不漏音，离开后恢复其他音效',async()=>{
 const h=harness('src/core/audio.js','audio',{Audio:FakeAudio});const a=h.api.audio;
 let gain=0.78,cancelled=0;
 a.ctx={currentTime:1,state:'running'};
 a.masterGain={gain:{cancelScheduledValues(){cancelled++;},setValueAtTime(v){gain=v;},setTargetAtTime(v){gain=v;}}};
 await a.playRadioRecording('cat',{recordingOnly:true});assert.equal(gain,0);assert.equal(a._ready(),false);assert.equal(a.activeHtmlAudio.muted,false);assert.ok(cancelled>0);
 a.setMuted(true);assert.equal(a.activeHtmlAudio.muted,true);a.setMuted(false);assert.equal(gain,0);assert.equal(a.activeHtmlAudio.muted,false);
 await a.playRadioRecording('other');assert.equal(gain,0.78);assert.equal(a._ready(),true);
 await a.playRadioRecording('cat',{recordingOnly:true});a.activeHtmlAudio.emit('ended');assert.equal(gain,0.78);assert.equal(a.recordingOnly,false);
 await a.playRadioRecording('cat',{recordingOnly:true});a.setMuted(true);a.stopExternalAudio();assert.equal(gain,0);assert.equal(a.recordingOnly,false);a.setMuted(false);assert.equal(gain,0.78);
 a.radioAudioCache.get('cat').play=()=>Promise.reject(new Error('blocked'));
 await a.playRadioRecording('cat',{recordingOnly:true});assert.equal(gain,0.78);assert.equal(a.recordingOnly,false);
});
test('只有借来的猫选择录音独占模式，其余四首保持原有音效',()=>{
 const plays=[];const math=Object.create(Math);math.random=()=>0;
 const audio=new Proxy({playRadioRecording:(url,callbacks)=>plays.push({url,callbacks})},{get:(target,key)=>target[key]||(()=>{})});
 const h=harness('src/scenes/radioTheater.js','mountRadioTheater',{audio,Math:math});const unmount=h.api.mountRadioTheater({container:h.container});
 drag(h,10,10+0.6/4.4*362);plays.at(-1).callbacks.onEnded();drag(h,100,100-0.6/4.4*362);drag(h,10,10+0.6/4.4*362);
 drag(h,10,10+1.1/4.4*362);drag(h,100,100-1.1/4.4*362);drag(h,10,10+1.1/4.4*362);
 math.random=()=>0.99;drag(h,100,100-1.1/4.4*362);drag(h,10,10+1.1/4.4*362);
 assert.equal(new Set(plays.map(p=>p.url)).size,5);
 for(const p of plays)assert.equal(p.callbacks.recordingOnly,p.url==='cat.m4a');
 unmount();
});
test('9.80短片段后不自动连播，整首结束也等再次调入才换歌；10.90随机不连重复',()=>{
 const plays=[];const audio=new Proxy({playRadioRecording:(url,callbacks)=>plays.push({url,callbacks})},{get:(target,key)=>target[key]||(()=>{})});
 const h=harness('src/scenes/radioTheater.js','mountRadioTheater',{audio});const unmount=h.api.mountRadioTheater({container:h.container});
 drag(h,10,10+0.6/4.4*362);const first=plays.at(-1);drag(h,100,100-0.6/4.4*362);drag(h,10,10+0.6/4.4*362);assert.equal(plays.at(-1).url,first.url);
 const count=plays.length;plays.at(-1).callbacks.onClipEnd();assert.equal(plays.length,count);
 // 只是点击或松手不能重播已停止的片段。
 h.e('#radio-dial-track').fire('pointerdown',{clientX:100});h.e('#radio-dial-track').fire('pointerup',{clientX:100});assert.equal(plays.length,count);
 drag(h,100,100-0.6/4.4*362);drag(h,10,10+0.6/4.4*362);assert.equal(plays.at(-1).url,first.url);
 const beforeEnd=plays.length;plays.at(-1).callbacks.onEnded();assert.equal(plays.length,beforeEnd);
 drag(h,100,100-0.6/4.4*362);drag(h,10,10+0.6/4.4*362);assert.notEqual(plays.at(-1).url,first.url);
 drag(h,10,10+1.1/4.4*362);const hype=plays.at(-1).url;drag(h,100,100-1.1/4.4*362);drag(h,10,10+1.1/4.4*362);assert.notEqual(plays.at(-1).url,hype);
 const latest=plays.at(-1);latest.callbacks.onError();assert.equal(h.e('#btn-retry-radio').classList.contains('hidden'),false);h.e('#btn-retry-radio').fire('click');assert.equal(plays.at(-1).url,latest.url);
 unmount();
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

test('不同屏幕地图保持同一构图和比例，指针坐标与画面同步',()=>{
 const h=harness('src/scenes/townScene.js','TownScene');const town=new h.api.TownScene({canvas:h.container});
 for(const [w,height] of [[320,568],[390,844],[430,932],[800,400]]){
  h.container.clientWidth=w;h.container.clientHeight=height;h.container.getBoundingClientRect=()=>({left:0,top:0,width:w,height});town.resize();
  assert.equal(town.width,390);assert.equal(town.height,720);
  const logical={x:101.4,y:324};const point=town._getCanvasPoint({clientX:logical.x*town.mapScale+town.mapOffsetX,clientY:logical.y*town.mapScale+town.mapOffsetY});
  assert.ok(Math.abs(point.x-logical.x)<0.001);assert.ok(Math.abs(point.y-logical.y)<0.001);
  const ellipses=[];const ctx=new Proxy({ellipse:(...args)=>ellipses.push(args)},{get:(o,k)=>o[k]||(k==='createRadialGradient'||k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{})});
  town._drawDioramaIsland(ctx);assert.ok(Math.abs(ellipses[1][3]/ellipses[1][2]-1.06)<0.001);town._render();
 }
});
test('小熊主动讲解操作与剩余数量，五件后提示长按，离场取消引导',()=>{
 const messages=[];const dialogue={toast:(text,options)=>messages.push({text,options}),say:()=>Promise.resolve(),clear(){}};
 const h=harness('src/scenes/treeTheater.js','mountTreeTheater',{dialogue});const unmount=h.api.mountTreeTheater({container:h.container});h.runTimer(650);
 assert.match(messages.at(-1).text,/先选.*再点树枝/);assert.equal(messages.at(-1).options.speaker,'小白熊');
 for(let i=0;i<5;i++)h.e('#tree-canvas').fire('pointerdown',{clientX:195,clientY:350});
 assert.ok(messages.some(m=>m.text.includes('还差 4')));assert.match(messages.at(-1).text,/长按树顶.*光圈/);unmount();
});

test('五首电台恢复原文件，文件哈希与用户原录音一致，移除加工素材',()=>{
 const {createHash}=require('node:crypto');const h=harness('src/core/audio.js','MEDIA_ASSETS');
 const originals=JSON.parse(fs.readFileSync(path.join(root,'tests/fixtures/original-radio-sha256.json'),'utf8'));assert.equal(Object.keys(originals).length,5);
 for(const [id,hash] of Object.entries(originals)){
  assert.equal(h.api.MEDIA_ASSETS.radioTracks[id],`./assets/audio/${id}.m4a`);
  const output=fs.readFileSync(path.join(root,h.api.MEDIA_ASSETS.radioTracks[id]));
  assert.equal(createHash('sha256').update(output).digest('hex'),hash);
 }
 assert.equal(fs.existsSync(path.join(root,'assets/audio/leveled/manifest.json')),false);
});

test('每首都是4.6至5.2秒短片段；后台时间事件同样截停，切台撤销旧计时',async()=>{
 const scene=harness('src/scenes/radioTheater.js','STATIONS');
 const durations=[...scene.api.STATIONS.pop.tracks,...scene.api.STATIONS.hype.tracks].map(t=>t.maxPlayMs);
 assert.deepEqual(Array.from(durations),[4800,4800,5200,5000,4600]);
 const h=harness('src/core/audio.js','audio',{Audio:FakeAudio});const a=h.api.audio;let clipped=0;
 await a.playRadioRecording('short',{maxPlayMs:4600,onClipEnd:()=>clipped++});const el=a.activeHtmlAudio;
 el.currentTime=4.6;el.emit('timeupdate');assert.equal(clipped,1);assert.equal(a.activeHtmlAudio,null);assert.equal(h.timers.size,0);
 await a.playRadioRecording('old',{onClipEnd:()=>clipped++});await a.playRadioRecording('new',{maxPlayMs:4800});
 assert.equal([...h.timers.values()].some(t=>t.ms===5000),false);h.runTimer(4800);assert.equal(clipped,1);assert.equal(a.activeHtmlAudio,null);
 let ended=0;a.clipOffsets.set('last',15);await a.playRadioRecording('last',{onEnded:()=>ended++,onClipEnd:()=>clipped++});
 a.activeHtmlAudio.currentTime=20;a.activeHtmlAudio.emit('timeupdate');assert.equal(ended,1);assert.equal(clipped,1);
});

test('彩蛋存档兼容旧记录、发现幂等、挂件持久化、重置清空',()=>{
 const h=harness('src/core/storage.js','ProgressStore');let raw=JSON.stringify({completed:{tree:true},discoveredEggs:'bad'});
 h.sandbox.window.localStorage.getItem=()=>raw;h.sandbox.window.localStorage.setItem=(_,value)=>raw=value;
 const s=new h.api.ProgressStore();assert.equal(s.getState().discoveredEggs.length,0);
 assert.equal(s.discoverEgg('bear'),true);assert.equal(s.discoverEgg('bear'),false);assert.equal(s.discoverEgg('invalid'),false);
 assert.ok(new h.api.ProgressStore().getState().unlockedOrnaments.includes('scarf_ball'));
 assert.deepEqual(Array.from(new h.api.ProgressStore().getState().discoveredEggs),['bear']);
 s.resetAll();assert.equal(s.getState().discoveredEggs.length,0);assert.equal(s.getState().unlockedOrnaments.length,0);
});

test('设置在结局飞行结束后显示五个彩蛋名字与发现状态',()=>{
 const h=harness('src/core/eggs.js','eggListMarkup,EASTER_EGGS');
 const before=h.api.eggListMarkup({grandFinaleShown:false,discoveredEggs:['moon']});assert.ok(!before.includes('摘一颗冬夜流星'));
 const after=h.api.eggListMarkup({grandFinaleShown:true,discoveredEggs:['moon']});
 for(const egg of h.api.EASTER_EGGS)assert.ok(after.includes(egg.name));
 assert.equal((after.match(/已发现/g)||[]).length,1);assert.equal((after.match(/等你发现/g)||[]).length,4);
 const townHarness=harness('src/scenes/townScene.js','TownScene');let finished=0;
 const town=new townHarness.api.TownScene({canvas:townHarness.container,onFinaleComplete:()=>finished++});
 town.playGrandFinaleBanner();town._update(8.99);assert.equal(finished,0);town._update(0.02);assert.equal(finished,1);town._update(2);assert.equal(finished,1);
});

test('月亮和雪人点击命中；各屏幕比例一致；拖动与取消不误触彩蛋',()=>{
 const found=[];const h=harness('src/scenes/townScene.js','TownScene',{discoverEgg:id=>found.push(id)});
 const town=new h.api.TownScene({canvas:h.container});
 for(const [w,height] of [[320,568],[390,844],[800,400]]){
  h.container.clientWidth=w;h.container.clientHeight=height;h.container.getBoundingClientRect=()=>({left:0,top:0,width:w,height});town.resize();
  const moon={clientX:w*0.82,clientY:height*0.12,pointerId:1};town.time+=3;
  town._onPointerDown(moon);town._onPointerUp({...moon,type:'pointerup'});assert.equal(found.at(-1),'moon');assert.equal(town.mode,'idle');
  const count=found.length;town._onPointerDown(moon);town._onPointerUp({...moon,type:'pointercancel'});assert.equal(found.length,count);
  town._onPointerDown(moon);town._onPointerUp({...moon,clientX:moon.clientX-80,type:'pointerup'});assert.equal(found.length,count);
  town.setActive(true);const snow={clientX:156*town.mapScale+town.mapOffsetX,clientY:(720*0.53-5)*town.mapScale+town.mapOffsetY,pointerId:1};
  town.snowmanWiggle=0;town._onPointerDown(snow);town._onPointerUp({...snow,type:'pointerup'});assert.equal(found.at(-1),'snowman');assert.equal(town.mode,'idle');
 }
 town._update(2);assert.equal(town.snowmanWiggle,0);assert.equal(town.meteors.length,0);
});

test('睡猫重访可摸头，只在头部命中且节流；重新调频不触发摸猫',()=>{
 const found=[];const store={isCompleted:()=>true,getState:()=>({}),markCompleted(){}};
 const h=harness('src/scenes/radioTheater.js','mountRadioTheater',{store,discoverEgg:id=>found.push(id)});const unmount=h.api.mountRadioTheater({container:h.container});
 const canvas=h.e('#radio-canvas');canvas.fire('pointerdown',{clientX:120,clientY:406});assert.deepEqual(found,['cat']);
 canvas.fire('pointerdown',{clientX:120,clientY:406});canvas.fire('pointerdown',{clientX:300,clientY:500});assert.equal(found.length,1);
 h.e('#radio-btn-replay').fire('click');canvas.fire('pointerdown',{clientX:120,clientY:406});assert.equal(found.length,1);unmount();
});

test('小熊只在树亮后送挂件，奖励不重复，可真实摆放并重访保留',()=>{
 const storage=harness('src/core/storage.js','ProgressStore');const s=new storage.api.ProgressStore();
 const h=harness('src/scenes/treeTheater.js','mountTreeTheater',{store:s,discoverEgg:id=>s.discoverEgg(id)});let unmount=h.api.mountTreeTheater({container:h.container});
 h.e('#tree-canvas').fire('pointerdown',{clientX:345,clientY:488});assert.equal(s.getState().discoveredEggs.length,0);unmount();s.markCompleted('tree');
 const h2=harness('src/scenes/treeTheater.js','mountTreeTheater',{store:s,discoverEgg:id=>s.discoverEgg(id)});unmount=h2.api.mountTreeTheater({container:h2.container});
 h2.e('#tree-canvas').fire('pointerdown',{clientX:345,clientY:488});h2.e('#tree-canvas').fire('pointerdown',{clientX:345,clientY:488});
 assert.equal(s.getState().unlockedOrnaments.filter(id=>id==='scarf_ball').length,1);
 h2.e('#tree-canvas').fire('pointerdown',{clientX:195,clientY:350});assert.equal(s.getState().treePlacements.at(-1).kind,'scarf_ball');unmount();
 const h3=harness('src/scenes/treeTheater.js','mountTreeTheater',{store:s,discoverEgg:id=>s.discoverEgg(id)});const stop=h3.api.mountTreeTheater({container:h3.container});
 assert.ok(h3.e('#basket-grid').innerHTML.includes('围巾雪球'));h3.frame(20);stop();
});

test('通关后直接点鼓和镲自由演奏；重玩时不抢主线输入',()=>{
 const found=[],sounds=[];const audio=new Proxy({playSnare:()=>sounds.push('drum'),playCrashCymbal:()=>sounds.push('cymbal')},{get:(o,k)=>o[k]||(()=>{})});
 const h=harness('src/scenes/drumTheater.js','mountDrumTheater',{audio,store:{isCompleted:()=>true},discoverEgg:id=>found.push(id)});const unmount=h.api.mountDrumTheater({container:h.container});
 h.e('#drum-canvas').fire('pointerdown',{clientX:177,clientY:383});h.frame(100);h.frame(200);h.frame(300);
 h.e('#drum-canvas').fire('pointerdown',{clientX:243,clientY:357});assert.deepEqual(sounds,['drum','cymbal']);assert.equal(found.length,2);
 h.e('#drum-btn-replay').fire('click');h.frame(400);h.frame(500);h.frame(600);h.e('#drum-canvas').fire('pointerdown',{clientX:177,clientY:383});assert.equal(found.length,2);unmount();
});

test('主流程实际接入设置名单与结局提示，未通关预览不会解锁',()=>{
 const base=harness('src/core/storage.js','ProgressStore,THEATER_META,THEATER_ORDER');const store=new base.api.ProgressStore();
 const eggs=harness('src/core/eggs.js','eggListMarkup');const messages=[];
 const h=harness('src/main.js','townScene,updateProgressUI',{
  store,THEATER_META:base.api.THEATER_META,THEATER_ORDER:base.api.THEATER_ORDER,
  document:{getElementById:id=>base.e('#'+id)},eggListMarkup:eggs.api.eggListMarkup,
  TownScene:class{constructor(options){this.options=options;}},
  dialogue:{toast:text=>messages.push(text)},
 });
 h.api.townScene.options.onFinaleComplete();assert.equal(messages.length,0);assert.equal(store.getState().grandFinaleShown,false);
 for(const id of base.api.THEATER_ORDER)store.markCompleted(id);
 assert.ok(!base.e('#egg-list').innerHTML.includes('摘一颗冬夜流星'));
 h.api.townScene.options.onFinaleComplete();assert.equal(store.getState().grandFinaleShown,true);
 assert.match(messages.at(-1),/右上角.*设置/);assert.ok(base.e('#egg-list').innerHTML.includes('摘一颗冬夜流星'));
 store.discoverEgg('moon');assert.match(base.e('#egg-list').innerHTML,/已发现/);
});
