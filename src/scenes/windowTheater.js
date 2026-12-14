/**
 * 5 号剧场（压轴）：《起雾的圣诞窗 · 窗外风景与贺卡》
 * - 阶段 1：结满冬夜白雾与霜花的木框窗，手指擦拭化开雾气（Pointer Events + destination-out）
 * - 阶段 2：擦开后播放 ./assets/video/window_scene.mp4（playsinline），未放视频时无缝走雪夜冬景动态画布兜底
 * - 阶段 3：窗台滑来火漆封口圣诞信封，向右轻轻划开展开正式圣诞贺卡并解锁 3 号树上的「火漆小贺卡」联动
 */

import { audio, MEDIA_ASSETS } from '../core/audio.js';
import { store, THEATER_META } from '../core/storage.js';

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

      <!-- 阶段 2 浮层：窗外小鹿路过并在窗台放下信封后自然出现 -->
      <div class="window-sill-cta hidden" id="window-sill-cta">
        <button class="btn-clay btn-clay-gold" id="btn-summon-envelope" type="button">
          🦌 路过的小鹿在窗台放了一封信 · 去拆开
        </button>
      </div>

      <!-- 阶段 3：火漆圣诞信封（支持向右划开） -->
      <div class="envelope-stage hidden" id="envelope-stage">
        <div class="envelope-card" id="envelope-card">
          <div class="envelope-flap"></div>
          <div class="envelope-body">
            <div class="envelope-tag">TO YOU · 2026 CHRISTMAS</div>
            <div class="envelope-seal-track" id="envelope-seal-track">
              <div class="seal-track-fill" id="seal-track-fill"></div>
              <div class="wax-seal-knob" id="wax-seal-knob">🕯️</div>
              <span class="seal-track-text">轻轻向右划开火漆信封 →</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 阶段 4：正式圣诞贺卡 -->
      <div class="formal-card-overlay hidden" id="formal-card-overlay">
        <div class="formal-card-paper formal-card-full">
          <div class="formal-card-seal">✦ 2026 WINTER LETTER ✦</div>
          <h2 class="formal-card-heading">2026 Merry Christmas.</h2>
          <p class="formal-card-body">
            这一年辛苦啦，忙里偷闲的圣诞夜，希望你手里有热饮、耳机里有喜欢的歌。<br /><br />
            祝你接下来的日子轻松自在，想去的地方都能顺利出发，一路都是好天气。
          </p>
          <div class="formal-card-footer">💌 已收藏至 3 号圣诞树 · 随时可再次翻看</div>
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
  let lastWipePt = null;
  let envelopeAutoTimer = null;
  let deerProgress = 0.18;
  let deerTime = 0;
  let letterOnSill = false;
  let letterGlowT = 0;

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

    if (ratio >= 0.42 && stage === 'frost') {
      completeFrostWipe();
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
  }

  function openFormalCard() {
    if (stage === 'card') return;
    stage = 'card';
    audio.playEnvelopeOpen();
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

    // 3. 小鹿在窗台放下的火漆圣诞信封（清晰摆在窗台正中，完全不被下方按钮遮挡）
    if (letterOnSill && stage === 'view') {
      const lx = width * 0.5;
      const ly = sillY - 14;
      const slide = Math.min(1, letterGlowT * 1.6);
      const floatY = Math.sin(time * 3.2) * 2.2;
      const ey = ly + (1 - slide) * 22 + floatY;
      decorCtx.save();
      decorCtx.translate(lx, ey);
      decorCtx.rotate(-0.04);

      const pulse = 0.55 + 0.45 * Math.sin(time * 4);
      const halo = decorCtx.createRadialGradient(0, 0, 6, 0, 0, 46);
      halo.addColorStop(0, `rgba(255, 224, 136, ${(0.68 * pulse).toFixed(2)})`);
      halo.addColorStop(1, 'rgba(255, 224, 136, 0)');
      decorCtx.fillStyle = halo;
      decorCtx.beginPath();
      decorCtx.arc(0, 0, 46, 0, Math.PI * 2);
      decorCtx.fill();

      // 投影
      decorCtx.fillStyle = 'rgba(30, 18, 10, 0.34)';
      decorCtx.beginPath();
      decorCtx.ellipse(0, 17, 29, 5.5, 0, 0, Math.PI * 2);
      decorCtx.fill();

      // 信封本体
      decorCtx.fillStyle = '#fdf5e6';
      decorCtx.strokeStyle = '#d4b27d';
      decorCtx.lineWidth = 2;
      decorCtx.beginPath();
      decorCtx.roundRect(-29, -17, 58, 34, 6);
      decorCtx.fill();
      decorCtx.stroke();
      decorCtx.beginPath();
      decorCtx.moveTo(-27, -15);
      decorCtx.lineTo(0, 3);
      decorCtx.lineTo(27, -15);
      decorCtx.stroke();

      // 红火漆印章
      decorCtx.fillStyle = '#c83e3e';
      decorCtx.beginPath();
      decorCtx.arc(0, 2, 5.6, 0, Math.PI * 2);
      decorCtx.fill();
      decorCtx.fillStyle = '#ffe599';
      decorCtx.beginPath();
      decorCtx.arc(0, 2, 2.2, 0, Math.PI * 2);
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
    if (stage !== 'frost') return;
    audio.unlock();
    isWiping = true;
    frostCanvas.setPointerCapture?.(e.pointerId);
    const rect = frostCanvas.getBoundingClientRect();
    const pt = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    lastWipePt = pt;
    wipeAt(pt.x, pt.y);
  });

  frostCanvas.addEventListener('pointermove', (e) => {
    if (!isWiping || stage !== 'frost') return;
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

  const endWipe = () => {
    isWiping = false;
    lastWipePt = null;
  };
  frostCanvas.addEventListener('pointerup', endWipe);
  frostCanvas.addEventListener('pointercancel', endWipe);

  // 划开火漆信封手势（支持向右滑动，也兼容轻点直开）
  let isSwipingSeal = false;
  let sealSwipeRatio = 0;

  function updateSealSwipe(clientX) {
    const rect = sealTrackEl.getBoundingClientRect();
    const maxTravel = Math.max(1, rect.width - 52);
    const dx = Math.max(0, Math.min(maxTravel, clientX - rect.left - 26));
    sealSwipeRatio = dx / maxTravel;
    sealKnobEl.style.left = `${6 + dx}px`;
    sealFillEl.style.width = `${Math.round(sealSwipeRatio * 100)}%`;

    if (sealSwipeRatio >= 0.78) {
      isSwipingSeal = false;
      openFormalCard();
    }
  }

  sealTrackEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.unlock();
    isSwipingSeal = true;
    sealTrackEl.setPointerCapture?.(e.pointerId);
    updateSealSwipe(e.clientX);
  });

  sealTrackEl.addEventListener('pointermove', (e) => {
    if (!isSwipingSeal) return;
    updateSealSwipe(e.clientX);
  });

  const endSealSwipe = () => {
    if (!isSwipingSeal) return;
    isSwipingSeal = false;
    if (sealSwipeRatio < 0.78) {
      sealKnobEl.style.left = '6px';
      sealFillEl.style.width = '0%';
      sealSwipeRatio = 0;
    }
  };
  sealTrackEl.addEventListener('pointerup', endSealSwipe);
  sealTrackEl.addEventListener('pointercancel', endSealSwipe);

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
    videoEl.pause();
    container.innerHTML = '';
  };
}
