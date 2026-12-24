/**
 * 雪夜圣诞小镇 · 主流程控制器（第一步：总控导览 + 转场框架 + 进度/音效联动）
 */

import { audio } from './core/audio.js';
import { dialogue } from './core/dialogue.js';
import { store, THEATER_META, THEATER_ORDER } from './core/storage.js';
import { transitions } from './core/transitions.js';
import { eggListMarkup } from './core/eggs.js';
import { TownScene } from './scenes/townScene.js';
import { mountDrumTheater } from './scenes/drumTheater.js';
import { mountRadioTheater } from './scenes/radioTheater.js';
import { mountTreeTheater } from './scenes/treeTheater.js';
import { mountWindowTheater } from './scenes/windowTheater.js';
import { mountFinaleFallbackShow } from './scenes/finaleShow.js';
import { prepareFinale } from './core/finaleCache.js?v=e589eb9b8322';

const dom = {
  topHud: document.getElementById('top-hud'),
  btnBackTown: document.getElementById('btn-back-town'),
  hudProgressText: document.getElementById('hud-progress-text'),
  btnAudioToggle: document.getElementById('btn-audio-toggle'),
  btnResetMenu: document.getElementById('btn-reset-menu'),

  sceneTown: document.getElementById('scene-town'),
  sceneTheater: document.getElementById('scene-theater'),
  townCanvas: document.getElementById('town-canvas'),
  townHintBar: document.getElementById('town-hint-bar'),
  townHintText: document.getElementById('town-hint-text'),
  btnTownFinaleBadge: document.getElementById('btn-town-finale-badge'),
  townFinaleBadgeText: document.getElementById('town-finale-badge-text'),

  routeResumeBar: document.getElementById('route-resume-bar'),
  routeNextLabel: document.getElementById('route-next-label'),
  btnFlyNext: document.getElementById('btn-fly-next'),
  btnStayTown: document.getElementById('btn-stay-town'),

  splashOverlay: document.getElementById('splash-overlay'),
  splashEmblem: document.getElementById('splash-emblem'),
  btnStartJourney: document.getElementById('btn-start-journey'),
  splashLoadingBox: document.getElementById('splash-loading-box'),
  splashLoadFill: document.getElementById('splash-load-fill'),
  splashLoadPlane: document.getElementById('splash-load-plane'),
  splashLoadText: document.getElementById('splash-load-text'),
  splashVideoStatus: document.getElementById('splash-video-status'),
  splashAudioStatus: document.getElementById('splash-audio-status'),

  settingsModal: document.getElementById('settings-modal'),
  modalTitleHeading: document.getElementById('modal-title-heading'),
  devDebugSection: document.getElementById('dev-debug-section'),
  btnCloseModal: document.getElementById('btn-close-modal'),
  modalStatusGrid: document.getElementById('modal-status-grid'),
  finaleModalSection: document.getElementById('finale-modal-section'),
  btnReplayFinaleModal: document.getElementById('btn-replay-finale-modal'),
  eggList: document.getElementById('egg-list'),
  btnTriggerFinale: document.getElementById('btn-trigger-finale'),
  btnResetProgress: document.getElementById('btn-reset-progress'),

  finaleDispatchOverlay: document.getElementById('finale-dispatch-overlay'),
  btnWatchFinaleVideo: document.getElementById('btn-watch-finale-video'),
  btnLaterFinaleVideo: document.getElementById('btn-later-finale-video'),

  finaleVideoOverlay: document.getElementById('finale-video-overlay'),
  finaleVideoTag: document.getElementById('finale-video-tag'),
  finaleVideoPlayer: document.getElementById('finale-video-player'),
  finaleBuffer: document.getElementById('finale-buffer'),
  finalePercent: document.getElementById('finale-percent'),
  btnStreamFinale: document.getElementById('btn-stream-finale'),
  finaleFallbackCanvas: document.getElementById('finale-fallback-canvas'),
  finaleVideoEndbar: document.getElementById('finale-video-endbar'),
  btnCloseFinaleVideo: document.getElementById('btn-close-finale-video'),
  btnFinishFinaleVideo: document.getElementById('btn-finish-finale-video'),
  btnReplayFinaleVideo: document.getElementById('btn-replay-finale-video'),
};

