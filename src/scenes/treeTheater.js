/**
 * 3 号剧场：《往圣诞树上“乱挂一通” · 收藏展示树》
 * - 精致暖冬客厅布局：拱形雪窗、暖光落地灯、红金圣诞树裙地毯、帮忙递挂件的小企鹅、编织挂件筐
 * - 全屏自适应比例四层圆润小松树（树高与树宽严格按画布比例缩放，不偏大不偏小）
 * - 手绘黏土感微缩挂件 + 支持「撤下刚挂的」+ 挂满 5 个长按树顶星星点亮整棵树与 18 颗暖灯
 * - 记忆展示树联动：自动挂上已完成剧场解锁的纪念挂件与火漆正式贺卡，点击随时重温
 */

import { audio } from '../core/audio.js';
import { dialogue } from '../core/dialogue.js';
import { store, THEATER_META } from '../core/storage.js';
import { discoverEgg } from '../core/eggs.js';

const SECRET_ORNAMENT = { id: 'scarf_ball', emoji: '🧣', name: '围巾雪球', color: '#e9b985' };

const BASKET_ORNAMENTS = [
  { id: 'bell', emoji: '🔔', name: '小铃铛', color: '#ffd166' },
  { id: 'guitar', emoji: '🎸', name: '迷你吉他', color: '#e8a87c' },
  { id: 'ginger', emoji: '🍪', name: '小姜饼', color: '#dfa46c' },
  { id: 'coffee', emoji: '☕', name: '热美式', color: '#d4a373' },
  { id: 'sock', emoji: '🧦', name: '毛线袜', color: '#e06d5b' },
  { id: 'star', emoji: '⭐', name: '小星星', color: '#ffe599' },
];

const SOUVENIR_HOOKS = [
  {
    ornamentId: 'drumstick',
    emoji: '🥁',
    title: '小企鹅送的祝福',
    source: '来自 圣诞小鼓手',
    blessing: '圣诞快乐！祝你耳机里总播着喜欢的歌，下次去想去的城市，一路都是好天气～',
    relX: -0.34,
    relY: 0.44,
  },
  {
    ornamentId: 'sleepy_cat',
    emoji: '🌙',
    title: '困困小猫送的祝福',
    source: '来自 睡前调频小猫',
    blessing: '圣诞快乐，今晚不用再赶路啦，祝你做个暖呼呼的好梦…… z Z z',
    relX: 0.36,
    relY: 0.54,
  },
  {
    ornamentId: 'tree_star', emoji: '⭐', title: '小白熊送的树顶星',
    source: '来自 许愿圣诞树',
    blessing: '今年的小快乐和好心情，都先帮你挂在树上存起来啦～',
    relX: -0.45, relY: 0.32,
  },
  {
    ornamentId: 'plane',
    emoji: '✈️',
    title: '柴犬机长送的祝福',
    source: '来自 圣诞夜加班航班',
    blessing: 'Merry Christmas! 今晚加班派送圆满完成～祝你下一趟旅程一路晴天，永远顺风～',
    relX: 0.45,
    relY: 0.24,
  },
  {
    ornamentId: 'wax_card',
    emoji: '💌',
    title: '冬夜寄来的正式贺卡',
    source: '来自 冬日邮递员',
    isFormalCard: true,
    relX: -0.18,
    relY: 0.72,
  },
];

