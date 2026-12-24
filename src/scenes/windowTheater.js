/**
 * 5 号剧场（压轴）：《起雾的圣诞窗 · 窗外风景与平安果礼盒》
 * - 阶段 1：结满冬夜白雾与霜花的木框窗，手指擦拭化开雾气（擦到 50% 窗外偷看的小章鱼潜墨躲起）
 * - 阶段 2：擦开后播放 ./assets/video/window_scene.mp4（playsinline），未放视频时无缝走雪夜小鹿动态画布兜底
 * - 阶段 3：小鹿在窗台放下一只系着绸缎丝带的精美礼盒，向右轻轻拉开丝带，打开露出红彤彤的平安果与圣诞祝福卡
 */

import { audio, MEDIA_ASSETS } from '../core/audio.js';
import { store, THEATER_META } from '../core/storage.js';

export const PEACE_APPLE_SHOWCASE_SVG = `
  <div class="apple-gift-showcase" aria-hidden="true">
    <svg class="apple-gift-svg" viewBox="0 0 160 126">
      <defs>
        <radialGradient id="appleHaloGrad" cx="50%" cy="46%" r="50%">
          <stop offset="0%" stop-color="#ffe29a" stop-opacity="0.72" />
          <stop offset="100%" stop-color="#ffe29a" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="appleBodyGrad" cx="36%" cy="30%" r="68%">
          <stop offset="0%" stop-color="#ff9e96" />
          <stop offset="38%" stop-color="#e8484a" />
          <stop offset="82%" stop-color="#b9252b" />
          <stop offset="100%" stop-color="#8c191f" />
        </radialGradient>
        <linearGradient id="boxNestGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#2f5e46" />
          <stop offset="100%" stop-color="#1d3d2d" />
        </linearGradient>
      </defs>

      <!-- 暖金柔光晕 -->
      <circle cx="80" cy="56" r="56" fill="url(#appleHaloGrad)" />

      <!-- 敞开的墨绿金边丝绒礼盒底座与褶皱衬纸 -->
      <ellipse cx="80" cy="108" rx="54" ry="10" fill="rgba(42, 26, 14, 0.18)" />
      <path d="M 28 84 L 132 84 L 124 108 Q 80 115 36 108 Z" fill="url(#boxNestGrad)" stroke="#e5c274" stroke-width="2.5" />
      <!-- 礼盒内衬奶油丝绒软垫 -->
      <path d="M 32 84 Q 48 73 64 81 Q 80 71 96 81 Q 112 73 128 84 Q 80 94 32 84 Z" fill="#fff7e8" stroke="#ead3a8" stroke-width="1.5" />
      <!-- 盒口垂落的解开丝带尾 -->
      <path d="M 46 88 Q 34 99 24 105 L 32 110 Q 43 102 54 90 Z" fill="#d94b4f" />
      <path d="M 114 88 Q 126 99 136 105 L 128 110 Q 117 102 106 90 Z" fill="#d94b4f" />

      <!-- 红润饱满的平安果本体（微凹果窝心形圆润轮廓） -->
      <path
        d="M 80 34
           C 66 26, 44 35, 45 57
           C 46 77, 62 88, 76 86
           C 79 85.5, 81 85.5, 84 86
           C 98 88, 114 77, 115 57
           C 116 35, 94 26, 80 34 Z"
        fill="url(#appleBodyGrad)"
      />

      <!-- 果窝浅阴影 -->
      <path d="M 71 34 Q 80 40 89 34" fill="none" stroke="rgba(110, 18, 22, 0.45)" stroke-width="2.2" stroke-linecap="round" />

      <!-- 温润果皮窗光高光 -->
      <ellipse cx="61" cy="48" rx="9.5" ry="15" transform="rotate(-22 61 48)" fill="rgba(255, 255, 255, 0.44)" />
      <circle cx="55" cy="63" r="3.2" fill="rgba(255, 255, 255, 0.36)" />

      <!-- 木质果蒂 -->
      <path d="M 80 36 Q 81 23 86 17" fill="none" stroke="#6e472b" stroke-width="3.4" stroke-linecap="round" />

      <!-- 翠绿小果叶 + 金丝叶脉 -->
      <path d="M 82 25 Q 99 15 106 27 Q 95 35 82 25 Z" fill="#46895c" stroke="#2c5e3d" stroke-width="1.2" />
      <path d="M 84 25 Q 95 23 103 26" fill="none" stroke="#bfe3b4" stroke-width="1.1" stroke-linecap="round" />

      <!-- 果蒂上系着的迷你香槟金蝴蝶结小吊牌 -->
      <path d="M 79 27 Q 71 22 69 27 Q 72 32 79 28 Z" fill="#ffd97d" stroke="#c99535" stroke-width="1" />
      <path d="M 81 27 Q 89 22 91 27 Q 88 32 81 28 Z" fill="#ffd97d" stroke="#c99535" stroke-width="1" />
      <circle cx="80" cy="27.5" r="2.2" fill="#fff6d6" stroke="#c99535" stroke-width="1" />

      <!-- 点缀星芒 -->
      <text x="31" y="42" fill="#e5b44c" font-size="13" font-weight="900">✦</text>
      <text x="122" y="38" fill="#e5b44c" font-size="11" font-weight="900">✦</text>
      <text x="126" y="68" fill="#f09c67" font-size="9" font-weight="900">✦</text>
    </svg>
  </div>
`;