let currentView = 'town'; // 'town' | 'theater'
let activeTheaterId = null;
let unmountTheater = null;
let pendingQueue = [];
let activeFallbackShow = null;
let dispatchCardTimer = null;
const FINALE_START_TIMEOUT_MS = 12000;
let cleanupFinalePlayback = null;
let finaleFlowBusy = false;

const finaleSrc = dom.finaleVideoPlayer?.getAttribute('data-src');
let finaleCache = null;

audio.setMuted(store.getState().muted);
updateAudioButton();

// 初始化 4 号小镇主舞台
const townScene = new TownScene({
  canvas: dom.townCanvas,
  onArriveLandmark: (theaterId, info) => {
    pendingQueue = Array.isArray(info.remainingQueue) ? info.remainingQueue.slice() : [];
    enterTheaterFromTown(theaterId, info.nx * 100, info.ny * 100);
  },
  onFinaleComplete: () => {
    if (!store.isAllCompleted()) return;
    const wasFinaleShown = Boolean(store.getState().grandFinaleShown);
    store.markGrandFinaleShown();
    updateProgressUI();
    return runBearBossDispatchSequence({ isReplayBanner: wasFinaleShown && Boolean(store.getState().finaleVideoWatched) });
  },
});

async function runBearBossDispatchSequence({ isReplayBanner = false } = {}) {
  if (finaleFlowBusy) return;
  // 兼容单元测试精简 dialogue mock（仅含 toast 时直接发送收尾提示）
  if (typeof dialogue.say !== 'function') {
    dialogue.toast?.('今晚的派送完成啦！熊先生加急派单已送达，点右上角的 ⚙️ 设置还能查看 5 个小秘密的名字。', {
      speaker: '柴犬机长',
      voice: 'shiba',
      holdMs: 5500,
    });
    openDispatchOverlay();
    return;
  }

  if (isReplayBanner) {
    dialogue.toast('今晚的派送与特别加班都圆满完成啦！右上角 ⚙️ 设置可重看短片与 5 个小镇秘密。', {
      speaker: '柴犬机长',
      voice: 'shiba',
      holdMs: 4800,
    });
    return;
  }

  finaleFlowBusy = true;
  try {
    audio.playRadioDispatchBeep?.();
    await dialogue.say(
      [
        '呼～刚刚还感叹今晚飞得顺顺利利呢！（右上角 ⚙️ 设置里已经记下了小镇的 5 个隐藏小秘密哦～）',
        '嘀嘀——咦？机舱无线电突然响了，收到一份神秘的「熊先生商会 · 圣诞加急派单」！',
        '原来是小鱿鱼和章章带着圣诞彩墨来啦！快点开派单接收空投，记得保密哦～',
      ],
      { speaker: '柴犬机长', voice: 'shiba', speed: 38 }
    );
    openDispatchOverlay();
  } finally {
    finaleFlowBusy = false;
  }
}

function openDispatchOverlay() {
  if (!dom.finaleDispatchOverlay) return;
  clearTimeout(dispatchCardTimer);
  dialogue.clear?.();
  dom.finaleDispatchOverlay.classList.remove('hidden', 'splatting', 'card-ready');
  void dom.finaleDispatchOverlay.offsetWidth;
  audio.playInkSplatPop?.();
  dom.finaleDispatchOverlay.classList.add('splatting');
  dispatchCardTimer = setTimeout(() => {
    dom.finaleDispatchOverlay?.classList.add('card-ready');
  }, 420);
}

function closeDispatchOverlay({ showLaterToast = false } = {}) {
  clearTimeout(dispatchCardTimer);
  dom.finaleDispatchOverlay?.classList.add('hidden');
  dom.finaleDispatchOverlay?.classList.remove('splatting', 'card-ready');
  updateProgressUI();
  if (showLaterToast) {
    dialogue.toast?.(
      '「熊先生商会 · 圣诞加急派单」就在地图下方与右上角 ⚙️ 设置里待命啦，随时点它接收彩墨空投！',
      { speaker: '柴犬机长', voice: 'shiba', holdMs: 5200 }
    );
  }
}

function stopFinaleMedia() {
  cleanupFinalePlayback?.();
  if (activeFallbackShow) {
    activeFallbackShow.stop();
    activeFallbackShow = null;
  }
  if (dom.finaleVideoPlayer) {
    try {
      dom.finaleVideoPlayer.pause?.();
    } catch {
      // ignore
    }
  }
}

