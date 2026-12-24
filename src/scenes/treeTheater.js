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
import { PEACE_APPLE_SHOWCASE_SVG } from './windowTheater.js';

const SECRET_ORNAMENT = { id: 'scarf_ball', emoji: '🧣', name: '围巾雪球', color: '#e9b985' };
const GOLDEN_EGG_ORNAMENT = { id: 'golden_egg', emoji: '🟠', name: '金鲑鱼卵', color: '#ffb703' };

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
    source: '来自 圣诞夜飞行机长',
    blessing: 'Merry Christmas! 今晚的圣诞派送圆满完成啦～祝你下一趟旅程一路晴天，永远顺风～',
    relX: 0.45,
    relY: 0.24,
  },
  {
    ornamentId: 'wax_card',
    emoji: '🎁',
    title: '冬夜送来的平安果礼盒',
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

      <!-- 编织挂件筐（标题栏仅放名称与撤下，回小镇/下一站整齐置于底部操作行） -->
      <div class="tree-basket-panel" id="tree-basket-panel">
        <div class="basket-header">
          <span class="basket-title">🧺 圣诞装饰筐</span>
          <button class="basket-undo-btn hidden" id="btn-undo-ornament" type="button">↩ 撤下刚挂的</button>
        </div>
        <div class="basket-grid" id="basket-grid"></div>
        <button class="btn-clay btn-clay-gold tree-light-btn hidden" id="btn-hold-star" type="button">
          ✨ 长按这里（或树顶星星）点亮整棵树
        </button>
        <div class="tree-edit-navigation hidden" id="tree-edit-navigation">
          <button class="btn-clay btn-clay-cream" id="tree-edit-done" type="button">收起筐</button>
          ${nextMeta ? `<button class="btn-clay btn-clay-gold" id="tree-edit-next" type="button">🛷 ${nextMeta.shortName}</button>` : ''}
          <button class="btn-clay btn-clay-red" id="tree-edit-back" type="button">☁️ 回小镇</button>
        </div>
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
  const editNavEl = container.querySelector('#tree-edit-navigation');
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
  let bearPokeCount = 0;
  let bearWiggle = 0;
  const guideRoot = dialogue.root;
  function syncBearBubbleOffset() {
    if (!guideRoot || !guideRoot.style) return;
    const activePanel = !basketPanelEl.classList.contains('hidden')
      ? basketPanelEl
      : !finishBarEl.classList.contains('hidden')
      ? finishBarEl
      : null;
    const panelH = activePanel && activePanel.offsetHeight ? activePanel.offsetHeight : 156;
    guideRoot.style.setProperty?.('--tree-dialogue-bottom', `${panelH + 22}px`);
  }
  guideRoot?.classList.add('tree-guide-dialogue');
  function bearGuide(text) {
    guideRoot?.classList.add('tree-guide-dialogue');
    syncBearBubbleOffset();
    dialogue.toast(text, { speaker: '小白熊', voice: 'shiba', holdMs: 3600 });
  }
  function hasPendingBearSecret() {
    if (!treeLit) return false;
    const unlocked = store.getState().unlockedOrnaments || [];
    return !unlocked.includes('scarf_ball') || !unlocked.includes('golden_egg');
  }

  function explainNextStep() {
    if (treeLit) {
      const unlocked = store.getState().unlockedOrnaments || [];
      if (store.getState().finaleVideoWatched && !unlocked.includes('golden_egg')) {
        bearGuide('小快乐都亮起来啦！对了，来打工的小章鱼临走前塞给我一颗亮晶晶的礼物，拍拍我领走吧～');
      } else if (!unlocked.includes('scarf_ball')) {
        bearGuide('小快乐都亮起来啦！点树上的纪念挂件可重温祝福，拍拍我还有私藏小礼物哦～');
      } else {
        bearGuide('小快乐都亮起来啦！点树上的纪念挂件，就能重温收到的祝福。');
      }
    } else if (placements.length >= 5) {
      fifthPromptShown = true;
      bearGuide('挂好啦！长按树顶的小星星，或者下面的点亮按钮，等光圈转满就亮起来啦！');
    } else {
      bearGuide(`来陪我装饰圣诞树吧！先选筐里的小挂件，再点树枝或拖上去都可以，还差 ${5 - placements.length} 个哦～`);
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
  let activeDragPointerId = null;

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
    const topY = height * 0.215;
    const bottomY = height * 0.575;
    const treeH = bottomY - topY;
    const halfBaseW = Math.min(width * 0.34, treeH * 0.45);
    return { cx, topY, bottomY, treeH, halfBaseW };
  }

  function isInsideTree(px, py) {
    const { cx, topY, bottomY, treeH, halfBaseW } = getTreeGeo();
    if (py < topY + treeH * 0.04 || py > bottomY + 14) return false;
    const t = Math.max(0, Math.min(1, (py - topY) / treeH));
    const maxHalfW = halfBaseW * (0.18 + t * 0.92) + 10;
    return Math.abs(px - cx) <= maxHalfW;
  }

  const ORNAMENT_REACTIONS = {
    bell: '叮铃铃～清脆的小铃铛一响，冬夜一下子就暖起来啦！',
    guitar: '迷你小吉他挂好咯，松风一吹好像都在轻轻弹琴呢♪',
    ginger: '嘘……小姜饼挂这么香，我保证忍住不偷偷咬一口！',
    coffee: '把热美式挂在松枝上？哈哈，今晚圣诞树肯定精神百倍～',
    sock: '红彤彤的毛线袜挂好啦，今晚一定会装满好心情吧～',
    star: '小星星藏在翠绿松针里一闪一闪的，真好看呀！',
    scarf_ball: '软乎乎的围巾雪球挂上去啦，看着就暖洋洋的～',
    golden_egg: '哇——金鲑鱼卵在松枝上亮晶晶的，像一颗琥珀小太阳！',
  };

  function pickBearPlacementComment(ornament) {
    const count = placements.length;
    if (!treeLit) {
      if (count === 1) {
        return '哇，第一件挂上去立马有圣诞味啦！（再随手挂 4 件就能点亮整棵树咯，还差 4 个～）';
      }
      if (count === 3) {
        const avgNx = placements.reduce((sum, p) => sum + p.nx, 0) / count;
        if (Math.abs(avgNx - 0.5) > 0.09) {
          return '噗，全都挂在一边，小松树都快害羞地歪过去啦！（放心，我帮你扶着～）';
        }
      }
      const line = ORNAMENT_REACTIONS[ornament.id] || '歪歪扭扭也超可爱，很有你的独家风格嘛！';
      if (count === 4) {
        return `${line.replace(/[！～♪]$/, '')}～再添最后 1 件就能点亮树顶星咯！`;
      }
      return line;
    }
    if (ornament.id === 'golden_egg' || ornament.id === 'scarf_ball') {
      return ORNAMENT_REACTIONS[ornament.id];
    }
    return '';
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

    if (!treeLit && placements.length >= 5 && !fifthPromptShown) {
      explainNextStep();
    } else {
      const comment = pickBearPlacementComment(ornament);
      if (comment) bearGuide(comment);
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
    const unlocked = store.getState().unlockedOrnaments || [];
    const basket = [...BASKET_ORNAMENTS];
    if (unlocked.includes('scarf_ball')) basket.push(SECRET_ORNAMENT);
    if (unlocked.includes('golden_egg')) basket.push(GOLDEN_EGG_ORNAMENT);
    basketGridEl.classList.toggle('expanded', basket.length > 6);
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
        if (e.isPrimary === false) return;
        e.preventDefault();
        audio.unlock();
        audio.playTap();
        const id = btn.getAttribute('data-ornament-id');
        const found = basket.find((o) => o.id === id) || BASKET_ORNAMENTS[0];
        selectedOrnament = found;
        draggingOrnament = found;
        activeDragPointerId = e.pointerId;
        dragPos = clientToCanvas(e.clientX, e.clientY);
        renderBasket();
      });
    });

    const total = placements.length;
    undoBtnEl.classList.toggle('hidden', total === 0);
    editNavEl?.classList.toggle('hidden', !treeLit);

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
    syncBearBubbleOffset();
  }

  function openSouvenirModal(souvenir) {
    audio.playTap();
    if (souvenir.isFormalCard) {
      const appleArt = typeof PEACE_APPLE_SHOWCASE_SVG === 'string' ? PEACE_APPLE_SHOWCASE_SVG : '<div class="souvenir-big-emoji">🍎</div>';
      memoryCardEl.innerHTML = `
        <div class="formal-card-paper">
          <div class="formal-card-seal">✦ 2026 CHRISTMAS EVE GIFT ✦</div>
          ${appleArt}
          <div class="apple-gift-pill">🍎 冬夜平安果 · 愿你岁岁平安</div>
          <h3 class="formal-card-heading">2026 Merry Christmas.</h3>
          <p class="formal-card-body">
            这一年辛苦啦。忙里偷闲的圣诞夜，送你一颗藏在雪夜礼盒里的平安果，希望你手里有热饮、耳机里有喜欢的歌。<br /><br />
            祝你平平安安，接下来的日子轻松自在，想去的地方都能顺利出发，一路都是好天气。
          </p>
          <button class="btn-clay btn-clay-red btn-sm" id="btn-close-memory" type="button">收好平安果礼盒</button>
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
    // 点亮演出时挂件筐已收起，恢复底部标准动森对话框，避免顶部气泡遮挡发光树顶星
    guideRoot?.classList.remove('tree-guide-dialogue');
    await dialogue.say(
      [
        '挂得很有自己的风格嘛！（歪歪扭扭也超可爱）',
        '圣诞快乐！今年的小快乐和好心情，都先帮你挂在树上存起来啦～',
      ],
      { speaker: '小白熊', voice: 'shiba', speed: 40 }
    );
    if (destroyed) return;
    guideRoot?.classList.add('tree-guide-dialogue');
    finishBarEl.classList.remove('hidden');
  }

  function update(dt) {
    time += dt;
    bearWiggle = Math.max(0, bearWiggle - dt * 2.2);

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

    if (kind === 'golden_egg') {
      // 半透明琥珀金鲑鱼卵吊球 + 内部亮橙红鱼卵核 + 顶部柔和白高光与金挂扣
      if (treeLit) {
        const eggHalo = ctx.createRadialGradient(0, 1, 2, 0, 1, 17);
        eggHalo.addColorStop(0, 'rgba(255, 196, 61, 0.55)');
        eggHalo.addColorStop(1, 'rgba(255, 196, 61, 0)');
        ctx.fillStyle = eggHalo;
        ctx.beginPath();
        ctx.arc(0, 1, 17, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#e5c16c';
      ctx.beginPath();
      ctx.roundRect(-3.2, -11, 6.4, 3.2, 1.4);
      ctx.fill();

      const amber = ctx.createRadialGradient(-3, -2.5, 1.5, 0, 1.5, 11);
      amber.addColorStop(0, 'rgba(255, 245, 184, 0.96)');
      amber.addColorStop(0.55, 'rgba(247, 168, 36, 0.92)');
      amber.addColorStop(1, 'rgba(198, 98, 12, 0.94)');
      ctx.fillStyle = amber;
      ctx.beginPath();
      ctx.arc(0, 1.5, 10.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 236, 168, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // 内部亮橙红鱼卵核
      ctx.fillStyle = '#ff5436';
      ctx.beginPath();
      ctx.arc(1.1, 2.4, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c92a1d';
      ctx.beginPath();
      ctx.arc(1.6, 2.8, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // 顶部柔和白高光
      ctx.fillStyle = 'rgba(255, 255, 255, 0.84)';
      ctx.beginPath();
      ctx.ellipse(-3.6, -3.2, 3.6, 2.1, -0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-5.6, 0.6, 1.1, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'scarf_ball') {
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
    const bob = Math.sin(time * 2.6) * 1.4 - Math.sin(bearWiggle * Math.PI) * 7;
    const wave = Math.sin(time * 4.2) * 3.5;
    const tilt = Math.sin(bearWiggle * Math.PI * 4) * bearWiggle * 0.16;
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.rotate(tilt);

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

    // 树点亮后小白熊藏着私房礼物（围巾雪球 / 金鲑鱼卵）时的灵动小提示气泡
    if (hasPendingBearSecret()) {
      const unlocked = store.getState().unlockedOrnaments || [];
      const showGolden = unlocked.includes('scarf_ball') || Boolean(store.getState().finaleVideoWatched);
      const floatY = -43 + Math.sin(time * 4.2) * 3;
      const pulse = 0.75 + 0.25 * Math.sin(time * 5);
      const glow = ctx.createRadialGradient(0, floatY, 2, 0, floatY, 17);
      glow.addColorStop(0, `rgba(255, 204, 88, ${(0.72 * pulse).toFixed(2)})`);
      glow.addColorStop(1, 'rgba(255, 204, 88, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, floatY, 17, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fff9eb';
      ctx.strokeStyle = '#e5a93b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, floatY, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (showGolden) {
        const miniAmber = ctx.createRadialGradient(-2, floatY - 2, 1, 0, floatY, 6);
        miniAmber.addColorStop(0, '#fff2ad');
        miniAmber.addColorStop(0.65, '#f59e0b');
        miniAmber.addColorStop(1, '#c25e00');
        ctx.fillStyle = miniAmber;
        ctx.beginPath();
        ctx.arc(0, floatY, 5.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff5436';
        ctx.beginPath();
        ctx.arc(0.7, floatY + 0.6, 2.3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#d9534f';
        ctx.font = '800 11px system-ui';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✦', 0, floatY + 0.5);
      }
    }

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
    const bearY = geo.bottomY + 20;
    if (Math.abs(px - bearX) < 36 && Math.abs(py - bearY) < 44) {
      clearTimeout(guideTimer);
      bearWiggle = 1;
      if (!treeLit) {
        audio.playTap();
        explainNextStep();
        return;
      }

      const unlocked = store.getState().unlockedOrnaments || [];
      const hasScarf = unlocked.includes('scarf_ball');
      const hasGolden = unlocked.includes('golden_egg');
      const videoWatched = Boolean(store.getState().finaleVideoWatched);
      bearPokeCount += 1;

      // 第 1 阶段：还没领过围巾雪球（除非已看完结局短片且领过围巾，否则先送围巾雪球）
      if (!hasScarf && !videoWatched) {
        discoverEgg('bear');
        selectedOrnament = SECRET_ORNAMENT;
        finishBarEl.classList.add('hidden');
        basketPanelEl.classList.remove('hidden');
        renderBasket();
        spawnSparkles(bearX - 15, bearY, 10, '#ffe0a1');
        audio.playOrnamentHang();
        bearGuide('嘘，这是我私藏的围巾雪球，送给你挂树上啦！（小口袋里可没藏别的东西咯……大概吧？）');
        return;
      }

      // 第 2 阶段：领完围巾雪球后继续戳小熊 —— 先害羞捂口袋，再戳就受不了掏出“金鲑鱼卵”！（看完短片回来一拍即送）
      if (!hasGolden) {
        if (!videoWatched && bearPokeCount <= 2) {
          selectedOrnament = SECRET_ORNAMENT;
          finishBarEl.classList.add('hidden');
          basketPanelEl.classList.remove('hidden');
          renderBasket();
          audio.playTap();
          spawnSparkles(bearX - 10, bearY - 10, 6, '#ffd166');
          bearGuide('哎呀好痒！别一直戳我嘛……小口袋真的快捂不住啦！');
          return;
        }
        discoverEgg('bear');
        if (typeof store.unlockGoldenEgg === 'function') store.unlockGoldenEgg();
        selectedOrnament = GOLDEN_EGG_ORNAMENT;
        finishBarEl.classList.add('hidden');
        basketPanelEl.classList.remove('hidden');
        renderBasket();
        spawnSparkles(bearX - 15, bearY - 8, 14, '#ffb703');
        spawnSparkles(bearX - 10, bearY - 4, 6, '#ff6b35');
        audio.playOrnamentHang();
        bearGuide('好啦好啦受不了你啦！嘘——这是来打工的小章鱼偷偷塞给我的「金鲑鱼卵」，记得帮我保密哦——');
        return;
      }

      // 第 3 阶段：两份隐藏礼物都已收入筐中
      selectedOrnament = selectedOrnament?.id === 'golden_egg' ? SECRET_ORNAMENT : GOLDEN_EGG_ORNAMENT;
      finishBarEl.classList.add('hidden');
      basketPanelEl.classList.remove('hidden');
      renderBasket();
      audio.playTap();
      spawnSparkles(bearX - 12, bearY - 6, 8, '#ffe0a1');
      bearGuide('呼呼，口袋真的一滴都不剩啦！金鲑鱼卵和围巾雪球都在筐里，挑喜欢的位置挂吧～');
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

    // 3. 若圣诞树已点亮且挂件筐处于收起状态，轻点已挂好的小挂件会叮铃发光，不会误挂重复挂件
    const isBasketOpen = !basketPanelEl.classList.contains('hidden');
    if (treeLit && !isBasketOpen) {
      for (let i = placements.length - 1; i >= 0; i--) {
        const p = placements[i];
        if (Math.hypot(px - p.nx * width, py - p.ny * height) <= 20) {
          audio.playOrnamentHang();
          spawnSparkles(p.nx * width, p.ny * height, 8, '#ffe599');
          return;
        }
      }
      return;
    }

    // 4. 装饰态下在绿色树枝范围内挂上挂件
    if (selectedOrnament && isInsideTree(px, py)) {
      placeOrnamentAt(selectedOrnament, px, py);
    } else if (py < height * 0.66) {
      bearGuide('挂在绿色的松树枝上就好啦～');
    }
  });

  const onGlobalMove = (e) => {
    if (!draggingOrnament) return;
    if (activeDragPointerId !== null && e.pointerId !== undefined && e.pointerId !== activeDragPointerId) return;
    dragPos = clientToCanvas(e.clientX, e.clientY);
  };

  const onGlobalUp = (e) => {
    isHoldingStar = false;
    if (!draggingOrnament) return;
    if (activeDragPointerId !== null && e.pointerId !== undefined && e.pointerId !== activeDragPointerId) return;
    activeDragPointerId = null;
    if (e?.type === 'pointercancel') {
      draggingOrnament = null;
      dragPos = null;
      return;
    }
    const dropPt = clientToCanvas(e.clientX, e.clientY);
    const item = draggingOrnament;
    draggingOrnament = null;
    dragPos = null;

    if (isInsideTree(dropPt.x, dropPt.y)) {
      placeOrnamentAt(item, dropPt.x, dropPt.y);
    }
  };

  const onWindowBlur = () => {
    isHoldingStar = false;
    draggingOrnament = null;
    dragPos = null;
    activeDragPointerId = null;
  };

  window.addEventListener('pointermove', onGlobalMove);
  window.addEventListener('pointerup', onGlobalUp);
  window.addEventListener('pointercancel', onGlobalUp);
  window.addEventListener('blur', onWindowBlur);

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
    syncBearBubbleOffset();
    bearGuide('当然可以继续挂！选个喜欢的装饰吧，挂歪一点也很可爱。');
  });

  container.querySelector('#tree-edit-done')?.addEventListener('click', () => {
    audio.unlock();
    audio.playTap();
    basketPanelEl.classList.add('hidden');
    finishBarEl.classList.remove('hidden');
    syncBearBubbleOffset();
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
  syncBearBubbleOffset();
  const guideTimer = setTimeout(() => { if (!destroyed) explainNextStep(); }, 650);
  rafId = requestAnimationFrame(loop);

  return () => {
    destroyed = true;
    clearTimeout(guideTimer);
    guideRoot?.classList.remove('tree-guide-dialogue');
    guideRoot?.style?.removeProperty?.('--tree-dialogue-bottom');
    dialogue.clear();
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('pointermove', onGlobalMove);
    window.removeEventListener('pointerup', onGlobalUp);
    window.removeEventListener('pointercancel', onGlobalUp);
    window.removeEventListener('blur', onWindowBlur);
    container.innerHTML = '';
  };
}