export function mountWindowTheater({
  container,
  nextStopId,
  onComplete,
  onGoNextStop,
  onReturnTown,
}) {
  const nextMeta = nextStopId ? THEATER_META[nextStopId] : null;

  container.innerHTML = `
    <div class="theater-stage window-theater" id="window-stage">
      <div class="theater-title-ribbon">✦ 冬日邮递员 · 起雾的圣诞窗 ✦</div>

      <!-- 窗外风景层：动态画布兜底 + 本地视频层 -->
      <canvas class="theater-canvas" id="window-bg-canvas"></canvas>
      <video
        id="window-video"
        class="window-video hidden"
        src="${MEDIA_ASSETS.windowVideo}"
        playsinline
        webkit-playsinline
        loop
        preload="auto"
      ></video>

      <!-- 精致木质窗格装饰框 -->
      <div class="window-frame-overlay" aria-hidden="true">
        <div class="window-mullion-v"></div>
        <div class="window-mullion-h"></div>
      </div>

      <!-- 圣诞窗框松枝灯串与暖木窗台热饮装饰层 -->
      <canvas class="window-decor-canvas" id="window-decor-canvas" aria-hidden="true"></canvas>

      <!-- 白雾擦拭交互层 -->
      <canvas class="window-frost-canvas" id="window-frost-canvas"></canvas>

      <div class="window-wipe-pill" id="window-wipe-pill">
        ❄️ 用手指轻轻擦一擦窗上的雾气（<span id="wipe-pct">0</span>%）
      </div>

      <!-- 阶段 2 浮层：窗外小鹿路过并在窗台放下精美丝带礼盒后自然出现 -->
      <div class="window-sill-cta hidden" id="window-sill-cta">
        <button class="btn-clay btn-clay-gold" id="btn-summon-envelope" type="button">
          🦌 路过的小鹿在窗台放了一只礼盒 · 去解开丝带
        </button>
      </div>

      <!-- 阶段 3：系着绸缎丝带的精美圣诞礼盒（支持向右拉开丝带） -->
      <div class="envelope-stage hidden" id="envelope-stage">
        <div class="giftbox-card" id="envelope-card">
          <div class="giftbox-bow-crown" aria-hidden="true">
            <svg class="giftbox-bow-svg" id="giftbox-bow-svg" viewBox="0 0 130 64">
              <!-- 垂落双飘带 -->
              <path d="M 58 42 Q 44 54 32 62 L 44 63 Q 56 54 63 44 Z" fill="#b83236" />
              <path d="M 72 42 Q 86 54 98 62 L 86 63 Q 74 54 67 44 Z" fill="#b83236" />
              <!-- 左右饱满绸缎蝴蝶结耳 -->
              <path d="M 63 38 C 42 14, 14 18, 18 38 C 21 51, 46 47, 63 41 Z" fill="#df4d52" stroke="#f7d788" stroke-width="2" />
              <path d="M 67 38 C 88 14, 116 18, 112 38 C 109 51, 84 47, 67 41 Z" fill="#df4d52" stroke="#f7d788" stroke-width="2" />
              <!-- 蝴蝶结内折阴影 -->
              <path d="M 57 38 C 43 28, 29 31, 31 38" fill="none" stroke="rgba(125, 22, 26, 0.45)" stroke-width="2.2" stroke-linecap="round" />
              <path d="M 73 38 C 87 28, 101 31, 99 38" fill="none" stroke="rgba(125, 22, 26, 0.45)" stroke-width="2.2" stroke-linecap="round" />
              <!-- 中心丝带结扣 -->
              <rect x="57" y="31" width="16" height="15" rx="5" fill="#c93b40" stroke="#fbe09c" stroke-width="2" />
            </svg>
          </div>
          <div class="giftbox-lid">
            <div class="giftbox-v-ribbon"></div>
          </div>
          <div class="giftbox-body">
            <div class="giftbox-body-v-ribbon"></div>
            <div class="envelope-tag">TO YOU · CHRISTMAS EVE GIFT</div>
            <div class="envelope-seal-track" id="envelope-seal-track">
              <div class="ribbon-satin-band"></div>
              <div class="seal-track-fill" id="seal-track-fill"></div>
              <div class="wax-seal-knob" id="wax-seal-knob">🎀</div>
              <span class="seal-track-text">轻轻向右拉开礼盒丝带 →</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 阶段 4：打开礼盒露出红彤彤的平安果与圣诞祝福卡 -->
      <div class="formal-card-overlay hidden" id="formal-card-overlay">
        <div class="formal-card-paper formal-card-full">
          <div class="formal-card-seal">✦ 2026 CHRISTMAS EVE GIFT ✦</div>
          ${PEACE_APPLE_SHOWCASE_SVG}
          <div class="apple-gift-pill">🍎 冬夜平安果 · 愿你岁岁平安</div>
          <h2 class="formal-card-heading">2026 Merry Christmas.</h2>
          <p class="formal-card-body">
            这一年辛苦啦。忙里偷闲的圣诞夜，送你一颗藏在雪夜礼盒里的平安果，希望你手里有热饮、耳机里有喜欢的歌。<br /><br />
            祝你平平安安，接下来的日子轻松自在，想去的地方都能顺利出发，一路都是好天气。
          </p>
          <div class="formal-card-footer">🎁 平安果礼盒已收藏至小镇的许愿圣诞树 · 随时可再次打开</div>
          <div class="finish-actions">
            <button class="btn-clay btn-clay-cream" id="win-btn-replay" type="button">再看窗景</button>
            ${
              nextMeta
                ? `<button class="btn-clay btn-clay-gold" id="win-btn-next" type="button">🛷 下一站：${nextMeta.shortName}</button>`
                : ''
            }
            <button class="btn-clay btn-clay-red" id="win-btn-back" type="button">☁️ 回小镇</button>
          </div>
        </div>
      </div>
    </div>
  `;

  const bgCanvas = container.querySelector('#window-bg-canvas');
  const bgCtx = bgCanvas.getContext('2d');
  const decorCanvas = container.querySelector('#window-decor-canvas');
  const decorCtx = decorCanvas.getContext('2d');
  const frostCanvas = container.querySelector('#window-frost-canvas');
  const frostCtx = frostCanvas.getContext('2d');
  const videoEl = container.querySelector('#window-video');
  const wipePillEl = container.querySelector('#window-wipe-pill');
  const wipePctEl = container.querySelector('#wipe-pct');
  const sillCtaEl = container.querySelector('#window-sill-cta');
  const btnSummonEnvelope = container.querySelector('#btn-summon-envelope');
  const envelopeStageEl = container.querySelector('#envelope-stage');
  const sealTrackEl = container.querySelector('#envelope-seal-track');
  const sealFillEl = container.querySelector('#seal-track-fill');
  const sealKnobEl = container.querySelector('#wax-seal-knob');
  const bowSvgEl = container.querySelector('#giftbox-bow-svg');
  const cardOverlayEl = container.querySelector('#formal-card-overlay');

  let destroyed = false;
  let rafId = null;
  let width = 390;
  let height = 760;
  let dpr = Math.min(window.devicePixelRatio || 1, 3);
  let time = 0;
  let lastFrame = performance.now();

  let stage = 'frost'; // frost | view | envelope | card
  let isWiping = false;
  let wipePointerId = null;
  let lastWipePt = null;
  let envelopeAutoTimer = null;
  let deerProgress = 0.18;
  let deerTime = 0;
  let letterOnSill = false;
  let letterGlowT = 0;

  // 擦雾伏笔彩蛋：0%~50% 窗外雪堆旁偷看的小章鱼，擦到 50% 惊觉“！”并潜墨躲进雪里
  let octoState = 'peeking'; // peeking | diving | hidden
  let octoDiveElapsed = 0;
  const octoSplash = [];

  // 网格采样记录擦拭覆盖率（20x32）
  const GRID_X = 20;
  const GRID_Y = 32;
  const clearedCells = new Uint8Array(GRID_X * GRID_Y);
  let clearedCount = 0;

  // 窗外雪夜动态画布兜底元素
  const stars = Array.from({ length: 36 }, (_, i) => ({
    nx: Math.random(),
    ny: Math.random() * 0.5,
    r: 0.9 + Math.random() * 1.6,
    phase: Math.random() * Math.PI * 2,
    diamond: i % 5 === 0,
  }));

  const snow = Array.from({ length: 60 }, () => ({
    x: Math.random() * 430,
    y: Math.random() * 860,
    r: 1.3 + Math.random() * 2.5,
    vy: 20 + Math.random() * 28,
    drift: 10 + Math.random() * 14,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.4 + Math.random() * 0.45,
  }));

  function resize() {
    const w = bgCanvas.clientWidth;
    const h = bgCanvas.clientHeight;
    if (!w || !h) return;
    width = w;
    height = h;
    dpr = Math.min(window.devicePixelRatio || 1, 3);

    bgCanvas.width = Math.round(width * dpr);
    bgCanvas.height = Math.round(height * dpr);
    decorCanvas.width = Math.round(width * dpr);
    decorCanvas.height = Math.round(height * dpr);

    if (stage === 'frost') {
      frostCanvas.width = Math.round(width * dpr);
      frostCanvas.height = Math.round(height * dpr);
      paintFrostLayer();
    }
  }

  function paintFrostLayer() {
    frostCtx.save();
    frostCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    frostCtx.globalCompositeOperation = 'source-over';

    // 柔和冬夜白雾基底
    const g = frostCtx.createRadialGradient(width * 0.5, height * 0.48, 20, width * 0.5, height * 0.5, height * 0.65);
    g.addColorStop(0, 'rgba(240, 244, 248, 0.88)');
    g.addColorStop(0.6, 'rgba(222, 232, 244, 0.95)');
    g.addColorStop(1, 'rgba(198, 214, 232, 0.98)');
    frostCtx.fillStyle = g;
    frostCtx.fillRect(0, 0, width, height);

    // 窗角微霜结晶纹理
    frostCtx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    for (let i = 0; i < 65; i++) {
      const fx = Math.random() * width;
      const fy = Math.random() * height;
      const fr = 12 + Math.random() * 36;
      frostCtx.beginPath();
      frostCtx.arc(fx, fy, fr, 0, Math.PI * 2);
      frostCtx.fill();
    }
    frostCtx.restore();
  }

  function wipeAt(x, y) {
    const brushR = 34;
    frostCtx.save();
    frostCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    frostCtx.globalCompositeOperation = 'destination-out';

    const grad = frostCtx.createRadialGradient(x, y, brushR * 0.25, x, y, brushR);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.95)');
    grad.addColorStop(0.7, 'rgba(0, 0, 0, 0.6)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    frostCtx.fillStyle = grad;
    frostCtx.beginPath();
    frostCtx.arc(x, y, brushR, 0, Math.PI * 2);
    frostCtx.fill();
    frostCtx.restore();

    // 更新网格覆盖率
    const gx0 = Math.max(0, Math.floor(((x - brushR * 0.75) / width) * GRID_X));
    const gx1 = Math.min(GRID_X - 1, Math.floor(((x + brushR * 0.75) / width) * GRID_X));
    const gy0 = Math.max(0, Math.floor(((y - brushR * 0.75) / height) * GRID_Y));
    const gy1 = Math.min(GRID_Y - 1, Math.floor(((y + brushR * 0.75) / height) * GRID_Y));
    for (let gy = gy0; gy <= gy1; gy++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const idx = gy * GRID_X + gx;
        if (!clearedCells[idx]) {
          clearedCells[idx] = 1;
          clearedCount += 1;
        }
      }
    }

    const ratio = clearedCount / (GRID_X * GRID_Y);
    const displayPct = Math.min(100, Math.round((ratio / 0.42) * 100));
    wipePctEl.textContent = String(displayPct);
    audio.playFrostWipe();

    if (displayPct >= 50 && octoState === 'peeking') {
      triggerOctoStealthDive();
    }

    if (ratio >= 0.42 && stage === 'frost') {
      completeFrostWipe();
    }
  }

  function triggerOctoStealthDive() {
    if (octoState !== 'peeking') return;
    octoState = 'diving';
    octoDiveElapsed = 0;
    audio.playOctoStealthDive?.();

    const ox = width * 0.66;
    const oy = height * 0.755;
    const colors = ['#ff4d6d', '#ffd166', '#2ec4b6', '#fff8eb'];
    for (let i = 0; i < 8; i++) {
      const angle = -Math.PI * (0.18 + (i / 7) * 0.64);
      const sp = 36 + Math.random() * 44;
      octoSplash.push({
        x: ox + (Math.random() - 0.5) * 14,
        y: oy,
        vx: Math.cos(angle) * sp,
        vy: Math.sin(angle) * sp - 12,
        r: 2.6 + Math.random() * 2.4,
        color: colors[i % colors.length],
        life: 0.58,
        maxLife: 0.58,
      });
    }
  }

  function completeFrostWipe() {
    stage = 'view';
    isWiping = false;
    deerProgress = 0.18;
    deerTime = 0;
    letterOnSill = false;
    letterGlowT = 0;
    frostCanvas.classList.add('dissolved');
    wipePillEl.classList.add('hidden');
    audio.playHouseLit();

    // 尝试播放本地窗外视频，若无视频文件则优雅保持小鹿雪夜动态画布兜底
    tryPlayWindowVideo();

    // 窗外小鹿缓缓走到窗前并轻轻放下一封信（约 3 秒后清晰落到窗台上，可点信封或按钮拆开）
    envelopeAutoTimer = setTimeout(() => {
      if (!destroyed && stage === 'view') {
        letterOnSill = true;
        audio.playSleighBells();
        sillCtaEl.classList.remove('hidden');
      }
    }, 3000);
  }

  function tryPlayWindowVideo() {
    videoEl.muted = audio.isMuted();
    const onCanPlay = () => {
      if (destroyed || stage === 'frost') return;
      videoEl.classList.remove('hidden');
      videoEl.play().catch(() => {
        videoEl.muted = true;
        videoEl.play().catch(() => {
          videoEl.classList.add('hidden');
        });
      });
    };
    const onError = () => {
      videoEl.classList.add('hidden');
    };
    videoEl.addEventListener('canplay', onCanPlay, { once: true });
    videoEl.addEventListener('error', onError, { once: true });
    videoEl.load();
  }

  function showEnvelope() {
    if (envelopeAutoTimer) {
      clearTimeout(envelopeAutoTimer);
      envelopeAutoTimer = null;
    }
    stage = 'envelope';
    sillCtaEl.classList.add('hidden');
    envelopeStageEl.classList.remove('hidden');
    sealFillEl.style.width = '0%';
    sealKnobEl.style.left = '6px';
    if (bowSvgEl) {
      bowSvgEl.style.transform = 'scale(1) rotate(0deg)';
      bowSvgEl.style.opacity = '1';
    }
  }

  function openFormalCard() {
    if (stage === 'card') return;
    stage = 'card';
    audio.playGiftBoxOpen?.();
    envelopeStageEl.classList.add('hidden');
    cardOverlayEl.classList.remove('hidden');

    const firstTime = store.markCompleted('window');
    onComplete?.('window', firstTime);
  }

  function resetToWindowView() {
    if (envelopeAutoTimer) {
      clearTimeout(envelopeAutoTimer);
      envelopeAutoTimer = null;
    }
    stage = 'frost';
    deerProgress = 0.18;
    deerTime = 0;
    letterOnSill = false;
    letterGlowT = 0;
    octoState = 'peeking';
    octoDiveElapsed = 0;
    octoSplash.length = 0;
    clearedCells.fill(0);
    clearedCount = 0;
    wipePctEl.textContent = '0';

    videoEl.pause();
    videoEl.classList.add('hidden');
    cardOverlayEl.classList.add('hidden');
    envelopeStageEl.classList.add('hidden');
    sillCtaEl.classList.add('hidden');
    frostCanvas.classList.remove('dissolved');
    wipePillEl.classList.remove('hidden');
    resize();
  }

  function renderBackgroundScene() {
    bgCtx.save();
    bgCtx.scale(dpr, dpr);

    // 典雅冬夜雪景窗外世界
    const sky = bgCtx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#0e1930');
    sky.addColorStop(0.5, '#192b4c');
    sky.addColorStop(1, '#263f66');
    bgCtx.fillStyle = sky;
    bgCtx.fillRect(0, 0, width, height);

    // 柔美极光
    const aur = bgCtx.createLinearGradient(0, height * 0.1, width, height * 0.34);
    aur.addColorStop(0, 'rgba(116, 212, 186, 0.02)');
    aur.addColorStop(0.5, 'rgba(116, 212, 186, 0.14)');
    aur.addColorStop(1, 'rgba(255, 218, 138, 0.12)');
    bgCtx.fillStyle = aur;
    bgCtx.fillRect(0, height * 0.08, width, height * 0.25);

    // 星空与弯月
    for (const s of stars) {
      const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 2 + s.phase));
      bgCtx.fillStyle = `rgba(255, 245, 216, ${a.toFixed(2)})`;
      bgCtx.beginPath();
      bgCtx.arc(s.nx * width, s.ny * height, s.r, 0, Math.PI * 2);
      bgCtx.fill();
    }

    const moonX = width * 0.74;
    const moonY = height * 0.2;
    const mh = bgCtx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 68);
    mh.addColorStop(0, 'rgba(255, 232, 162, 0.4)');
    mh.addColorStop(1, 'rgba(255, 232, 162, 0)');
    bgCtx.fillStyle = mh;
    bgCtx.beginPath();
    bgCtx.arc(moonX, moonY, 68, 0, Math.PI * 2);
    bgCtx.fill();
    bgCtx.fillStyle = '#fff5d1';
    bgCtx.beginPath();
    bgCtx.arc(moonX, moonY, 20, 0, Math.PI * 2);
    bgCtx.fill();
    bgCtx.fillStyle = '#152542';
    bgCtx.beginPath();
    bgCtx.arc(moonX + 8, moonY - 5, 16, 0, Math.PI * 2);
    bgCtx.fill();

    // 远景雪丘与暖灯冬日小屋剪影
    const hillY = height * 0.66;
    bgCtx.fillStyle = '#dce6f2';
    bgCtx.beginPath();
    bgCtx.moveTo(0, hillY + 28);
    bgCtx.quadraticCurveTo(width * 0.32, hillY - 28, width * 0.65, hillY + 14);
    bgCtx.quadraticCurveTo(width * 0.86, hillY + 34, width, hillY - 4);
    bgCtx.lineTo(width, height);
    bgCtx.lineTo(0, height);
    bgCtx.closePath();
    bgCtx.fill();

    // 远处松树林与温暖发光的小木屋
    drawWindowPine(width * 0.14, hillY + 12, 0.95);
    drawWindowPine(width * 0.52, hillY + 8, 0.78);
    drawWindowPine(width * 0.87, hillY + 6, 1.05);
    drawDistantCottage(width * 0.32, hillY + 4);
    drawDistantCottage(width * 0.72, hillY + 18);

    // 前景雪坡与缓缓走过的圣诞小鹿（戴红围巾与金铃铛）
    const fgHillY = height * 0.77;
    bgCtx.fillStyle = '#eef3f9';
    bgCtx.beginPath();
    bgCtx.moveTo(0, fgHillY + 14);
    bgCtx.quadraticCurveTo(width * 0.45, fgHillY - 22, width, fgHillY + 10);
    bgCtx.lineTo(width, height);
    bgCtx.lineTo(0, height);
    bgCtx.closePath();
    bgCtx.fill();

    const deerX = -32 + (width + 64) * deerProgress;
    const deerY = fgHillY + 2 - Math.sin(deerProgress * Math.PI) * 14;
    drawWalkingReindeer(deerX, deerY);

    // 擦雾 0%->50% 期间趴在右下雪坡偷看的圣诞小章鱼（50% 瞬间潜伏溜走）
    if (octoState !== 'hidden') {
      drawSneakyOcto(width * 0.66, fgHillY - 3);
    }

    // 飘落大雪
    for (const f of snow) {
      bgCtx.fillStyle = `rgba(255, 253, 247, ${f.alpha})`;
      bgCtx.beginPath();
      bgCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      bgCtx.fill();
    }

    bgCtx.restore();
  }

  function drawWindowPine(x, y, s = 1) {
    bgCtx.save();
    bgCtx.translate(x, y);
    bgCtx.scale(s, s);
    bgCtx.fillStyle = '#1b3546';
    for (let i = 0; i < 3; i++) {
      const ly = -i * 18;
      const w = 26 - i * 6;
      bgCtx.beginPath();
      bgCtx.moveTo(0, ly - 24);
      bgCtx.lineTo(w, ly);
      bgCtx.lineTo(-w, ly);
      bgCtx.closePath();
      bgCtx.fill();
    }
    bgCtx.restore();
  }

  function drawSneakyOcto(x, y) {
    const isDiving = octoState === 'diving';
    const t = octoDiveElapsed;
    // 0~0.24s 惊觉小跳 + 头顶冒 “！”；0.24~0.85s 潜入彩墨雪坑消失
    const startledPhase = isDiving ? Math.min(1, t / 0.24) : 0;
    const submergePhase = isDiving && t > 0.24 ? Math.min(1, (t - 0.24) / 0.56) : 0;

    // 潜墨涟漪圈（浮在雪坡表面，随后柔和没入积雪）
    if (isDiving && t > 0.18) {
      const puddleGrow = t < 0.52 ? (t - 0.18) / 0.34 : Math.max(0, 1 - (t - 0.52) / 0.36);
      if (puddleGrow > 0.01) {
        bgCtx.save();
        bgCtx.translate(x, y + 7);
        bgCtx.fillStyle = `rgba(255, 77, 109, ${(0.82 * puddleGrow).toFixed(2)})`;
        bgCtx.beginPath();
        bgCtx.ellipse(0, 0, 22 * puddleGrow, 6.5 * puddleGrow, 0, 0, Math.PI * 2);
        bgCtx.fill();
        bgCtx.fillStyle = `rgba(255, 255, 255, ${(0.55 * puddleGrow).toFixed(2)})`;
        bgCtx.beginPath();
        bgCtx.ellipse(-6 * puddleGrow, -1.5 * puddleGrow, 5.5 * puddleGrow, 1.8 * puddleGrow, -0.2, 0, Math.PI * 2);
        bgCtx.fill();
        bgCtx.restore();
      }
    }

    // 潜入雪堆裁剪区：小章鱼向下钻进雪线以下时平滑隐没
    bgCtx.save();
    bgCtx.beginPath();
    bgCtx.rect(x - 48, y - 75, 96, 82);
    bgCtx.clip();

    const idleSway = !isDiving ? Math.sin(time * 2.7) * 2.4 : 0;
    const hopY = isDiving && t <= 0.24 ? -Math.sin(startledPhase * Math.PI) * 10 : 0;
    const diveY = submergePhase * submergePhase * 46;
    const scaleX = submergePhase > 0 ? 1 - submergePhase * 0.28 : 1;
    const scaleY = submergePhase > 0 ? 1 + submergePhase * 0.26 : 1;

    bgCtx.save();
    bgCtx.translate(x + idleSway, y + hopY + diveY);
    bgCtx.scale(scaleX, scaleY);

    // 圆滚滚斯普拉遁章鱼形态（莓果圣诞红果冻质感 + 圆耳包突起 + 底部小触手）
    bgCtx.fillStyle = '#ff4d6d';
    bgCtx.beginPath();
    bgCtx.arc(0, -6, 17, Math.PI, 0);
    bgCtx.lineTo(17, 5);
    bgCtx.quadraticCurveTo(11, 11, 6, 6);
    bgCtx.quadraticCurveTo(0, 11, -6, 6);
    bgCtx.quadraticCurveTo(-11, 11, -17, 5);
    bgCtx.closePath();
    bgCtx.fill();

    // 章鱼头顶两侧标志性小圆角突起与果冻高光
    bgCtx.beginPath();
    bgCtx.arc(-13, -15, 5.2, 0, Math.PI * 2);
    bgCtx.arc(13, -15, 5.2, 0, Math.PI * 2);
    bgCtx.fill();
    bgCtx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    bgCtx.beginPath();
    bgCtx.ellipse(-6.5, -13.5, 4.4, 2.2, -0.45, 0, Math.PI * 2);
    bgCtx.fill();

    // 标志性八字连框黑眼罩 + 好奇偷看的大眼睛
    bgCtx.fillStyle = '#1b2436';
    bgCtx.beginPath();
    bgCtx.arc(-5.6, -4.5, 5.8, 0, Math.PI * 2);
    bgCtx.arc(5.6, -4.5, 5.8, 0, Math.PI * 2);
    bgCtx.fill();

    const blink = !isDiving && Math.sin(time * 2.3) > 0.96;
    if (!blink) {
      const eyeR = isDiving ? 4.1 : 3.5;
      bgCtx.fillStyle = '#fffdf7';
      bgCtx.beginPath();
      bgCtx.arc(-5.4, -4.6, eyeR, 0, Math.PI * 2);
      bgCtx.arc(5.4, -4.6, eyeR, 0, Math.PI * 2);
      bgCtx.fill();
      bgCtx.fillStyle = '#1b2436';
      const lookX = !isDiving ? Math.sin(time * 1.6) * 0.9 : 0;
      bgCtx.beginPath();
      bgCtx.arc(-5.2 + lookX, -4.6, isDiving ? 1.5 : 1.8, 0, Math.PI * 2);
      bgCtx.arc(5.2 + lookX, -4.6, isDiving ? 1.5 : 1.8, 0, Math.PI * 2);
      bgCtx.fill();
    }

    // 歪戴的迷你圣诞帽
    bgCtx.save();
    bgCtx.translate(2, -20);
    bgCtx.rotate(0.16);
    bgCtx.fillStyle = '#d94f4f';
    bgCtx.beginPath();
    bgCtx.moveTo(-10, 0);
    bgCtx.lineTo(1, -15);
    bgCtx.lineTo(10, 0);
    bgCtx.closePath();
    bgCtx.fill();
    bgCtx.fillStyle = '#fffdf7';
    bgCtx.beginPath();
    bgCtx.roundRect(-11.5, -2.5, 23, 4.8, 2.4);
    bgCtx.fill();
    bgCtx.beginPath();
    bgCtx.arc(1, -15.5, 3.4, 0, Math.PI * 2);
    bgCtx.fill();
    bgCtx.restore();

    // 惊觉瞬间的俏皮感叹号 “!”
    if (isDiving && t < 0.44) {
      const bangA = t < 0.3 ? 1 : Math.max(0, 1 - (t - 0.3) / 0.14);
      bgCtx.save();
      bgCtx.globalAlpha = bangA;
      bgCtx.fillStyle = '#ffd166';
      bgCtx.strokeStyle = '#b33838';
      bgCtx.lineWidth = 2.6;
      bgCtx.font = '900 20px system-ui, sans-serif';
      bgCtx.textAlign = 'center';
      bgCtx.strokeText('!', 0, -40);
      bgCtx.fillText('!', 0, -40);
      bgCtx.restore();
    }

    bgCtx.restore();
    bgCtx.restore();

    // 前景遮掩小雪包与飞溅小墨珠
    bgCtx.fillStyle = '#f3f7fc';
    bgCtx.beginPath();
    bgCtx.ellipse(x, y + 9, 25, 5.5, 0, 0, Math.PI * 2);
    bgCtx.fill();

    for (const p of octoSplash) {
      bgCtx.save();
      bgCtx.globalAlpha = Math.max(0, p.life / p.maxLife);
      bgCtx.fillStyle = p.color;
      bgCtx.beginPath();
      bgCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      bgCtx.fill();
      bgCtx.restore();
    }
  }

  function drawWalkingReindeer(x, y) {
    const stride = Math.sin(deerTime * 5.2);
    const bob = Math.abs(Math.sin(deerTime * 5.2)) * 2.5;
    bgCtx.save();
    bgCtx.translate(x, y - bob);

    bgCtx.fillStyle = 'rgba(30, 48, 76, 0.16)';
    bgCtx.beginPath();
    bgCtx.ellipse(0, 26 + bob, 26, 6.5, 0, 0, Math.PI * 2);
    bgCtx.fill();

    bgCtx.strokeStyle = '#7e5438';
    bgCtx.lineWidth = 4;
    bgCtx.lineCap = 'round';
    const legs = [
      [-12, 8, -14 + stride * 7, 24],
      [-6, 8, -4 - stride * 7, 24],
      [10, 8, 12 - stride * 7, 24],
      [16, 8, 18 + stride * 7, 24],
    ];
    for (const [x1, y1, x2, y2] of legs) {
      bgCtx.beginPath();
      bgCtx.moveTo(x1, y1);
      bgCtx.lineTo(x2, y2);
      bgCtx.stroke();
    }

    bgCtx.fillStyle = '#a9744f';
    bgCtx.beginPath();
    bgCtx.ellipse(2, 2, 22, 12, -0.05, 0, Math.PI * 2);
    bgCtx.fill();
    bgCtx.fillStyle = '#f6efe3';
    bgCtx.beginPath();
    bgCtx.arc(-20, -2, 4.5, 0, Math.PI * 2);
    bgCtx.fill();

    bgCtx.fillStyle = '#a9744f';
    bgCtx.beginPath();
    bgCtx.roundRect(14, -18, 11, 22, 5);
    bgCtx.fill();
    bgCtx.beginPath();
    bgCtx.ellipse(24, -19, 12, 8.5, 0.12, 0, Math.PI * 2);
    bgCtx.fill();

    bgCtx.fillStyle = '#d94f4f';
    bgCtx.beginPath();
    bgCtx.roundRect(12, -8, 15, 6.5, 3);
    bgCtx.fill();
    bgCtx.beginPath();
    bgCtx.moveTo(14, -3);
    bgCtx.lineTo(6, 5);
    bgCtx.lineTo(12, 7);
    bgCtx.closePath();
    bgCtx.fill();
    bgCtx.fillStyle = '#ffd166';
    bgCtx.beginPath();
    bgCtx.arc(24, -4, 3.2, 0, Math.PI * 2);
    bgCtx.fill();

    bgCtx.strokeStyle = '#6b452c';
    bgCtx.lineWidth = 2.4;
    bgCtx.beginPath();
    bgCtx.moveTo(19, -26);
    bgCtx.lineTo(16, -40);
    bgCtx.moveTo(17, -33);
    bgCtx.lineTo(11, -36);
    bgCtx.moveTo(24, -26);
    bgCtx.lineTo(27, -41);
    bgCtx.moveTo(26, -34);
    bgCtx.lineTo(32, -37);
    bgCtx.stroke();

    bgCtx.fillStyle = '#2d2018';
    bgCtx.beginPath();
    bgCtx.arc(27, -20, 1.8, 0, Math.PI * 2);
    bgCtx.fill();
    bgCtx.fillStyle = '#e05757';
    bgCtx.beginPath();
    bgCtx.arc(35, -18, 2.8, 0, Math.PI * 2);
    bgCtx.fill();

    const puffA = 0.25 + 0.3 * Math.sin(time * 3);
    bgCtx.fillStyle = `rgba(255, 253, 247, ${puffA.toFixed(2)})`;
    bgCtx.beginPath();
    bgCtx.arc(43 + ((time * 6) % 8), -19 - ((time * 3) % 5), 3.5, 0, Math.PI * 2);
    bgCtx.fill();
    bgCtx.restore();
  }

  function drawDistantCottage(cx, cy) {
    bgCtx.save();
    bgCtx.translate(cx, cy);
    const glow = bgCtx.createRadialGradient(0, 0, 4, 0, 0, 56);
    glow.addColorStop(0, 'rgba(255, 214, 118, 0.45)');
    glow.addColorStop(1, 'rgba(255, 214, 118, 0)');
    bgCtx.fillStyle = glow;
    bgCtx.beginPath();
    bgCtx.arc(0, 0, 56, 0, Math.PI * 2);
    bgCtx.fill();

    bgCtx.fillStyle = '#6c472c';
    bgCtx.fillRect(-24, -14, 48, 30);
    bgCtx.fillStyle = '#b94848';
    bgCtx.beginPath();
    bgCtx.moveTo(-30, -12);
    bgCtx.lineTo(0, -36);
    bgCtx.lineTo(30, -12);
    bgCtx.closePath();
    bgCtx.fill();
    bgCtx.fillStyle = '#f8f5f0';
    bgCtx.beginPath();
    bgCtx.moveTo(-29, -13);
    bgCtx.lineTo(0, -35);
    bgCtx.lineTo(29, -13);
    bgCtx.lineTo(23, -10);
    bgCtx.lineTo(0, -27);
    bgCtx.lineTo(-23, -10);
    bgCtx.closePath();
    bgCtx.fill();

    bgCtx.fillStyle = '#ffe38f';
    bgCtx.beginPath();
    bgCtx.roundRect(-14, -4, 12, 12, 2);
    bgCtx.roundRect(4, -4, 12, 12, 2);
    bgCtx.fill();
    bgCtx.restore();
  }

  function renderWindowDecor() {
    decorCtx.save();
    decorCtx.clearRect(0, 0, decorCanvas.width, decorCanvas.height);
    decorCtx.scale(dpr, dpr);

    // 1. 窗框顶部垂挂圣诞松枝花环与暖金小彩灯
    const topY = 16;
    const pineColors = ['#244a37', '#2f5e45', '#3d7456'];
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      const x = 12 + t * (width - 24);
      const sag = Math.sin(t * Math.PI) * 18 + Math.sin(t * Math.PI * 3) * 5;
      const y = topY + sag;
      decorCtx.save();
      decorCtx.translate(x, y);
      decorCtx.rotate((t - 0.5) * 0.6 + Math.sin(i * 1.9) * 0.35);
      decorCtx.fillStyle = pineColors[i % pineColors.length];
      decorCtx.beginPath();
      decorCtx.ellipse(0, 0, 12, 6, 0, 0, Math.PI * 2);
      decorCtx.fill();
      decorCtx.restore();
    }

    // 红浆果点缀
    for (let i = 1; i < 8; i++) {
      const t = i / 8;
      const x = 18 + t * (width - 36);
      const y = topY + Math.sin(t * Math.PI) * 18 + 3;
      decorCtx.fillStyle = '#d94848';
      decorCtx.beginPath();
      decorCtx.arc(x - 2.2, y, 2.3, 0, Math.PI * 2);
      decorCtx.arc(x + 2.2, y + 1.5, 2.2, 0, Math.PI * 2);
      decorCtx.fill();
    }

    // 暖金小灯串
    for (let i = 0; i < 9; i++) {
      const t = (i + 0.5) / 9;
      const x = 18 + t * (width - 36);
      const y = topY + Math.sin(t * Math.PI) * 19 + 7;
      const glowA = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2.8 + i * 0.9));
      const bulbGlow = decorCtx.createRadialGradient(x, y, 1, x, y, 13);
      bulbGlow.addColorStop(0, `rgba(255, 224, 136, ${(0.55 * glowA).toFixed(2)})`);
      bulbGlow.addColorStop(1, 'rgba(255, 224, 136, 0)');
      decorCtx.fillStyle = bulbGlow;
      decorCtx.beginPath();
      decorCtx.arc(x, y, 13, 0, Math.PI * 2);
      decorCtx.fill();

      decorCtx.fillStyle = `rgba(255, 241, 186, ${(0.7 + 0.3 * glowA).toFixed(2)})`;
      decorCtx.beginPath();
      decorCtx.arc(x, y, 2.8, 0, Math.PI * 2);
      decorCtx.fill();
    }

    // 2. 抬高暖木窗台（位于底部按钮上方，完整露出热可可杯、冬青与火漆信封）
    const sillH = 98;
    const sillY = height - sillH;
    const sillGrad = decorCtx.createLinearGradient(0, sillY, 0, height);
    sillGrad.addColorStop(0, '#966541');
    sillGrad.addColorStop(0.16, '#754b2d');
    sillGrad.addColorStop(0.24, '#5a3820');
    sillGrad.addColorStop(1, '#3f2615');
    decorCtx.fillStyle = sillGrad;
    decorCtx.fillRect(0, sillY, width, sillH);

    // 窗台木沿立体高光
    decorCtx.fillStyle = 'rgba(255, 232, 182, 0.34)';
    decorCtx.fillRect(10, sillY, width - 20, 3);
    decorCtx.fillStyle = 'rgba(26, 15, 8, 0.35)';
    decorCtx.fillRect(0, sillY + 18, width, 3);

    // 右侧热可可马克杯（稳坐窗台上方）
    const mugX = width - 48;
    const mugY = sillY - 12;
    decorCtx.save();
    decorCtx.translate(mugX, mugY);

    // 袅袅白烟
    decorCtx.strokeStyle = 'rgba(255, 250, 240, 0.5)';
    decorCtx.lineWidth = 1.8;
    decorCtx.lineCap = 'round';
    for (let s = 0; s < 2; s++) {
      const drift = Math.sin(time * 2.1 + s * 2.1) * 3;
      const rise = (time * 10 + s * 9) % 16;
      decorCtx.beginPath();
      decorCtx.moveTo(-4 + s * 8, -14 - rise * 0.25);
      decorCtx.quadraticCurveTo(
        -4 + s * 8 + drift,
        -22 - rise * 0.45,
        -3 + s * 8 - drift * 0.6,
        -30 - rise * 0.6
      );
      decorCtx.stroke();
    }

    // 杯把
    decorCtx.strokeStyle = '#efe5d6';
    decorCtx.lineWidth = 3;
    decorCtx.beginPath();
    decorCtx.arc(11, 2, 5.5, -Math.PI * 0.45, Math.PI * 0.45);
    decorCtx.stroke();

    // 奶油红纹陶瓷杯身
    decorCtx.fillStyle = '#fff9ee';
    decorCtx.beginPath();
    decorCtx.roundRect(-12, -10, 24, 24, [3, 3, 7, 7]);
    decorCtx.fill();
    decorCtx.fillStyle = '#d3504f';
    decorCtx.fillRect(-12, -2, 24, 5);
    decorCtx.fillStyle = '#5e3824';
    decorCtx.beginPath();
    decorCtx.ellipse(0, -10, 11, 3, 0, 0, Math.PI * 2);
    decorCtx.fill();
    decorCtx.restore();

    // 左侧冬青叶与小红果
    const hollyX = 44;
    const hollyY = sillY + 4;
    decorCtx.save();
    decorCtx.translate(hollyX, hollyY);
    decorCtx.fillStyle = '#2d5c43';
    decorCtx.beginPath();
    decorCtx.ellipse(-10, -2, 10, 4.5, -0.3, 0, Math.PI * 2);
    decorCtx.ellipse(9, -3, 10, 4.5, 0.28, 0, Math.PI * 2);
    decorCtx.fill();
    decorCtx.fillStyle = '#dc4c4c';
    decorCtx.beginPath();
    decorCtx.arc(0, -2, 3, 0, Math.PI * 2);
    decorCtx.arc(-4, 1, 2.6, 0, Math.PI * 2);
    decorCtx.arc(4, 1, 2.6, 0, Math.PI * 2);
    decorCtx.fill();
    decorCtx.restore();

    // 3. 小鹿在窗台放下的精美丝带圣诞礼盒（摆在窗台正中，散发温暖微光）
    if (letterOnSill && stage === 'view') {
      const lx = width * 0.5;
      const ly = sillY - 17;
      const slide = Math.min(1, letterGlowT * 1.6);
      const floatY = Math.sin(time * 3.2) * 2.0;
      const ey = ly + (1 - slide) * 22 + floatY;
      decorCtx.save();
      decorCtx.translate(lx, ey);
      decorCtx.rotate(-0.02);

      const pulse = 0.55 + 0.45 * Math.sin(time * 4);
      const halo = decorCtx.createRadialGradient(0, 0, 6, 0, 0, 48);
      halo.addColorStop(0, `rgba(255, 224, 136, ${(0.72 * pulse).toFixed(2)})`);
      halo.addColorStop(1, 'rgba(255, 224, 136, 0)');
      decorCtx.fillStyle = halo;
      decorCtx.beginPath();
      decorCtx.arc(0, 0, 48, 0, Math.PI * 2);
      decorCtx.fill();

      // 窗台木面投影
      decorCtx.fillStyle = 'rgba(30, 18, 10, 0.36)';
      decorCtx.beginPath();
      decorCtx.ellipse(0, 19, 28, 5.5, 0, 0, Math.PI * 2);
      decorCtx.fill();

      // 礼盒盒身（暖奶油拼松林绿金边精装盒）
      decorCtx.fillStyle = '#fbf2e0';
      decorCtx.strokeStyle = '#d5b070';
      decorCtx.lineWidth = 2;
      decorCtx.beginPath();
      decorCtx.roundRect(-23, -8, 46, 26, 5);
      decorCtx.fill();
      decorCtx.stroke();

      // 竖向与横向红金绸缎丝带
      decorCtx.fillStyle = '#d64549';
      decorCtx.fillRect(-5, -8, 10, 26);
      decorCtx.fillRect(-23, 2, 46, 7);
      decorCtx.strokeStyle = '#f8dc94';
      decorCtx.lineWidth = 1;
      decorCtx.strokeRect(-5, -8, 10, 26);

      // 墨绿金边盒盖
      decorCtx.fillStyle = '#28543e';
      decorCtx.strokeStyle = '#e5c274';
      decorCtx.lineWidth = 1.8;
      decorCtx.beginPath();
      decorCtx.roundRect(-26, -15, 52, 10, 4);
      decorCtx.fill();
      decorCtx.stroke();
      decorCtx.fillStyle = '#df4d52';
      decorCtx.fillRect(-5.5, -15, 11, 10);

      // 盒顶饱满双耳丝带蝴蝶结
      decorCtx.fillStyle = '#e34f54';
      decorCtx.strokeStyle = '#fbe09c';
      decorCtx.lineWidth = 1.3;
      decorCtx.beginPath();
      decorCtx.ellipse(-9, -19, 8.5, 4.8, -0.28, 0, Math.PI * 2);
      decorCtx.fill();
      decorCtx.stroke();
      decorCtx.beginPath();
      decorCtx.ellipse(9, -19, 8.5, 4.8, 0.28, 0, Math.PI * 2);
      decorCtx.fill();
      decorCtx.stroke();

      decorCtx.fillStyle = '#ffd97d';
      decorCtx.beginPath();
      decorCtx.arc(0, -17.5, 3.4, 0, Math.PI * 2);
      decorCtx.fill();
      decorCtx.restore();
    }

    decorCtx.restore();
  }

  function loop(now) {
    if (destroyed) return;
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    time += dt;

    // 窗外小鹿缓缓走过雪坡
    if (stage !== 'frost') {
      deerTime += dt;
      deerProgress += dt * 0.085;
      if (deerProgress > 1.08) deerProgress = -0.08;
    }
    if (letterOnSill) letterGlowT += dt;

    // 擦雾到 50% 后小章鱼潜墨退场计时
    if (octoState === 'diving') {
      octoDiveElapsed += dt;
      for (let i = octoSplash.length - 1; i >= 0; i--) {
        const p = octoSplash[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 150 * dt;
        p.life -= dt;
        if (p.life <= 0) octoSplash.splice(i, 1);
      }
      if (octoDiveElapsed >= 0.9) {
        octoState = 'hidden';
        octoSplash.length = 0;
      }
    }

    for (const f of snow) {
      f.y += f.vy * dt;
      f.x += Math.sin(time * 0.9 + f.phase) * f.drift * dt;
      if (f.y > height + 10) {
        f.y = -10;
        f.x = Math.random() * width;
      }
    }

    renderBackgroundScene();
    renderWindowDecor();
    rafId = requestAnimationFrame(loop);
  }

  // 擦拭事件
  frostCanvas.addEventListener('pointerdown', (e) => {
    if (stage !== 'frost' || e.isPrimary === false) return;
    audio.unlock();
    isWiping = true;
    wipePointerId = e.pointerId ?? null;
    frostCanvas.setPointerCapture?.(e.pointerId);
    const rect = frostCanvas.getBoundingClientRect();
    const pt = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    lastWipePt = pt;
    wipeAt(pt.x, pt.y);
  });

  frostCanvas.addEventListener('pointermove', (e) => {
    if (!isWiping || stage !== 'frost') return;
    if (wipePointerId !== null && e.pointerId !== undefined && e.pointerId !== wipePointerId) return;
    const rect = frostCanvas.getBoundingClientRect();
    const pt = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    if (lastWipePt) {
      const dist = Math.hypot(pt.x - lastWipePt.x, pt.y - lastWipePt.y);
      const steps = Math.max(1, Math.ceil(dist / 12));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        wipeAt(
          lastWipePt.x + (pt.x - lastWipePt.x) * t,
          lastWipePt.y + (pt.y - lastWipePt.y) * t
        );
      }
    }
    lastWipePt = pt;
  });

  const endWipe = (e) => {
    if (wipePointerId !== null && e?.pointerId !== undefined && e.pointerId !== wipePointerId) return;
    isWiping = false;
    wipePointerId = null;
    lastWipePt = null;
  };
  frostCanvas.addEventListener('pointerup', endWipe);
  frostCanvas.addEventListener('pointercancel', endWipe);

  // 划开火漆信封手势（支持向右滑动，也兼容轻点直开）
  let isSwipingSeal = false;
  let sealPointerId = null;
  let sealSwipeRatio = 0;

  function updateSealSwipe(clientX) {
    const rect = sealTrackEl.getBoundingClientRect();
    const maxTravel = Math.max(1, rect.width - 52);
    const dx = Math.max(0, Math.min(maxTravel, clientX - rect.left - 26));
    sealSwipeRatio = dx / maxTravel;
    sealKnobEl.style.left = `${6 + dx}px`;
    sealFillEl.style.width = `${Math.round(sealSwipeRatio * 100)}%`;
    if (sealSwipeRatio > 0.05) {
      audio.playRibbonSlide?.();
    }
    if (bowSvgEl) {
      // 随着丝带向右拉动，盒顶蝴蝶结同步舒展松开
      const stretchX = 1 + sealSwipeRatio * 0.28;
      const shrinkY = Math.max(0.45, 1 - sealSwipeRatio * 0.42);
      bowSvgEl.style.transform = `scale(${stretchX.toFixed(2)}, ${shrinkY.toFixed(2)}) rotate(${(sealSwipeRatio * 8).toFixed(1)}deg)`;
      bowSvgEl.style.opacity = String((1 - sealSwipeRatio * 0.45).toFixed(2));
    }

    if (sealSwipeRatio >= 0.76) {
      isSwipingSeal = false;
      openFormalCard();
    }
  }

  sealTrackEl.addEventListener('pointerdown', (e) => {
    if (e.isPrimary === false) return;
    e.preventDefault();
    audio.unlock();
    isSwipingSeal = true;
    sealPointerId = e.pointerId ?? null;
    sealTrackEl.setPointerCapture?.(e.pointerId);
    updateSealSwipe(e.clientX);
  });

  sealTrackEl.addEventListener('pointermove', (e) => {
    if (!isSwipingSeal) return;
    if (sealPointerId !== null && e.pointerId !== undefined && e.pointerId !== sealPointerId) return;
    updateSealSwipe(e.clientX);
  });

  const endSealSwipe = (e) => {
    if (!isSwipingSeal) return;
    if (sealPointerId !== null && e?.pointerId !== undefined && e.pointerId !== sealPointerId) return;
    isSwipingSeal = false;
    sealPointerId = null;
    if (sealSwipeRatio < 0.76) {
      sealKnobEl.style.left = '6px';
      sealFillEl.style.width = '0%';
      sealSwipeRatio = 0;
      if (bowSvgEl) {
        bowSvgEl.style.transform = 'scale(1) rotate(0deg)';
        bowSvgEl.style.opacity = '1';
      }
    }
  };
  sealTrackEl.addEventListener('pointerup', endSealSwipe);
  sealTrackEl.addEventListener('pointercancel', endSealSwipe);

  const onWindowBlur = () => {
    isWiping = false;
    wipePointerId = null;
    lastWipePt = null;
    if (isSwipingSeal) {
      isSwipingSeal = false;
      sealPointerId = null;
      sealKnobEl.style.left = '6px';
      sealFillEl.style.width = '0%';
      sealSwipeRatio = 0;
      if (bowSvgEl) {
        bowSvgEl.style.transform = 'scale(1) rotate(0deg)';
        bowSvgEl.style.opacity = '1';
      }
    }
  };
  window.addEventListener('blur', onWindowBlur);

  // 直接轻点窗台上的火漆信封也可以拆开
  container.querySelector('#window-stage')?.addEventListener('pointerdown', (e) => {
    if (!letterOnSill || stage !== 'view') return;
    const rect = bgCanvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const sillY = height - 98;
    if (Math.abs(px - width * 0.5) <= 46 && Math.abs(py - (sillY - 14)) <= 36) {
      audio.unlock();
      audio.playTap();
      showEnvelope();
    }
  });

  btnSummonEnvelope.addEventListener('click', () => {
    audio.unlock();
    audio.playTap();
    showEnvelope();
  });

  container.querySelector('#win-btn-replay')?.addEventListener('click', () => {
    audio.playTap();
    resetToWindowView();
  });

  container.querySelector('#win-btn-next')?.addEventListener('click', () => {
    audio.unlock();
    audio.playTap();
    onGoNextStop?.(nextStopId);
  });

  container.querySelector('#win-btn-back')?.addEventListener('click', () => {
    audio.unlock();
    audio.playTap();
    onReturnTown?.();
  });

  const onResize = () => resize();
  window.addEventListener('resize', onResize);

  resize();
  rafId = requestAnimationFrame(loop);

  return () => {
    destroyed = true;
    if (envelopeAutoTimer) clearTimeout(envelopeAutoTimer);
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('blur', onWindowBlur);
    videoEl.pause();
    container.innerHTML = '';
  };
}
