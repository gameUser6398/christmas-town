/**
 * 3 号剧场：《往圣诞树上“乱挂一通” · 收藏展示树》
 * - 暖冬客厅/雪地角落毛茸茸小松树 + 编织挂件筐 + 帮忙递挂件的小企鹅
 * - 点筐里挂件再点树枝自由挂上（歪歪扭扭也超可爱），每挂一个响起清脆“叮铃”
 * - 挂满 5 个后长按树顶星星点亮整棵树与暖灯串
 * - 记忆展示树联动：自动展示已完成剧场解锁的纪念挂件与火漆正式贺卡，点击随时重温祝福
 */

import { audio } from '../core/audio.js';
import { dialogue } from '../core/dialogue.js';
import { store, THEATER_META } from '../core/storage.js';

const BASKET_ORNAMENTS = [
  { id: 'bell', emoji: '🔔', name: '金铃铛', color: '#ffd166' },
  { id: 'guitar', emoji: '🎸', name: '迷你吉他', color: '#ff8fab' },
  { id: 'kitty', emoji: '🐱', name: '小猫挂饰', color: '#ffe5b4' },
  { id: 'coffee', emoji: '☕', name: '热美式', color: '#d4a373' },
  { id: 'sock', emoji: '🧦', name: '毛线袜', color: '#e76f51' },
  { id: 'star', emoji: '⭐', name: '小星星', color: '#fff3b0' },
];