function startFallbackFinaleShow() {
  dom.finaleVideoTag.textContent = '✦ 彩墨小剧场 ✦';
  if (activeFallbackShow) {
    activeFallbackShow.restart();
    return;
  }
  dom.finaleVideoPlayer?.classList.add('hidden');
  dom.finaleFallbackCanvas?.classList.remove('hidden');
  if (typeof mountFinaleFallbackShow === 'function') {
    activeFallbackShow = mountFinaleFallbackShow({
      canvas: dom.finaleFallbackCanvas,
      onEnded: () => {
        store.markFinaleVideoWatched?.();
        updateProgressUI();
        dom.finaleVideoEndbar?.classList.remove('hidden');
      },
    });
  }
}

function openFinaleVideoPlayer() {
  closeDispatchOverlay({ showLaterToast: false });
  dom.settingsModal?.classList.add('hidden');
  dialogue.clear?.();
  audio.stopAllMusic?.();
  stopFinaleMedia();

  dom.finaleVideoEndbar?.classList.add('hidden');
  dom.finaleVideoOverlay?.classList.remove('hidden');

  const videoEl = dom.finaleVideoPlayer;
  if (!videoEl || typeof videoEl.play !== 'function') {
    startFallbackFinaleShow();
    return;
  }

  dom.finaleFallbackCanvas?.classList.add('hidden');
  if (finaleCache && !finaleCache.source) {
    videoEl.classList.add('hidden');
    dom.finaleVideoTag.textContent = '✦ 嘘，别让他们发现！ ✦';
    dom.finaleBuffer.classList.remove('hidden');
    const cleanup = () => {
      dom.finaleBuffer.classList.add('hidden');
      cleanupFinalePlayback = null;
    };
    cleanupFinalePlayback = cleanup;
    finaleCache.ready.then(() => {
      if (cleanupFinalePlayback !== cleanup) return;
      cleanup();
      playFinaleSource(finaleCache.source);
    });
    return;
  }
  playFinaleSource(finaleCache?.source || videoEl.getAttribute('data-src'));
}

function playFinaleSource(source) {
  const videoEl = dom.finaleVideoPlayer;
  if (source !== videoEl.getAttribute('src') || videoEl.error) {
    videoEl.setAttribute('src', source);
  }
  videoEl.classList.remove('hidden');
  videoEl.muted = audio.isMuted ? audio.isMuted() : false;
  try {
    videoEl.currentTime = 0;
  } catch {
    // metadata 尚未就绪时忽略
  }

  dom.finaleVideoTag.textContent = '✦ 正在加载圣诞短片…';
  const onPlaying = () => {
    clearTimeout(startTimer);
    dom.finaleVideoTag.textContent = '✦ 嘘，别让他们发现！ ✦';
  };
  const fallback = () => {
    stopFinaleMedia();
    if (source !== finaleSrc && finaleCache) {
      // 部分内置浏览器不能解码 Blob，先重试原始 MP4。
      finaleCache.useNetwork();
      playFinaleSource(finaleSrc);
      return;
    }
    startFallbackFinaleShow();
  };
  const startTimer = setTimeout(fallback, FINALE_START_TIMEOUT_MS);
  const cleanup = () => {
    clearTimeout(startTimer);
    videoEl.removeEventListener('playing', onPlaying);
    videoEl.removeEventListener('error', fallback);
    cleanupFinalePlayback = null;
  };
  cleanupFinalePlayback = cleanup;
  videoEl.addEventListener('playing', onPlaying);
  videoEl.addEventListener('error', fallback);

  const onPlayRejected = (error) => {
    // 关闭或重播后，上一轮的播放请求仍可能异步失败。
    if (cleanupFinalePlayback !== cleanup) return;
    if (error?.name === 'NotAllowedError' || error?.name === 'AbortError') {
      clearTimeout(startTimer);
      dom.finaleVideoTag.textContent = '请点画面中的播放键继续';
      return;
    }
    fallback();
  };

  try {
    videoEl.play()?.catch(onPlayRejected);
  } catch (error) {
    onPlayRejected(error);
  }
}

