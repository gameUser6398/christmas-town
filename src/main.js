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

  routeResumeBar: document.getElementById('route-resume-bar'),
  routeNextLabel: document.getElementById('route-next-label'),
  btnFlyNext: document.getElementById('btn-fly-next'),
  btnStayTown: document.getElementById('btn-stay-town'),

  splashOverlay: document.getElementById('splash-overlay'),
  btnStartJourney: document.getElementById('btn-start-journey'),

  settingsModal: document.getElementById('settings-modal'),
  btnCloseModal: document.getElementById('btn-close-modal'),
  modalStatusGrid: document.getElementById('modal-status-grid'),
  eggList: document.getElementById('egg-list'),
  btnTriggerFinale: document.getElementById('btn-trigger-finale'),
  btnResetProgress: document.getElementById('btn-reset-progress'),
};

let currentView = 'town'; // 'town' | 'theater'
let activeTheaterId = null;
let unmountTheater = null;
let pendingQueue = [];

// 同步静音状态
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
    store.markGrandFinaleShown();
    updateProgressUI();
    dialogue.toast('今晚的派送完成啦！小镇还有 5 个小秘密，点右上角的 ⚙️ 设置，就能看到它们的名字。', { speaker: '柴犬机长', voice: 'shiba', holdMs: 5500 });
  },
});

// 订阅进度变化，实时更新 HUD 与弹窗手账
store.subscribe(() => {
  updateProgressUI();
});
updateProgressUI();

function updateAudioButton() {
  const muted = audio.isMuted();
  dom.btnAudioToggle.textContent = muted ? '🔇' : '🔊';
  dom.btnAudioToggle.setAttribute('aria-label', muted ? '开启音效' : '关闭音效');
}

function updateProgressUI() {
  const count = store.getCompletedCount();
  dom.hudProgressText.textContent = `${count} / ${THEATER_ORDER.length}`;

  if (count === THEATER_ORDER.length) {
    dom.townHintText.textContent = store.getState().grandFinaleShown ? '今晚的派送完成啦，继续逛逛吧\n（右上角 ⚙️ 设置里藏着 5 个彩蛋的名字）' : '4 个圣诞角落已全部点亮！回到小镇观看机长的收尾飞行';
  } else {
    dom.townHintText.textContent = '一笔画航线串联小屋，或直接轻点小屋起飞\n（夜空画圈有特技）';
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

// 开场门扉（iOS AudioContext 首次点击解锁 + 剪影入场）
dom.btnStartJourney.addEventListener('click', async () => {
  audio.unlock();
  audio.playDoorChime();

  dom.splashOverlay.classList.add('closing');
  await transitions.iris('tree', () => {
    dom.splashOverlay.classList.add('hidden');
    dom.topHud.classList.remove('hidden');
    townScene.resize();
  });

  if (!store.getState().introSeen) {
    store.markIntroSeen();
    await dialogue.say(
      [
        '汪呜！驯鹿们集体请年假去泡温泉了，今晚的圣诞派送就交给我们小飞机加班啦！',
        '用手指在小镇上空一笔画航线串联小屋，或者直接轻点一座小屋，我们就能起飞空投礼物哦～',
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
  store.resetAll();
  pendingQueue = [];
  hideRouteResumeBar();
  dom.settingsModal.classList.add('hidden');
  if (currentView !== 'town') {
    await returnToTown();
  }
  dialogue.toast('小镇手账已重置，可以重新开始今晚的派送啦！', {
    speaker: '柴犬机长',
    voice: 'shiba',
    holdMs: 2200,
  });
});
