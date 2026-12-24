/**
 * 1 号剧场：《圣诞小鼓手的 4 拍奇迹》
 * - 典雅冬夜雪松舞台 + 年轮圆木桩 + 迷你架子鼓（含极小小狼爪印贴纸）+ 脚下热美式微彩蛋
 * - 100% 必过 4 拍《节奏天堂》喜剧演出（飞槌落帽 -> 敲到热美式 -> 深呼吸稳住 -> 戴墨镜 Solo）
 * - 第 4 拍点亮暖黄彩灯 + 纸飞机拖着音符掠过夜空 + 4 秒 Lo-fi《Jingle Bells》木琴军鼓 Solo
 */

import { audio } from '../core/audio.js';
import { dialogue } from '../core/dialogue.js';
import { store, THEATER_META } from '../core/storage.js';
import { discoverEgg } from '../core/eggs.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function mountDrumTheater({
  container,
  nextStopId,
  onComplete,
  onGoNextStop,
  onReturnTown,
}) {
  const nextMeta = nextStopId ? THEATER_META[nextStopId] : null;

  container.innerHTML = `
    <div class="theater-stage" id="drum-stage">
      <canvas class="theater-canvas" id="drum-canvas"></canvas>
      <div class="theater-title-ribbon">✦ 圣诞小鼓手 · 小企鹅的 4 拍奇迹 ✦</div>

      <div class="drum-controls hidden" id="drum-controls">
        <div class="beat-dots" id="drum-beat-dots">
          <span class="beat-dot" data-beat="1"></span>
          <span class="beat-dot" data-beat="2"></span>
          <span class="beat-dot" data-beat="3"></span>
          <span class="beat-dot" data-beat="4"></span>
        </div>
        <div class="rhythm-pad-wrap" id="rhythm-pad-wrap">
          <div class="rhythm-ring-outer"></div>
          <button class="rhythm-pad-btn" id="rhythm-pad-btn" type="button" aria-label="敲响圣诞鼓点">
            <span class="rhythm-pad-icon">🥁</span>
            <span id="rhythm-pad-label">第 1 拍</span>
          </button>
        </div>
      </div>

      <div class="theater-finish-bar hidden" id="drum-finish-bar">
        <div class="finish-reward">✨ 已收到小企鹅送的祝福 · 已存到圣诞树上啦</div>
        <div class="finish-actions">
          <button class="btn-clay btn-clay-cream" id="drum-btn-replay" type="button">再敲一遍</button>
          ${
            nextMeta
              ? `<button class="btn-clay btn-clay-gold" id="drum-btn-next" type="button">🛷 下一站：${nextMeta.shortName}</button>`
              : ''
          }
          <button class="btn-clay btn-clay-red" id="drum-btn-back" type="button">☁️ 回小镇</button>
        </div>
      </div>
    </div>
  `;

  const canvas = container.querySelector('#drum-canvas');
  const ctx = canvas.getContext('2d');
  const controlsEl = container.querySelector('#drum-controls');
  const padWrapEl = container.querySelector('#rhythm-pad-wrap');
  const padBtnEl = container.querySelector('#rhythm-pad-btn');
  const padLabelEl = container.querySelector('#rhythm-pad-label');
  const finishBarEl = container.querySelector('#drum-finish-bar');
  const dots = Array.from(container.querySelectorAll('.beat-dot'));

  let destroyed = false;
  let rafId = null;
  let width = 390;
  let height = 760;
  let dpr = Math.min(window.devicePixelRatio || 1, 3);
  let time = 0;
  let lastFrame = performance.now();

  // 剧情状态：intro | wait1 | wait2 | wait3 | wait4 | solo | done
  let phase = 'intro';
  let inputLocked = true;
  let freePlayReady = false;
  let freePlayGreeted = false;
  let lastFreeHit = -10;

  // 角色与道具动画参数
  const anim = {
    penguinTilt: 0,
    penguinBounce: 0,
    mood: 'sigh', // sigh | panic | oof | focus | cool
    stickOnHat: false,
    stickFlyT: 0,
    coffeeShake: 0,
    drumHit: 0,
    cymbalSwing: 0,
    sunglassesY: -60,
    sunglassesActive: false,
    lightsLitCount: 0, // 0..9
    soloElapsed: 0,
    paperPlane: null, // { x, y, progress }
  };

  // 背景雪花、星芒、音符与热气粒子
  const stars = Array.from({ length: 34 }, (_, i) => ({
    nx: Math.random(),
    ny: Math.random() * 0.48,
    r: 0.9 + Math.random() * 1.7,
    phase: Math.random() * Math.PI * 2,
    diamond: i % 5 === 0,
  }));

  const snowflakes = Array.from({ length: 52 }, () => ({
    x: Math.random() * 430,
    y: Math.random() * 860,
    r: 1.2 + Math.random() * 2.2,
    vy: 18 + Math.random() * 26,
    drift: 8 + Math.random() * 12,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.35 + Math.random() * 0.45,
  }));

  const coffeeSteam = [];
  const sparkles = [];
  const floatingNotes = [];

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

  function spawnSparkles(x, y, count = 12, color = '#ffd166', opts = {}) {
    const { mixFestiveInk = false } = opts;
    const inkPalette = ['#ffd166', '#ffd166', '#ffe599', '#ff4d6d', '#2ec4b6'];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 35 + Math.random() * 85;
      const pickedColor = mixFestiveInk
        ? (Math.random() < 0.34 ? (Math.random() < 0.52 ? '#ff4d6d' : '#2ec4b6') : inkPalette[i % 3])
        : color;
      const isInk = mixFestiveInk && (pickedColor === '#ff4d6d' || pickedColor === '#2ec4b6' || Math.random() < 0.35);
      sparkles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 25,
        life: 0.68 + Math.random() * 0.45,
        maxLife: 1.1,
        size: isInk ? 3.4 + Math.random() * 3.8 : 2.5 + Math.random() * 3.5,
        color: pickedColor,
        isInk,
        subAngle: Math.random() * Math.PI * 2,
      });
    }
  }

  function spawnNote(x, y) {
    const glyphs = ['♪', '♫', '✦'];
    floatingNotes.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 28,
      vy: -42 - Math.random() * 24,
      glyph: glyphs[Math.floor(Math.random() * glyphs.length)],
      life: 1.2,
      maxLife: 1.2,
    });
  }

  function updateDots(completedBeats) {
    dots.forEach((dot, idx) => {
      dot.classList.toggle('done', idx < completedBeats);
    });
  }

  function showPad(label, isClimax = false) {
    padLabelEl.textContent = label;
    padWrapEl.classList.toggle('ready-climax', isClimax);
    controlsEl.classList.remove('hidden');
    inputLocked = false;
  }

  function hidePad() {
    controlsEl.classList.add('hidden');
    inputLocked = true;
  }

  async function startIntro() {
    freePlayReady = false;
    freePlayGreeted = false;
    phase = 'intro';
    inputLocked = true;
    finishBarEl.classList.add('hidden');
    hidePad();
    updateDots(0);

    anim.mood = 'sigh';
    anim.stickOnHat = false;
    anim.stickFlyT = 0;
    anim.sunglassesActive = false;
    anim.sunglassesY = -60;
    anim.lightsLitCount = 0;
    anim.paperPlane = null;

    await sleep(380);
    if (destroyed) return;

    await dialogue.say(['圣诞节的鼓点……好难好难……'], {
      speaker: '小企鹅',
      voice: 'penguin',
      speed: 44,
    });
    if (destroyed) return;

    phase = 'wait1';
    audio.playBeatCue();
    showPad('咚！第 1 拍', false);
  }

  async function handleBeatTap() {
    if (inputLocked || destroyed) return;
    audio.unlock();
    inputLocked = true;

    const cx = width * 0.5;
    const cy = height * 0.52;

    if (phase === 'wait1') {
      // 第 1 拍：手滑飞槌落到帽子上
      hidePad();
      updateDots(1);
      anim.mood = 'panic';
      anim.penguinTilt = -0.26;
      anim.stickFlyT = 0.01;
      anim.stickOnHat = true;
      anim.drumHit = 0.5;
      audio.playStickSlip();
      spawnSparkles(cx - 28, cy - 72, 10, '#fff4cc');

      await sleep(520);
      if (destroyed) return;
      await dialogue.say(['哎呀！手滑拍子跑了！'], {
        speaker: '小企鹅',
        voice: 'penguin',
        speed: 38,
      });
      if (destroyed) return;

      anim.stickOnHat = false;
      anim.penguinTilt = 0;
      anim.mood = 'sigh';
      phase = 'wait2';
      audio.playBeatCue();
      showPad('咚！第 2 拍', false);
      return;
    }

    if (phase === 'wait2') {
      // 第 2 拍：用力过猛敲到木桩桌面上的热美式咖啡杯
      hidePad();
      updateDots(2);
      anim.mood = 'oof';
      anim.penguinTilt = 0.22;
      anim.coffeeShake = 1;
      audio.playCoffeeClink();
      spawnSparkles(cx + 68, cy - 10, 12, '#ffd166');

      await sleep(540);
      if (destroyed) return;
      await dialogue.say(['差点打翻热美式！'], {
        speaker: '小企鹅',
        voice: 'penguin',
        speed: 38,
      });
      if (destroyed) return;

      anim.penguinTilt = 0;
      phase = 'wait3';
      audio.playBeatCue();
      showPad('哒！第 3 拍', false);
      return;
    }

    if (phase === 'wait3') {
      // 第 3 拍：深呼吸认真起来，节奏圈亮起暖金光
      hidePad();
      updateDots(3);
      anim.mood = 'focus';
      anim.penguinBounce = 1;
      audio.playDrumReadyChime();
      spawnSparkles(cx, cy - 45, 14, '#ffe599');

      await sleep(420);
      if (destroyed) return;
      await dialogue.say(['稳住！最后一下，帮我接住哦——'], {
        speaker: '小企鹅',
        voice: 'penguin',
        speed: 40,
      });
      if (destroyed) return;

      phase = 'wait4';
      audio.playBeatCue();
      showPad('✨ 接住第 4 拍！', true);
      return;
    }

    if (phase === 'wait4') {
      // 第 4 拍奇迹：咚咚哒嚓 + 彩灯依次点亮 + 墨镜落下 + 纸飞机掠过 + 4 秒 Jingle Bells Solo
      hidePad();
      updateDots(4);
      phase = 'solo';
      anim.mood = 'cool';
      anim.drumHit = 1;
      anim.cymbalSwing = 1;
      anim.sunglassesActive = true;
      anim.sunglassesY = -56;
      anim.soloElapsed = 0;
      anim.paperPlane = { progress: 0 };

      audio.playJingleBellsSolo();
      spawnSparkles(cx, cy - 10, 26, '#ffd166', { mixFestiveInk: true });

      // 暖黄彩灯一盏盏亮起
      for (let i = 1; i <= 9; i++) {
        setTimeout(() => {
          if (!destroyed) anim.lightsLitCount = i;
        }, i * 110);
      }

      // 等待 4 秒 Solo 欢快演奏完成
      await sleep(4350);
      if (destroyed) return;

      phase = 'done';
      const firstTime = store.markCompleted('drum');
      onComplete?.('drum', firstTime);

      await dialogue.say(
        [
          '呼——终于赶在圣诞前练会啦！',
          '攒够了忙里偷闲的快乐，圣诞节就该轻松一点呀。',
          '圣诞快乐！祝你耳机里总播着喜欢的歌，下次去想去的城市，一路都是好天气～',
        ],
        { speaker: '小企鹅', voice: 'penguin', speed: 40 }
      );
      if (destroyed) return;

      finishBarEl.classList.remove('hidden');
      freePlayReady = true;
    }
  }

  function update(dt) {
    time += dt;

    anim.penguinTilt *= Math.pow(0.08, dt);
    anim.penguinBounce = Math.max(0, anim.penguinBounce - dt * 2.8);
    anim.coffeeShake = Math.max(0, anim.coffeeShake - dt * 2.2);
    anim.drumHit = Math.max(0, anim.drumHit - dt * 4.5);
    anim.cymbalSwing = Math.max(0, anim.cymbalSwing - dt * 1.4);

    if (anim.stickFlyT > 0 && anim.stickFlyT < 1) {
      anim.stickFlyT = Math.min(1, anim.stickFlyT + dt * 3.4);
    }

    if (anim.sunglassesActive && anim.sunglassesY < 0) {
      anim.sunglassesY = Math.min(0, anim.sunglassesY + dt * 260);
    }

    if (phase === 'solo') {
      anim.soloElapsed += dt;
      if (Math.random() < dt * 7) {
        anim.drumHit = Math.max(anim.drumHit, 0.75);
        anim.cymbalSwing = Math.max(anim.cymbalSwing, 0.55);
        const nx = width * 0.5 + (Math.random() - 0.5) * 90;
        const ny = height * 0.44;
        spawnNote(nx, ny);
        spawnSparkles(nx, ny + 18, 4, '#ffd166', { mixFestiveInk: true });
      }
      if (anim.paperPlane) {
        anim.paperPlane.progress = Math.min(1.15, anim.paperPlane.progress + dt * 0.28);
      }
    }

    // 木桩桌面上热美式咖啡热气缓缓飘升
    if (Math.random() < dt * 5.5) {
      coffeeSteam.push({
        x: width * 0.5 + 68 + (Math.random() - 0.5) * 6,
        y: height * 0.56 - 26,
        vx: (Math.random() - 0.5) * 7,
        vy: -18 - Math.random() * 12,
        r: 2.8 + Math.random() * 2.2,
        life: 1.3,
        maxLife: 1.3,
      });
    }

    for (let i = coffeeSteam.length - 1; i >= 0; i--) {
      const p = coffeeSteam[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += dt * 3.2;
      p.life -= dt;
      if (p.life <= 0) coffeeSteam.splice(i, 1);
    }

    for (const f of snowflakes) {
      f.y += f.vy * dt;
      f.x += Math.sin(time * 0.9 + f.phase) * f.drift * dt;
      if (f.y > height + 10) {
        f.y = -10;
        f.x = Math.random() * width;
      }
    }

    for (let i = sparkles.length - 1; i >= 0; i--) {
      const s = sparkles[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 55 * dt;
      s.life -= dt;
      if (s.life <= 0) sparkles.splice(i, 1);
    }

    for (let i = floatingNotes.length - 1; i >= 0; i--) {
      const n = floatingNotes[i];
      n.x += n.vx * dt;
      n.y += n.vy * dt;
      n.life -= dt;
      if (n.life <= 0) floatingNotes.splice(i, 1);
    }
  }

  function render() {
    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. 典雅冬夜星空背景
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#0d1629');
    bg.addColorStop(0.5, '#172846');
    bg.addColorStop(1, '#203658');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // 柔和极光与暖金星芒
    const aurora = ctx.createLinearGradient(0, height * 0.08, width, height * 0.28);
    aurora.addColorStop(0, 'rgba(116, 209, 184, 0)');
    aurora.addColorStop(0.5, 'rgba(116, 209, 184, 0.11)');
    aurora.addColorStop(1, 'rgba(255, 218, 138, 0.08)');
    ctx.fillStyle = aurora;
    ctx.fillRect(0, height * 0.06, width, height * 0.22);

    for (const s of stars) {
      const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 2.1 + s.phase));
      const sx = s.nx * width;
      const sy = s.ny * height;
      ctx.fillStyle = `rgba(255, 245, 216, ${a.toFixed(2)})`;
      if (s.diamond) {
        const arm = s.r * 3;
        ctx.beginPath();
        ctx.moveTo(sx, sy - arm);
        ctx.quadraticCurveTo(sx, sy, sx + arm, sy);
        ctx.quadraticCurveTo(sx, sy, sx, sy + arm);
        ctx.quadraticCurveTo(sx, sy, sx - arm, sy);
        ctx.quadraticCurveTo(sx, sy, sx, sy - arm);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. 第 4 拍纸飞机拖着小音符飞过夜空（隐蔽彩蛋）
    if (anim.paperPlane && anim.paperPlane.progress <= 1.1) {
      const p = anim.paperPlane.progress;
      const px = -40 + (width + 90) * p;
      const wave = p * Math.PI * 4;
      const py = height * 0.21 - Math.sin(p * Math.PI) * 28 + Math.sin(wave) * 14;
      const slope = (-Math.cos(p * Math.PI) * Math.PI * 28 + Math.cos(wave) * Math.PI * 4 * 14) / (width + 90);
      const pitch = Math.atan(slope);

      ctx.save();
      ctx.strokeStyle = 'rgba(255, 224, 148, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(px - 10, py + 4);
      ctx.quadraticCurveTo(px - 42, py + 12, px - 74, py + 2);
      ctx.stroke();

      ctx.fillStyle = '#ffe599';
      ctx.font = '700 13px system-ui';
      ctx.fillText('♪', px - 36, py + 10);
      ctx.fillText('♫', px - 62, py + 4);

      ctx.translate(px, py);
      ctx.rotate(pitch);
      ctx.setLineDash([]);
      ctx.fillStyle = '#fffdf7';
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-14, -9);
      ctx.lineTo(-8, 0);
      ctx.lineTo(-14, 8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#d9c6a5';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    // 3. 远景雪松林与雪坡
    drawPineSilhouettes();
    const snowGroundY = height * 0.65;
    const snowGrad = ctx.createLinearGradient(0, snowGroundY - 20, 0, height);
    snowGrad.addColorStop(0, '#f4f0e8');
    snowGrad.addColorStop(0.5, '#e2e9f2');
    snowGrad.addColorStop(1, '#c8d6e6');
    ctx.fillStyle = snowGrad;
    ctx.beginPath();
    ctx.moveTo(0, snowGroundY + 14);
    ctx.quadraticCurveTo(width * 0.5, snowGroundY - 26, width, snowGroundY + 14);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    // 4. 舞台主景：圆木桩 + 彩灯 + 企鹅 + 迷你架子鼓 + 脚下热美式
    const cx = width * 0.5;
    const cy = height * 0.56;

    // 彩灯亮起时的整体暖光晕
    if (anim.lightsLitCount > 0) {
      const intensity = anim.lightsLitCount / 9;
      const stageGlow = ctx.createRadialGradient(cx, cy - 20, 12, cx, cy - 10, 195);
      stageGlow.addColorStop(0, `rgba(255, 214, 118, ${(0.34 * intensity).toFixed(2)})`);
      stageGlow.addColorStop(1, 'rgba(255, 214, 118, 0)');
      ctx.fillStyle = stageGlow;
      ctx.beginPath();
      ctx.arc(cx, cy - 10, 195, 0, Math.PI * 2);
      ctx.fill();
    }

    drawTreeStump(cx, cy);
    drawPenguin(cx, cy - 52);
    drawMiniDrumKit(cx, cy - 12);
    drawCoffeeCup(cx + 68, cy - 10);
    drawFairyLights(cx, cy + 32);
    drawSteam();
    drawFloatingNotes();
    drawSparkles();
    drawSnowflakes();

    ctx.restore();
  }

  function drawPineSilhouettes() {
    const base = height * 0.64;
    const trees = [
      { x: width * 0.08, s: 1.05 },
      { x: width * 0.22, s: 0.85 },
      { x: width * 0.8, s: 0.9 },
      { x: width * 0.93, s: 1.1 },
    ];
    for (const t of trees) {
      ctx.save();
      ctx.translate(t.x, base);
      ctx.scale(t.s, t.s);
      ctx.fillStyle = '#1b3540';
      for (let i = 0; i < 3; i++) {
        const ly = -i * 22;
        const w = 36 - i * 8;
        ctx.beginPath();
        ctx.moveTo(0, ly - 32);
        ctx.lineTo(w, ly);
        ctx.lineTo(-w, ly);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawTreeStump(cx, cy) {
    // 地面投影
    ctx.fillStyle = 'rgba(22, 34, 56, 0.2)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 94, 118, 28, 0, 0, Math.PI * 2);
    ctx.fill();

    // 木桩柱身
    const bark = ctx.createLinearGradient(cx - 98, cy, cx + 98, cy);
    bark.addColorStop(0, '#6e472b');
    bark.addColorStop(0.5, '#8c5e3c');
    bark.addColorStop(1, '#5e3c23');
    ctx.fillStyle = bark;
    ctx.beginPath();
    ctx.roundRect(cx - 96, cy - 4, 192, 94, 24);
    ctx.fill();

    // 年轮顶面
    ctx.fillStyle = '#ddb07e';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 4, 96, 30, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#b48252';
    ctx.lineWidth = 2;
    [72, 48, 24].forEach((r) => {
      ctx.beginPath();
      ctx.ellipse(cx, cy - 4, r, r * 0.31, 0, 0, Math.PI * 2);
      ctx.stroke();
    });
  }

  function drawPenguin(cx, cy) {
    const breath = Math.sin(time * 3) * 2;
    const groove = phase === 'solo' ? Math.sin(time * 14) * 5 : 0;
    const bounceY = -anim.penguinBounce * 12 + Math.abs(groove) * -0.7;

    ctx.save();
    ctx.translate(cx, cy + bounceY + breath);
    ctx.rotate(anim.penguinTilt + groove * 0.025);

    // 圆滚滚深蓝企鹅身体
    ctx.fillStyle = '#2b3c57';
    ctx.beginPath();
    ctx.ellipse(0, 8, 44, 48, 0, 0, Math.PI * 2);
    ctx.fill();

    // 奶油白圆肚子
    ctx.fillStyle = '#f8f5f0';
    ctx.beginPath();
    ctx.ellipse(0, 14, 30, 35, 0, 0, Math.PI * 2);
    ctx.fill();

    // 红色小围巾
    ctx.fillStyle = '#d94f4f';
    ctx.beginPath();
    ctx.roundRect(-30, -8, 60, 13, 7);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(14, -2, 12, 24, 5);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(-24, -4, 48, 3);

    // 企鹅表情（眼睛）
    ctx.fillStyle = '#1e2736';
    if (anim.mood === 'sigh') {
      ctx.strokeStyle = '#1e2736';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(-13, -18, 4.5, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(13, -18, 4.5, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
    } else if (anim.mood === 'panic' || anim.mood === 'oof') {
      ctx.beginPath();
      ctx.arc(-13, -19, 5.2, 0, Math.PI * 2);
      ctx.arc(13, -19, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-14.5, -20.5, 2, 0, Math.PI * 2);
      ctx.arc(11.5, -20.5, 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(-13, -19, 4.4, 0, Math.PI * 2);
      ctx.arc(13, -19, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-14.2, -20.5, 1.6, 0, Math.PI * 2);
      ctx.arc(11.8, -20.5, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // 脸颊腮红
    ctx.fillStyle = 'rgba(244, 138, 138, 0.45)';
    ctx.beginPath();
    ctx.ellipse(-22, -13, 6, 3.6, 0, 0, Math.PI * 2);
    ctx.ellipse(22, -13, 6, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // 橙黄小嘴
    ctx.fillStyle = '#f4a261';
    ctx.beginPath();
    ctx.moveTo(-6, -13);
    ctx.lineTo(6, -13);
    ctx.lineTo(0, -6);
    ctx.closePath();
    ctx.fill();

    // 红色圣诞毛线帽 + 奶油毛球
    ctx.fillStyle = '#d94f4f';
    ctx.beginPath();
    ctx.arc(0, -34, 30, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f8f5f0';
    ctx.beginPath();
    ctx.roundRect(-32, -37, 64, 10, 5);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -66, 8.5, 0, Math.PI * 2);
    ctx.fill();

    // 第 1 拍飞到帽子上的小鼓槌
    if (anim.stickOnHat) {
      ctx.save();
      ctx.translate(-12, -52);
      ctx.rotate(-0.45 + Math.sin(time * 10) * 0.08);
      drawDrumstick();
      ctx.restore();
    }

    // 第 4 拍落到鼻梁上的酷炫小墨镜
    if (anim.sunglassesActive) {
      ctx.save();
      ctx.translate(0, -19 + anim.sunglassesY);
      ctx.fillStyle = '#182233';
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-24, -6, 20, 12, 4);
      ctx.roundRect(4, -6, 20, 12, 4);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-4, -1);
      ctx.lineTo(4, -1);
      ctx.stroke();
      ctx.restore();
    }

    // 双翅与手持鼓槌
    const hitWave = phase === 'solo' ? Math.sin(time * 22) * 0.45 : anim.drumHit * 0.55;

    // 左翅
    ctx.save();
    ctx.translate(-38, 12);
    ctx.rotate(-0.35 - hitWave);
    ctx.fillStyle = '#2b3c57';
    ctx.beginPath();
    ctx.ellipse(0, 8, 9, 19, 0.2, 0, Math.PI * 2);
    ctx.fill();
    if (!anim.stickOnHat) {
      ctx.translate(4, 16);
      ctx.rotate(0.5);
      drawDrumstick();
    }
    ctx.restore();

    // 右翅
    ctx.save();
    ctx.translate(38, 12);
    ctx.rotate(0.35 + hitWave);
    ctx.fillStyle = '#2b3c57';
    ctx.beginPath();
    ctx.ellipse(0, 8, 9, 19, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(-4, 16);
    ctx.rotate(-0.5);
    drawDrumstick();
    ctx.restore();

    ctx.restore();
  }

  function drawDrumstick() {
    ctx.strokeStyle = '#d4a373';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 26);
    ctx.stroke();
    ctx.fillStyle = '#fff5d6';
    ctx.beginPath();
    ctx.arc(0, 27, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawMiniDrumKit(cx, cy) {
    const bounce = anim.drumHit * 3;

    // 小军鼓支架
    ctx.strokeStyle = '#b9c6d6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 18, cy + 12);
    ctx.lineTo(cx - 28, cy + 32);
    ctx.moveTo(cx - 18, cy + 12);
    ctx.lineTo(cx - 6, cy + 32);
    ctx.stroke();

    // 小军鼓主体
    ctx.save();
    ctx.translate(cx - 18, cy + bounce);
    ctx.fillStyle = '#d94f4f';
    ctx.beginPath();
    ctx.roundRect(-34, -14, 68, 28, 8);
    ctx.fill();

    // 鼓面（奶油白）
    ctx.fillStyle = '#f8f5f0';
    ctx.beginPath();
    ctx.ellipse(0, -14, 34, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d6b479';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // 木框装饰边 + 隐蔽微彩蛋：极小的小狼爪印涂鸦贴纸
    ctx.fillStyle = '#a8764b';
    ctx.fillRect(-34, 6, 68, 7);

    // 小狼爪印涂鸦贴纸（奶油小圆贴 + 棕色小爪印）
    ctx.save();
    ctx.translate(15, 2);
    ctx.fillStyle = '#fff9ec';
    ctx.beginPath();
    ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5c4033';
    ctx.beginPath();
    ctx.ellipse(0, 1.5, 2.4, 2, 0, 0, Math.PI * 2);
    ctx.fill();
    [
      [-2.4, -1.6],
      [0, -2.5],
      [2.4, -1.6],
    ].forEach(([px, py]) => {
      ctx.beginPath();
      ctx.arc(px, py, 1.05, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
    ctx.restore();

    // 右侧小铜镲
    ctx.save();
    ctx.translate(cx + 48, cy + 28);
    ctx.strokeStyle = '#c8b48a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.lineTo(0, -54);
    ctx.stroke();

    ctx.translate(0, -54);
    ctx.rotate(Math.sin(time * 24) * anim.cymbalSwing * 0.25 - 0.12);
    ctx.fillStyle = '#f5cb5c';
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff2b2';
    ctx.beginPath();
    ctx.ellipse(0, -2, 8, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawFairyLights(cx, cy) {
    ctx.save();
    ctx.strokeStyle = '#47311e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 92, cy - 8);
    ctx.quadraticCurveTo(cx, cy + 26, cx + 92, cy - 8);
    ctx.stroke();

    const bulbs = 9;
    const colors = ['#ffd166', '#ff8fab', '#72efdd', '#ffd166', '#ffe680', '#ff8fab', '#ffd166', '#72efdd', '#ffd166'];
    for (let i = 0; i < bulbs; i++) {
      const t = (i + 0.5) / bulbs;
      const inv = 1 - t;
      const bx = inv * inv * (cx - 92) + 2 * inv * t * cx + t * t * (cx + 92);
      const by = inv * inv * (cy - 8) + 2 * inv * t * (cy + 26) + t * t * (cy - 8);
      const isLit = i < anim.lightsLitCount;

      if (isLit) {
        const g = ctx.createRadialGradient(bx, by, 1, bx, by, 16);
        g.addColorStop(0, 'rgba(255, 224, 130, 0.85)');
        g.addColorStop(1, 'rgba(255, 224, 130, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx, by, 16, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = isLit ? colors[i] : 'rgba(130, 146, 168, 0.45)';
      ctx.beginPath();
      ctx.arc(bx, by, isLit ? 5 : 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** 隐蔽微彩蛋：木桩脚下冒热气的热美式咖啡杯 */
  function drawCoffeeCup(x, y) {
    const shake = Math.sin(time * 42) * anim.coffeeShake * 5;
    ctx.save();
    ctx.translate(x + shake, y);
    ctx.rotate(anim.coffeeShake * 0.12 * Math.sin(time * 36));

    ctx.fillStyle = 'rgba(22, 34, 56, 0.16)';
    ctx.beginPath();
    ctx.ellipse(0, 13, 14, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 纸杯主体
    ctx.fillStyle = '#fffdf7';
    ctx.beginPath();
    ctx.moveTo(-10, -10);
    ctx.lineTo(10, -10);
    ctx.lineTo(8, 12);
    ctx.lineTo(-8, 12);
    ctx.closePath();
    ctx.fill();

    // 焦糖防烫杯套
    ctx.fillStyle = '#a47148';
    ctx.fillRect(-9.2, -2, 18.4, 8);

    // 白色杯盖
    ctx.fillStyle = '#f2ece1';
    ctx.beginPath();
    ctx.roundRect(-11.5, -14, 23, 5, 2.5);
    ctx.fill();
    ctx.restore();
  }

  function drawSteam() {
    for (const p of coffeeSteam) {
      const a = (p.life / p.maxLife) * 0.45;
      ctx.fillStyle = `rgba(255, 252, 245, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawFloatingNotes() {
    ctx.save();
    ctx.font = '800 18px system-ui';
    ctx.textAlign = 'center';
    for (const n of floatingNotes) {
      ctx.globalAlpha = Math.max(0, n.life / n.maxLife);
      ctx.fillStyle = '#ffe599';
      ctx.fillText(n.glyph, n.x, n.y);
    }
    ctx.restore();
  }

  function drawSparkles() {
    for (const s of sparkles) {
      ctx.save();
      const alpha = Math.max(0, Math.min(1, s.life));
      ctx.globalAlpha = s.isInk ? alpha * 0.88 : alpha;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
      if (s.isInk) {
        // 圆润微透明果冻彩墨高光点与伴生小墨珠
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.beginPath();
        ctx.arc(s.x - s.size * 0.3, s.y - s.size * 0.3, Math.max(0.9, s.size * 0.26), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(
          s.x + Math.cos(s.subAngle) * (s.size * 1.45),
          s.y + Math.sin(s.subAngle) * (s.size * 1.45),
          s.size * 0.36,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawSnowflakes() {
    for (const f of snowflakes) {
      ctx.fillStyle = `rgba(248, 245, 240, ${f.alpha})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function loop(now) {
    if (destroyed) return;
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    update(dt);
    render();
    rafId = requestAnimationFrame(loop);
  }

  const onResize = () => resize();
  window.addEventListener('resize', onResize);

  padBtnEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    handleBeatTap();
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (!freePlayReady || phase !== 'done' || time - lastFreeHit < 0.1) return;
    const rect = canvas.getBoundingClientRect();
    const px = (e.clientX - rect.left) * width / rect.width;
    const py = (e.clientY - rect.top) * height / rect.height;
    const cx = width * 0.5, cy = height * 0.52;
    const drumHit = Math.abs(px - (cx - 18)) < 38 && Math.abs(py - (cy - 12)) < 30;
    const cymbalHit = Math.abs(px - (cx + 48)) < 30 && Math.abs(py - (cy - 38)) < 24;
    if (!drumHit && !cymbalHit) return;
    e.preventDefault(); audio.unlock(); lastFreeHit = time;
    if (cymbalHit) { audio.playCrashCymbal(0, 0.1); anim.cymbalSwing = 1; }
    else { audio.playSnare(0, 0.16); anim.drumHit = 1; }
    anim.penguinBounce = 0.7; anim.penguinTilt = cymbalHit ? 0.14 : -0.14;
    spawnSparkles(px, py - 12, 8, '#ffd166', { mixFestiveInk: true });
    spawnNote(px, py - 20);
    const firstEgg = discoverEgg('drum');
    if (firstEgg || !freePlayGreeted) {
      freePlayGreeted = true;
      dialogue.toast('嘿嘿，舞台交给你啦，想怎么敲都行！', {
        speaker: '小企鹅',
        voice: 'penguin',
        holdMs: 2800,
      });
    }
  });

  container.querySelector('#drum-btn-replay')?.addEventListener('click', () => {
    audio.unlock();
    audio.playTap();
    startIntro();
  });

  container.querySelector('#drum-btn-next')?.addEventListener('click', () => {
    audio.unlock();
    audio.playTap();
    onGoNextStop?.(nextStopId);
  });

  container.querySelector('#drum-btn-back')?.addEventListener('click', () => {
    audio.unlock();
    audio.playTap();
    onReturnTown?.();
  });

  resize();
  rafId = requestAnimationFrame(loop);
  if (store.isCompleted('drum')) {
    phase = 'done'; freePlayReady = true; hidePad();
    anim.mood = 'cool'; anim.sunglassesActive = true; anim.sunglassesY = 0; anim.lightsLitCount = 9;
    updateDots(4); finishBarEl.classList.remove('hidden');
  } else startIntro();

  return () => {
    destroyed = true;
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener('resize', onResize);
    audio.stopAllMusic();
    container.innerHTML = '';
  };
}