async function closeFinaleVideoPlayer({ announceCompletion = true } = {}) {
  if (finaleCache && !dom.finaleBuffer.classList.contains('hidden')) {
    stopFinaleMedia();
    dom.finaleVideoOverlay.classList.add('hidden');
    return;
  }
  const firstWatch = store.markFinaleVideoWatched ? store.markFinaleVideoWatched() : false;
  stopFinaleMedia();
  audio.stopAllMusic?.();
  dom.finaleVideoOverlay?.classList.add('hidden');
  dom.finaleVideoEndbar?.classList.add('hidden');
  updateProgressUI();

  if (currentView !== 'town') {
    await returnToTown();
  }

  if (announceCompletion) {
    dialogue.toast?.(
      firstWatch
        ? '空投任务圆满达成！章章们把圣诞夜彻底点热啦～去许愿圣诞树多戳戳小白熊还有隐藏惊喜，右上角 ⚙️ 里也藏着 5 个小镇秘密！'
        : '圣诞特别短片重温完毕！右上角 ⚙️ 设置与地图入口随时都能再看哦～',
      { speaker: '柴犬机长', voice: 'shiba', holdMs: 6000 }
    );
  }
}

// 订阅进度变化，实时更新 HUD 与弹窗手账
store.subscribe(() => {
  updateProgressUI();
});
updateProgressUI();

function updateAudioButton() {
  const muted = audio.isMuted();
  dom.btnAudioToggle.textContent = muted ? '🔇' : '🔊';
  dom.btnAudioToggle.setAttribute('aria-label', muted ? '开启音效' : '关闭音效');
  if (dom.finaleVideoPlayer) {
    dom.finaleVideoPlayer.muted = muted;
  }
}

function updateProgressUI() {
  const state = store.getState();
  const count = store.getCompletedCount();
  dom.hudProgressText.textContent = `${count} / ${THEATER_ORDER.length}`;

  if (count === THEATER_ORDER.length) {
    if (!state.grandFinaleShown) {
      dom.townHintText.textContent = '温暖角落已全部点亮！回到小镇观看机长的收尾飞行';
    } else if (!state.finaleVideoWatched) {
      dom.townHintText.textContent = '点击上方「熊先生商会 · 圣诞加急派单」开启特别加班\n（右上角 ⚙️ 设置里还藏着 5 个小镇秘密）';
    } else {
      dom.townHintText.textContent = '今晚的派送与特别加班都圆满完成啦！\n右上角 ⚙️ 可重看短片与小镇秘密';
    }
  } else if (count === THEATER_ORDER.length - 1) {
    dom.townHintText.textContent = '就差最后 1 个温暖角落啦！\n全部点亮后回到小镇，还有神秘圣诞惊喜哦～';
  } else {
    dom.townHintText.textContent = '一笔画航线串联小屋，或直接轻点小屋出发\n（夜空画圈有特技）';
  }

  if (dom.btnTownFinaleBadge) {
    const showBadge = Boolean(state.grandFinaleShown) && currentView === 'town' && pendingQueue.length === 0;
    dom.btnTownFinaleBadge.classList.toggle('hidden', !showBadge);
    dom.btnTownFinaleBadge.classList.toggle('unread', !state.finaleVideoWatched);
    if (dom.townFinaleBadgeText) {
      dom.townFinaleBadgeText.textContent = state.finaleVideoWatched
        ? '🎬 重看圣诞特别短片'
        : '🐻 熊先生商会 · 圣诞加急派单';
    }
  }

  if (dom.finaleModalSection) {
    dom.finaleModalSection.classList.toggle('hidden', !state.grandFinaleShown);
    if (dom.btnReplayFinaleModal) {
      dom.btnReplayFinaleModal.textContent = state.finaleVideoWatched
        ? '🎬 重看圣诞特别短片'
        : '🐻 熊先生商会 · 圣诞加急派单（点击接单）';
    }
  }

  dom.modalStatusGrid.innerHTML = THEATER_ORDER.map((id) => {
    const meta = THEATER_META[id];
    const done = store.isCompleted(id);
    return `
      <div class="status-chip ${done ? 'done' : ''}">
        <span>${meta.icon} ${meta.shortName}</span>
        <span>${done ? '⭐' : '○'}</span>
      </div>
    `;
  }).join('');
  dom.eggList.innerHTML = eggListMarkup(store.getState());
}

