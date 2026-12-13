/**
 * 2 号剧场：《小猫的睡前调频 · 12.25 MHz》
 * - 冬夜温暖卧室：雪窗、暖黄床头小夜灯、毛毯里伸爪晃动的小猫、天线顶积雪的复古指针收音机
 * - 9.80 MHz（随机播放 Get A Guitar / Love 119）与 10.90 MHz（随机播放 星游记 / 借来的猫·Miau）差异化反转反应
 * - 12.25 MHz：八音盒响 2 秒卡顿 -> 连点 2 下收音机抖落积雪 -> 《Silent Night》流淌 + 柔暖夜灯入睡 z Z z
 */

import { audio, MEDIA_ASSETS } from '../core/audio.js';
import { dialogue } from '../core/dialogue.js';
import { store, THEATER_META } from '../core/storage.js';

const MIN_FREQ = 8.8;
const MAX_FREQ = 13.2;

const STATIONS = {
  pop: {
    freq: 9.8,
    tracks: [
      {
        id: 'love_119',
        label: 'Love 119',
        url: MEDIA_ASSETS.radioTracks.love_119,
        startSec: 0,
        maxPlayMs: 4800,
        synth: (eng) => eng.playSynthLove119(),
        line: '好听～～♪ ……（突然清醒）119 警报响了，睡觉计划告急，我要睡觉！！',
      },
      {
        id: 'tokyo_miao',
        label: 'Tokyo Miao',
        url: MEDIA_ASSETS.radioTracks.tokyo_miao,
        startSec: 0,
        maxPlayMs: 4800,
        synth: (eng) => eng.playSynthGetAGuitar(),
        line: '好听～～♪ ……（突然清醒）这节拍太洗脑了，睡觉计划告急，我要睡觉！！',
      },
    ],
  },
  hype: {
    freq: 10.9,
    tracks: [
      {
        id: 'zaifeixing',
        label: '星游记 · 再飞行',
        url: MEDIA_ASSETS.radioTracks.zaifeixing,
        startSec: 0,
        maxPlayMs: 5200,
        synth: (eng) => eng.playSynthXingyouji(),
        mode: 'adventure',
        line: '救命！怎么突然热血沸腾想连夜去冒险了！',
      },
      {
        id: 'borrowed_cat',
        label: '借来的猫',
        url: MEDIA_ASSETS.radioTracks.borrowed_cat,
        startSec: 0,
        maxPlayMs: 5000,
        synth: (eng) => eng.playSynthMiau(),
        mode: 'miau',
        line: '喵、喵喵……不行，大脑被喵占领了！快帮我滑走——！',
      },
      {
        id: 'montagem_miau',
        label: 'Montagem Miau',
        url: MEDIA_ASSETS.radioTracks.montagem_miau,
        startSec: 0,
        maxPlayMs: 4600,
        synth: (eng) => eng.playSynthMiau(),
        mode: 'miau',
        line: '喵、喵喵……不行，大脑被喵占领了！快帮我滑走——！',
      },
    ],
  },
  target: {
    freq: 12.25,
  },
};

function freqToPercent(freq) {
  return ((freq - MIN_FREQ) / (MAX_FREQ - MIN_FREQ)) * 100;
}

function percentToFreq(pct) {
  return MIN_FREQ + (pct / 100) * (MAX_FREQ - MIN_FREQ);
}