export function mountTreeTheater({
  container,
  nextStopId,
  onComplete,
  onGoNextStop,
  onReturnTown,
}) {
  const nextMeta = nextStopId ? THEATER_META[nextStopId] : null;
  const savedPlacements = Array.isArray(store.getState().treePlacements)
    ? store.getState().treePlacements.map((p) => ({ ...p }))
    : [];

  container.innerHTML = `
    <div class="theater-stage" id="tree-stage">
      <canvas class="theater-canvas" id="tree-canvas"></canvas>
      <div class="theater-title-ribbon">✦ 圣诞树与小白熊 · 心意收藏树 ✦</div>

      <div class="tree-status-pill" id="tree-status-pill">
        小白熊正在帮你准备装饰 ✨
      </div>

      <!-- 编织挂件筐 -->
      <div class="tree-basket-panel" id="tree-basket-panel">
        <div class="basket-header">
          <span class="basket-title">🧺 圣诞装饰筐</span>
          <button class="basket-undo-btn hidden" id="btn-undo-ornament" type="button">↩ 撤下刚挂的</button>
        </div>
        <div class="tree-edit-navigation" id="tree-edit-navigation">
          ${nextMeta ? `<button class="btn-clay btn-clay-gold btn-sm" id="tree-edit-next" type="button">下一站：${nextMeta.shortName}</button>` : ''}
          <button class="btn-clay btn-clay-cream btn-sm" id="tree-edit-back" type="button">回小镇</button>
        </div>
        <div class="basket-grid" id="basket-grid"></div>
        <button class="btn-clay btn-clay-gold tree-light-btn hidden" id="btn-hold-star" type="button">
          ✨ 长按这里（或树顶星星）点亮整棵树
        </button>
      </div>

      <!-- 祝福 / 贺卡重温弹窗 -->
      <div class="memory-modal hidden" id="tree-memory-modal" role="dialog" aria-modal="true">
        <div class="memory-card" id="tree-memory-card"></div>
      </div>

      <!-- 点亮后的温柔行动条 -->
      <div class="theater-finish-bar hidden" id="tree-finish-bar">
        <div class="finish-reward">✨ 小快乐都亮起来啦 · 点树上的祝福可随时重温</div>
        <div class="finish-actions">
          <button class="btn-clay btn-clay-cream" id="tree-btn-keep" type="button">再添一件</button>
          ${
            nextMeta
              ? `<button class="btn-clay btn-clay-gold" id="tree-btn-next" type="button">🛷 下一站：${nextMeta.shortName}</button>`
              : ''
          }
          <button class="btn-clay btn-clay-red" id="tree-btn-back" type="button">☁️ 回小镇</button>
        </div>
      </div>
    </div>
  `;

  const canvas = container.querySelector('#tree-canvas');
  const ctx = canvas.getContext('2d');
  const statusPillEl = container.querySelector('#tree-status-pill');
  const basketPanelEl = container.querySelector('#tree-basket-panel');
  const basketGridEl = container.querySelector('#basket-grid');
  const undoBtnEl = container.querySelector('#btn-undo-ornament');
  const holdStarBtnEl = container.querySelector('#btn-hold-star');
  const memoryModalEl = container.querySelector('#tree-memory-modal');
  const memoryCardEl = container.querySelector('#tree-memory-card');
  const finishBarEl = container.querySelector('#tree-finish-bar');

  let destroyed = false;
  let rafId = null;
  let width = 390;
  let height = 760;
  let dpr = Math.min(window.devicePixelRatio || 1, 3);
  let time = 0;
  let lastFrame = performance.now();

  let selectedOrnament = BASKET_ORNAMENTS[0];
  let placements = savedPlacements;
  let treeLit = store.isCompleted('tree');
  let isHoldingStar = false;
  let holdProgress = 0;
  let fifthPromptShown = false;
  const guideRoot = dialogue.root;
  guideRoot?.classList.add('tree-guide-dialogue');
  function bearGuide(text) {
    dialogue.toast(text, { speaker: '小白熊', voice: 'shiba', holdMs: 3800 });
  }
  function explainNextStep() {
    if (treeLit) bearGuide('小快乐都亮起来啦！点树上的纪念挂件，就能重温收到的祝福。');
    else if (placements.length >= 5) {
      fifthPromptShown = true;
      bearGuide('挂好啦！长按树顶的小星星，或者下面的点亮按钮，等光圈转满就亮起来啦！');
    } else {
      bearGuide(`来陪我装饰圣诞树吧！先选筐里的小挂件，再点树枝，拖上去也可以。还差 ${5 - placements.length} 个哦～`);
    }
  }

  const sparkles = [];
  const windowSnow = Array.from({ length: 16 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 1 + Math.random() * 1.4,
    vy: 0.14 + Math.random() * 0.14,
  }));

  let draggingOrnament = null;
  let dragPos = null;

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

  function clientToCanvas(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width ? width / rect.width : 1;
    const scaleY = rect.height ? height / rect.height : 1;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  /**
   * 严格按视口自适应计算的圣诞树几何（顶部留给标题与树顶星，底部留给编织筐，比例始终匀称优雅）
   */
  function getTreeGeo() {
    const cx = width * 0.5;
    const topY = height * 0.21;
    const bottomY = height * 0.62;
    const treeH = bottomY - topY;
    const halfBaseW = Math.min(width * 0.34, treeH * 0.44);
    return { cx, topY, bottomY, treeH, halfBaseW };
  }

  function isInsideTree(px, py) {
    const { cx, topY, bottomY, treeH, halfBaseW } = getTreeGeo();
    if (py < topY + treeH * 0.04 || py > bottomY + 14) return false;
    const t = Math.max(0, Math.min(1, (py - topY) / treeH));
    const maxHalfW = halfBaseW * (0.18 + t * 0.92) + 10;
    return Math.abs(px - cx) <= maxHalfW;
  }

  function placeOrnamentAt(ornament, px, py) {
    const item = {
      id: `${ornament.id}_${Date.now()}`,
      kind: ornament.id,
      emoji: ornament.emoji,
      nx: px / width,
      ny: py / height,
      tilt: (Math.random() - 0.5) * 0.36,
      phase: Math.random() * Math.PI * 2,
    };
    placements.push(item);
    if (placements.length > 30) placements.shift();
    store.saveTreePlacements(placements);
    audio.playOrnamentHang();
    spawnSparkles(px, py, 10, ornament.color);
    renderBasket();

    if (!treeLit) {
      if (placements.length >= 5 && !fifthPromptShown) explainNextStep();
      else if (placements.length < 5) bearGuide(`这个位置真好看！还差 ${5 - placements.length} 个小装饰，继续挂吧～`);
    }
  }

  function isNearStarTopper(px, py) {
    const { cx, topY } = getTreeGeo();
    return Math.hypot(px - cx, py - (topY - 12)) <= 40;
  }

  function getSouvenirScreenPos(s) {
    const { cx, topY, treeH, halfBaseW } = getTreeGeo();
    const t = s.relY;
    const maxW = halfBaseW * (0.16 + t * 0.82);
    return {
      x: cx + s.relX * maxW,
      y: topY + t * treeH,
    };
  }

  function getUnlockedSouvenirs() {
    const unlocked = store.getState().unlockedOrnaments || [];
    const cardUnlocked = store.getState().cardUnlocked;
    return SOUVENIR_HOOKS.filter(
      (s) => unlocked.includes(s.ornamentId) || (s.isFormalCard && cardUnlocked)
    );
  }

  function spawnSparkles(x, y, count = 12, color = '#ffd166') {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 32 + Math.random() * 74;
      sparkles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 18,
        life: 0.7 + Math.random() * 0.4,
        size: 2.4 + Math.random() * 3,
        color,
      });
    }
  }

  function renderBasket() {
    const basket = store.getState().unlockedOrnaments.includes('scarf_ball') ? [...BASKET_ORNAMENTS, SECRET_ORNAMENT] : BASKET_ORNAMENTS;
    basketGridEl.innerHTML = basket.map((item) => {
      const active = selectedOrnament && selectedOrnament.id === item.id;
      return `
        <button class="basket-item ${active ? 'selected' : ''}" data-ornament-id="${item.id}" type="button">
          <span class="basket-emoji">${item.emoji}</span>
          <span class="basket-label">${item.name}</span>
        </button>
      `;
    }).join('');

    basketGridEl.querySelectorAll('.basket-item').forEach((btn) => {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        audio.unlock();
        audio.playTap();
        const id = btn.getAttribute('data-ornament-id');
        const found = basket.find((o) => o.id === id) || BASKET_ORNAMENTS[0];
        selectedOrnament = found;
        draggingOrnament = found;
        dragPos = clientToCanvas(e.clientX, e.clientY);
        renderBasket();
      });
    });

    const total = placements.length;
    undoBtnEl.classList.toggle('hidden', total === 0);

    if (treeLit) {
      statusPillEl.innerHTML = '✨ 小快乐都亮起来啦 · 点树上亮晶晶的祝福可随时重温';
      holdStarBtnEl.classList.add('hidden');
    } else if (total >= 5) {
      statusPillEl.innerHTML = '🌟 装饰齐啦 · 等你点亮';
      holdStarBtnEl.classList.remove('hidden');
    } else {
      statusPillEl.innerHTML = `已挂 ${total} / 5 · 当前：${selectedOrnament.name}`;
      holdStarBtnEl.classList.add('hidden');
    }
  }

  function openSouvenirModal(souvenir) {
    audio.playTap();
    if (souvenir.isFormalCard) {
      memoryCardEl.innerHTML = `
        <div class="formal-card-paper">
          <div class="formal-card-seal">✦ 2026 WINTER LETTER ✦</div>
          <h3 class="formal-card-heading">2026 Merry Christmas.</h3>
          <p class="formal-card-body">
            这一年辛苦啦，忙里偷闲的圣诞夜，希望你手里有热饮、耳机里有喜欢的歌。<br /><br />
            祝你接下来的日子轻松自在，想去的地方都能顺利出发，一路都是好天气。
          </p>
          <button class="btn-clay btn-clay-red btn-sm" id="btn-close-memory" type="button">收好贺卡</button>
        </div>
      `;
    } else {
      memoryCardEl.innerHTML = `
        <div class="souvenir-preview">
          <div class="souvenir-big-emoji">${souvenir.emoji}</div>
          <div class="souvenir-source">${souvenir.source}</div>
          <h3 class="souvenir-title">${souvenir.title}</h3>
          <p class="souvenir-quote">「${souvenir.blessing}」</p>
          <button class="btn-clay btn-clay-cream btn-sm" id="btn-close-memory" type="button">收好这份祝福</button>
        </div>
      `;
    }

    memoryModalEl.classList.remove('hidden');
    memoryCardEl.querySelector('#btn-close-memory')?.addEventListener('click', () => {
      audio.playTap();
      memoryModalEl.classList.add('hidden');
    });
  }

  async function triggerTreeLightUp() {
    if (treeLit) return;
    treeLit = true;
    isHoldingStar = false;
    holdProgress = 1;

    const { cx, topY, treeH } = getTreeGeo();
    audio.playTreeLightUp();
    spawnSparkles(cx, topY - 10, 28, '#ffe599');
    spawnSparkles(cx, topY + treeH * 0.45, 22, '#ffd166');

    const firstTime = store.markCompleted('tree');
    onComplete?.('tree', firstTime);
    renderBasket();

    basketPanelEl.classList.add('hidden');
    await dialogue.say(
      [
        '挂得很有自己的风格嘛！（歪歪扭扭也超可爱）',
        '圣诞快乐！今年的小快乐和好心情，都先帮你挂在树上存起来啦～',
      ],
      { speaker: '小白熊', voice: 'shiba', speed: 40 }
    );
    if (destroyed) return;
    finishBarEl.classList.remove('hidden');
  }

  function update(dt) {
    time += dt;

    if (isHoldingStar && !treeLit) {
      holdProgress = Math.min(1, holdProgress + dt * 1.15);
      if (holdProgress >= 1) {
        triggerTreeLightUp();
      }
    } else if (!treeLit && holdProgress > 0) {
      holdProgress = Math.max(0, holdProgress - dt * 2.4);
    }

    for (const s of windowSnow) {
      s.y += s.vy * dt;
      if (s.y > 1) {
        s.y = 0;
        s.x = Math.random();
      }
    }

    for (let i = sparkles.length - 1; i >= 0; i--) {
      const p = sparkles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 45 * dt;
      p.life -= dt;
      if (p.life <= 0) sparkles.splice(i, 1);
    }
  }

  /**
   * 手绘微缩挂件（比生硬 Emoji 更精致、有童话盒蛋质感）
   */
  function drawMiniOrnament(kind, x, y, tilt = 0, swing = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt + swing);

    // 细金挂绳
    ctx.strokeStyle = '#e5c687';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(0, -8);
    ctx.stroke();

    if (kind === 'scarf_ball') {
      ctx.fillStyle = '#fff8e9'; ctx.beginPath(); ctx.arc(0, 1, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ba5c48'; ctx.beginPath(); ctx.roundRect(-10, 1, 20, 5, 2); ctx.fill();
      ctx.fillRect(3, 4, 5, 9);
      ctx.strokeStyle = '#f1c58c'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(4, 4); ctx.lineTo(4, 12); ctx.moveTo(7, 4); ctx.lineTo(7, 12); ctx.stroke();
    } else if (kind === 'bell') {
      ctx.fillStyle = '#eab854';
      ctx.beginPath();
      ctx.moveTo(-9, 6);
      ctx.quadraticCurveTo(-7, -9, 0, -9);
      ctx.quadraticCurveTo(7, -9, 9, 6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fff0be';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-9, 6);
      ctx.lineTo(9, 6);
      ctx.stroke();
      ctx.fillStyle = '#8c5e3c';
      ctx.beginPath();
      ctx.arc(0, 8.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'guitar') {
      ctx.rotate(0.45);
      ctx.fillStyle = '#c88b52';
      ctx.strokeStyle = '#f4d399';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 5, 7.5, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-2, -11, 4, 13);
      ctx.fillStyle = '#5c3d28';
      ctx.beginPath();
      ctx.arc(0, 5, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'ginger' || kind === 'kitty') {
      // 可爱小姜饼人饼干
      ctx.fillStyle = '#c9884c';
      ctx.beginPath();
      ctx.arc(0, -3.5, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-7, 2, 14, 9, 4);
      ctx.fill();
      ctx.fillStyle = '#fff9ee';
      ctx.beginPath();
      ctx.arc(-2.2, -4.5, 1.1, 0, Math.PI * 2);
      ctx.arc(2.2, -4.5, 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d94f4f';
      ctx.beginPath();
      ctx.arc(0, 5, 1.3, 0, Math.PI * 2);
      ctx.arc(0, 8.5, 1.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'coffee') {
      ctx.fillStyle = '#f5ede0';
      ctx.beginPath();
      ctx.moveTo(-7, -5);
      ctx.lineTo(7, -5);
      ctx.lineTo(5.5, 9);
      ctx.lineTo(-5.5, 9);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#8c5e3c';
      ctx.fillRect(-6.4, 0, 12.8, 4.5);
      ctx.fillStyle = '#6f482c';
      ctx.beginPath();
      ctx.ellipse(0, -5, 7, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'sock') {
      ctx.fillStyle = '#d45d4e';
      ctx.beginPath();
      ctx.roundRect(-5, -8, 10, 14, 3);
      ctx.ellipse(2, 6, 8, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f6eedb';
      ctx.fillRect(-6, -9, 12, 4.5);
    } else {
      drawStar(0, 1, 10, '#f7cf70', '#fff7d6');
    }

    ctx.restore();
  }

  function render() {
    ctx.save();
    ctx.scale(dpr, dpr);

    const { cx, topY, bottomY, treeH, halfBaseW } = getTreeGeo();
    const floorY = bottomY + 26;

    // 1. 温暖客厅墙面与原木地板（暖焦糖光晕）
    const roomGrad = ctx.createRadialGradient(cx, topY + treeH * 0.45, 24, cx, height * 0.45, height * 0.68);
    roomGrad.addColorStop(0, '#96724b');
    roomGrad.addColorStop(0.55, '#5e493b');
    roomGrad.addColorStop(1, '#392e28');
    ctx.fillStyle = roomGrad;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = '#7b593d';
    ctx.beginPath();
    ctx.moveTo(0, floorY - 6);
    ctx.quadraticCurveTo(cx, floorY - 22, width, floorY - 6);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    // 左侧小拱形雪窗
    const wx = width * 0.06;
    const wy = height * 0.22;
    const ww = 66;
    const wh = 104;
    ctx.fillStyle = '#9c7b52';
    ctx.beginPath();
    ctx.roundRect(wx - 4, wy - 4, ww + 8, wh + 8, 34);
    ctx.fill();
    ctx.save();
    ctx.fillStyle = '#253b4a';
    ctx.beginPath();
    ctx.roundRect(wx, wy, ww, wh, 30);
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = '#efe2b8';
    ctx.beginPath();
    ctx.arc(wx + 44, wy + 24, 8, 0, Math.PI * 2);
    ctx.fill();
    for (const s of windowSnow) {
      ctx.fillStyle = 'rgba(248, 245, 240, 0.72)';
      ctx.beginPath();
      ctx.arc(wx + s.x * ww, wy + s.y * wh, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = '#9c7b52';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(wx + ww * 0.5, wy);
    ctx.lineTo(wx + ww * 0.5, wy + wh);
    ctx.moveTo(wx, wy + wh * 0.5);
    ctx.lineTo(wx + ww, wy + wh * 0.5);
    ctx.stroke();

    // 右侧暖黄落地灯
    const lx = width * 0.86;
    const ly = height * 0.27;
    const lg = ctx.createRadialGradient(lx, ly + 12, 6, lx, ly + 22, 110);
    lg.addColorStop(0, 'rgba(255, 218, 134, 0.34)');
    lg.addColorStop(1, 'rgba(255, 218, 134, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(lx, ly + 22, 110, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b99a69';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(lx, ly + 20);
    ctx.lineTo(lx, floorY + 12);
    ctx.moveTo(lx - 15, floorY + 12);
    ctx.lineTo(lx + 15, floorY + 12);
    ctx.stroke();
    ctx.fillStyle = '#e7c07a';
    ctx.beginPath();
    ctx.moveTo(lx - 15, ly - 16);
    ctx.lineTo(lx + 15, ly - 16);
    ctx.lineTo(lx + 26, ly + 22);
    ctx.quadraticCurveTo(lx, ly + 29, lx - 26, ly + 22);
    ctx.closePath();
    ctx.fill();

    // 点亮后的整棵树暖金光晕
    if (treeLit) {
      const halo = ctx.createRadialGradient(cx, topY + treeH * 0.48, 18, cx, topY + treeH * 0.48, halfBaseW * 1.65);
      halo.addColorStop(0, 'rgba(255, 218, 128, 0.42)');
      halo.addColorStop(1, 'rgba(255, 218, 128, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, topY + treeH * 0.48, halfBaseW * 1.65, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. 红金圣诞树裙圆地毯与木树干
    ctx.fillStyle = 'rgba(42, 32, 24, 0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, floorY + 12, halfBaseW * 0.96, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b96d58';
    ctx.beginPath();
    ctx.ellipse(cx, floorY + 8, halfBaseW * 0.84, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#dfb17f';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(cx, floorY + 8, halfBaseW * 0.7, 13, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#7c5c3f';
    ctx.beginPath();
    ctx.roundRect(cx - 13, bottomY - 12, 26, 42, 6);
    ctx.fill();

    // 3. 比例匀称的四层圆润小松树（严格按 treeH 比例绘制）
    const tiers = [
      { yFrac: 1.0, hFrac: 0.38, wFrac: 1.0 },
      { yFrac: 0.75, hFrac: 0.35, wFrac: 0.82 },
      { yFrac: 0.52, hFrac: 0.32, wFrac: 0.63 },
      { yFrac: 0.3, hFrac: 0.3, wFrac: 0.43 },
    ];
    for (const tier of tiers) {
      const ly = topY + tier.yFrac * treeH;
      const lh = tier.hFrac * treeH;
      const lw = tier.wFrac * halfBaseW;

      const pineGrad = ctx.createLinearGradient(cx - lw * 0.5, ly - lh, cx + lw * 0.5, ly);
      pineGrad.addColorStop(0, '#6a8e75');
      pineGrad.addColorStop(0.55, '#446f5a');
      pineGrad.addColorStop(1, '#2c5040');
      ctx.fillStyle = pineGrad;
      ctx.beginPath();
      ctx.moveTo(cx, ly - lh);
      ctx.quadraticCurveTo(cx + lw * 0.78, ly - lh * 0.25, cx + lw, ly);
      ctx.quadraticCurveTo(cx + lw * 0.5, ly + 15, cx, ly + 8);
      ctx.quadraticCurveTo(cx - lw * 0.5, ly + 15, cx - lw, ly);
      ctx.quadraticCurveTo(cx - lw * 0.78, ly - lh * 0.25, cx, ly - lh);
      ctx.fill();

      // 柔和树枝绒光边
      ctx.strokeStyle = 'rgba(146, 178, 150, 0.45)';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - lw * 0.72, ly - 4);
      ctx.quadraticCurveTo(cx, ly + 12, cx + lw * 0.72, ly - 4);
      ctx.stroke();
    }

    // 4. 缠绕金丝带与 18 颗暖黄圣诞灯
    ctx.strokeStyle = treeLit ? 'rgba(244, 212, 134, 0.82)' : 'rgba(206, 178, 120, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 36; i++) {
      const t = i / 36;
      const y = topY + treeH * (0.18 + t * 0.76);
      const maxW = halfBaseW * (0.14 + t * 0.76);
      const x = cx + Math.sin(t * Math.PI * 5.2) * maxW;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    for (let i = 0; i < 18; i++) {
      const t = (i + 0.5) / 18;
      const y = topY + treeH * (0.18 + t * 0.76);
      const maxW = halfBaseW * (0.14 + t * 0.74);
      const x = cx + Math.sin(t * Math.PI * 5.2) * maxW;
      const tw = 0.65 + 0.35 * Math.sin(time * 4.2 + i * 0.9);
      if (treeLit) {
        const g = ctx.createRadialGradient(x, y, 1, x, y, 11);
        g.addColorStop(0, `rgba(255, 226, 138, ${(0.88 * tw).toFixed(2)})`);
        g.addColorStop(1, 'rgba(255, 226, 138, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, 11, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = treeLit ? '#ffe699' : 'rgba(220, 206, 170, 0.45)';
      ctx.beginPath();
      ctx.arc(x, y, treeLit ? 3.4 : 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. 树顶大星星（含长按蓄力环）
    const starY = topY - 12;
    const canLight = placements.length >= 5 && !treeLit;
    if (canLight || holdProgress > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 228, 142, 0.52)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, starY, 24 + Math.sin(time * 4.2) * 2.5, 0, Math.PI * 2);
      ctx.stroke();

      if (holdProgress > 0) {
        ctx.strokeStyle = '#ffe680';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(cx, starY, 26, -Math.PI / 2, -Math.PI / 2 + holdProgress * Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    drawStar(cx, starY, treeLit ? 19 : 15, treeLit ? '#ffe88a' : '#dfb966', '#ffffff');

    // 6. 右侧帮忙递挂件的可爱小白熊（自嘲熊/北极熊风）
    drawHelperBear(Math.min(width - 44, cx + halfBaseW + 18), floorY + 2);

    // 7. 玩家亲手挂上的手绘微缩挂件
    for (const p of placements) {
      const px = p.nx * width;
      const py = p.ny * height;
      const swing = Math.sin(time * 2.5 + (p.phase || 0)) * 0.08;
      drawMiniOrnament(p.kind || 'star', px, py, p.tilt || 0, swing);
    }

    // 8. 已解锁的剧场纪念挂件与火漆贺卡（带暖金可点光环）
    const souvenirs = getUnlockedSouvenirs();
    for (const s of souvenirs) {
      const pos = getSouvenirScreenPos(s);
      const pulse = 1 + Math.sin(time * 3.2 + pos.x) * 0.07;
      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.scale(pulse, pulse);

      const g = ctx.createRadialGradient(0, 0, 3, 0, 0, 22);
      g.addColorStop(0, 'rgba(255, 226, 138, 0.78)');
      g.addColorStop(1, 'rgba(255, 226, 138, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fff9eb';
      ctx.strokeStyle = '#e0b04b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 14.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = '17px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(s.emoji, 0, 1);
      ctx.restore();
    }

    // 9. 正在从挂件筐拖往圣诞树的手绘预览
    if (draggingOrnament && dragPos && dragPos.y < height * 0.72) {
      ctx.save();
      ctx.globalAlpha = 0.92;
      drawMiniOrnament(draggingOrnament.id, dragPos.x, dragPos.y, 0, 0);
      ctx.restore();
    }

    // 10. 星光粒子
    for (const p of sparkles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawHelperBear(x, y) {
    const bob = Math.sin(time * 2.6) * 1.4;
    const wave = Math.sin(time * 4.2) * 3.5;
    ctx.save();
    ctx.translate(x, y + bob);

    // 柔和落地投影
    ctx.fillStyle = 'rgba(42, 32, 24, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, 17 - bob, 20, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 软乎乎白胖身体（自嘲熊/北极熊圆润比例）
    ctx.fillStyle = '#fffdf9';
    ctx.strokeStyle = '#d4cabd';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 3, 18.5, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 两个小短脚
    ctx.beginPath();
    ctx.ellipse(-7.5, 15.5, 5.5, 3.6, 0, 0, Math.PI * 2);
    ctx.ellipse(7.5, 15.5, 5.5, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 挥手递装饰的小白爪
    ctx.strokeStyle = '#fffdf9';
    ctx.lineWidth = 8.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(-23, -8 + wave);
    ctx.stroke();
    ctx.strokeStyle = '#d4cabd';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(-23, -8 + wave, 4.2, 0, Math.PI * 2);
    ctx.stroke();

    // 另一只自然垂着的小胖爪
    ctx.fillStyle = '#fffdf9';
    ctx.beginPath();
    ctx.ellipse(16, 3, 4.8, 6.5, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 温暖红色圣诞小围巾
    ctx.fillStyle = '#d9534f';
    ctx.beginPath();
    ctx.roundRect(-13.5, -7, 27, 6.5, 3.5);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(4, -3, 6, 11, 3);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(4, 4.5, 6, 2);

    // 圆滚滚小熊耳朵
    ctx.fillStyle = '#fffdf9';
    ctx.strokeStyle = '#d4cabd';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(-11.5, -28, 5.5, 0, Math.PI * 2);
    ctx.arc(11.5, -28, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f8cdd6';
    ctx.beginPath();
    ctx.arc(-11.5, -28, 2.5, 0, Math.PI * 2);
    ctx.arc(11.5, -28, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // 圆润大白熊脑袋
    ctx.fillStyle = '#fffdf9';
    ctx.beginPath();
    ctx.ellipse(0, -17, 17, 14.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 软萌粉色椭圆腮红
    ctx.fillStyle = 'rgba(246, 166, 184, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-9.5, -13.5, 3.6, 2.1, 0, 0, Math.PI * 2);
    ctx.ellipse(9.5, -13.5, 3.6, 2.1, 0, 0, Math.PI * 2);
    ctx.fill();

    // 豆豆眼 + 小黑鼻 + 治愈 ω 嘴
    ctx.fillStyle = '#2d241f';
    ctx.beginPath();
    ctx.arc(-5.6, -17.5, 1.8, 0, Math.PI * 2);
    ctx.arc(5.6, -17.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, -14.5, 2.1, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#3c3028';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-2, -12, 2, 0.1 * Math.PI, 0.95 * Math.PI);
    ctx.arc(2, -12, 2, 0.05 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();

    ctx.restore();
  }

  function drawStar(cx, cy, r, fill, inner) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a1 = (i * 2 * Math.PI) / 5 - Math.PI / 2;
      const a2 = a1 + Math.PI / 5;
      ctx.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
      ctx.lineTo(Math.cos(a2) * r * 0.45, Math.sin(a2) * r * 0.45);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = inner;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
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

  canvas.addEventListener('pointerdown', (e) => {
    audio.unlock();
    const pt = clientToCanvas(e.clientX, e.clientY);
    const px = pt.x;
    const py = pt.y;

    const geo = getTreeGeo();
    const bearX = Math.min(width - 44, geo.cx + geo.halfBaseW + 18);
    const bearY = geo.bottomY + 17;
    if (Math.abs(px - bearX) < 32 && Math.abs(py - bearY) < 38) {
      clearTimeout(guideTimer);
      if (!treeLit) { explainNextStep(); return; }
      const first = discoverEgg('bear');
      selectedOrnament = SECRET_ORNAMENT;
      finishBarEl.classList.add('hidden'); basketPanelEl.classList.remove('hidden');
      renderBasket(); spawnSparkles(bearX - 15, bearY, 10, '#ffe0a1');
      bearGuide(first ? '嘘，这是我的私藏围巾雪球，送给你啦！已经帮你选好，点一下树枝就能挂上去。' : '围巾雪球一直在装饰筐里哦，再选一个喜欢的位置挂上吧！');
      return;
    }

    // 1. 点击已解锁的纪念挂件或火漆贺卡
    const souvenirs = getUnlockedSouvenirs();
    for (const s of souvenirs) {
      const pos = getSouvenirScreenPos(s);
      if (Math.hypot(px - pos.x, py - pos.y) <= 24) {
        openSouvenirModal(s);
        return;
      }
    }

    // 2. 长按树顶星星
    if (placements.length >= 5 && !treeLit && isNearStarTopper(px, py)) {
      isHoldingStar = true;
      return;
    }

    // 3. 在绿色树枝范围内挂上挂件
    if (selectedOrnament && isInsideTree(px, py)) {
      placeOrnamentAt(selectedOrnament, px, py);
    } else if (py < height * 0.68) {
      bearGuide('挂在绿色的树枝上就好啦！先选一个你喜欢的小装饰吧～');
    }
  });

  const onGlobalMove = (e) => {
    if (!draggingOrnament) return;
    dragPos = clientToCanvas(e.clientX, e.clientY);
  };

  const onGlobalUp = (e) => {
    isHoldingStar = false;
    if (!draggingOrnament) return;
    const dropPt = clientToCanvas(e.clientX, e.clientY);
    const item = draggingOrnament;
    draggingOrnament = null;
    dragPos = null;

    if (isInsideTree(dropPt.x, dropPt.y)) {
      placeOrnamentAt(item, dropPt.x, dropPt.y);
    }
  };

  window.addEventListener('pointermove', onGlobalMove);
  window.addEventListener('pointerup', onGlobalUp);
  window.addEventListener('pointercancel', onGlobalUp);

  undoBtnEl.addEventListener('click', () => {
    audio.unlock();
    if (placements.length === 0) return;
    placements.pop();
    if (placements.length < 5) fifthPromptShown = false;
    explainNextStep();
    store.saveTreePlacements(placements);
    audio.playTap();
    renderBasket();
  });

  holdStarBtnEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.unlock();
    if (placements.length >= 5 && !treeLit) {
      isHoldingStar = true;
    }
  });

  memoryModalEl.addEventListener('click', (e) => {
    if (e.target === memoryModalEl) {
      memoryModalEl.classList.add('hidden');
    }
  });

  container.querySelector('#tree-btn-keep')?.addEventListener('click', () => {
    audio.playTap();
    finishBarEl.classList.add('hidden');
    basketPanelEl.classList.remove('hidden');
    bearGuide('当然可以继续挂！选个喜欢的装饰吧，挂歪一点也很可爱。');
  });

  container.querySelector('#tree-btn-next')?.addEventListener('click', () => {
    audio.unlock();
    audio.playTap();
    onGoNextStop?.(nextStopId);
  });

  container.querySelector('#tree-btn-back')?.addEventListener('click', () => {
    audio.unlock();
    audio.playTap();
    onReturnTown?.();
  });

  container.querySelector('#tree-edit-next')?.addEventListener('click', () => onGoNextStop?.(nextStopId));
  container.querySelector('#tree-edit-back')?.addEventListener('click', () => onReturnTown?.());

  const onResize = () => resize();
  window.addEventListener('resize', onResize);

  resize();
  renderBasket();
  if (treeLit) {
    basketPanelEl.classList.add('hidden');
    finishBarEl.classList.remove('hidden');
  }
  const guideTimer = setTimeout(() => { if (!destroyed) explainNextStep(); }, 650);
  rafId = requestAnimationFrame(loop);

  return () => {
    destroyed = true;
    clearTimeout(guideTimer);
    guideRoot?.classList.remove('tree-guide-dialogue');
    dialogue.clear();
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('pointermove', onGlobalMove);
    window.removeEventListener('pointerup', onGlobalUp);
    window.removeEventListener('pointercancel', onGlobalUp);
    container.innerHTML = '';
  };
}