function hideRouteResumeBar() {
  dom.routeResumeBar.classList.add('hidden');
  dom.townHintBar.classList.remove('faded');
  if (dom.btnTownFinaleBadge) {
    const state = store.getState();
    const showBadge = Boolean(state.grandFinaleShown) && currentView === 'town' && pendingQueue.length === 0;
    dom.btnTownFinaleBadge.classList.toggle('hidden', !showBadge);
  }
}

function showRouteResumeBarIfNeeded() {
  if (pendingQueue.length === 0) {
    hideRouteResumeBar();
    return;
  }
  const nextMeta = THEATER_META[pendingQueue[0]];
  if (!nextMeta) {
    pendingQueue = [];
    hideRouteResumeBar();
    return;
  }
  dom.routeNextLabel.textContent = `下一站：${nextMeta.icon} ${nextMeta.name}`;
  dom.routeResumeBar.classList.remove('hidden');
  dom.townHintBar.classList.add('faded');
  dom.btnTownFinaleBadge?.classList.add('hidden');
}

function mountTheaterView(theaterId) {
  if (unmountTheater) {
    unmountTheater();
    unmountTheater = null;
  }

  activeTheaterId = theaterId;
  currentView = 'theater';
  townScene.setActive(false);

  dom.sceneTown.classList.remove('active');
  dom.sceneTheater.classList.add('active');
  dom.btnBackTown.classList.remove('hidden');
  hideRouteResumeBar();
  updateProgressUI();

  const nextStopId = pendingQueue.length > 0 ? pendingQueue[0] : null;

  const sharedProps = {
    container: dom.sceneTheater,
    theaterId,
    nextStopId,
    onComplete: () => {
      updateProgressUI();
    },
    onGoNextStop: (targetId) => {
      if (transitions.isBusy()) return;
      pendingQueue = pendingQueue.slice(1);
      switchTheaterWithSleigh(targetId);
    },
    onReturnTown: () => {
      returnToTown();
    },
  };

  if (theaterId === 'drum') {
    unmountTheater = mountDrumTheater(sharedProps);
  } else if (theaterId === 'radio') {
    unmountTheater = mountRadioTheater(sharedProps);
  } else if (theaterId === 'tree') {
    unmountTheater = mountTreeTheater(sharedProps);
  } else if (theaterId === 'window') {
    unmountTheater = mountWindowTheater(sharedProps);
  }
}

async function enterTheaterFromTown(theaterId) {
  if (transitions.isBusy()) return;
  dialogue.clear();
  hideRouteResumeBar();

  const shape = THEATER_META[theaterId]?.irisShape || 'tree';
  await transitions.iris(shape, () => {
    mountTheaterView(theaterId);
  });
}

async function switchTheaterWithSleigh(nextTheaterId) {
  if (transitions.isBusy()) return;
  dialogue.clear();

  await transitions.sleighSweep(() => {
    mountTheaterView(nextTheaterId);
  });
}

async function returnToTown() {
  if (transitions.isBusy() || currentView === 'town') return;
  dialogue.clear();
  audio.stopAllMusic();

  await transitions.cloudReturn(() => {
    if (unmountTheater) {
      unmountTheater();
      unmountTheater = null;
    }
    activeTheaterId = null;
    currentView = 'town';

    dom.sceneTheater.classList.remove('active');
    dom.sceneTown.classList.add('active');
    dom.btnBackTown.classList.add('hidden');
    townScene.setActive(true);
    updateProgressUI();
  });

  // 若 4 个角落首次全部点亮，触发柴犬机长星空拉横幅大结局彩蛋
  if (store.isAllCompleted() && !store.getState().grandFinaleShown) {
    pendingQueue = [];
    hideRouteResumeBar();
    townScene.playGrandFinaleBanner();
    return;
  }

  // 若玩家之前一笔画了多站航线，温柔询问是否续飞下一站（绝不强迫）
  showRouteResumeBarIfNeeded();
}

// =========================================================
// 事件绑定
// =========================================================

