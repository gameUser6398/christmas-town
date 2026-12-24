/**
 * 2 号剧场：《小猫的睡前调频 · 12.25 MHz》
 * - 精致暖冬卧室布局：蜂蜜胡桃木护墙板、挂满松枝与暖灯的拱形雪窗、暖黄百褶床头灯
 * - 左侧木床与森林绿格纹毛毯里缩着奶油米白小猫，伸爪晃向右侧带抽屉木床头柜上的复古指针收音机
 * - 保留顺滑的触屏背光调频滑轨 + 5 首真实录音（9.80 固定续播，10.90 随机不连播重复）+ 动森气泡框
 * - 12.25 MHz 积雪卡顿 -> 连拍 2 下收音机抖落积雪 -> 《Silent Night》八音盒 + 柔暖夜灯安睡 z Z z
 */

import { audio, MEDIA_ASSETS } from '../core/audio.js';
import { dialogue } from '../core/dialogue.js';
import { store, THEATER_META } from '../core/storage.js';
import { discoverEgg } from '../core/eggs.js';

const MIN_FREQ = 8.8;
const MAX_FREQ = 13.2;

const STATIONS = {
  pop: {
    freq: 9.8,
    tracks: [
      {
        id: 'love_119',
        maxPlayMs: 4800,
        label: 'Love 119',
        url: MEDIA_ASSETS.radioTracks.love_119,
        praisePool: ['豪庭～～♪', '豪庭！♪', '好听～～♪'],
        wakeLine: '……（突然清醒）119 警报响了，睡觉计划告急，我要睡觉！！',
      },
      {
        id: 'tokyo_miao',
        maxPlayMs: 4800,
        label: 'Tokyo Miao',
        url: MEDIA_ASSETS.radioTracks.tokyo_miao,
        praisePool: ['豪庭～～♪', '豪庭！♪', '好听～～♪'],
        wakeLine: '……（突然清醒）这节拍太洗脑了，睡觉计划告急，我要睡觉！！',
      },
    ],
  },
  hype: {
    freq: 10.9,
    tracks: [
      {
        id: 'zaifeixing',
        maxPlayMs: 5200,
        label: '星游记 · 再飞行',
        url: MEDIA_ASSETS.radioTracks.zaifeixing,
        mode: 'adventure',
        line: '救命！怎么突然热血沸腾想连夜去冒险了！',
      },
      {
        id: 'borrowed_cat',
        maxPlayMs: 5000,
        label: '借来的猫',
        url: MEDIA_ASSETS.radioTracks.borrowed_cat,
        mode: 'miau',
        line: '喵、喵喵……不行，大脑被喵占领了！快帮我滑走——！',
      },
      {
        id: 'montagem_miau',
        maxPlayMs: 4600,
        label: 'Montagem Miau',
        url: MEDIA_ASSETS.radioTracks.montagem_miau,
        mode: 'miau',
        line: '喵、喵喵……不行，大脑被喵占领了！快帮我滑走——！',
      },
    ],
  },
  fest: {
    freq: 11.6,
    maxPlayMs: 4800,
    label: '神秘海边电台',
    url: MEDIA_ASSETS.festRadioTrack || './assets/audio/splatoon_fest.m4a',
    line: '咕噜噜……这是哪个海边热闹小镇的祭典广播呀？听不懂但是好带感！……不行不行，我要睡觉！',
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
      <div class="theater-title-ribbon">✦ 睡前调频小猫 · 12.25 MHz ✦</div>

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
            <span class="station-mark secret" style="left: ${freqToPercent(11.6).toFixed(1)}%" aria-label="神秘频段">✦ 11.60</span>
            <span class="station-mark target" style="left: ${freqToPercent(12.25).toFixed(1)}%">★ 12.25</span>
          </div>
          <div class="radio-needle" id="radio-needle"></div>
        </div>

        <p class="radio-tip" id="radio-tip">按住调频条左右滑动，帮困困小猫找到 12.25 MHz 吧</p>
        <button class="btn-clay btn-clay-gold radio-knock-btn hidden" id="btn-knock-radio" type="button">
          📻 拍拍收音机顶修好信号（0 / 2）
        </button>
        <button class="btn-clay btn-clay-cream radio-retry-btn hidden" id="btn-retry-radio" type="button">重试这首录音</button>
      </div>

      <div class="theater-finish-bar hidden" id="radio-finish-bar">
        <div class="finish-reward">✨ 已收到小猫送的睡前祝福 · 已存到圣诞树上啦</div>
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
  const retryBtnEl = container.querySelector('#btn-retry-radio');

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
  let activeStation = null;
  let isDragging = false;
  let dragPointerId = null;
  let dragStartX = 0;
  let dragStartFreq = 9.2;
  let stationTimer = null;
  let knockCount = 0;
  let radioRect = { x: 0, y: 0, w: 0, h: 0 };

  const lastTrackByStation = { pop: null, hype: null };
  let popTrack = null;
  let currentTrack = null;
  let playbackVersion = 0;
  let playbackStatus = 'idle';
  let festRecordingReady = false;

  // 若 assets/audio/splatoon_fest.m4a 存在则自动启用真实录音片段，否则零延迟走合成祭典节拍兜底
  if (typeof Audio === 'function' && STATIONS.fest.url) {
    try {
      const probe = new Audio();
      probe.preload = 'metadata';
      probe.addEventListener('loadedmetadata', () => {
        festRecordingReady = true;
      }, { once: true });
      probe.addEventListener('error', () => {
        festRecordingReady = false;
      }, { once: true });
      probe.src = STATIONS.fest.url;
    } catch {
      festRecordingReady = false;
    }
  }

  const state = {
    catMode: 'sleepy', // sleepy | groove | shocked | adventure | miau | fest | needKnock | asleep
    signalBad: true,
    radioShake: 0,
    ledColor: 'red',
    roomDim: 0,
    locked: false,
    petTime: 0,
    pawFlick: 0,
  };

  const windowSnow = Array.from({ length: 26 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 1.1 + Math.random() * 1.7,
    vy: 0.13 + Math.random() * 0.16,
  }));

  const signalSparks = [];
  const zzzList = [];
  const notes = [];

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    width = w;
    height = h;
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

  function pickRandomNoRepeat(stationKey, arr) {
    if (arr.length <= 1) return arr[0];
    const prev = lastTrackByStation[stationKey];
    const pool = arr.filter((item) => item.id !== prev);
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    lastTrackByStation[stationKey] = chosen.id;
    return chosen;
  }

  /**
   * 热闹频道播完短片段后，小猫怕越听越精神，主动伸爪把旋钮轻轻拨开（不再显示生硬的“片段结束”）
   */
  function nudgeDialByKitten(stationKey) {
    playbackStatus = 'stopped';
    audio.stopRadioStatic();
    state.pawFlick = 1;
    state.catMode = 'sleepy';
    state.ledColor = 'red';
    activeStation = null;

    if (!isDragging) {
      const targetFreq = STATIONS[stationKey]?.freq || currentFreq;
      // 拨开 0.18 MHz：既明显离开当前频道触发区，又保留顺手往回轻拨即可重听的手感
      currentFreq = Math.max(MIN_FREQ, +(targetFreq - 0.18).toFixed(2));
    }
    updateDialUI();
    audio.playTap?.();

    if (stationKey === 'pop') {
      signalTextEl.textContent = '小猫怕越听越精神，伸爪把旋钮拨走啦';
    } else if (stationKey === 'fest') {
      signalTextEl.textContent = '海边祭典太带感，小猫赶紧把旋钮拨走啦';
    } else {
      signalTextEl.textContent = '太热闹睡不着，小猫伸爪把旋钮拨走啦';
    }
  }

  function playStationTrack(track, stationKey) {
    currentTrack = track;
    playbackStatus = 'loading';
    const version = ++playbackVersion;
    const isCurrent = () => !destroyed && activeStation === stationKey && playbackVersion === version;
    retryBtnEl.classList.add('hidden');
    audio.playRadioRecording(track.url, {
      maxPlayMs: track.maxPlayMs,
      recordingOnly: track.id === 'borrowed_cat',
      onWaiting: () => {
        if (isCurrent()) playbackStatus = 'loading';
        if (isCurrent()) signalTextEl.textContent = `${STATIONS[stationKey].freq.toFixed(2)} · 调准信号中…`;
      },
      onPlaying: () => {
        if (!isCurrent()) return;
        playbackStatus = 'playing';
        retryBtnEl.classList.add('hidden');
        signalTextEl.textContent = `${STATIONS[stationKey].freq.toFixed(2)} · ♪ ${track.label}`;
      },
      onError: () => {
        if (!isCurrent()) return;
        playbackStatus = 'error';
        signalTextEl.textContent = `${track.label} 信号微弱，点下方再试一次`;
        retryBtnEl.classList.remove('hidden');
      },
      onEnded: () => {
        if (!isCurrent()) return;
        if (stationKey === 'pop') popTrack = null;
        nudgeDialByKitten(stationKey);
      },
      onClipEnd: () => {
        if (!isCurrent()) return;
        nudgeDialByKitten(stationKey);
      },
    });
  }

  function triggerStation(stationKey) {
    if (activeStation === stationKey || state.locked) return;
    clearStationTimer();
    playbackVersion += 1;
    retryBtnEl.classList.add('hidden');
    audio.stopAllMusic();
    audio.startRadioStatic();
    activeStation = stationKey;

    if (stationKey === 'pop') {
      audio.setRadioStaticLevel(0.006);
      const track = popTrack || (popTrack = pickRandomNoRepeat('pop', STATIONS.pop.tracks));
      const praise = track.praisePool[Math.floor(Math.random() * track.praisePool.length)];
      state.ledColor = 'warm';
      state.catMode = 'groove';
      signalTextEl.textContent = `9.80 · ♪ ${track.label}`;
      updateDialUI();

      playStationTrack(track, stationKey);

      dialogue.toast(praise, { speaker: '困困小猫', voice: 'cat', holdMs: 1100 });

      // 先沉醉约 1 秒，再突然清醒形成反差感
      stationTimer = setTimeout(() => {
        if (destroyed || activeStation !== 'pop') return;
        state.catMode = 'shocked';
        dialogue.toast(track.wakeLine, { speaker: '困困小猫', voice: 'cat', holdMs: 3200 });

        // 每次只听一个短片段，停留不续播；下一次调回时再接着听。
      }, 1150);
      return;
    }

    if (stationKey === 'hype') {
      audio.setRadioStaticLevel(0.006);
      const track = pickRandomNoRepeat('hype', STATIONS.hype.tracks);
      state.ledColor = 'warm';
      state.catMode = track.mode;
      signalTextEl.textContent = `10.90 · ♪ ${track.label}`;
      updateDialUI();

      playStationTrack(track, stationKey);
      dialogue.toast(track.line, { speaker: '困困小猫', voice: 'cat', holdMs: 3400 });
      return;
    }

    if (stationKey === 'fest') {
      audio.setRadioStaticLevel(0.005);
      state.ledColor = 'warm';
      state.catMode = 'fest';
      signalTextEl.textContent = `11.60 · ♪ ${STATIONS.fest.label}`;
      updateDialUI();

      const version = playbackVersion;
      const isCurrent = () => !destroyed && activeStation === 'fest' && playbackVersion === version;

      if (festRecordingReady) {
        playStationTrack(
          { id: 'splatoon_fest', maxPlayMs: STATIONS.fest.maxPlayMs, label: STATIONS.fest.label, url: STATIONS.fest.url },
          'fest'
        );
      } else {
        playbackStatus = 'playing';
        audio.playSynthSquidFest?.({
          onClipEnd: () => {
            if (!isCurrent()) return;
            nudgeDialByKitten('fest');
          },
        });
      }

      dialogue.toast(STATIONS.fest.line, { speaker: '困困小猫', voice: 'cat', holdMs: 3600 });
      return;
    }

    if (stationKey === 'target') {
      audio.setRadioStaticLevel(0.006);
      state.ledColor = 'warm';
      state.catMode = 'groove';
      signalTextEl.textContent = '12.25 · 圣诞夜频道';
      updateDialUI();

      if (state.signalBad) {
        audio.playSilentNightMusicBox({ glitchAtSec: 2.0 });
        // 剧情计时独立于音频：静音、音频不可用时也能修理并通关。
        stationTimer = setTimeout(() => {
          if (destroyed || activeStation !== 'target') return;
          state.catMode = 'needKnock';
          state.ledColor = 'red';
          state.radioShake = 0.85;
          audio.setRadioStaticLevel(0.055);
          signalTextEl.textContent = '信号接触不良！';
          tipEl.textContent = '点拍画面里的收音机或下方按钮，拍 2 下修好信号';
          knockCount = 0;
          knockBtnEl.textContent = '📻 拍拍收音机顶修好信号（0 / 2）';
          knockBtnEl.classList.remove('hidden');
          updateDialUI();
          dialogue.toast('信号不太好啦！帮我拍拍收音机顶！', {
            speaker: '困困小猫', voice: 'cat', holdMs: 3600,
          });
        }, 2000);
      }
    }
  }

  function handleKnockRadio() {
    if (destroyed || state.catMode !== 'needKnock' || state.locked) return;
    audio.unlock();
    knockCount += 1;
    state.radioShake = 1;
    audio.playRadioKnock();

    for (let i = 0; i < 12; i++) {
      signalSparks.push({
        x: radioRect.x + 16 + (Math.random() - 0.5) * 26,
        y: radioRect.y - 26 + (Math.random() - 0.5) * 18,
        vx: (Math.random() - 0.5) * 95,
        vy: -48 - Math.random() * 48,
        r: 2.4 + Math.random() * 2.6,
        life: 0.75,
      });
    }

    knockBtnEl.textContent = `📻 拍拍收音机顶修好信号（${knockCount} / 2）`;

    if (knockCount >= 2) {
      enterPeacefulSleep();
    }
  }

  async function enterPeacefulSleep() {
    state.locked = true;
    state.signalBad = false;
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
    const rawPct = freqToPercent(dragStartFreq) + ((clientX - dragStartX) / Math.max(1, rect.width - 28)) * 100;
    const pct = Math.max(0, Math.min(100, rawPct));
    let nextFreq = percentToFreq(pct);

    if (shouldSnap) {
      const candidates = [
        { freq: STATIONS.pop.freq, radius: 0.24 },
        { freq: STATIONS.hype.freq, radius: 0.24 },
        { freq: STATIONS.fest.freq, radius: 0.21 },
        { freq: STATIONS.target.freq, radius: 0.24 },
      ];
      for (const item of candidates) {
        if (Math.abs(nextFreq - item.freq) <= item.radius) {
          nextFreq = item.freq;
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
    } else if (Math.abs(currentFreq - STATIONS.fest.freq) <= 0.16) {
      triggerStation('fest');
    } else if (Math.abs(currentFreq - STATIONS.target.freq) <= 0.14) {
      triggerStation('target');
    } else if (activeStation !== null) {
      clearStationTimer();
      playbackVersion += 1;
      retryBtnEl.classList.add('hidden');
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
    playbackVersion += 1;
    retryBtnEl.classList.add('hidden');
    clearStationTimer();
    audio.stopAllMusic();
    dialogue.clear();

    currentFreq = 9.2;
    activeStation = null;
    knockCount = 0;
    state.catMode = 'sleepy';
    state.signalBad = true;
    state.radioShake = 0;
    state.ledColor = 'red';
    state.roomDim = 0;
    state.locked = false;
    state.petTime = 0;
    state.pawFlick = 0;
    zzzList.length = 0;

    finishBarEl.classList.add('hidden');
    knockBtnEl.classList.add('hidden');
    panelEl.classList.remove('hidden');
    signalTextEl.textContent = '滋滋调频中…';
    tipEl.innerHTML = '按住调频条左右滑动，帮困困小猫找到 12.25 MHz 吧';
    updateDialUI();

    dialogue.toast('呜咪…手太短够不准旋钮，帮我调到 12.25 MHz 听平安夜吧…', {
      speaker: '困困小猫',
      voice: 'cat',
      holdMs: 3200,
    });
  }

  function update(dt) {
    state.petTime = Math.max(0, state.petTime - dt);
    state.pawFlick = Math.max(0, state.pawFlick - dt * 1.9);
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

    for (let i = signalSparks.length - 1; i >= 0; i--) {
      const p = signalSparks[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 150 * dt;
      p.life -= dt;
      if (p.life <= 0) signalSparks.splice(i, 1);
    }

    if (state.catMode === 'asleep' && Math.random() < dt * 1.5) {
      const chars = ['z', 'Z', 'z'];
      zzzList.push({
        x: width * 0.38 + (Math.random() - 0.5) * 18,
        y: height * 0.37,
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

    if (
      (state.catMode === 'groove' || state.catMode === 'miau' || state.catMode === 'adventure' || state.catMode === 'fest') &&
      Math.random() < dt * (state.catMode === 'fest' ? 4.8 : 3.5)
    ) {
      const glyph =
        state.catMode === 'miau'
          ? '🐾'
          : state.catMode === 'adventure'
          ? '✦'
          : state.catMode === 'fest'
          ? (Math.random() < 0.5 ? '♪' : '✦')
          : '♪';
      const festColors = ['#ffd166', '#ff4d6d', '#2ec4b6'];
      notes.push({
        x: radioRect.x + radioRect.w * 0.5 + (Math.random() - 0.5) * 34,
        y: radioRect.y - 10,
        vy: -34 - Math.random() * 18,
        glyph,
        color: state.catMode === 'fest' ? festColors[Math.floor(Math.random() * festColors.length)] : '#ffe599',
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

    // 按视觉画幅比例锚定卧室地面（留出下方复古调频面板空间，永不遮挡床与收音机）
    const floorY = height * 0.62;

    // 1. 蜂蜜胡桃木暖冬卧室墙面 + 竖向木护墙板纹理
    const wall = ctx.createLinearGradient(0, 0, 0, floorY);
    wall.addColorStop(0, '#856241');
    wall.addColorStop(1, '#5d4334');
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, width, floorY);

    ctx.strokeStyle = 'rgba(232, 198, 150, 0.13)';
    ctx.lineWidth = 2;
    for (let wx = width * 0.08; wx < width; wx += width * 0.18) {
      ctx.beginPath();
      ctx.moveTo(wx, 0);
      ctx.lineTo(wx, floorY);
      ctx.stroke();
    }

    // 温暖原木地板
    ctx.fillStyle = '#734f39';
    ctx.fillRect(0, floorY, width, height - floorY);
    ctx.strokeStyle = 'rgba(58, 37, 25, 0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, floorY);
    ctx.lineTo(width, floorY);
    ctx.moveTo(0, floorY + 34);
    ctx.lineTo(width, floorY + 34);
    ctx.moveTo(0, floorY + 74);
    ctx.lineTo(width, floorY + 74);
    ctx.stroke();

    // 2. 左上拱形冬夜雪窗 + 松枝暖灯花环
    const winW = Math.min(width * 0.38, 152);
    const winH = Math.min(height * 0.2, 146);
    const winX = width * 0.08;
    const winY = height * 0.15;

    ctx.fillStyle = '#5e4332';
    ctx.beginPath();
    ctx.roundRect(winX - 7, winY - 7, winW + 14, winH + 14, 38);
    ctx.fill();

    ctx.save();
    ctx.fillStyle = '#203849';
    ctx.beginPath();
    ctx.roundRect(winX, winY, winW, winH, 32);
    ctx.fill();
    ctx.clip();

    // 窗外弯月、积雪山丘与飘雪
    ctx.fillStyle = '#f3e7bd';
    ctx.beginPath();
    ctx.arc(winX + winW * 0.72, winY + winH * 0.24, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#203849';
    ctx.beginPath();
    ctx.arc(winX + winW * 0.76, winY + winH * 0.21, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#d5e2df';
    ctx.beginPath();
    ctx.moveTo(winX, winY + winH * 0.78);
    ctx.quadraticCurveTo(winX + winW * 0.35, winY + winH * 0.62, winX + winW * 0.62, winY + winH * 0.78);
    ctx.quadraticCurveTo(winX + winW * 0.82, winY + winH * 0.86, winX + winW, winY + winH * 0.72);
    ctx.lineTo(winX + winW, winY + winH);
    ctx.lineTo(winX, winY + winH);
    ctx.closePath();
    ctx.fill();

    for (const s of windowSnow) {
      ctx.fillStyle = 'rgba(248, 245, 240, 0.78)';
      ctx.beginPath();
      ctx.arc(winX + s.x * winW, winY + s.y * winH, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 十字木窗棂
    ctx.strokeStyle = '#926a48';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(winX + winW * 0.5, winY + 2);
    ctx.lineTo(winX + winW * 0.5, winY + winH - 2);
    ctx.moveTo(winX + 2, winY + winH * 0.52);
    ctx.lineTo(winX + winW - 2, winY + winH * 0.52);
    ctx.stroke();

    // 窗顶松枝与暖黄圣诞灯串
    ctx.strokeStyle = '#385d4a';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(winX - 8, winY + 4);
    ctx.quadraticCurveTo(winX + winW * 0.5, winY - 12, winX + winW + 8, winY + 4);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const bx = winX + t * winW;
      const by = winY + 2 - Math.sin(t * Math.PI) * 8;
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(bx, by, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. 右上温暖百褶床头灯（柔和暖光笼罩房间）
    const lampX = width * 0.76;
    const lampY = height * 0.25;
    const lampAlpha = 0.46 - state.roomDim * 0.14;
    const lampGlow = ctx.createRadialGradient(lampX, lampY + 10, 10, lampX, lampY + 16, 155);
    lampGlow.addColorStop(0, `rgba(255, 218, 134, ${lampAlpha.toFixed(2)})`);
    lampGlow.addColorStop(1, 'rgba(255, 218, 134, 0)');
    ctx.fillStyle = lampGlow;
    ctx.beginPath();
    ctx.arc(lampX, lampY + 16, 155, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#bd945b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(lampX, lampY + 20);
    ctx.lineTo(lampX, lampY + 78);
    ctx.moveTo(lampX - 18, lampY + 78);
    ctx.lineTo(lampX + 18, lampY + 78);
    ctx.stroke();

    ctx.fillStyle = '#e8be76';
    ctx.beginPath();
    ctx.moveTo(lampX - 20, lampY - 22);
    ctx.lineTo(lampX + 20, lampY - 22);
    ctx.lineTo(lampX + 34, lampY + 22);
    ctx.quadraticCurveTo(lampX, lampY + 31, lampX - 34, lampY + 22);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 240, 198, 0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(lampX - 12, lampY - 19);
    ctx.lineTo(lampX - 20, lampY + 20);
    ctx.stroke();

    // 4. 左侧温暖木床 + 奶油米白小猫 + 森林绿格纹毛毯
    drawCozyBedAndKitten(floorY);

    // 5. 右侧带抽屉木床头柜 + 复古指针收音机（天线顶积雪）
    drawNightstandAndRadio(floorY);

    // 6. 拍击收音机后的暖金信号星花、音符与睡梦 z Z z
    for (const p of signalSparks) {
      ctx.fillStyle = `rgba(255, 224, 132, ${Math.max(0, p.life).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.font = '700 18px system-ui';
    ctx.textAlign = 'center';
    for (const n of notes) {
      ctx.globalAlpha = Math.max(0, n.life / n.maxLife);
      ctx.fillStyle = n.color || '#ffe599';
      ctx.fillText(n.glyph, n.x, n.y);
    }
    ctx.restore();

    ctx.save();
    ctx.font = '800 17px "Songti SC", Georgia, serif';
    ctx.textAlign = 'center';
    for (const z of zzzList) {
      ctx.globalAlpha = Math.max(0, (z.life / z.maxLife) * 0.88);
      ctx.fillStyle = z.char === '♥' ? '#f1b4a5' : '#fff3c4';
      ctx.fillText(z.char, z.x, z.y);
    }
    ctx.restore();

    // 入睡后的柔和暖暗夜灯滤镜
    if (state.roomDim > 0.01) {
      ctx.fillStyle = `rgba(20, 22, 42, ${(state.roomDim * 0.36).toFixed(2)})`;
      ctx.fillRect(0, 0, width, height);
    }

    ctx.restore();
  }

  function drawCozyBedAndKitten(floorY) {
    const bedX = width * 0.05;
    const bedW = width * 0.56;
    const bedTopY = floorY - 52;
    const catCx = bedX + bedW * 0.46;
    const breath = Math.sin(time * (state.catMode === 'asleep' ? 1.8 : 3.2)) * 2.5;
    const sway =
      state.catMode === 'groove'
        ? Math.sin(time * 9) * 0.07
        : state.catMode === 'fest'
        ? Math.sin(time * 13.5) * 0.085
        : state.catMode === 'miau'
        ? Math.sin(time * 16) * 0.09
        : 0;

    ctx.save();

    // 床底柔和投影
    ctx.fillStyle = 'rgba(42, 30, 22, 0.3)';
    ctx.beginPath();
    ctx.ellipse(bedX + bedW * 0.5, floorY + 34, bedW * 0.52, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    // 木床腿与圆润木床架
    ctx.fillStyle = '#a47952';
    ctx.fillRect(bedX + 14, floorY - 10, 10, 40);
    ctx.fillRect(bedX + bedW - 24, floorY - 10, 10, 40);

    ctx.fillStyle = '#b4875e';
    ctx.beginPath();
    ctx.roundRect(bedX, bedTopY + 12, bedW, 56, 26);
    ctx.fill();

    // 奶油软床垫
    ctx.fillStyle = '#ebd3a9';
    ctx.beginPath();
    ctx.roundRect(bedX + 6, bedTopY, bedW - 12, 46, 22);
    ctx.fill();

    // 奶油米白小猫（坐在被窝里）
    ctx.save();
    ctx.translate(catCx, bedTopY - 22 + (state.catMode === 'asleep' ? 9 : 0) + breath * 0.6);
    ctx.rotate(sway);

    // 奶油米白毛色，浅焦糖耳尖与暖灰阴影
    const furGrad = ctx.createLinearGradient(-32, -32, 28, 30);
    furGrad.addColorStop(0, '#fffaf0');
    furGrad.addColorStop(0.55, '#f3e7d1');
    furGrad.addColorStop(1, '#d8c3a3');

    // 圆润小猫耳 + 软粉耳窝（11.60 MHz 海边祭典时耳朵竖起跟着节拍微抖）
    const earTwitch =
      state.petTime > 0
        ? Math.sin(state.petTime * 20) * state.petTime * 4
        : state.catMode === 'fest'
        ? -3.5 + Math.sin(time * 18) * 2.8
        : state.catMode === 'miau'
        ? Math.sin(time * 24) * 4
        : state.catMode === 'shocked'
        ? -4
        : 0;
    ctx.fillStyle = '#d6b48d';
    ctx.beginPath();
    ctx.moveTo(-30, -14);
    ctx.lineTo(-34, -43 + earTwitch);
    ctx.lineTo(-10, -26);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(30, -14);
    ctx.lineTo(34, -43 - earTwitch);
    ctx.lineTo(10, -26);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#e7b7ad';
    ctx.beginPath();
    ctx.moveTo(-27, -18);
    ctx.lineTo(-29, -34 + earTwitch);
    ctx.lineTo(-14, -24);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(27, -18);
    ctx.lineTo(29, -34 - earTwitch);
    ctx.lineTo(14, -24);
    ctx.closePath();
    ctx.fill();

    // 圆润奶油猫头
    ctx.fillStyle = furGrad;
    ctx.beginPath();
    ctx.ellipse(0, -4, 40, 32, 0, 0, Math.PI * 2);
    ctx.fill();

    // 粉扑扑腮红
    ctx.fillStyle = 'rgba(222, 153, 137, 0.28)';
    ctx.beginPath();
    ctx.ellipse(-24, 4, 7.5, 4.2, 0, 0, Math.PI * 2);
    ctx.ellipse(24, 4, 7.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // 眼睛（温润深可可色 + 星星高光）
    ctx.strokeStyle = '#594a3e';
    ctx.fillStyle = '#493d33';
    ctx.lineWidth = 2.6;
    if (state.catMode === 'asleep' || state.catMode === 'groove') {
      ctx.beginPath();
      ctx.arc(-14, -5, 5.5, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(14, -5, 5.5, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
    } else if (state.catMode === 'shocked') {
      ctx.beginPath();
      ctx.ellipse(-14, -6, 6.2, 8.2, 0, 0, Math.PI * 2);
      ctx.ellipse(14, -6, 6.2, 8.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-12, -9, 2.4, 0, Math.PI * 2);
      ctx.arc(16, -9, 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (state.catMode === 'fest') {
      ctx.beginPath();
      ctx.ellipse(-14, -6, 5.6, 7.0, 0, 0, Math.PI * 2);
      ctx.ellipse(14, -6, 5.6, 7.0, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-12.5, -8.2, 2.2, 0, Math.PI * 2);
      ctx.arc(15.5, -8.2, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(-15.8, -4.2, 1.1, 0, Math.PI * 2);
      ctx.arc(12.2, -4.2, 1.1, 0, Math.PI * 2);
      ctx.fill();
    } else if (state.catMode === 'adventure') {
      ctx.fillStyle = '#ffd166';
      ctx.font = '900 15px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('★', -14, -1);
      ctx.fillText('★', 14, -1);
    } else {
      ctx.beginPath();
      ctx.arc(-14, -5, 4.8, 0, Math.PI * 2);
      ctx.arc(14, -5, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-15.5, -6.5, 1.7, 0, Math.PI * 2);
      ctx.arc(12.5, -6.5, 1.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f3e7d1';
      ctx.fillRect(-20, -11.5, 12, 4.2);
      ctx.fillRect(8, -11.5, 12, 4.2);
    }

    // 粉嫩小鼻头、柔和胡须与干净 ω 猫猫嘴
    ctx.fillStyle = '#c68f84';
    ctx.beginPath();
    ctx.arc(0, 3, 3.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(146, 125, 102, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-34, 1);
    ctx.lineTo(-45, -2);
    ctx.moveTo(-34, 7);
    ctx.lineTo(-45, 9);
    ctx.moveTo(34, 1);
    ctx.lineTo(45, -2);
    ctx.moveTo(34, 7);
    ctx.lineTo(45, 9);
    ctx.stroke();

    if (state.catMode === 'miau') {
      const open = 3.5 + Math.abs(Math.sin(time * 16)) * 4;
      ctx.fillStyle = '#ce968a';
      ctx.beginPath();
      ctx.ellipse(0, 11, 4.5, open, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#665044';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(-3.5, 9, 3.2, 0, Math.PI);
      ctx.arc(3.5, 9, 3.2, 0, Math.PI);
      ctx.stroke();
    }

    // 伸向右侧收音机的奶油小爪子（拨走热闹电台时向前猛伸拨一下旋钮）
    if (state.catMode !== 'asleep') {
      const flick = Math.sin(state.pawFlick * Math.PI);
      const pawWave =
        state.catMode === 'adventure' ? Math.sin(time * 14) * 6 : Math.sin(time * 4.2) * 7;
      ctx.save();
      ctx.translate(34 + flick * 22, 14 + pawWave * 0.45 - flick * 6);
      ctx.rotate(
        state.catMode === 'adventure'
          ? -0.95
          : -0.22 + pawWave * 0.03 + Math.sin(state.pawFlick * Math.PI * 3) * 0.28 * state.pawFlick
      );
      ctx.fillStyle = furGrad;
      ctx.beginPath();
      ctx.roundRect(-4, -8, 36 + flick * 10, 15, 8);
      ctx.fill();
      ctx.fillStyle = '#e7b7ad';
      ctx.beginPath();
      ctx.arc(26 + flick * 10, 0, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();

    // 森林绿 × 奶油金细格纹棉被（盖住小猫身体）
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(bedX + 6, bedTopY + 8);
    ctx.quadraticCurveTo(bedX + bedW * 0.3, bedTopY - 12 + breath * 0.5, bedX + bedW * 0.56, bedTopY + 4 + breath * 0.5);
    ctx.quadraticCurveTo(bedX + bedW * 0.82, bedTopY - 4, bedX + bedW - 8, bedTopY + 18);
    ctx.lineTo(bedX + bedW - 4, bedTopY + 58);
    ctx.quadraticCurveTo(bedX + bedW * 0.5, bedTopY + 74, bedX + 4, bedTopY + 54);
    ctx.closePath();
    ctx.fillStyle = '#5e7469';
    ctx.fill();
    ctx.clip();

    ctx.strokeStyle = 'rgba(42, 70, 68, 0.52)';
    ctx.lineWidth = 8;
    for (let gx = bedX; gx < bedX + bedW; gx += 28) {
      ctx.beginPath();
      ctx.moveTo(gx, bedTopY - 16);
      ctx.lineTo(gx, bedTopY + 80);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(220, 204, 166, 0.45)';
    ctx.lineWidth = 2;
    for (let gy = bedTopY; gy < bedTopY + 74; gy += 22) {
      ctx.beginPath();
      ctx.moveTo(bedX, gy);
      ctx.lineTo(bedX + bedW, gy);
      ctx.stroke();
    }
    ctx.restore();

    // 奶油被边滚边
    ctx.strokeStyle = '#cfd4b8';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bedX + 8, bedTopY + 9);
    ctx.quadraticCurveTo(bedX + bedW * 0.3, bedTopY - 10 + breath * 0.5, bedX + bedW * 0.56, bedTopY + 5 + breath * 0.5);
    ctx.quadraticCurveTo(bedX + bedW * 0.82, bedTopY - 3, bedX + bedW - 10, bedTopY + 18);
    ctx.stroke();

    ctx.restore();
  }

  function drawNightstandAndRadio(floorY) {
    const standX = width * 0.63;
    const standW = width * 0.33;
    const standTopY = floorY - 50;

    // 床头柜木腿与柜体
    ctx.fillStyle = '#926543';
    ctx.fillRect(standX + 10, standTopY + 18, 9, 68);
    ctx.fillRect(standX + standW - 19, standTopY + 18, 9, 68);

    ctx.fillStyle = '#b08054';
    ctx.beginPath();
    ctx.roundRect(standX, standTopY, standW, 38, 9);
    ctx.fill();
    ctx.fillStyle = '#94653f';
    ctx.beginPath();
    ctx.roundRect(standX + 7, standTopY + 10, standW - 14, 22, 6);
    ctx.fill();
    ctx.fillStyle = '#e0c07c';
    ctx.beginPath();
    ctx.arc(standX + standW * 0.5, standTopY + 21, 3.6, 0, Math.PI * 2);
    ctx.fill();

    // 复古指针收音机稳稳放在床头柜上
    const shakeX = Math.sin(time * 48) * state.radioShake * 5.5;
    const rw = Math.min(standW * 0.94, 126);
    const rh = 78;
    const rx = standX + (standW - rw) * 0.5 + shakeX;
    const ry = standTopY - rh + 2;
    radioRect = { x: rx, y: ry, w: rw, h: rh };

    ctx.save();

    // 天线
    ctx.strokeStyle = '#c4bdb0';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(rx + 26, ry);
    ctx.lineTo(rx + 14, ry - 44);
    ctx.stroke();
    ctx.fillStyle = '#eef2e8';
    ctx.beginPath();
    ctx.arc(rx + 14, ry - 44, 4, 0, Math.PI * 2);
    ctx.fill();

    // 木壳机身
    ctx.fillStyle = '#684938';
    ctx.strokeStyle = '#c28f5c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, 14);
    ctx.fill();
    ctx.stroke();

    // 信号接触不良时天线顶闪烁电流波纹（室内合理，无积雪）
    if (state.catMode === 'needKnock') {
      const tipX = rx + 14;
      const tipY = ry - 44;
      const pulse = 0.5 + 0.5 * Math.sin(time * 12);
      ctx.strokeStyle = `rgba(255, 214, 102, ${(0.45 + 0.45 * pulse).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tipX, tipY, 9 + pulse * 6, -Math.PI * 0.85, -Math.PI * 0.15);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(tipX, tipY, 15 + pulse * 6, -Math.PI * 0.8, -Math.PI * 0.2);
      ctx.stroke();
    }

    // 复古暖金背光刻度窗 + 指针
    ctx.fillStyle = '#d6bc82';
    ctx.beginPath();
    ctx.roundRect(rx + 10, ry + 10, rw - 20, 28, 7);
    ctx.fill();
    ctx.strokeStyle = '#856b44';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 8; i++) {
      const tx = rx + 18 + (i / 7) * (rw - 36);
      ctx.beginPath();
      ctx.moveTo(tx, ry + (i % 2 === 0 ? 15 : 19));
      ctx.lineTo(tx, ry + 32);
      ctx.stroke();
    }
    const needleX = rx + 16 + (freqToPercent(currentFreq) / 100) * (rw - 32);
    ctx.strokeStyle = '#c84b40';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(needleX, ry + 13);
    ctx.lineTo(needleX, ry + 35);
    ctx.stroke();

    // 左下喇叭格栅
    ctx.strokeStyle = '#b4956b';
    ctx.lineWidth = 1.8;
    for (let gy = ry + 48; gy <= ry + 66; gy += 6) {
      ctx.beginPath();
      ctx.moveTo(rx + 12, gy);
      ctx.lineTo(rx + rw * 0.54, gy);
      ctx.stroke();
    }

    // 信号灯与复古圆旋钮
    const ledFill =
      state.ledColor === 'green' ? '#6ee7b7' : state.ledColor === 'warm' ? '#ffd166' : '#e05252';
    ctx.fillStyle = ledFill;
    ctx.beginPath();
    ctx.arc(rx + rw - 12, ry + 48, 3.6, 0, Math.PI * 2);
    ctx.fill();

    const kx = rx + rw - 30;
    const ky = ry + 57;
    ctx.fillStyle = '#d9b982';
    ctx.beginPath();
    ctx.arc(kx, ky, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#735538';
    ctx.lineWidth = 2.2;
    const ka = (freqToPercent(currentFreq) / 100) * Math.PI * 1.4 - 2.2;
    ctx.beginPath();
    ctx.moveTo(kx, ky);
    ctx.lineTo(kx + Math.cos(ka) * 8, ky + Math.sin(ka) * 8);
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

  dialTrackEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.unlock();
    if (isDragging || state.locked || state.catMode === 'needKnock') return;
    isDragging = true;
    dragPointerId = e.pointerId;
    dragStartX = e.clientX;
    dragStartFreq = currentFreq;
    dialTrackEl.setPointerCapture?.(e.pointerId);
  });

  dialTrackEl.addEventListener('pointermove', (e) => {
    if (!isDragging || e.pointerId !== dragPointerId) return;
    applyFreqFromPointer(e.clientX, false);
  });

  const endDrag = (e) => {
    if (!isDragging || e.pointerId !== dragPointerId) return;
    isDragging = false;
    if (e.type !== 'pointercancel' && Math.abs(e.clientX - dragStartX) > 3) applyFreqFromPointer(e.clientX, true);
    dragPointerId = null;
    // 触屏在松手时取得播放授权：拖动中未成功起播的录音在此直接重试。
    if (
      e.type === 'pointerup' &&
      currentTrack &&
      ['loading', 'error'].includes(playbackStatus) &&
      (activeStation === 'pop' || activeStation === 'hype' || (activeStation === 'fest' && festRecordingReady))
    ) {
      playStationTrack(currentTrack, activeStation);
    }
  };
  dialTrackEl.addEventListener('pointerup', endDrag);
  dialTrackEl.addEventListener('pointercancel', endDrag);

  const onWindowBlur = () => {
    if (isDragging) {
      isDragging = false;
      dragPointerId = null;
    }
  };
  window.addEventListener('blur', onWindowBlur);

  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const px = (e.clientX - rect.left) * width / rect.width;
    const py = (e.clientY - rect.top) * height / rect.height;
    if (state.catMode === 'asleep') {
      const catX = width * (0.05 + 0.56 * 0.46);
      const catY = height * 0.62 - 65;
      if (Math.hypot(px - catX, py - catY) < 52 && state.petTime < 0.2) {
        state.petTime = 1;
        discoverEgg('cat');
        for (let i = 0; i < 3; i++) zzzList.push({ x: catX - 18 + i * 18, y: catY - 32, vy: -22 - i * 4, char: '♥', life: 1.8, maxLife: 1.8 });
      }
      return;
    }
    if (state.catMode !== 'needKnock') return;
    if (
      px >= radioRect.x - 24 &&
      px <= radioRect.x + radioRect.w + 24 &&
      py >= radioRect.y - 52 &&
      py <= radioRect.y + radioRect.h + 20
    ) {
      handleKnockRadio();
    }
  });

  retryBtnEl.addEventListener('click', () => {
    audio.unlock();
    if (currentTrack && (activeStation === 'pop' || activeStation === 'hype')) playStationTrack(currentTrack, activeStation);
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

  audio.preloadRadioTracks([...STATIONS.pop.tracks, ...STATIONS.hype.tracks].map((track) => track.url));
  resize();
  updateDialUI();
  rafId = requestAnimationFrame(loop);
  if (store.isCompleted('radio')) {
    state.catMode = 'asleep'; state.locked = true; state.signalBad = false;
    panelEl.classList.add('hidden'); finishBarEl.classList.remove('hidden');
  } else resetTheater();

  return () => {
    destroyed = true;
    clearStationTimer();
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('blur', onWindowBlur);
    audio.stopAllMusic();
    container.innerHTML = '';
  };
}