export function mountRadioTheater({
  container,
  nextStopId,
  onComplete,
  onGoNextStop,
  onReturnTown,
}) {
  const nextMeta = nextStopId ? THEATER_META[nextStopId] : null;

  container.innerHTML = `
    <div class="theater-stage" id="radio-stage">
      <canvas class="theater-canvas" id="radio-canvas"></canvas>
      <div class="theater-title-ribbon">✦ 小猫的睡前调频 · 12.25 MHz ✦</div>

      <div class="radio-panel" id="radio-panel">
        <div class="radio-panel-top">
          <div class="radio-freq-readout">
            <span class="radio-freq-num" id="radio-freq-num">9.20</span>
            <span class="radio-freq-unit">MHz</span>
          </div>
          <div class="radio-signal-pill">
            <span class="signal-led" id="radio-led"></span>
            <span id="radio-signal-text">滋滋调频中…</span>
          </div>
        </div>

        <div class="radio-dial-track" id="radio-dial-track" role="slider" aria-label="收音机调频滑钮">
          <div class="radio-scale-marks" id="radio-scale-marks"></div>
          <div class="radio-station-labels">
            <span class="station-mark" style="left: ${freqToPercent(9.8).toFixed(1)}%">9.80</span>
            <span class="station-mark" style="left: ${freqToPercent(10.9).toFixed(1)}%">10.90</span>
            <span class="station-mark target" style="left: ${freqToPercent(12.25).toFixed(1)}%">★ 12.25</span>
          </div>
          <div class="radio-needle" id="radio-needle"></div>
        </div>

        <p class="radio-tip" id="radio-tip">左右滑动指针帮小猫调到 12.25 MHz（路过别的台也很好玩哦）</p>
        <button class="btn-clay btn-clay-gold radio-knock-btn hidden" id="btn-knock-radio" type="button">
          ❄️ 拍拍收音机顶抖落积雪（0 / 2）
        </button>
      </div>

      <div class="theater-finish-bar hidden" id="radio-finish-bar">
        <div class="finish-reward">✨ 已解锁收藏挂件：🐱 睡着的小猫挂件</div>
        <div class="finish-actions">
          <button class="btn-clay btn-clay-cream" id="radio-btn-replay" type="button">再调一次</button>
          ${
            nextMeta
              ? `<button class="btn-clay btn-clay-gold" id="radio-btn-next" type="button">🛷 下一站：${nextMeta.shortName}</button>`
              : ''
          }
          <button class="btn-clay btn-clay-red" id="radio-btn-back" type="button">☁️ 回小镇</button>
        </div>
      </div>
    </div>
  `;

  const canvas = container.querySelector('#radio-canvas');
  const ctx = canvas.getContext('2d');
  const panelEl = container.querySelector('#radio-panel');
  const freqNumEl = container.querySelector('#radio-freq-num');
  const ledEl = container.querySelector('#radio-led');
  const signalTextEl = container.querySelector('#radio-signal-text');
  const dialTrackEl = container.querySelector('#radio-dial-track');
  const needleEl = container.querySelector('#radio-needle');
  const scaleMarksEl = container.querySelector('#radio-scale-marks');
  const tipEl = container.querySelector('#radio-tip');
  const knockBtnEl = container.querySelector('#btn-knock-radio');
  const finishBarEl = container.querySelector('#radio-finish-bar');

  // 生成刻度线
  scaleMarksEl.innerHTML = Array.from({ length: 25 }, (_, i) => {
    const major = i % 4 === 0 ? ' major' : '';
    return `<span class="scale-tick${major}"></span>`;
  }).join('');

  let destroyed = false;
  let rafId = null;
  let width = 390;
  let height = 760;
  let dpr = Math.min(window.devicePixelRatio || 1, 3);
  let time = 0;
  let lastFrame = performance.now();

  let currentFreq = 9.2;
  let activeStation = null; // null | 'pop' | 'hype' | 'target'
  let isDragging = false;
  let stationTimer = null;
  let knockCount = 0;
  let radioRect = { x: 0, y: 0, w: 0, h: 0 };

  const state = {
    catMode: 'sleepy', // sleepy | groove | shocked | adventure | miau | needKnock | asleep
    snowOnRadio: true,
    radioShake: 0,
    ledColor: 'red', // red | warm | green
    roomDim: 0, // 0 -> 1 柔暖夜灯入睡模式
    locked: false,
  };

  const windowSnow = Array.from({ length: 24 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 1.2 + Math.random() * 1.8,
    vy: 0.14 + Math.random() * 0.18,
  }));

  const fallingSnowPuffs = [];
  const zzzList = [];
  const notes = [];

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    width = rect.width;
    height = rect.height;
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }

  function clearStationTimer() {
    if (stationTimer) {
      clearTimeout(stationTimer);
      stationTimer = null;
    }
  }

  function updateDialUI() {
    freqNumEl.textContent = currentFreq.toFixed(2);
    const pct = Math.max(2, Math.min(98, freqToPercent(currentFreq)));
    needleEl.style.left = `${pct}%`;

    ledEl.classList.remove('warm', 'green');
    if (state.ledColor === 'warm') ledEl.classList.add('warm');
    else if (state.ledColor === 'green') ledEl.classList.add('green');
  }

  const lastTrackByStation = { pop: null, hype: null };

  function pickRandomNoRepeat(stationKey, arr) {
    if (arr.length <= 1) return arr[0];
    const prev = lastTrackByStation[stationKey];
    const pool = arr.filter((item) => item.id !== prev);
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    lastTrackByStation[stationKey] = chosen.id;
    return chosen;
  }

  function triggerStation(stationKey) {
    if (activeStation === stationKey || state.locked) return;
    clearStationTimer();
    audio.stopAllMusic();
    audio.startRadioStatic();
    activeStation = stationKey;

    if (stationKey === 'pop') {
      // 9.80 MHz：随机播放实录短片段（不连续重复），两段式反转动画
      audio.setRadioStaticLevel(0.006);
      const track = pickRandomNoRepeat('pop', STATIONS.pop.tracks);
      state.ledColor = 'warm';
      state.catMode = 'groove';
      signalTextEl.textContent = `9.80 · ♪ ${track.label}`;
      updateDialUI();

      audio.playExternalWithFallback(track.url, track.synth, {
        startSec: track.startSec,
        maxPlayMs: track.maxPlayMs,
      });

      // 1.15 秒后从陶醉突然清醒，小猫自己把旋钮拨走！
      stationTimer = setTimeout(() => {
        if (destroyed || activeStation !== 'pop') return;
        state.catMode = 'shocked';
        dialogue.toast(track.line, { speaker: '困困小猫', voice: 'cat', holdMs: 3200 });

        stationTimer = setTimeout(() => {
          if (destroyed || activeStation !== 'pop' || isDragging) return;
          audio.stopAllMusic();
          audio.startRadioStatic();
          audio.setRadioStaticLevel(0.03);
          currentFreq = 10.28;
          activeStation = null;
          state.catMode = 'sleepy';
          state.ledColor = 'red';
          signalTextEl.textContent = '小猫自己拨走了…';
          updateDialUI();
        }, 2800);
      }, 1150);
      return;
    }

    if (stationKey === 'hype') {
      // 10.90 MHz：随机播放 星游记·再飞行 / 借来的猫 / Montagem Miau 实录短片段
      audio.setRadioStaticLevel(0.006);
      const track = pickRandomNoRepeat('hype', STATIONS.hype.tracks);
      state.ledColor = 'warm';
      state.catMode = track.mode;
      signalTextEl.textContent = `10.90 · ♪ ${track.label}`;
      updateDialUI();

      audio.playExternalWithFallback(track.url, track.synth, {
        startSec: track.startSec,
        maxPlayMs: track.maxPlayMs,
      });
      dialogue.toast(track.line, { speaker: '困困小猫', voice: 'cat', holdMs: 3400 });
      return;
    }

    if (stationKey === 'target') {
      // 12.25 MHz：目标平安夜频道，先播 2 秒后积雪卡顿
      audio.setRadioStaticLevel(0.006);
      state.ledColor = 'warm';
      state.catMode = 'groove';
      signalTextEl.textContent = '12.25 · 圣诞夜频道';
      updateDialUI();

      if (state.snowOnRadio) {
        audio.playSilentNightMusicBox({
          glitchAtSec: 2.0,
          onGlitch: () => {
            if (destroyed || activeStation !== 'target') return;
            state.catMode = 'needKnock';
            state.ledColor = 'red';
            state.radioShake = 0.85;
            audio.setRadioStaticLevel(0.055);
            signalTextEl.textContent = '信号被积雪盖住了！';
            tipEl.textContent = '点击画面里的收音机或下方按钮，连拍 2 下抖落积雪';
            knockCount = 0;
            knockBtnEl.textContent = '❄️ 拍拍收音机顶抖落积雪（0 / 2）';
            knockBtnEl.classList.remove('hidden');
            updateDialUI();

            dialogue.toast('信号被雪盖住了！帮我拍拍收音机顶！（连点 2 下收音机）', {
              speaker: '困困小猫',
              voice: 'cat',
              holdMs: 3600,
            });
          },
        });
      }
    }
  }

  function handleKnockRadio() {
    if (destroyed || state.catMode !== 'needKnock' || state.locked) return;
    audio.unlock();
    knockCount += 1;
    state.radioShake = 1;
    audio.playRadioKnock();

    // 抖落雪花粒子
    for (let i = 0; i < 10; i++) {
      fallingSnowPuffs.push({
        x: radioRect.x + radioRect.w * (0.2 + Math.random() * 0.6),
        y: radioRect.y - 6,
        vx: (Math.random() - 0.5) * 90,
        vy: -45 - Math.random() * 50,
        r: 3.5 + Math.random() * 4,
        life: 0.9,
      });
    }

    knockBtnEl.textContent = `❄️ 拍拍收音机顶抖落积雪（${knockCount} / 2）`;

    if (knockCount >= 2) {
      enterPeacefulSleep();
    }
  }

  async function enterPeacefulSleep() {
    state.locked = true;
    state.snowOnRadio = false;
    state.catMode = 'asleep';
    state.ledColor = 'green';
    knockBtnEl.classList.add('hidden');
    signalTextEl.textContent = '12.25 · 平安夜信号满格';
    tipEl.textContent = '小猫已经安心睡着啦…… z Z z';
    updateDialUI();

    audio.stopAllMusic();
    audio.playHouseLit();
    setTimeout(() => {
      if (!destroyed) audio.playSilentNightMusicBox();
    }, 350);

    const firstTime = store.markCompleted('radio');
    onComplete?.('radio', firstTime);

    setTimeout(async () => {
      if (destroyed) return;
      panelEl.classList.add('hidden');
      await dialogue.say(
        [
          '呼……终于调到安静的圣诞频道了。',
          '那些好听又热闹的歌，等明天醒来再慢慢听吧。',
          '圣诞快乐，今晚不用再赶路啦，祝你做个暖呼呼的好梦…… z Z z',
        ],
        { speaker: '困困小猫', voice: 'whisper', speed: 46 }
      );
      if (destroyed) return;
      finishBarEl.classList.remove('hidden');
    }, 1500);
  }

  function applyFreqFromPointer(clientX, shouldSnap = false) {
    if (state.locked || state.catMode === 'needKnock') return;
    const rect = dialTrackEl.getBoundingClientRect();
    const rawPct = ((clientX - rect.left - 14) / Math.max(1, rect.width - 28)) * 100;
    const pct = Math.max(0, Math.min(100, rawPct));
    let nextFreq = percentToFreq(pct);

    // 频道温柔微吸附（手机触屏更轻松对准）
    if (shouldSnap) {
      const candidates = [
        { key: 'pop', f: STATIONS.pop.freq },
        { key: 'hype', f: STATIONS.hype.freq },
        { key: 'target', f: STATIONS.target.freq },
      ];
      for (const c of candidates) {
        if (Math.abs(nextFreq - c.f) <= 0.24) {
          nextFreq = c.f;
          break;
        }
      }
    }

    currentFreq = nextFreq;
    updateDialUI();

    if (Math.abs(currentFreq - STATIONS.pop.freq) <= 0.14) {
      triggerStation('pop');
    } else if (Math.abs(currentFreq - STATIONS.hype.freq) <= 0.14) {
      triggerStation('hype');
    } else if (Math.abs(currentFreq - STATIONS.target.freq) <= 0.14) {
      triggerStation('target');
    } else if (activeStation !== null) {
      clearStationTimer();
      activeStation = null;
      audio.stopAllMusic();
      audio.startRadioStatic();
      audio.setRadioStaticLevel(0.036);
      state.catMode = 'sleepy';
      state.ledColor = 'red';
      signalTextEl.textContent = '滋滋调频中…';
      updateDialUI();
    } else {
      audio.startRadioStatic();
      audio.setRadioStaticLevel(0.038);
    }
  }

  function resetTheater() {
    clearStationTimer();
    audio.stopAllMusic();
    dialogue.clear();

    currentFreq = 9.2;
    activeStation = null;
    knockCount = 0;
    state.catMode = 'sleepy';
    state.snowOnRadio = true;
    state.radioShake = 0;
    state.ledColor = 'red';
    state.roomDim = 0;
    state.locked = false;

    finishBarEl.classList.add('hidden');
    knockBtnEl.classList.add('hidden');
    panelEl.classList.remove('hidden');
    signalTextEl.textContent = '滋滋调频中…';
    tipEl.textContent = '左右滑动指针帮小猫调到 12.25 MHz（路过别的台也很好玩哦）';
    updateDialUI();

    dialogue.toast('呜咪…手太短够不准旋钮，帮我调到 12.25 MHz 听平安夜吧…', {
      speaker: '困困小猫',
      voice: 'cat',
      holdMs: 3200,
    });
  }

  function update(dt) {
    time += dt;
    state.radioShake = Math.max(0, state.radioShake - dt * 3.5);
    const targetDim = state.catMode === 'asleep' ? 1 : 0;
    state.roomDim += (targetDim - state.roomDim) * Math.min(1, dt * 2.2);

    for (const s of windowSnow) {
      s.y += s.vy * dt;
      if (s.y > 1) {
        s.y = 0;
        s.x = Math.random();
      }
    }

    for (let i = fallingSnowPuffs.length - 1; i >= 0; i--) {
      const p = fallingSnowPuffs[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 180 * dt;
      p.life -= dt;
      if (p.life <= 0) fallingSnowPuffs.splice(i, 1);
    }

    // 入睡时头顶缓缓飘出 z Z z
    if (state.catMode === 'asleep' && Math.random() < dt * 1.6) {
      const chars = ['z', 'Z', 'z'];
      zzzList.push({
        x: width * 0.34 + (Math.random() - 0.5) * 18,
        y: height * 0.45,
        vy: -22 - Math.random() * 10,
        char: chars[Math.floor(Math.random() * chars.length)],
        life: 2.2,
        maxLife: 2.2,
      });
    }

    for (let i = zzzList.length - 1; i >= 0; i--) {
      const z = zzzList[i];
      z.y += z.vy * dt;
      z.x += Math.sin(time * 2 + i) * 8 * dt;
      z.life -= dt;
      if (z.life <= 0) zzzList.splice(i, 1);
    }

    // 听歌时飘出音符或小猫爪印
    if ((state.catMode === 'groove' || state.catMode === 'miau' || state.catMode === 'adventure') && Math.random() < dt * 3.5) {
      const glyph = state.catMode === 'miau' ? '🐾' : state.catMode === 'adventure' ? '✦' : '♪';
      notes.push({
        x: radioRect.x + radioRect.w * 0.5 + (Math.random() - 0.5) * 34,
        y: radioRect.y - 10,
        vy: -34 - Math.random() * 18,
        glyph,
        life: 1.3,
        maxLife: 1.3,
      });
    }

    for (let i = notes.length - 1; i >= 0; i--) {
      const n = notes[i];
      n.y += n.vy * dt;
      n.life -= dt;
      if (n.life <= 0) notes.splice(i, 1);
    }
  }

  function render() {
    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. 温暖冬夜卧室墙面
    const wall = ctx.createLinearGradient(0, 0, 0, height);
    wall.addColorStop(0, '#2a2230');
    wall.addColorStop(0.55, '#3b2d36');
    wall.addColorStop(1, '#261d24');
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, width, height);

    // 2. 卧室小雪窗
    const winW = 114;
    const winH = 124;
    const winX = width * 0.14;
    const winY = height * 0.17;
    ctx.save();
    ctx.fillStyle = '#15243e';
    ctx.beginPath();
    ctx.roundRect(winX, winY, winW, winH, 14);
    ctx.fill();
    ctx.clip();
    // 窗外弯月与飘雪
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(winX + 82, winY + 28, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#15243e';
    ctx.beginPath();
    ctx.arc(winX + 87, winY + 25, 10, 0, Math.PI * 2);
    ctx.fill();
    for (const s of windowSnow) {
      ctx.fillStyle = 'rgba(248, 245, 240, 0.78)';
      ctx.beginPath();
      ctx.arc(winX + s.x * winW, winY + s.y * winH, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = '#7c5335';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(winX, winY, winW, winH, 14);
    ctx.moveTo(winX + winW / 2, winY);
    ctx.lineTo(winX + winW / 2, winY + winH);
    ctx.moveTo(winX, winY + winH / 2);
    ctx.lineTo(winX + winW, winY + winH / 2);
    ctx.stroke();

    // 3. 右上角暖黄小夜灯
    const lampX = width * 0.78;
    const lampY = height * 0.25;
    const lampAlpha = 0.42 - state.roomDim * 0.12;
    const lampGlow = ctx.createRadialGradient(lampX, lampY + 12, 8, lampX, lampY + 20, 148);
    lampGlow.addColorStop(0, `rgba(255, 214, 122, ${lampAlpha.toFixed(2)})`);
    lampGlow.addColorStop(1, 'rgba(255, 214, 122, 0)');
    ctx.fillStyle = lampGlow;
    ctx.beginPath();
    ctx.arc(lampX, lampY + 20, 148, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#8c5e3c';
    ctx.fillRect(lampX - 4, lampY + 18, 8, 42);
    ctx.beginPath();
    ctx.ellipse(lampX, lampY + 60, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe29a';
    ctx.beginPath();
    ctx.moveTo(lampX - 24, lampY + 20);
    ctx.lineTo(lampX + 24, lampY + 20);
    ctx.lineTo(lampX + 16, lampY - 12);
    ctx.lineTo(lampX - 16, lampY - 12);
    ctx.closePath();
    ctx.fill();

    // 4. 木质床头柜桌面
    const tableY = height * 0.56;
    ctx.fillStyle = '#6c472c';
    ctx.fillRect(0, tableY, width, height - tableY);
    ctx.fillStyle = '#8c5e3c';
    ctx.fillRect(0, tableY, width, 14);

    // 5. 格纹毛毯里的小猫
    drawKitten(width * 0.31, tableY + 2);

    // 6. 复古指针收音机（右侧桌面，天线顶积雪）
    drawVintageRadio(width * 0.69, tableY - 2);

    // 7. 飘落积雪、音符、睡梦 z Z z
    for (const p of fallingSnowPuffs) {
      ctx.fillStyle = `rgba(248, 245, 240, ${Math.max(0, p.life).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.font = '700 18px system-ui';
    ctx.textAlign = 'center';
    for (const n of notes) {
      ctx.globalAlpha = Math.max(0, n.life / n.maxLife);
      ctx.fillStyle = '#ffe599';
      ctx.fillText(n.glyph, n.x, n.y);
    }
    ctx.restore();

    ctx.save();
    ctx.font = '800 17px "Songti SC", Georgia, serif';
    ctx.textAlign = 'center';
    for (const z of zzzList) {
      ctx.globalAlpha = Math.max(0, (z.life / z.maxLife) * 0.85);
      ctx.fillStyle = '#fff3c4';
      ctx.fillText(z.char, z.x, z.y);
    }
    ctx.restore();

    // 入睡后的柔和暖暗夜灯滤镜
    if (state.roomDim > 0.01) {
      ctx.fillStyle = `rgba(18, 16, 30, ${(state.roomDim * 0.34).toFixed(2)})`;
      ctx.fillRect(0, 0, width, height);
    }

    ctx.restore();
  }

  function drawKitten(cx, baseY) {
    const breath = Math.sin(time * (state.catMode === 'asleep' ? 1.8 : 3.2)) * 2.6;
    const sway =
      state.catMode === 'groove'
        ? Math.sin(time * 9) * 0.08
        : state.catMode === 'miau'
        ? Math.sin(time * 16) * 0.1
        : 0;

    ctx.save();
    ctx.translate(cx, baseY - 20);

    // 格纹毛毯圆丘
    ctx.fillStyle = '#b94141';
    ctx.beginPath();
    ctx.ellipse(0, 14, 72, 34 + breath * 0.4, 0, Math.PI, 0);
    ctx.lineTo(72, 38);
    ctx.lineTo(-72, 38);
    ctx.closePath();
    ctx.fill();

    // 格纹线条
    ctx.strokeStyle = 'rgba(46, 90, 68, 0.55)';
    ctx.lineWidth = 4;
    for (let x = -48; x <= 48; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, -12);
      ctx.lineTo(x, 36);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 224, 148, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-64, 12);
    ctx.lineTo(64, 12);
    ctx.stroke();

    // 圆滚滚小猫头
    ctx.save();
    ctx.translate(0, -24 + (state.catMode === 'asleep' ? 8 : 0) + breath * 0.6);
    ctx.rotate(sway);

    // 猫耳朵（惊醒/喵喵时竖起抖动）
    const earTwitch = state.catMode === 'miau' ? Math.sin(time * 24) * 4 : state.catMode === 'shocked' ? -4 : 0;
    ctx.fillStyle = '#f5e6d3';
    ctx.beginPath();
    ctx.moveTo(-26, -16);
    ctx.lineTo(-34, -40 + earTwitch);
    ctx.lineTo(-10, -26);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(26, -16);
    ctx.lineTo(34, -40 - earTwitch);
    ctx.lineTo(10, -26);
    ctx.closePath();
    ctx.fill();

    // 耳内淡粉
    ctx.fillStyle = '#f2b8b5';
    ctx.beginPath();
    ctx.moveTo(-24, -19);
    ctx.lineTo(-29, -33 + earTwitch);
    ctx.lineTo(-14, -24);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(24, -19);
    ctx.lineTo(29, -33 - earTwitch);
    ctx.lineTo(14, -24);
    ctx.closePath();
    ctx.fill();

    // 圆脸
    ctx.fillStyle = '#f8ede0';
    ctx.beginPath();
    ctx.ellipse(0, -6, 36, 30, 0, 0, Math.PI * 2);
    ctx.fill();

    // 额头三道可爱虎斑
    ctx.fillStyle = '#cfa780';
    ctx.fillRect(-2, -33, 4, 8);
    ctx.fillRect(-10, -31, 3.5, 6);
    ctx.fillRect(6.5, -31, 3.5, 6);

    // 眼睛表情切换
    ctx.strokeStyle = '#4a3525';
    ctx.fillStyle = '#4a3525';
    ctx.lineWidth = 2.4;
    if (state.catMode === 'asleep' || state.catMode === 'groove') {
      // 弯弯满足闭眼
      ctx.beginPath();
      ctx.arc(-13, -7, 5, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(13, -7, 5, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
    } else if (state.catMode === 'shocked') {
      // 突然清醒瞪大双眼
      ctx.beginPath();
      ctx.arc(-13, -8, 6.2, 0, Math.PI * 2);
      ctx.arc(13, -8, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-14.5, -9.5, 2.3, 0, Math.PI * 2);
      ctx.arc(11.5, -9.5, 2.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (state.catMode === 'adventure') {
      // 热血星光眼
      ctx.fillStyle = '#ffd166';
      ctx.font = '900 14px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('★', -13, -3);
      ctx.fillText('★', 13, -3);
    } else {
      // 困困半睁眼
      ctx.beginPath();
      ctx.arc(-13, -7, 4.2, 0, Math.PI * 2);
      ctx.arc(13, -7, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8ede0';
      ctx.fillRect(-19, -12, 12, 4);
      ctx.fillRect(7, -12, 12, 4);
    }

    // 小鼻头与嘴巴
    ctx.fillStyle = '#e5989b';
    ctx.beginPath();
    ctx.arc(0, -1, 2.6, 0, Math.PI * 2);
    ctx.fill();

    if (state.catMode === 'miau') {
      const open = 3 + Math.abs(Math.sin(time * 16)) * 4;
      ctx.fillStyle = '#d96b6b';
      ctx.beginPath();
      ctx.ellipse(0, 5, 4.5, open, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#5c4033';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(-3, 3, 3, 0, Math.PI);
      ctx.arc(3, 3, 3, 0, Math.PI);
      ctx.stroke();
    }

    ctx.restore();

    // 伸出毛毯晃来晃去的小爪子（够不到收音机旋钮 / 热血握拳）
    if (state.catMode !== 'asleep') {
      const pawWave =
        state.catMode === 'adventure'
          ? Math.sin(time * 14) * 6
          : Math.sin(time * 4.2) * 8;
      ctx.save();
      ctx.translate(46, -12 + pawWave * 0.5);
      ctx.rotate(state.catMode === 'adventure' ? -0.9 : 0.25 + pawWave * 0.03);
      ctx.fillStyle = '#f8ede0';
      ctx.beginPath();
      ctx.roundRect(-6, -8, 28, 15, 8);
      ctx.fill();
      ctx.fillStyle = '#f2b8b5';
      ctx.beginPath();
      ctx.arc(17, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawVintageRadio(cx, baseY) {
    const shakeX = Math.sin(time * 48) * state.radioShake * 6;
    const w = 132;
    const h = 84;
    const x = cx - w / 2 + shakeX;
    const y = baseY - h;
    radioRect = { x, y, w, h };

    ctx.save();

    // 天线
    ctx.strokeStyle = '#c5ccd6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 26, y);
    ctx.lineTo(x + 10, y - 48);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(x + 10, y - 48, 4, 0, Math.PI * 2);
    ctx.fill();

    // 机身木壳
    ctx.fillStyle = '#8c5e3c';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = '#b48257';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // 天线顶与机顶的一小撮积雪（连点 2 下后抖落消失）
    if (state.snowOnRadio) {
      ctx.fillStyle = '#f8f5f0';
      ctx.beginPath();
      ctx.ellipse(x + 12, y - 49, 10, 6, -0.2, 0, Math.PI * 2);
      ctx.ellipse(x + w * 0.55, y + 1, 36, 9, 0, Math.PI, 0);
      ctx.fill();
    }

    // 左侧复古扬声器网罩
    ctx.fillStyle = '#53351f';
    ctx.beginPath();
    ctx.roundRect(x + 12, y + 14, 52, 56, 10);
    ctx.fill();
    ctx.strokeStyle = '#c89b6e';
    ctx.lineWidth = 1.6;
    for (let gy = y + 22; gy <= y + 62; gy += 8) {
      ctx.beginPath();
      ctx.moveTo(x + 18, gy);
      ctx.lineTo(x + 58, gy);
      ctx.stroke();
    }

    // 右侧背光频率窗 + 实时联动指针
    ctx.fillStyle = '#202b25';
    ctx.beginPath();
    ctx.roundRect(x + 72, y + 14, 48, 22, 6);
    ctx.fill();
    const needleX = x + 76 + (freqToPercent(currentFreq) / 100) * 40;
    ctx.strokeStyle = '#ff6b6b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(needleX, y + 16);
    ctx.lineTo(needleX, y + 34);
    ctx.stroke();

    // 信号指示灯（红 -> 暖黄 -> 温柔暖绿）
    const ledFill =
      state.ledColor === 'green' ? '#6ee7b7' : state.ledColor === 'warm' ? '#ffd166' : '#e05252';
    ctx.fillStyle = ledFill;
    ctx.beginPath();
    ctx.arc(x + 82, y + 54, 5.2, 0, Math.PI * 2);
    ctx.fill();

    // 复古旋钮
    ctx.fillStyle = '#e7c38a';
    ctx.beginPath();
    ctx.arc(x + 106, y + 54, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6c472c';
    ctx.lineWidth = 2;
    const knobAngle = (freqToPercent(currentFreq) / 100) * Math.PI * 1.4 - 2.2;
    ctx.beginPath();
    ctx.moveTo(x + 106, y + 54);
    ctx.lineTo(x + 106 + Math.cos(knobAngle) * 8, y + 54 + Math.sin(knobAngle) * 8);
    ctx.stroke();

    ctx.restore();
  }

  function loop(now) {
    if (destroyed) return;
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    update(dt);
    render();
    rafId = requestAnimationFrame(loop);
  }

  // 事件绑定：滑轨拖拽 + 画布点拍收音机
  dialTrackEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.unlock();
    isDragging = true;
    dialTrackEl.setPointerCapture?.(e.pointerId);
    applyFreqFromPointer(e.clientX, false);
  });

  dialTrackEl.addEventListener('pointermove', (e) => {
    if (!isDragging) return;
    applyFreqFromPointer(e.clientX, false);
  });

  const endDrag = (e) => {
    if (!isDragging) return;
    isDragging = false;
    applyFreqFromPointer(e.clientX, true);
  };
  dialTrackEl.addEventListener('pointerup', endDrag);
  dialTrackEl.addEventListener('pointercancel', endDrag);

  // 点击画布上的收音机也可直接拍落积雪
  canvas.addEventListener('pointerdown', (e) => {
    if (state.catMode !== 'needKnock') return;
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    if (
      px >= radioRect.x - 24 &&
      px <= radioRect.x + radioRect.w + 24 &&
      py >= radioRect.y - 54 &&
      py <= radioRect.y + radioRect.h + 20
    ) {
      handleKnockRadio();
    }
  });

  knockBtnEl.addEventListener('click', () => handleKnockRadio());

  container.querySelector('#radio-btn-replay')?.addEventListener('click', () => {
    audio.unlock();
    audio.playTap();
    resetTheater();
  });

  container.querySelector('#radio-btn-next')?.addEventListener('click', () => {
    audio.unlock();
    audio.playTap();
    onGoNextStop?.(nextStopId);
  });

  container.querySelector('#radio-btn-back')?.addEventListener('click', () => {
    audio.unlock();
    audio.playTap();
    onReturnTown?.();
  });

  const onResize = () => resize();
  window.addEventListener('resize', onResize);

  resize();
  updateDialUI();
  rafId = requestAnimationFrame(loop);
  resetTheater();

  return () => {
    destroyed = true;
    clearStationTimer();
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener('resize', onResize);
    audio.stopAllMusic();
    container.innerHTML = '';
  };
}