// 给提示和剪影转场预留约 1.5 秒。超过等待上限时，保留后台下载。
const TAKEOFF_WAIT_MS = 8200;
function updateVideoProgress(percent, loaded, total) {
  dom.finalePercent.textContent = percent + '%';
  dom.splashLoadFill.style.width = percent + '%';
  dom.splashLoadPlane.style.left = percent + '%';
  const mb = bytes => (bytes / 1000000).toFixed(1);
  dom.splashVideoStatus.textContent = total
    ? `${mb(loaded)} / ${mb(total)} MB · ${percent}%`
    : `${percent}%`;
}

let startJourneyBusy = false;
dom.btnStartJourney.addEventListener('click', async () => {
  if (startJourneyBusy) return;
  startJourneyBusy = true;

  dom.btnStartJourney.classList.add('hidden');
  dom.splashLoadingBox.classList.remove('hidden');
  dom.splashEmblem.classList.add('is-loading');
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  const visible = delay(1100);
  let timer;
  const deadline = new Promise(resolve => {
    timer = setTimeout(resolve, TAKEOFF_WAIT_MS);
  });

  audio.unlock();
  audio.playDoorChime();

  // 短片与五个电台录音并行。飞机的位置只跟随短片实际下载字节数。
  if (finaleSrc) finaleCache = prepareFinale(finaleSrc, updateVideoProgress);
  const videoTask = finaleCache?.ready.then(() => {
    if (finaleCache.source.startsWith('blob:')) {
      updateVideoProgress(100);
      dom.splashVideoStatus.textContent = '已就绪 · 100%';
    } else {
      dom.splashVideoStatus.textContent = '稍后在线播放';
    }
  });
  let radioReady = false;
  const audioTask = audio.loadGameAudioOnStart?.({
    onProgress: (ratio, ready, total) => {
      radioReady = ratio === 1;
      dom.splashAudioStatus.textContent = radioReady ? '已就绪' :
        total ? `${ready} / ${total} 首` : '准备中…';
    },
    timeoutMs: TAKEOFF_WAIT_MS,
  });

  await Promise.all([visible, Promise.race([Promise.all([videoTask, audioTask]), deadline])]);
  clearTimeout(timer);
  const pending = finaleCache && !finaleCache.source;
  if (!radioReady) dom.splashAudioStatus.textContent = '进入小镇后按需加载';
  dom.splashLoadText.textContent = pending ? '先起飞，短片继续下载中…' : '准备起飞！';
  await delay(pending ? 550 : 300);

  dom.splashOverlay.classList.add('closing');
  await transitions.iris('tree', () => {
    dom.splashOverlay.classList.add('hidden');
    dom.splashEmblem?.classList.remove('is-loading');
    dom.topHud.classList.remove('hidden');
    townScene.resize();
  });

  if (!store.getState().introSeen) {
    store.markIntroSeen();
    await dialogue.say(
      [
        '汪呜！驯鹿们集体请年假去泡温泉啦，今晚的圣诞派送终于轮到我们大显身手咯！',
        '用手指在夜空一笔画条航线，或者直接轻点想去的小屋，我们这就开心出发吧！',
      ],
      { speaker: '柴犬机长', voice: 'shiba', speed: 40 }
    );
  }
});

// 顶部返回小镇按钮
dom.btnBackTown.addEventListener('click', () => {
  audio.unlock();
  audio.playTap();
  returnToTown();
});

// 顶部静音切换
dom.btnAudioToggle.addEventListener('click', () => {
  audio.unlock();
  const nextMuted = !audio.isMuted();
  audio.setMuted(nextMuted);
  store.setMuted(nextMuted);
  updateAudioButton();
  if (!nextMuted) audio.playTap();
});

// 航线待续：飞往下一站 / 先逛逛
dom.btnFlyNext.addEventListener('click', () => {
  audio.unlock();
  if (pendingQueue.length === 0) return;
  const nextId = pendingQueue.shift();
  const rest = pendingQueue.slice();
  hideRouteResumeBar();
  townScene.flyDirectlyTo(nextId, rest);
});

dom.btnStayTown.addEventListener('click', () => {
  audio.unlock();
  audio.playTap();
  pendingQueue = [];
  hideRouteResumeBar();
});

// 设置与转场预览弹窗
dom.btnResetMenu.addEventListener('click', () => {
  audio.unlock();
  audio.playTap();
  updateProgressUI();
  dom.settingsModal.classList.remove('hidden');
});

