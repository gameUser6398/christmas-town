/**
 * 压轴结算剧场 · 动态彩墨微缩短片兜底模块
 * - 当 ./assets/video/splatoon_christmas_finale.mp4 已放入时，主播放器优先有声播放真实 AI 短片；
 * - 当视频尚未放入或弱网加载失败时，无缝切换为本 Canvas + Web Audio 15.5 秒「章章圣诞打工喷墨点亮小镇」完整演出，
 *   确保任何时刻点开都有热闹、有声、闭环的跨界高潮体验。
 */

import { audio } from '../core/audio.js';

const TOTAL_DURATION = 15.2;
const INK_COLORS = ['#ff4d6d', '#2ec4b6', '#ffd166'];

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function mountFinaleFallbackShow({ canvas, onEnded }) {
  if (!canvas || !canvas.getContext) {
    return { stop() {}, restart() {} };
  }
  const ctx = canvas.getContext('2d');
  let destroyed = false;
  let rafId = null;
  let width = 360;
  let height = 560;
  let dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  let elapsed = 0;
  let lastFrame = performance.now();
  let endedFired = false;
  let stampSoundPlayed = false;
  let dropSoundPlayed = false;
  let musicTimers = [];

  const stars = Array.from({ length: 38 }, (_, i) => ({
    nx: (i * 0.37 + 0.13) % 1,
    ny: ((i * 0.61 + 0.07) % 1) * 0.52,
    r: 1 + (i % 3) * 0.7,
    phase: i * 1.1,
  }));

  const snow = Array.from({ length: 44 }, (_, i) => ({
    nx: (i * 0.29 + 0.05) % 1,
    ny: (i * 0.43) % 1,
    r: 1.2 + (i % 3) * 0.9,
    speed: 0.04 + (i % 4) * 0.015,
    phase: i * 0.8,
  }));

  const octos = [
    { id: 0, color: '#ff4d6d', homeNx: 0.22, homeNy: 0.65, delay: 0.85 },
    { id: 1, color: '#ffd166', homeNx: 0.5, homeNy: 0.665, delay: 1.15 },
    { id: 2, color: '#2ec4b6', homeNx: 0.78, homeNy: 0.65, delay: 1.45 },
  ];

  const inkDroplets = [];
  const snowSplats = [];
  const fireworks = [];
  let nextSprayAt = 3.3;
  let nextFireworkAt = 5.0;

  function resize() {
    const w = canvas.clientWidth || 340;
    const h = canvas.clientHeight || 520;
    width = w;
    height = h;
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }

  function clearMusicTimers() {
    musicTimers.forEach((id) => clearTimeout(id));
    musicTimers = [];
  }

  function scheduleSoundtrack() {
    clearMusicTimers();
    const at = (sec, fn) => {
      const id = setTimeout(() => {
        if (!destroyed) fn();
      }, Math.max(0, sec * 1000));
      musicTimers.push(id);
    };

    // 开场小飞机掠过与空投音效
    at(0.15, () => audio.playWhoosh?.(0.5, 950));
    at(0.9, () => audio.playParachuteDrop?.());
    at(1.2, () => audio.playParachuteDrop?.());
    at(1.5, () => audio.playParachuteDrop?.());

    // 3.4s 起：欢快祭典彩墨 × 圣诞铃儿响叮当庆典合奏
    at(3.35, () => audio.playInkSplatPop?.());
    const melody = [
      // Jingle Bells × 祭典切分高潮
      [659.25, 3.5], [659.25, 3.74], [659.25, 3.98],
      [659.25, 4.38], [659.25, 4.62], [659.25, 4.86],
      [659.25, 5.26], [783.99, 5.5], [523.25, 5.74], [587.33, 5.98], [659.25, 6.22],
      [698.46, 6.75], [698.46, 6.99], [698.46, 7.23], [698.46, 7.47],
      [698.46, 7.75], [659.25, 7.99], [659.25, 8.23], [659.25, 8.47],
      [783.99, 8.75], [783.99, 8.99], [698.46, 9.23], [587.33, 9.47], [523.25, 9.75],
      // 欢呼上行琶音
      [523.25, 10.35], [659.25, 10.52], [783.99, 10.69], [1046.5, 10.88],
    ];
    melody.forEach(([freq, sec], i) => {
      at(sec, () => {
        audio.playXylophone?.(freq, 0, 0.32, 0.16);
        if (i % 3 === 0) audio.playKick?.(0, 0.16);
        if (i % 3 === 2) audio.playSnare?.(0, 0.12);
      });
    });
    at(4.4, () => audio.playSleighBells?.(0, 3));
    at(6.8, () => audio.playSleighBells?.(0, 3));
    at(9.6, () => audio.playTreeLightUp?.());
  }

  function resetState() {
    elapsed = 0;
    endedFired = false;
    stampSoundPlayed = false;
    dropSoundPlayed = false;
    inkDroplets.length = 0;
    snowSplats.length = 0;
    fireworks.length = 0;
    nextSprayAt = 3.3;
    nextFireworkAt = 5.0;
    lastFrame = performance.now();
    scheduleSoundtrack();
  }

  /**
   * 计算雪地喷涂 "Merry Christmas!" 进度与当前笔刷坐标（4.2s ~ 9.6s 从左到右分两行喷在前景雪地上）
   */
  function getSnowGraffitiProgress() {
    return clamp((elapsed - 4.2) / 5.4, 0, 1);
  }

  function getSnowGraffitiCursor(prog) {
    const line1Y = height * 0.742;
    const line2Y = height * 0.814;
    if (prog <= 0.42) {
      const t = prog / 0.42;
      return {
        x: lerp(width * 0.28, width * 0.72, t),
        y: line1Y + Math.sin(t * Math.PI * 5) * 2.5,
        color: '#ff4d6d',
      };
    }
    const t = (prog - 0.42) / 0.58;
    return {
      x: lerp(width * 0.17, width * 0.83, t),
      y: line2Y + Math.sin(t * Math.PI * 7) * 2.5,
      color: t < 0.52 ? '#2ec4b6' : '#f59e0b',
    };
  }

  function getOctoLivePos(o) {
    const bx = o.homeNx * width;
    const by = o.homeNy * height;
    // 喷字阶段让对应颜色的章章小跑跟进笔刷位置，在文字后上方往雪地上喷涂彩墨
    if (elapsed >= 4.1 && elapsed <= 10.0) {
      const prog = getSnowGraffitiProgress();
      const cur = getSnowGraffitiCursor(prog);
      const activeId = prog <= 0.42 ? 0 : prog <= 0.72 ? 2 : 1;
      if (o.id === activeId) {
        const blend = elapsed < 4.45 ? (elapsed - 4.1) / 0.35 : elapsed > 9.6 ? (10.0 - elapsed) / 0.4 : 1;
        const k = clamp(blend, 0, 1);
        const targetX = clamp(cur.x - 12, width * 0.15, width * 0.85);
        const targetY = height * 0.668;
        return { x: lerp(bx, targetX, k), y: lerp(by, targetY, k) };
      }
    }
    return { x: bx, y: by };
  }

  function spawnInkArc() {
    const prog = getSnowGraffitiProgress();
    const sprayingText = elapsed >= 4.2 && elapsed <= 9.65 && Math.random() < 0.7;

    if (sprayingText) {
      const cur = getSnowGraffitiCursor(prog);
      const activeIdx = prog <= 0.42 ? 0 : prog <= 0.72 ? 2 : 1;
      const shooter = octos[activeIdx];
      const pos = getOctoLivePos(shooter);
      inkDroplets.push({
        sx: pos.x,
        sy: pos.y - 8,
        tx: cur.x + (Math.random() - 0.5) * 14,
        ty: cur.y + (Math.random() - 0.5) * 7,
        t: 0,
        dur: 0.26 + Math.random() * 0.09,
        color: cur.color,
        r: 4.2 + Math.random() * 2.6,
        onTree: false,
        isTextSpray: true,
      });
      return;
    }

    const shooter = octos[Math.floor(Math.random() * octos.length)];
    const pos = getOctoLivePos(shooter);
    const sx = pos.x;
    const sy = pos.y - 14;
    const toTree = Math.random() < 0.78;
    const tx = toTree
      ? width * (0.5 + (Math.random() - 0.5) * 0.24)
      : width * (0.12 + Math.random() * 0.76);
    const ty = toTree
      ? height * (0.26 + Math.random() * 0.28)
      : height * (0.61 + Math.random() * 0.07);
    const dur = 0.5 + Math.random() * 0.18;
    inkDroplets.push({
      sx,
      sy,
      tx,
      ty,
      t: 0,
      dur,
      color: shooter.color,
      r: 4.8 + Math.random() * 3.2,
      onTree: toTree,
      isTextSpray: false,
    });
  }

  function spawnFirework() {
    const fx = width * (0.18 + Math.random() * 0.64);
    const fy = height * (0.14 + Math.random() * 0.22);
    const color = INK_COLORS[Math.floor(Math.random() * INK_COLORS.length)];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const sp = 38 + Math.random() * 44;
      fireworks.push({
        x: fx,
        y: fy,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: 2.6 + Math.random() * 2.2,
        color,
        life: 1.25,
        maxLife: 1.25,
      });
    }
    audio.playOrnamentHang?.();
  }

  function update(dt) {
    elapsed += dt;

    if (!dropSoundPlayed && elapsed >= 2.3) {
      dropSoundPlayed = true;
      audio.playInkSplatPop?.();
    }

    if (elapsed >= 3.3 && elapsed <= 10.8 && elapsed >= nextSprayAt) {
      nextSprayAt += 0.22;
      spawnInkArc();
      if (Math.random() < 0.55) spawnInkArc();
    }

    if (elapsed >= 4.8 && elapsed <= 13.4 && elapsed >= nextFireworkAt) {
      nextFireworkAt += 1.05;
      spawnFirework();
    }

    if (!stampSoundPlayed && elapsed >= 11.8) {
      stampSoundPlayed = true;
      audio.playStampClear?.();
    }

    for (let i = inkDroplets.length - 1; i >= 0; i--) {
      const d = inkDroplets[i];
      d.t += dt / d.dur;
      if (d.t >= 1) {
        if (!d.isTextSpray && snowSplats.length < 34) {
          snowSplats.push({
            x: d.tx,
            y: d.ty,
            r: (d.onTree ? 6.5 : 9) + Math.random() * 4,
            color: d.color,
            onTree: d.onTree,
            born: elapsed,
          });
        }
        inkDroplets.splice(i, 1);
      }
    }

    for (let i = fireworks.length - 1; i >= 0; i--) {
      const f = fireworks[i];
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += 32 * dt;
      f.life -= dt;
      if (f.life <= 0) fireworks.splice(i, 1);
    }

    for (const s of snow) {
      s.ny = (s.ny + s.speed * dt) % 1;
    }

    if (!endedFired && elapsed >= TOTAL_DURATION) {
      endedFired = true;
      onEnded?.();
    }
  }

  function drawJellyBlob(x, y, r, color, alpha = 0.9, squashY = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.scale(1, squashY);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.32, -r * 0.32, r * 0.28, r * 0.16, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCuteOctoling(x, y, color, bouncePhase) {
    const hop = Math.abs(Math.sin(elapsed * 7.5 + bouncePhase)) * 7;
    ctx.save();
    ctx.translate(x, y - hop);

    // 投影
    ctx.fillStyle = 'rgba(16, 26, 46, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 14 + hop, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 圆滚滚果冻章鱼/鱿鱼身体与小触手脚
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, -1, 14.5, Math.PI, 0);
    ctx.lineTo(14.5, 8);
    ctx.quadraticCurveTo(9, 14, 5, 9);
    ctx.quadraticCurveTo(0, 14, -5, 9);
    ctx.quadraticCurveTo(-9, 14, -14.5, 8);
    ctx.closePath();
    ctx.fill();

    // 果冻高光
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(-5.5, -6.5, 3.8, 2.1, -0.5, 0, Math.PI * 2);
    ctx.fill();

    // 酷萌连体眼罩与发光大眼睛
    ctx.fillStyle = '#1b2436';
    ctx.beginPath();
    ctx.roundRect(-10.5, -4.5, 21, 7.5, 3.6);
    ctx.fill();
    ctx.fillStyle = '#fffdf7';
    ctx.beginPath();
    ctx.arc(-4.8, -0.8, 3.1, 0, Math.PI * 2);
    ctx.arc(4.8, -0.8, 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b2436';
    ctx.beginPath();
    ctx.arc(-4.3, -0.8, 1.4, 0, Math.PI * 2);
    ctx.arc(4.3, -0.8, 1.4, 0, Math.PI * 2);
    ctx.fill();

    // 迷你圣诞帽
    ctx.fillStyle = '#d94f4f';
    ctx.beginPath();
    ctx.moveTo(-10, -12);
    ctx.lineTo(2, -26);
    ctx.lineTo(10, -12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fffdf7';
    ctx.beginPath();
    ctx.roundRect(-11.5, -14, 23, 4.5, 2.2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(2, -26.5, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawTownFriends(groundY) {
    // 背景欢呼的小企鹅、小猫与小白熊剪影彩蛋
    const cheer = Math.abs(Math.sin(elapsed * 6.2)) * 4;
    // 左后方小企鹅
    ctx.save();
    ctx.translate(width * 0.14, groundY - 4 - cheer);
    ctx.fillStyle = '#2b3c57';
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8f5f0';
    ctx.beginPath();
    ctx.ellipse(0, 2, 6.5, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d94f4f';
    ctx.fillRect(-7, -3, 14, 3);
    ctx.restore();

    // 右后方小白熊
    ctx.save();
    ctx.translate(width * 0.86, groundY - 4 - cheer * 0.8);
    ctx.fillStyle = '#fffdf7';
    ctx.beginPath();
    ctx.ellipse(0, 1, 10.5, 11, 0, 0, Math.PI * 2);
    ctx.arc(-6.5, -9, 3.2, 0, Math.PI * 2);
    ctx.arc(6.5, -9, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d94f4f';
    ctx.fillRect(-7.5, -1, 15, 3);
    ctx.restore();
  }

  function drawPlazaTree(cx, baseY, litProgress) {
    const treeH = height * 0.34;
    const topY = baseY - treeH;
    const halfW = Math.min(width * 0.27, treeH * 0.46);

    if (litProgress > 0.05) {
      const glow = ctx.createRadialGradient(cx, baseY - treeH * 0.5, 10, cx, baseY - treeH * 0.5, halfW * 1.7);
      glow.addColorStop(0, `rgba(255, 214, 112, ${(0.45 * litProgress).toFixed(2)})`);
      glow.addColorStop(1, 'rgba(255, 214, 112, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, baseY - treeH * 0.5, halfW * 1.7, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#7c5132';
    ctx.beginPath();
    ctx.roundRect(cx - 9, baseY - 12, 18, 22, 4);
    ctx.fill();

    const tiers = [
      { yf: 1.0, hf: 0.4, wf: 1.0 },
      { yf: 0.73, hf: 0.36, wf: 0.8 },
      { yf: 0.48, hf: 0.33, wf: 0.6 },
      { yf: 0.26, hf: 0.28, wf: 0.4 },
    ];
    tiers.forEach((t) => {
      const ly = topY + t.yf * treeH;
      const lh = t.hf * treeH;
      const lw = t.wf * halfW;
      ctx.fillStyle = '#2f5e46';
      ctx.beginPath();
      ctx.moveTo(cx, ly - lh);
      ctx.quadraticCurveTo(cx + lw, ly - 6, cx + lw, ly);
      ctx.quadraticCurveTo(cx, ly + 10, cx - lw, ly);
      ctx.quadraticCurveTo(cx - lw, ly - 6, cx, ly - lh);
      ctx.fill();
    });

    // 树上点亮的彩墨灯珠与金鲑鱼卵吊球
    for (let i = 0; i < 12; i++) {
      const p = (i + 0.5) / 12;
      if (1 - p > litProgress + 0.08) continue;
      const y = topY + treeH * (0.2 + p * 0.72);
      const w = halfW * (0.16 + p * 0.72);
      const x = cx + Math.sin(i * 1.9) * w * 0.8;
      const c = INK_COLORS[i % INK_COLORS.length];
      drawJellyBlob(x, y, 4.2, c, 0.95, 1);
    }

    // 树顶星
    const starScale = 1 + (litProgress > 0.85 ? Math.sin(elapsed * 6) * 0.12 : 0);
    ctx.save();
    ctx.translate(cx, topY - 8);
    ctx.scale(starScale, starScale);
    ctx.fillStyle = litProgress > 0.7 ? '#ffe680' : '#c9a959';
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a1 = (i * 2 * Math.PI) / 5 - Math.PI / 2;
      const a2 = a1 + Math.PI / 5;
      ctx.lineTo(Math.cos(a1) * 14, Math.sin(a1) * 14);
      ctx.lineTo(Math.cos(a2) * 6.2, Math.sin(a2) * 6.2);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /**
   * 在前景雪地上绘制由章章们实时喷涂出来的果冻彩墨街头涂鸦字 "Merry Christmas!"
   */
  function drawSnowMerryChristmasGraffiti() {
    const prog = getSnowGraffitiProgress();
    if (prog <= 0.005) return;

    const line1Prog = clamp(prog / 0.42, 0, 1);
    const line2Prog = clamp((prog - 0.42) / 0.58, 0, 1);

    const cx = width * 0.5;
    const line1Y = height * 0.742;
    const line2Y = height * 0.814;
    const size1 = Math.round(Math.min(width * 0.112, height * 0.064, 40));
    const size2 = Math.round(Math.min(width * 0.104, height * 0.059, 37));

    // 围绕雪地涂鸦字的伴生果冻小墨点（随喷涂进度逐颗绽开）
    const accentDots = [
      { at: 0.08, x: cx - size1 * 1.95, y: line1Y - 8, r: 5.0, c: '#ffd166' },
      { at: 0.24, x: cx - size1 * 0.35, y: line1Y - size1 * 0.52, r: 3.6, c: '#2ec4b6' },
      { at: 0.4, x: cx + size1 * 1.92, y: line1Y - 3, r: 5.4, c: '#ff4d6d' },
      { at: 0.54, x: cx - size2 * 2.95, y: line2Y + 4, r: 5.2, c: '#2ec4b6' },
      { at: 0.76, x: cx + size2 * 0.5, y: line2Y + size2 * 0.44, r: 4.0, c: '#ff4d6d' },
      { at: 0.96, x: cx + size2 * 2.98, y: line2Y - 5, r: 5.8, c: '#ffd166' },
    ];
    for (const d of accentDots) {
      if (prog >= d.at) {
        const pop = clamp((prog - d.at) / 0.08, 0, 1);
        drawJellyBlob(d.x, d.y, d.r * pop, d.c, 0.9, 0.68);
      }
    }

    const drawInkWord = (word, y, fontSize, revealRatio, mainGradStops, strokeCol, tiltRad) => {
      if (revealRatio <= 0) return;
      ctx.save();
      ctx.translate(cx, y);
      ctx.rotate(tiltRad);
      // 俯视雪地透视微压扁质感
      ctx.scale(1, 0.86);

      const clipHalfW = width * 0.46;
      const revealRight = -clipHalfW + clipHalfW * 2 * revealRatio;
      ctx.beginPath();
      ctx.rect(-clipHalfW, -fontSize * 1.15, revealRight + clipHalfW, fontSize * 2.3);
      ctx.clip();

      ctx.font = `900 ${fontSize}px "Arial Rounded MT Bold", "PingFang SC", Georgia, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      // 1) 积雪融化凹陷浅阴影（让彩墨真正贴合嵌在雪地表面）
      ctx.strokeStyle = 'rgba(150, 172, 202, 0.68)';
      ctx.lineWidth = fontSize * 0.34;
      ctx.strokeText(word, 0, 3.5);

      // 2) 奶油雪边厚描边（圆润街头喷漆立体感）
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = fontSize * 0.27;
      ctx.strokeText(word, 0, 0);

      // 3) 饱满果冻彩墨渐变填充
      const grad = ctx.createLinearGradient(-clipHalfW * 0.75, -fontSize * 0.4, clipHalfW * 0.75, fontSize * 0.4);
      mainGradStops.forEach(([stop, col]) => grad.addColorStop(stop, col));
      ctx.fillStyle = grad;
      ctx.strokeStyle = grad;
      ctx.lineWidth = fontSize * 0.08;
      ctx.strokeText(word, 0, 0);
      ctx.fillText(word, 0, 0);

      // 4) 果冻墨水表面晶莹高光层
      ctx.save();
      ctx.beginPath();
      ctx.rect(-clipHalfW, -fontSize * 0.56, clipHalfW * 2, fontSize * 0.42);
      ctx.clip();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.fillText(word, -0.8, -1.5);
      ctx.restore();

      ctx.restore();
    };

    // 第一行雪地彩墨：莓果圣诞红 × 暖橙金 "Merry"
    drawInkWord(
      'Merry',
      line1Y,
      size1,
      line1Prog,
      [
        [0, '#ff4d6d'],
        [0.55, '#ff6b6b'],
        [1, '#f59e0b'],
      ],
      '#fff9eb',
      -0.032
    );

    // 第二行雪地彩墨：荧光松绿 × 香槟金 × 圣诞红 "Christmas!"
    drawInkWord(
      'Christmas!',
      line2Y,
      size2,
      line2Prog,
      [
        [0, '#1fb8a9'],
        [0.48, '#2ec4b6'],
        [0.78, '#f59e0b'],
        [1, '#ff4d6d'],
      ],
      '#fff9eb',
      -0.018
    );

    // 正在喷涂时的湿润彩墨笔刷溅花光点
    if (prog > 0.01 && prog < 0.99) {
      const cur = getSnowGraffitiCursor(prog);
      const pulse = 1 + Math.sin(elapsed * 24) * 0.25;
      drawJellyBlob(cur.x, cur.y, 6.0 * pulse, cur.color, 0.94, 0.72);
    }
  }

  function drawPlaneFlyby() {
    if (elapsed > 3.5) return;
    const p = elapsed / 3.2;
    const px = lerp(-50, width + 60, p);
    const py = height * 0.17 + Math.sin(p * Math.PI * 2) * 10;
    ctx.save();
    ctx.translate(px, py);
    ctx.fillStyle = '#f8f5f0';
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d94f4f';
    ctx.fillRect(-15, -2.5, 30, 5);
    ctx.beginPath();
    ctx.roundRect(-23, -10, 8, 11, 2.5);
    ctx.fill();
    ctx.fillStyle = '#e09f5a';
    ctx.beginPath();
    ctx.arc(0, -9, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function render() {
    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. 夜空与祭典极光
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#0d1628');
    sky.addColorStop(0.55, '#182a4a');
    sky.addColorStop(1, '#243e66');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    const festGlow = clamp((elapsed - 3.5) / 5.5, 0, 1);
    if (festGlow > 0) {
      const aur = ctx.createLinearGradient(0, height * 0.06, width, height * 0.34);
      aur.addColorStop(0, `rgba(255, 77, 109, ${(0.18 * festGlow).toFixed(2)})`);
      aur.addColorStop(0.5, `rgba(255, 209, 102, ${(0.18 * festGlow).toFixed(2)})`);
      aur.addColorStop(1, `rgba(46, 196, 182, ${(0.2 * festGlow).toFixed(2)})`);
      ctx.fillStyle = aur;
      ctx.fillRect(0, 0, width, height * 0.44);
    }

    for (const s of stars) {
      const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(elapsed * 2.5 + s.phase));
      ctx.fillStyle = `rgba(255, 245, 214, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.nx * width, s.ny * height, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 彩墨烟花
    for (const f of fireworks) {
      drawJellyBlob(f.x, f.y, f.r, f.color, clamp(f.life / f.maxLife, 0, 1), 1);
    }

    // 2. 积雪广场（留出宽阔洁白的前景雪地供章章们喷涂 Merry Christmas!）
    const groundY = height * 0.615;
    ctx.fillStyle = '#f6f2ea';
    ctx.beginPath();
    ctx.moveTo(0, groundY + 12);
    ctx.quadraticCurveTo(width * 0.5, groundY - 22, width, groundY + 12);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    // 雪地后方点缀的果冻彩墨斑点
    for (const sp of snowSplats) {
      if (!sp.onTree) {
        drawJellyBlob(sp.x, sp.y, sp.r, sp.color, 0.82, 0.52);
      }
    }

    drawTownFriends(groundY + 2);

    // 3. 广场中央大圣诞树（随喷墨进度层层点亮）
    const litProgress = clamp((elapsed - 3.6) / 6.2, 0, 1);
    drawPlazaTree(width * 0.5, groundY + 8, litProgress);

    for (const sp of snowSplats) {
      if (sp.onTree) {
        drawJellyBlob(sp.x, sp.y, sp.r * 0.65, sp.color, 0.9, 0.88);
      }
    }

    // 4. 小飞机空投 + 三只圣诞打工章章（边跳边往前景雪地上喷字！）
    drawPlaneFlyby();

    for (const o of octos) {
      if (elapsed < o.delay) continue;
      const dropT = clamp((elapsed - o.delay) / 1.35, 0, 1);
      const livePos = getOctoLivePos(o);
      const x = livePos.x;
      const startY = height * 0.19;
      const endY = livePos.y;
      const y = dropT < 1 ? lerp(startY, endY, 1 - Math.pow(1 - dropT, 2)) : endY;

      if (dropT < 1) {
        // 迷你降落伞
        ctx.strokeStyle = '#fffdf7';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x - 13, y - 28);
        ctx.lineTo(x - 3, y - 12);
        ctx.moveTo(x + 13, y - 28);
        ctx.lineTo(x + 3, y - 12);
        ctx.stroke();
        ctx.fillStyle = o.color;
        ctx.beginPath();
        ctx.arc(x, y - 28, 14, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
      }
      drawCuteOctoling(x, y, o.color, o.id * 1.7);
    }

    // 4.5 前景雪地上的果冻彩墨大字 "Merry Christmas!"
    drawSnowMerryChristmasGraffiti();

    // 5. 飞行中的彩墨弧线水珠（落向圣诞树与雪地涂鸦笔刷处）
    for (const d of inkDroplets) {
      const x = lerp(d.sx, d.tx, d.t);
      const arcLift = d.isTextSpray ? 28 : 68;
      const y = lerp(d.sy, d.ty, d.t) - Math.sin(d.t * Math.PI) * arcLift;
      drawJellyBlob(x, y, d.r, d.color, 0.94, 1);
    }

    // 6. 飘雪
    for (const s of snow) {
      const x = ((s.nx + Math.sin(elapsed + s.phase) * 0.03 + 1) % 1) * width;
      const y = s.ny * height;
      ctx.fillStyle = 'rgba(255, 253, 247, 0.72)';
      ctx.beginPath();
      ctx.arc(x, y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7. 顶部庆典小副标与底部熊先生商会「圣诞达标 CLEAR!」盖章（与雪地大字上下呼应不遮挡）
    if (elapsed >= 10.2) {
      const titleA = clamp((elapsed - 10.2) / 0.7, 0, 1);
      ctx.save();
      ctx.globalAlpha = titleA;
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(12, 19, 34, 0.7)';
      ctx.shadowBlur = 10;
      ctx.font = '800 13.5px "PingFang SC", system-ui, sans-serif';
      ctx.fillStyle = '#ffe599';
      ctx.fillText('✦ 雪夜圣诞小镇 × 章章彩墨特别加班 ✦', width * 0.5, height * 0.145);
      ctx.restore();
    }

    if (elapsed >= 11.8) {
      const stampT = clamp((elapsed - 11.8) / 0.24, 0, 1);
      const scale = stampT < 1 ? lerp(2.1, 0.96, stampT) : 1;
      ctx.save();
      ctx.translate(width * 0.5, height * 0.916);
      ctx.rotate(-0.055);
      ctx.scale(scale, scale);

      ctx.fillStyle = 'rgba(255, 248, 232, 0.96)';
      ctx.strokeStyle = '#d94f4f';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.roundRect(-104, -20, 208, 40, 11);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(217, 79, 79, 0.45)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-98, -15.5, 196, 31, 8);
      ctx.stroke();

      ctx.fillStyle = '#b33838';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 14.5px "PingFang SC", system-ui, sans-serif';
      ctx.fillText('🐻 圣诞特别打工 · CLEAR!', 0, 0.5);
      ctx.restore();
    }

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

  const onResize = () => resize();
  window.addEventListener('resize', onResize);
  resize();
  resetState();
  rafId = requestAnimationFrame(loop);

  return {
    restart() {
      if (destroyed) return;
      resize();
      resetState();
    },
    stop() {
      destroyed = true;
      clearMusicTimers();
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    },
  };
}