const SOUVENIR_HOOKS = [
  {
    ornamentId: 'drumstick',
    emoji: '🥁',
    title: '小鼓槌纪念挂件',
    source: '来自 1 号剧场 · 圣诞小鼓手',
    blessing: '圣诞快乐！祝你耳机里总播着喜欢的歌，下次去想去的城市，一路都是好天气～',
    nx: 0.39,
    ny: 0.43,
  },
  {
    ornamentId: 'sleepy_cat',
    emoji: '🐱',
    title: '睡着的小猫挂件',
    source: '来自 2 号剧场 · 12.25 MHz 调频',
    blessing: '圣诞快乐，今晚不用再赶路啦，祝你做个暖呼呼的好梦…… z Z z',
    nx: 0.61,
    ny: 0.46,
  },
  {
    ornamentId: 'plane',
    emoji: '✈️',
    title: '柴犬小飞机挂件',
    source: '来自雪夜圣诞小镇 · 加班派送',
    blessing: 'Merry Christmas! 今晚加班派送圆满完成～祝你下一趟旅程一路晴天，永远顺风～',
    nx: 0.37,
    ny: 0.56,
  },
  {
    ornamentId: 'wax_card',
    emoji: '💌',
    title: '火漆正式圣诞贺卡',
    source: '来自 5 号剧场 · 起雾的圣诞窗',
    isFormalCard: true,
    nx: 0.62,
    ny: 0.58,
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
      <div class="theater-title-ribbon">✦ 记忆收藏展示圣诞树 ✦</div>

      <div class="tree-status-pill" id="tree-status-pill">
        已挂上 <strong id="tree-count-num">0</strong> / 5 个挂件 · 先选下方挂件再轻点树枝
      </div>

      <!-- 编织挂件筐 -->
      <div class="tree-basket-panel" id="tree-basket-panel">
        <div class="basket-header">
          <span class="basket-title">🧺 编织挂件筐</span>
          <span class="basket-sub" id="basket-sub">点击树上发光纪念挂件可重温祝福</span>
        </div>
        <div class="basket-grid" id="basket-grid"></div>
        <button class="btn-clay btn-clay-gold tree-light-btn hidden" id="btn-hold-star" type="button">
          ✨ 长按这里（或树顶星星）点亮整棵树
        </button>
      </div>

      <!-- 纪念挂件 / 贺卡重温弹窗 -->
      <div class="memory-modal hidden" id="tree-memory-modal" role="dialog" aria-modal="true">
        <div class="memory-card" id="tree-memory-card"></div>
      </div>

      <!-- 点亮后的温柔行动条 -->
      <div class="theater-finish-bar hidden" id="tree-finish-bar">
        <div class="finish-reward">✨ 圣诞树已点亮 · 随时可继续挂饰或点击纪念品重温</div>
        <div class="finish-actions">
          <button class="btn-clay btn-clay-cream" id="tree-btn-keep" type="button">继续装饰</button>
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
  const countNumEl = container.querySelector('#tree-count-num');
  const basketPanelEl = container.querySelector('#tree-basket-panel');
  const basketGridEl = container.querySelector('#basket-grid');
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
  let holdProgress = 0; // 0..1

  const sparkles = [];
  const snow = Array.from({ length: 36 }, () => ({
    x: Math.random() * 430,
    y: Math.random() * 860,
    r: 1.2 + Math.random() * 2,
    vy: 14 + Math.random() * 20,
    phase: Math.random() * Math.PI * 2,
  }));

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    width = rect.width;
    height = rect.height;
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }

  function getTreeGeometry() {
    const cx = width * 0.5;
    const topY = height * 0.21;
    const bottomY = height * 0.65;
    const halfBaseW = Math.min(width * 0.36, 138);
    return { cx, topY, bottomY, halfBaseW };
  }

  function isInsideTree(px, py) {
    const { cx, topY, bottomY, halfBaseW } = getTreeGeometry();
    if (py < topY + 14 || py > bottomY + 12) return false;
    const t = (py - topY) / (bottomY - topY);
    const maxHalfW = halfBaseW * (0.18 + t * 0.88);
    return Math.abs(px - cx) <= maxHalfW;
  }

  function isNearStarTopper(px, py) {
    const { cx, topY } = getTreeGeometry();
    return Math.hypot(px - cx, py - (topY - 8)) <= 42;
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
      const sp = 32 + Math.random() * 76;
      sparkles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 18,
        life: 0.7 + Math.random() * 0.4,
        size: 2.4 + Math.random() * 3.2,
        color,
      });
    }
  }

  function renderBasket() {
    basketGridEl.innerHTML = BASKET_ORNAMENTS.map((item) => {
      const active = selectedOrnament && selectedOrnament.id === item.id;
      return `
        <button class="basket-item ${active ? 'selected' : ''}" data-ornament-id="${item.id}" type="button">
          <span class="basket-emoji">${item.emoji}</span>
          <span class="basket-label">${item.name}</span>
        </button>
      `;
    }).join('');

    basketGridEl.querySelectorAll('.basket-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.unlock();
        audio.playTap();
        const id = btn.getAttribute('data-ornament-id');
        selectedOrnament = BASKET_ORNAMENTS.find((o) => o.id === id) || BASKET_ORNAMENTS[0];
        renderBasket();
      });
    });

    const total = placements.length;
    countNumEl.textContent = String(total);

    if (treeLit) {
      statusPillEl.innerHTML = '✨ 圣诞树已点亮！点击树上纪念挂件可重温祝福，也可继续挂饰';
      holdStarBtnEl.classList.add('hidden');
    } else if (total >= 5) {
      statusPillEl.innerHTML = '🌟 挂满 5 个啦！<strong>长按树顶星星</strong>或下方按钮点亮整棵树';
      holdStarBtnEl.classList.remove('hidden');
    } else {
      statusPillEl.innerHTML = `已挂上 <strong>${total}</strong> / 5 个挂件 · 选中挂件后轻点树枝随意挂`;
      holdStarBtnEl.classList.add('hidden');
    }
  }

  function openSouvenirModal(souvenir) {
    audio.playTap();
    if (souvenir.isFormalCard) {
      memoryCardEl.innerHTML = `
        <div class="formal-card-paper">
          <div class="formal-card-seal">✦ 2026 WINTER ✦</div>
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
          <button class="btn-clay btn-clay-cream btn-sm" id="btn-close-memory" type="button">挂回树上</button>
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

    const { cx, topY } = getTreeGeometry();
    audio.playTreeLightUp();
    spawnSparkles(cx, topY - 6, 28, '#ffe599');
    spawnSparkles(cx, topY + 120, 22, '#ffd166');

    const firstTime = store.markCompleted('tree');
    onComplete?.('tree', firstTime);
    renderBasket();

    basketPanelEl.classList.add('hidden');
    await dialogue.say(
      [
        '挂得很有自己的风格嘛！（歪歪扭扭也超可爱）',
        '圣诞快乐！今年的小快乐和好心情，都先帮你挂在树上存起来啦～',
      ],
      { speaker: '小企鹅', voice: 'penguin', speed: 40 }
    );
    if (destroyed) return;
    finishBarEl.classList.remove('hidden');
  }

  function update(dt) {
    time += dt;

    if (isHoldingStar && !treeLit) {
      holdProgress = Math.min(1, holdProgress + dt * 1.25);
      if (holdProgress >= 1) {
        triggerTreeLightUp();
      }
    } else if (!treeLit && holdProgress > 0) {
      holdProgress = Math.max(0, holdProgress - dt * 2.4);
    }

    for (const s of snow) {
      s.y += s.vy * dt;
      s.x += Math.sin(time * 0.8 + s.phase) * 9 * dt;
      if (s.y > height + 8) {
        s.y = -8;
        s.x = Math.random() * width;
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

  function render() {
    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. 典雅暖冬客厅/雪地角落背景
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#132038');
    bg.addColorStop(0.58, '#1e304d');
    bg.addColorStop(1, '#2c2531');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const { cx, topY, bottomY, halfBaseW } = getTreeGeometry();

    // 点亮后的温暖圣诞树光晕
    const haloRadius = treeLit ? 230 : 120;
    const halo = ctx.createRadialGradient(cx, (topY + bottomY) * 0.5, 16, cx, (topY + bottomY) * 0.5, haloRadius);
    halo.addColorStop(0, treeLit ? 'rgba(255, 222, 134, 0.36)' : 'rgba(255, 214, 128, 0.10)');
    halo.addColorStop(1, 'rgba(255, 214, 128, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, (topY + bottomY) * 0.5, haloRadius, 0, Math.PI * 2);
    ctx.fill();

    // 雪地/木地板底座
    ctx.fillStyle = '#e7edf4';
    ctx.beginPath();
    ctx.ellipse(cx, bottomY + 34, width * 0.58, 44, 0, 0, Math.PI * 2);
    ctx.fill();

    // 树干与底座阴影
    ctx.fillStyle = 'rgba(22, 34, 56, 0.2)';
    ctx.beginPath();
    ctx.ellipse(cx, bottomY + 26, halfBaseW * 0.78, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7c5132';
    ctx.beginPath();
    ctx.roundRect(cx - 18, bottomY - 4, 36, 34, 6);
    ctx.fill();

    // 2. 四层毛茸茸小松树
    const layers = [
      { y: bottomY, w: halfBaseW, h: 112 },
      { y: bottomY - 68, w: halfBaseW * 0.84, h: 102 },
      { y: bottomY - 134, w: halfBaseW * 0.66, h: 92 },
      { y: bottomY - 194, w: halfBaseW * 0.46, h: 80 },
    ];
    for (const l of layers) {
      const grad = ctx.createLinearGradient(cx, l.y - l.h, cx, l.y + 8);
      grad.addColorStop(0, '#36684f');
      grad.addColorStop(1, '#224735');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx, l.y - l.h);
      ctx.quadraticCurveTo(cx + l.w * 0.9, l.y - 18, cx + l.w, l.y);
      ctx.quadraticCurveTo(cx, l.y + 18, cx - l.w, l.y);
      ctx.quadraticCurveTo(cx - l.w * 0.9, l.y - 18, cx, l.y - l.h);
      ctx.fill();

      // 树梢轻雪装饰
      ctx.fillStyle = 'rgba(248, 245, 240, 0.82)';
      ctx.beginPath();
      ctx.moveTo(cx, l.y - l.h);
      ctx.quadraticCurveTo(cx + l.w * 0.34, l.y - l.h * 0.65, cx + l.w * 0.26, l.y - l.h * 0.58);
      ctx.quadraticCurveTo(cx, l.y - l.h * 0.48, cx - l.w * 0.26, l.y - l.h * 0.58);
      ctx.quadraticCurveTo(cx - l.w * 0.34, l.y - l.h * 0.65, cx, l.y - l.h);
      ctx.fill();
    }

    // 3. 绕树暖黄灯串（点亮后闪烁发光）
    const garlands = [
      { y1: topY + 62, y2: topY + 86, w: halfBaseW * 0.42 },
      { y1: topY + 132, y2: topY + 162, w: halfBaseW * 0.64 },
      { y1: topY + 206, y2: topY + 238, w: halfBaseW * 0.84 },
    ];
    garlands.forEach((g, gi) => {
      ctx.strokeStyle = treeLit ? 'rgba(255, 224, 138, 0.7)' : 'rgba(200, 210, 222, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - g.w, g.y1);
      ctx.quadraticCurveTo(cx, g.y2 + 16, cx + g.w, g.y1);
      ctx.stroke();

      const count = 6 + gi * 2;
      for (let i = 1; i < count; i++) {
        const t = i / count;
        const inv = 1 - t;
        const bx = inv * inv * (cx - g.w) + 2 * inv * t * cx + t * t * (cx + g.w);
        const by = inv * inv * g.y1 + 2 * inv * t * (g.y2 + 16) + t * t * g.y1;
        const tw = 0.6 + 0.4 * Math.sin(time * 4.2 + i * 1.1 + gi);
        if (treeLit) {
          const glow = ctx.createRadialGradient(bx, by, 1, bx, by, 12);
          glow.addColorStop(0, `rgba(255, 226, 138, ${(0.85 * tw).toFixed(2)})`);
          glow.addColorStop(1, 'rgba(255, 226, 138, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(bx, by, 12, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = treeLit ? '#ffe699' : 'rgba(180, 194, 212, 0.45)';
        ctx.beginPath();
        ctx.arc(bx, by, treeLit ? 3.5 : 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // 4. 树顶大星星（含长按蓄力光环）
    const starY = topY - 8;
    const canLight = placements.length >= 5 && !treeLit;
    if (canLight || holdProgress > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 226, 138, 0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, starY, 26 + Math.sin(time * 4) * 2.5, 0, Math.PI * 2);
      ctx.stroke();

      if (holdProgress > 0) {
        ctx.strokeStyle = '#ffe680';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(cx, starY, 28, -Math.PI / 2, -Math.PI / 2 + holdProgress * Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    drawStar(cx, starY, treeLit ? 20 : 16, treeLit ? '#ffe88a' : '#d6b76c', '#ffffff');

    // 5. 树旁帮忙递挂件的小企鹅
    drawHelperPenguin(cx - halfBaseW - 10, bottomY + 14);

    // 6. 玩家亲手挂上的怪趣挂件
    for (const p of placements) {
      const px = p.nx * width;
      const py = p.ny * height;
      const swing = Math.sin(time * 2.6 + p.phase) * 0.1;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(swing + (p.tilt || 0));
      ctx.strokeStyle = '#e8cfa6';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(0, -4);
      ctx.stroke();
      ctx.font = '24px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.emoji, 0, 4);
      ctx.restore();
    }

    // 7. 已解锁的剧场纪念挂件与火漆贺卡（带暖金可点击光环）
    const souvenirs = getUnlockedSouvenirs();
    for (const s of souvenirs) {
      const sx = s.nx * width;
      const sy = s.ny * height;
      const pulse = 1 + Math.sin(time * 3.2 + sx) * 0.08;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(pulse, pulse);

      const g = ctx.createRadialGradient(0, 0, 3, 0, 0, 22);
      g.addColorStop(0, 'rgba(255, 226, 138, 0.72)');
      g.addColorStop(1, 'rgba(255, 226, 138, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fff9eb';
      ctx.strokeStyle = '#e0b04b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = '18px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(s.emoji, 0, 1);
      ctx.restore();
    }

    // 8. 星光与轻雪
    for (const p of sparkles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (const f of snow) {
      ctx.fillStyle = 'rgba(248, 245, 240, 0.55)';
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawHelperPenguin(x, y) {
    ctx.save();
    ctx.translate(Math.max(36, x), y);
    ctx.fillStyle = '#2b3c57';
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8f5f0';
    ctx.beginPath();
    ctx.ellipse(0, 3, 12, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d94f4f';
    ctx.beginPath();
    ctx.arc(0, -16, 12, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#fffdf7';
    ctx.beginPath();
    ctx.arc(0, -29, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f4a261';
    ctx.beginPath();
    ctx.moveTo(-3, -6);
    ctx.lineTo(3, -6);
    ctx.lineTo(0, -2);
    ctx.closePath();
    ctx.fill();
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
    ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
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

  // 画布交互：点击纪念挂件重温 / 长按树顶星 / 自由挂挂件
  canvas.addEventListener('pointerdown', (e) => {
    audio.unlock();
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    // 1. 优先检测是否点了已解锁的纪念挂件或火漆贺卡
    const souvenirs = getUnlockedSouvenirs();
    for (const s of souvenirs) {
      if (Math.hypot(px - s.nx * width, py - s.ny * height) <= 24) {
        openSouvenirModal(s);
        return;
      }
    }

    // 2. 检测是否长按树顶星星
    if (placements.length >= 5 && !treeLit && isNearStarTopper(px, py)) {
      isHoldingStar = true;
      return;
    }

    // 3. 在树枝范围内挂上选中的挂件（允许歪歪扭扭、自由摆放）
    if (selectedOrnament && isInsideTree(px, py)) {
      const item = {
        id: `${selectedOrnament.id}_${Date.now()}`,
        emoji: selectedOrnament.emoji,
        nx: px / width,
        ny: py / height,
        tilt: (Math.random() - 0.5) * 0.34,
        phase: Math.random() * Math.PI * 2,
      };
      placements.push(item);
      if (placements.length > 24) placements.shift();
      store.saveTreePlacements(placements);
      audio.playOrnamentHang();
      spawnSparkles(px, py, 10, selectedOrnament.color);
      renderBasket();
    }
  });

  const stopHold = () => {
    isHoldingStar = false;
  };
  window.addEventListener('pointerup', stopHold);
  window.addEventListener('pointercancel', stopHold);

  // 下方长按按钮（方便单手操作）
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

  const onResize = () => resize();
  window.addEventListener('resize', onResize);

  resize();
  renderBasket();
  rafId = requestAnimationFrame(loop);

  return () => {
    destroyed = true;
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('pointerup', stopHold);
    window.removeEventListener('pointercancel', stopHold);
    container.innerHTML = '';
  };
}