dom.btnCloseModal.addEventListener('click', () => {
  audio.playTap();
  dom.settingsModal.classList.add('hidden');
});

dom.settingsModal.addEventListener('click', (e) => {
  if (e.target === dom.settingsModal) {
    dom.settingsModal.classList.add('hidden');
  }
});

// 连点手账标题 5 次展开/收起隐藏开发者预览区，正式送人时界面干净纯粹
let debugTapCount = 0;
let debugTapResetTimer = null;
dom.modalTitleHeading?.addEventListener('click', () => {
  audio.unlock();
  debugTapCount += 1;
  clearTimeout(debugTapResetTimer);
  debugTapResetTimer = setTimeout(() => {
    debugTapCount = 0;
  }, 2400);
  if (debugTapCount >= 5) {
    debugTapCount = 0;
    const isHidden = dom.devDebugSection?.classList.contains('hidden');
    dom.devDebugSection?.classList.toggle('hidden', !isHidden);
    audio.playOrnamentHang?.();
  }
});

// 4 种转场演出快速预览
dom.settingsModal.querySelectorAll('[data-demo-transition]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    audio.unlock();
    const kind = btn.getAttribute('data-demo-transition');
    dom.settingsModal.classList.add('hidden');

    if (kind === 'iris-tree') await transitions.iris('tree');
    else if (kind === 'iris-cat') await transitions.iris('cat');
    else if (kind === 'sleigh') await transitions.sleighSweep();
    else if (kind === 'clouds') await transitions.cloudReturn();
  });
});

// 预览 4 屋通关星空拉横幅大结局
dom.btnTriggerFinale.addEventListener('click', async () => {
  audio.unlock();
  dom.settingsModal.classList.add('hidden');
  if (currentView !== 'town') {
    await returnToTown();
  }
  townScene.playGrandFinaleBanner();
});

// 重置全部进度
dom.btnResetProgress.addEventListener('click', async () => {
  audio.unlock();
  audio.playTap();
  stopFinaleMedia();
  dom.finaleDispatchOverlay?.classList.add('hidden');
  dom.finaleVideoOverlay?.classList.add('hidden');
  store.resetAll();
  pendingQueue = [];
  hideRouteResumeBar();
  dom.settingsModal.classList.add('hidden');
  if (currentView !== 'town') {
    await returnToTown();
  }
  updateProgressUI();
  dialogue.toast('小镇手账已重置，可以重新开始今晚的派送啦！', {
    speaker: '柴犬机长',
    voice: 'shiba',
    holdMs: 2200,
  });
});

// 熊先生圣诞加急派单 & 全屏有声 AI 结算短片事件
dom.btnTownFinaleBadge?.addEventListener('click', () => {
  audio.unlock();
  audio.playTap();
  if (!store.getState().finaleVideoWatched) {
    openDispatchOverlay();
  } else {
    openFinaleVideoPlayer();
  }
});

dom.btnReplayFinaleModal?.addEventListener('click', () => {
  audio.unlock();
  audio.playTap();
  openFinaleVideoPlayer();
});

dom.btnWatchFinaleVideo?.addEventListener('click', () => {
  audio.unlock();
  audio.playTap();
  openFinaleVideoPlayer();
});

dom.btnStreamFinale?.addEventListener('click', () => {
  finaleCache.useNetwork();
  openFinaleVideoPlayer();
});

dom.btnLaterFinaleVideo?.addEventListener('click', () => {
  audio.unlock();
  audio.playTap();
  closeDispatchOverlay({ showLaterToast: true });
});

dom.finaleVideoPlayer?.addEventListener('ended', () => {
  store.markFinaleVideoWatched?.();
  updateProgressUI();
  dom.finaleVideoEndbar?.classList.remove('hidden');
});

dom.btnCloseFinaleVideo?.addEventListener('click', () => {
  audio.unlock();
  audio.playTap();
  closeFinaleVideoPlayer({ announceCompletion: true });
});

dom.btnFinishFinaleVideo?.addEventListener('click', () => {
  audio.unlock();
  audio.playTap();
  closeFinaleVideoPlayer({ announceCompletion: true });
});

dom.btnReplayFinaleVideo?.addEventListener('click', () => {
  audio.unlock();
  audio.playTap();
  openFinaleVideoPlayer();
});
