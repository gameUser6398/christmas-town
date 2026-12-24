/**
 * 4 号剧场（总控导览）：《圣诞老人的“加班”小飞机》
 * - 微缩盒蛋/黏土箱庭圣诞小镇（高清屏 devicePixelRatio 适配）
 * - 4 个发光圣诞角落 + 完成后的暖烟囱与星星徽章
 * - 纯 Pointer Events 一笔画航线 + 单点直达 + 特技翻跟头彩蛋
 * - 空投礼物降落伞 -> 触发镜头推近进屋
 * - 全 4 角落点亮后的星空拉横幅大结局彩蛋
 */

import { audio } from '../core/audio.js';
import { dialogue } from '../core/dialogue.js';
import { store } from '../core/storage.js';
import { discoverEgg } from '../core/eggs.js';

const LANDMARKS = [
  {
    id: 'drum',
    nx: 0.26,
    ny: 0.45,
    radius: 44,
    label: '圣诞小鼓手',
    chimneyOffset: { x: 0, y: -32 },
  },
  {
    id: 'radio',
    nx: 0.74,
    ny: 0.41,
    radius: 46,
    label: '调频小猫',
    chimneyOffset: { x: 18, y: -38 },
  },
  {
    id: 'tree',
    nx: 0.29,
    ny: 0.70,
    radius: 46,
    label: '许愿圣诞树',
    chimneyOffset: { x: 0, y: -44 },
  },
  {
    id: 'window',
    nx: 0.73,
    ny: 0.67,
    radius: 46,
    label: '冬日邮递员',
    chimneyOffset: { x: -16, y: -38 },
  },
];

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * 判断两条线段是否相交（用于检测画圈特技）
 */
function segmentsIntersect(p1, p2, p3, p4) {
  const ccw = (A, B, C) => (C.y - A.y) * (B.x - A.x) > (B.y - A.y) * (C.x - A.x);
  return ccw(p1, p3, p4) !== ccw(p2, p3, p4) && ccw(p1, p2, p3) !== ccw(p1, p2, p4);
}

/**
 * 检测手绘路径是否包含“大圈圈”特技动作
 */
function detectLoopStunt(points) {
  if (points.length < 14) return { hasLoop: false, loopIndex: -1 };

  // 1) 自相交检测
  for (let i = 0; i < points.length - 10; i++) {
    for (let j = i + 8; j < points.length - 1; j++) {
      if (segmentsIntersect(points[i], points[i + 1], points[j], points[j + 1])) {
        const mid = Math.floor((i + j) / 2);
        return { hasLoop: true, loopIndex: mid };
      }
    }
  }

  // 2) 累计转角检测（画了接近 300 度的大弧圈也算特技！）
  let totalTurn = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const v1x = points[i].x - points[i - 1].x;
    const v1y = points[i].y - points[i - 1].y;
    const v2x = points[i + 1].x - points[i].x;
    const v2y = points[i + 1].y - points[i].y;
    const a1 = Math.atan2(v1y, v1x);
    const a2 = Math.atan2(v2y, v2x);
    let diff = a2 - a1;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    totalTurn += diff;
    if (Math.abs(totalTurn) >= Math.PI * 1.65) {
      return { hasLoop: true, loopIndex: i };
    }
  }

  return { hasLoop: false, loopIndex: -1 };
}

/**
 * 将手绘点列重采样为等距平滑路径，确保飞行速度均匀流畅
 */
function resamplePath(rawPoints, step = 6) {
  if (rawPoints.length < 2) return rawPoints.slice();
  const out = [{ ...rawPoints[0] }];
  let acc = 0;
  for (let i = 1; i < rawPoints.length; i++) {
    let prev = rawPoints[i - 1];
    const curr = rawPoints[i];
    let segLen = dist(prev, curr);
    while (acc + segLen >= step) {
      const remain = step - acc;
      const t = remain / segLen;
      const nx = lerp(prev.x, curr.x, t);
      const ny = lerp(prev.y, curr.y, t);
      const pt = { x: nx, y: ny };
      out.push(pt);
      prev = pt;
      segLen = dist(prev, curr);
      acc = 0;
    }
    acc += segLen;
  }
  const last = rawPoints[rawPoints.length - 1];
  if (dist(out[out.length - 1], last) > 1) {
    out.push({ ...last });
  }
  return out;
}

/**
 * 生成从起点到终点的弧形航线（用于单点直达或续飞下一站）
 */
function buildArcPath(from, to, lift = 58) {
  const midX = (from.x + to.x) * 0.5;
  const midY = Math.min(from.y, to.y) - lift;
  const pts = [];
  const steps = 36;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    pts.push({
      x: inv * inv * from.x + 2 * inv * t * midX + t * t * to.x,
      y: inv * inv * from.y + 2 * inv * t * midY + t * t * to.y,
    });
  }
  return resamplePath(pts, 6);
}

export class TownScene {
  constructor({ canvas, onArriveLandmark, onFinaleComplete }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onArriveLandmark = onArriveLandmark;
    this.onFinaleComplete = onFinaleComplete;
    this.meteors = [];
    this.lastMoonTap = -10;
    this.moonTapCount = 0;
    this.snowmanWiggle = 0;

    this.width = 390;
    this.height = 720;
    this.dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.active = true;
    this.time = 0;
    this.lastFrame = performance.now();

    // 背景星空与多景深雪花
    this.stars = [];
    this.snowflakes = [];
    this.smokeParticles = [];
    this.sparkles = [];
    this.trailStars = [];

    // 交互与航线状态
    this.mode = 'idle'; // idle | drawing | flying | airdropping | finale
    this.isPointerDown = false;
    this.activePointerId = null;
    this.pointerStart = null;
    this.totalDragDist = 0;
    this.rawPath = [];
    this.selectedQueue = [];
    this.landmarkPulse = { drum: 0, radio: 0, tree: 0, window: 0 };

    // 柴犬机长小飞机状态
    this.plane = {
      x: 195,
      y: 135,
      angle: 0,
      propAngle: 0,
      roll: 0,
      scale: 1,
      homeX: 195,
      homeY: 135,
    };

    // 飞行任务
    this.flight = null;
    this.parachute = null;
    this.finale = null;

    this._initParticles();
    this._bindEvents();
    this.resize();
    this._loop(performance.now());
  }

  _initParticles() {
    this.stars = Array.from({ length: 42 }, () => ({
      nx: Math.random(),
      ny: Math.random() * 0.42,
      r: 0.8 + Math.random() * 1.8,
      phase: Math.random() * Math.PI * 2,
      speed: 1.2 + Math.random() * 2.2,
    }));

    // 三层景深雪花（远景细雪 / 中景飘雪 / 近景柔焦大雪）
    this.snowflakes = Array.from({ length: 64 }, (_, i) => {
      const layer = i < 28 ? 0 : i < 54 ? 1 : 2;
      return {
        x: Math.random() * 430,
        y: Math.random() * 860,
        r: layer === 0 ? 1.1 + Math.random() * 0.9 : layer === 1 ? 2 + Math.random() * 1.3 : 3.6 + Math.random() * 1.8,
        speedY: layer === 0 ? 14 + Math.random() * 12 : layer === 1 ? 26 + Math.random() * 18 : 42 + Math.random() * 20,
        drift: 8 + Math.random() * 14,
        phase: Math.random() * Math.PI * 2,
        alpha: layer === 0 ? 0.35 : layer === 1 ? 0.65 : 0.45,
        layer,
      };
    });
  }

  _bindEvents() {
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('blur', () => {
      if (this.isPointerDown && this.mode === 'drawing') {
        this.isPointerDown = false;
        this.activePointerId = null;
        this.mode = 'idle';
        this.rawPath = [];
        this.selectedQueue = [];
      }
    });

    this.canvas.addEventListener('pointerdown', (e) => this._onPointerDown(e));
    this.canvas.addEventListener('pointermove', (e) => this._onPointerMove(e));
    this.canvas.addEventListener('pointerup', (e) => this._onPointerUp(e));
    this.canvas.addEventListener('pointercancel', (e) => this._onPointerUp(e));
  }

  resize() {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h) return;
    // 小镇使用固定构图，所有物体与点击区域等比缩放，屏幕余量留给夜空。
    this.viewWidth = w;
    this.viewHeight = h;
    this.mapScale = Math.min(w / this.width, h / this.height);
    this.mapOffsetX = (w - this.width * this.mapScale) / 2;
    this.mapOffsetY = (h - this.height * this.mapScale) / 2;
    this.dpr = Math.min(window.devicePixelRatio || 1, 3);

    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);

    this.plane.homeX = this.width * 0.5;
    this.plane.homeY = this.height * 0.19;
    if (this.mode === 'idle') {
      this.plane.x = this.plane.homeX;
      this.plane.y = this.plane.homeY;
    }
  }

  setActive(active) {
    this.active = active;
    if (active) {
      this.resize();
      if (this.mode !== 'finale') {
        this.mode = 'idle';
        this.rawPath = [];
        this.selectedQueue = [];
        this.parachute = null;
        this.flight = null;
        this.plane.x = this.plane.homeX;
        this.plane.y = this.plane.homeY;
        this.plane.angle = 0;
        this.plane.roll = 0;
      }
    } else {
      audio.stopPlaneHum();
    }
  }

  getLandmarkPos(landmark) {
    return {
      x: landmark.nx * this.width,
      y: landmark.ny * this.height,
    };
  }

  _getCanvasPoint(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * this.viewWidth / rect.width - this.mapOffsetX) / this.mapScale,
      y: ((e.clientY - rect.top) * this.viewHeight / rect.height - this.mapOffsetY) / this.mapScale,
    };
  }

  _findHitLandmark(pt, extraPadding = 8) {
    for (const lm of LANDMARKS) {
      const pos = this.getLandmarkPos(lm);
      if (dist(pt, pos) <= lm.radius + extraPadding) {
        return lm;
      }
    }
    return null;
  }

  _onPointerDown(e) {
    if (!this.active || this.mode !== 'idle' || e?.isPrimary === false) return;
    audio.unlock();
    this.activePointerId = e?.pointerId ?? null;
    this.canvas.setPointerCapture?.(e.pointerId);

    const pt = this._getCanvasPoint(e);
    this.isPointerDown = true;
    this.mode = 'drawing';
    this.pointerStart = pt;
    this.totalDragDist = 0;
    this.rawPath = [pt];
    this.selectedQueue = [];

    const hit = this._findHitLandmark(pt, 6);
    if (hit) {
      this._selectLandmark(hit);
    }
  }

  _onPointerMove(e) {
    if (!this.isPointerDown || this.mode !== 'drawing') return;
    if (this.activePointerId !== null && e?.pointerId !== undefined && e.pointerId !== this.activePointerId) return;
    const pt = this._getCanvasPoint(e);
    const last = this.rawPath[this.rawPath.length - 1];
    const d = dist(pt, last);
    if (d < 5) return;

    this.totalDragDist += d;
    this.rawPath.push(pt);

    const hit = this._findHitLandmark(pt, 10);
    if (hit && !this.selectedQueue.includes(hit.id)) {
      this._selectLandmark(hit);
    }
  }

  _onPointerUp(e) {
    if (!this.isPointerDown || this.mode !== 'drawing') return;
    if (this.activePointerId !== null && e?.pointerId !== undefined && e.pointerId !== this.activePointerId) return;
    if (e && e.type !== 'pointercancel') this._onPointerMove(e);
    this.isPointerDown = false;
    this.activePointerId = null;
    if (e?.type === 'pointercancel') {
      this.mode = 'idle'; this.rawPath = []; this.selectedQueue = []; return;
    }

    if (this.totalDragDist < 18 && this._tryTownEgg(this.pointerStart)) {
      this.mode = 'idle'; this.rawPath = []; this.selectedQueue = []; return;
    }

    const hitStart = this.pointerStart ? this._findHitLandmark(this.pointerStart, 10) : null;

    // 情况 1：直接轻点某座小屋 -> 自动规划弧线直达
    if (this.totalDragDist < 18 && hitStart) {
      this.flyDirectlyTo(hitStart.id, []);
      return;
    }

    // 情况 2：画了航线，检查是否有大圈圈特技
    const stuntInfo = detectLoopStunt(this.rawPath);

    if (this.selectedQueue.length > 0) {
      const firstId = this.selectedQueue[0];
      const firstLm = LANDMARKS.find((l) => l.id === firstId);
      const targetPos = this.getLandmarkPos(firstLm);
      const dropPoint = { x: targetPos.x, y: targetPos.y - 54 };

      const combined = [
        { x: this.plane.x, y: this.plane.y },
        ...this.rawPath,
        dropPoint,
      ];
      const smooth = resamplePath(combined, 6);
      this._startFlight({
        points: smooth,
        targetLandmark: firstLm,
        remainingQueue: this.selectedQueue.slice(1),
        hasStunt: stuntInfo.hasLoop,
        stuntProgress: stuntInfo.hasLoop
          ? Math.min(0.62, Math.max(0.22, stuntInfo.loopIndex / Math.max(1, this.rawPath.length)))
          : -1,
      });
      return;
    }

    // 情况 3：在夜空画了个大圈圈但没圈小屋 -> 纯特技飞行彩蛋！
    if (stuntInfo.hasLoop && this.totalDragDist > 90) {
      const combined = [
        { x: this.plane.x, y: this.plane.y },
        ...this.rawPath,
        { x: this.plane.homeX, y: this.plane.homeY },
      ];
      const smooth = resamplePath(combined, 6);
      this._startFlight({
        points: smooth,
        targetLandmark: null,
        remainingQueue: [],
        hasStunt: true,
        stuntProgress: 0.42,
      });
      return;
    }

    // 未选中任何目标且未画圈 -> 轻柔复位
    this.mode = 'idle';
    this.rawPath = [];
    this.selectedQueue = [];
  }

  _selectLandmark(lm) {
    this.selectedQueue.push(lm.id);
    this.landmarkPulse[lm.id] = 1;
    audio.playRouteNode(this.selectedQueue.length - 1);

    const pos = this.getLandmarkPos(lm);
    this._spawnSparkles(pos.x, pos.y - 10, 10, '#ffd166');
  }

  /**
   * 外部或单点调用：直接起飞前往指定地标
   */
  flyDirectlyTo(landmarkId, remainingQueue = []) {
    const lm = LANDMARKS.find((l) => l.id === landmarkId);
    if (!lm) return;

    this.selectedQueue = [landmarkId, ...remainingQueue];
    this.landmarkPulse[landmarkId] = 1;
    audio.playRouteNode(0);

    const pos = this.getLandmarkPos(lm);
    const dropPoint = { x: pos.x, y: pos.y - 54 };
    const arc = buildArcPath({ x: this.plane.x, y: this.plane.y }, dropPoint, 56);
    this.rawPath = arc;

    this._startFlight({
      points: arc,
      targetLandmark: lm,
      remainingQueue,
      hasStunt: false,
      stuntProgress: -1,
    });
  }

  _startFlight({ points, targetLandmark, remainingQueue, hasStunt, stuntProgress }) {
    this.mode = 'flying';
    this.trailStars = [];
    audio.startPlaneHum();

    this.flight = {
      points,
      cursor: 0,
      speed: 255,
      targetLandmark,
      remainingQueue,
      hasStunt,
      stuntProgress,
      stuntTriggered: false,
      stuntTimer: 0,
    };
  }

  /**
   * 4 个角落全部点亮后的星空拉横幅大结局彩蛋
   */
  playGrandFinaleBanner() {
    this.mode = 'finale';
    this.rawPath = [];
    this.selectedQueue = [];
    this.flight = null;
    this.parachute = null;

    // 整组道具从画面外进场，避免第一帧在原飞机位置闪现横幅。
    this.plane.x = -(Math.min(330, this.width - 36) / 2 + 80);
    this.plane.y = this.height * 0.26;
    this.plane.angle = -0.06;
    this.plane.roll = 0;
    audio.playGrandFinaleJingle();
    this.finale = {
      elapsed: 0,
      duration: 9.0,
      fireworks: [],
      nextBurst: 0.8,
      bannerText: 'Merry Christmas! 今晚的圣诞派送圆满完成啦～祝你下一趟旅程一路晴天，永远顺风～',
    };

    dialogue.toast('Merry Christmas! 今晚的圣诞派送圆满完成啦～祝你下一趟旅程一路晴天，永远顺风～', {
      speaker: '柴犬机长',
      voice: 'shiba',
      speed: 36,
      holdMs: 6000,
    });
  }

  _tryTownEgg(pt) {
    if (!pt) return false;
    // 月亮画在全屏天空中，需先从地图坐标换回屏幕坐标。
    const sx = pt.x * this.mapScale + this.mapOffsetX;
    const sy = pt.y * this.mapScale + this.mapOffsetY;
    if (Math.hypot(sx - this.viewWidth * 0.82, sy - this.viewHeight * 0.12) < 30) {
      if (this.time - this.lastMoonTap < 0.45) return true;
      this.moonTapCount = this.time - this.lastMoonTap < 2 ? this.moonTapCount + 1 : 1;
      this.lastMoonTap = this.time;
      const count = this.moonTapCount >= 3 ? 4 : 1;
      if (count === 4) this.moonTapCount = 0;
      for (let i = 0; i < count && this.meteors.length < 8; i++) {
        this.meteors.push({ x: 0.35 + Math.random() * 0.5, y: 0.05 + Math.random() * 0.12, age: -i * 0.16, life: 1.4 });
      }
      discoverEgg('moon');
      audio.playMusicBoxNote(1318.51, 0, 0.4, 0.045);
      return true;
    }
    if (Math.hypot(pt.x - this.width * 0.4, pt.y - (this.height * 0.53 - 5)) < 25) {
      if (this.snowmanWiggle > 0.6) return true;
      this.snowmanWiggle = 1;
      this._spawnSparkles(this.width * 0.4, this.height * 0.53 - 10, 9, '#fff8eb');
      discoverEgg('snowman');
      return true;
    }
    return false;
  }

  _spawnSparkles(x, y, count = 8, color = '#ffd166') {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 28 + Math.random() * 68;
      this.sparkles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 12,
        life: 0.55 + Math.random() * 0.45,
        maxLife: 1,
        size: 2.5 + Math.random() * 3.5,
        color,
      });
    }
  }

  _loop(now) {
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    if (this.active) {
      this._update(dt);
      this._render();
    }
    requestAnimationFrame((t) => this._loop(t));
  }

  _update(dt) {
    this.time += dt;
    this.snowmanWiggle = Math.max(0, this.snowmanWiggle - dt);
    for (const meteor of this.meteors) meteor.age += dt;
    this.meteors = this.meteors.filter(meteor => meteor.age < meteor.life);
    this.plane.propAngle += dt * (this.mode === 'flying' || this.mode === 'finale' ? 38 : 18);

    Object.keys(this.landmarkPulse).forEach((k) => {
      if (this.landmarkPulse[k] > 0) {
        this.landmarkPulse[k] = Math.max(0, this.landmarkPulse[k] - dt * 2.6);
      }
    });

    for (const f of this.snowflakes) {
      f.y += f.speedY * dt;
      f.x += Math.sin(this.time * 0.9 + f.phase) * f.drift * dt;
      if (f.y > this.height + 10) {
        f.y = -10;
        f.x = Math.random() * this.width;
      }
      if (f.x < -12) f.x = this.width + 12;
      if (f.x > this.width + 12) f.x = -12;
    }

    // 已完成小屋的暖烟囱冒白烟
    if (Math.random() < dt * 7) {
      for (const lm of LANDMARKS) {
        if (store.isCompleted(lm.id) && Math.random() < 0.45) {
          const pos = this.getLandmarkPos(lm);
          this.smokeParticles.push({
            x: pos.x + lm.chimneyOffset.x + (Math.random() - 0.5) * 4,
            y: pos.y + lm.chimneyOffset.y,
            vx: 6 + Math.random() * 8,
            vy: -20 - Math.random() * 14,
            r: 4 + Math.random() * 3,
            life: 1.9,
            maxLife: 1.9,
          });
        }
      }
    }

    // 热饮小推车冒微弱热气
    if (Math.random() < dt * 3.5) {
      this.smokeParticles.push({
        x: this.width * 0.53,
        y: this.height * 0.56 - 14,
        vx: (Math.random() - 0.5) * 5,
        vy: -15 - Math.random() * 8,
        r: 2.5 + Math.random() * 2,
        life: 1.1,
        maxLife: 1.1,
      });
    }

    for (let i = this.smokeParticles.length - 1; i >= 0; i--) {
      const p = this.smokeParticles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += dt * 4.5;
      p.life -= dt;
      if (p.life <= 0) this.smokeParticles.splice(i, 1);
    }

    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const s = this.sparkles[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 40 * dt;
      s.life -= dt;
      if (s.life <= 0) this.sparkles.splice(i, 1);
    }

    for (let i = this.trailStars.length - 1; i >= 0; i--) {
      const ts = this.trailStars[i];
      ts.life -= dt;
      if (ts.life <= 0) this.trailStars.splice(i, 1);
    }

    if (this.mode === 'idle' || this.mode === 'drawing') {
      const targetX = this.plane.homeX + Math.sin(this.time * 1.15) * 26;
      const targetY = this.plane.homeY + Math.sin(this.time * 2.3) * 8;
      this.plane.x = lerp(this.plane.x, targetX, dt * 3.5);
      this.plane.y = lerp(this.plane.y, targetY, dt * 3.5);
      this.plane.angle = Math.cos(this.time * 1.15) * 0.14;
      this.plane.roll = lerp(this.plane.roll, 0, dt * 6);
    }

    if (this.mode === 'flying' && this.flight) {
      const f = this.flight;
      const stepIdx = (f.speed * dt) / 6;
      f.cursor += stepIdx;
      const idx = Math.min(f.points.length - 1, Math.floor(f.cursor));
      const nextIdx = Math.min(f.points.length - 1, idx + 1);
      const frac = f.cursor - idx;

      const p0 = f.points[idx];
      const p1 = f.points[nextIdx];
      const nx = lerp(p0.x, p1.x, frac);
      const ny = lerp(p0.y, p1.y, frac);

      const dx = nx - this.plane.x;
      const dy = ny - this.plane.y;
      if (Math.hypot(dx, dy) > 0.3) {
        const desiredAngle = Math.atan2(dy, dx);
        let diff = desiredAngle - this.plane.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.plane.angle += diff * Math.min(1, dt * 14);
      }

      this.plane.x = nx;
      this.plane.y = ny;

      if (Math.random() < 0.72) {
        this.trailStars.push({
          x: this.plane.x + (Math.random() - 0.5) * 8,
          y: this.plane.y + (Math.random() - 0.5) * 8,
          size: 2.5 + Math.random() * 3,
          life: 0.75,
          maxLife: 0.75,
        });
      }

      const progress = f.cursor / Math.max(1, f.points.length - 1);
      if (f.hasStunt && !f.stuntTriggered && progress >= f.stuntProgress) {
        f.stuntTriggered = true;
        f.stuntTimer = 0.65;
        audio.playStuntWhoosh();
        this._spawnSparkles(this.plane.x, this.plane.y, 16, '#ffd166');
        dialogue.toast('哇哦——！今天加演特技飞行吗！', {
          speaker: '柴犬机长',
          voice: 'shiba',
          holdMs: 2100,
        });
      }

      if (f.stuntTimer > 0) {
        f.stuntTimer = Math.max(0, f.stuntTimer - dt);
        this.plane.roll = (1 - f.stuntTimer / 0.65) * Math.PI * 2;
      } else {
        this.plane.roll = 0;
      }

      if (f.cursor >= f.points.length - 1) {
        audio.stopPlaneHum();
        if (f.targetLandmark) {
          this._startParachuteDrop(f.targetLandmark, f.remainingQueue);
        } else {
          this.mode = 'idle';
          this.rawPath = [];
          this.flight = null;
        }
      }
    }

    if (this.mode === 'airdropping' && this.parachute) {
      const p = this.parachute;
      p.t += dt / p.duration;
      this.plane.x += Math.cos(this.plane.angle) * 58 * dt;
      this.plane.y -= 18 * dt;

      if (p.t >= 1) {
        const { landmark, remainingQueue } = p;
        this.parachute = null;
        this.mode = 'idle';
        this.rawPath = [];
        this.selectedQueue = [];

        const pos = this.getLandmarkPos(landmark);
        this._spawnSparkles(pos.x, pos.y - 16, 16, '#ffd166');

        if (this.onArriveLandmark) {
          this.onArriveLandmark(landmark.id, {
            nx: landmark.nx,
            ny: landmark.ny,
            remainingQueue,
          });
        }
      }
    }

    if (this.mode === 'finale' && this.finale) {
      this.finale.elapsed += dt;
      const p = Math.min(1, this.finale.elapsed / this.finale.duration);
      // 进场、近景停留、离场，给横幅和烟花留出观看时间。
      const arrive = Math.min(1, p / 0.2);
      const depart = Math.max(0, (p - 0.82) / 0.18);
      const bannerHalfW = Math.min(330, this.width - 36) / 2;
      const entryX = -(bannerHalfW + 80);
      const holdX = this.width * 0.54;
      const exitX = this.width * 1.04 + bannerHalfW + 80;
      this.plane.x = lerp(entryX, holdX, 1 - (1 - arrive) ** 3) + depart ** 2 * (exitX - holdX);
      this.plane.y = this.height * 0.26 + Math.sin(this.finale.elapsed * 2) * 5;
      this.plane.angle = -0.06;
      if (this.finale.elapsed >= this.finale.nextBurst && p < 0.82) {
        this.finale.nextBurst += 0.85;
        const x = this.width * (0.15 + Math.random() * 0.7);
        const y = this.height * (0.12 + Math.random() * 0.34);
        const color = ['#ffd166', '#ff9bb4', '#b9e8dd'][Math.floor(Math.random() * 3)];
        for (let i = 0; i < 28; i++) {
          const a = i / 28 * Math.PI * 2;
          const speed = 42 + Math.random() * 45;
          this.finale.fireworks.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: 1.5, color });
        }
        audio.playOrnamentHang();
      }
      for (const f of this.finale.fireworks) {
        f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 25 * dt; f.life -= dt;
      }
      this.finale.fireworks = this.finale.fireworks.filter((f) => f.life > 0);
      this.plane.roll = 0;

      if (Math.random() < 0.7) {
        this.trailStars.push({
          x: this.plane.x - 16,
          y: this.plane.y + (Math.random() - 0.5) * 14,
          size: 3 + Math.random() * 3,
          life: 0.9,
          maxLife: 0.9,
        });
      }

      if (this.finale.elapsed >= this.finale.duration) {
        this.finale = null;
        this.mode = 'idle';
        this.plane.x = this.plane.homeX;
        this.plane.y = this.plane.homeY;
        this.onFinaleComplete?.();
      }
    }
  }

  _startParachuteDrop(landmark, remainingQueue) {
    this.mode = 'airdropping';
    audio.playParachuteDrop();
    const targetPos = this.getLandmarkPos(landmark);
    this.parachute = {
      startX: this.plane.x,
      startY: this.plane.y + 8,
      endX: targetPos.x + landmark.chimneyOffset.x * 0.4,
      endY: targetPos.y + landmark.chimneyOffset.y + 10,
      t: 0,
      duration: 0.78,
      landmark,
      remainingQueue,
    };
  }

  _render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    this._drawSky(ctx, this.viewWidth, this.viewHeight);
    for (const meteor of this.meteors) {
      if (meteor.age < 0) continue;
      const x = (meteor.x - meteor.age * 0.28) * this.viewWidth;
      const y = (meteor.y + meteor.age * 0.16) * this.viewHeight;
      ctx.save();
      ctx.globalAlpha = Math.sin(Math.PI * meteor.age / meteor.life) * 0.85;
      const glow = ctx.createLinearGradient(x, y, x + 52, y - 30);
      glow.addColorStop(0, '#fff3ca'); glow.addColorStop(1, 'rgba(255,224,150,0)');
      ctx.strokeStyle = glow; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 52, y - 30); ctx.stroke();
      ctx.restore();
    }
    ctx.translate(this.mapOffsetX, this.mapOffsetY);
    ctx.scale(this.mapScale, this.mapScale);
    this._drawDioramaIsland(ctx);
    this._drawCobblestonePath(ctx);
    this._drawTownProps(ctx);
    this._drawLandmarks(ctx);
    this._drawSmoke(ctx);
    this._drawFlightPath(ctx);
    this._drawTrailStars(ctx);
    this._drawParachute(ctx);
    if (this.mode === 'finale' && this.finale) {
      ctx.fillStyle = 'rgba(10, 20, 39, 0.58)';
      ctx.fillRect(0, 0, this.width, this.height);
      for (const f of this.finale.fireworks) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, f.life);
        ctx.strokeStyle = f.color;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x - f.vx * 0.08, f.y - f.vy * 0.08); ctx.stroke();
        ctx.restore();
      }
    }
    this._drawFinaleBanner(ctx);
    this._drawPlane(ctx);
    this._drawSparkles(ctx);
    this._drawSnowflakes(ctx);

    ctx.restore();
  }

  _drawSky(ctx, width = this.width, height = this.height) {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#0e172a');
    grad.addColorStop(0.38, '#162542');
    grad.addColorStop(0.75, '#1d3254');
    grad.addColorStop(1, '#233b60');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // 典雅柔和的冬夜极光光带
    ctx.save();
    const auroraShift = Math.sin(this.time * 0.35) * 18;
    const auroraGrad = ctx.createLinearGradient(0, height * 0.04, width, height * 0.32);
    auroraGrad.addColorStop(0, 'rgba(98, 198, 176, 0.02)');
    auroraGrad.addColorStop(0.35, 'rgba(118, 212, 186, 0.12)');
    auroraGrad.addColorStop(0.68, 'rgba(255, 216, 138, 0.11)');
    auroraGrad.addColorStop(1, 'rgba(98, 198, 176, 0.01)');
    ctx.fillStyle = auroraGrad;
    ctx.beginPath();
    ctx.moveTo(-20, height * 0.14 + auroraShift * 0.4);
    ctx.bezierCurveTo(
      width * 0.3, height * 0.05 + auroraShift,
      width * 0.65, height * 0.24 - auroraShift,
      width + 20, height * 0.11 + auroraShift * 0.5
    );
    ctx.lineTo(width + 20, height * 0.28);
    ctx.bezierCurveTo(
      width * 0.62, height * 0.36 - auroraShift * 0.5,
      width * 0.32, height * 0.19 + auroraShift * 0.6,
      -20, height * 0.27
    );
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 梦幻暖金景深光斑（Bokeh）
    const bokehs = [
      { x: 0.14, y: 0.16, r: 28, p: 0.2 },
      { x: 0.32, y: 0.11, r: 18, p: 1.4 },
      { x: 0.66, y: 0.21, r: 24, p: 2.6 },
      { x: 0.88, y: 0.28, r: 20, p: 3.9 },
    ];
    for (const b of bokehs) {
      const bx = b.x * width;
      const by = b.y * height + Math.sin(this.time * 0.6 + b.p) * 5;
      const pulse = 0.08 + 0.05 * Math.sin(this.time * 0.9 + b.p);
      const bg = ctx.createRadialGradient(bx, by, 1, bx, by, b.r);
      bg.addColorStop(0, `rgba(255, 224, 148, ${(pulse * 1.4).toFixed(3)})`);
      bg.addColorStop(1, 'rgba(255, 224, 148, 0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bx, by, b.r, 0, Math.PI * 2);
      ctx.fill();
    }

    const moonX = width * 0.82;
    const moonY = height * 0.12;
    const moonHalo = ctx.createRadialGradient(moonX, moonY, 6, moonX, moonY, 64);
    moonHalo.addColorStop(0, 'rgba(255, 232, 162, 0.38)');
    moonHalo.addColorStop(0.55, 'rgba(255, 214, 130, 0.12)');
    moonHalo.addColorStop(1, 'rgba(255, 224, 138, 0)');
    ctx.fillStyle = moonHalo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 64, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff5d1';
    ctx.beginPath();
    ctx.arc(moonX, moonY, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#13213a';
    ctx.beginPath();
    ctx.arc(moonX + 7, moonY - 4, 14, 0, Math.PI * 2);
    ctx.fill();

    // 细碎圆星 + 典雅四角星芒
    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i];
      const alpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(this.time * s.speed + s.phase));
      const sx = s.nx * width;
      const sy = s.ny * height;
      ctx.fillStyle = `rgba(255, 246, 220, ${alpha.toFixed(2)})`;
      if (i % 6 === 0) {
        const arm = s.r * 2.8;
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
  }

  _drawDioramaIsland(ctx) {
    const cx = this.width * 0.5;
    const cy = this.height * 0.58;
    const rx = this.width * 0.47;
    const ry = rx * 1.06;

    ctx.fillStyle = 'rgba(7, 11, 22, 0.45)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + ry * 0.92, rx * 0.92, ry * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();

    const baseGrad = ctx.createLinearGradient(0, cy, 0, cy + ry * 1.05);
    baseGrad.addColorStop(0, '#8c5e3c');
    baseGrad.addColorStop(1, '#5e3b22');
    ctx.fillStyle = baseGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 16, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    const snowGrad = ctx.createRadialGradient(cx, cy - ry * 0.2, 20, cx, cy, rx * 1.1);
    snowGrad.addColorStop(0, '#fffdf9');
    snowGrad.addColorStop(0.7, '#f8f5f0');
    snowGrad.addColorStop(1, '#dce5f0');
    ctx.fillStyle = snowGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // 精致香槟金霜边高光
    ctx.strokeStyle = 'rgba(255, 233, 176, 0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx - 1, ry - 1, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(216, 226, 238, 0.42)';
    ctx.beginPath();
    ctx.ellipse(cx - rx * 0.25, cy - ry * 0.22, rx * 0.52, ry * 0.34, -0.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.ellipse(cx + rx * 0.2, cy + ry * 0.16, rx * 0.46, ry * 0.3, 0.08, 0, Math.PI * 2);
    ctx.fill();

    // 4 处圣诞角落投射在雪地上的暖黄灯影光晕
    for (const lm of LANDMARKS) {
      const pos = this.getLandmarkPos(lm);
      const done = store.isCompleted(lm.id);
      const glowR = done ? 56 : 44;
      const pool = ctx.createRadialGradient(pos.x, pos.y + 8, 4, pos.x, pos.y + 8, glowR);
      pool.addColorStop(0, done ? 'rgba(255, 214, 118, 0.44)' : 'rgba(255, 214, 118, 0.22)');
      pool.addColorStop(1, 'rgba(255, 214, 118, 0)');
      ctx.fillStyle = pool;
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y + 10, glowR, glowR * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawCobblestonePath(ctx) {
    const pDrum = this.getLandmarkPos(LANDMARKS[0]);
    const pRadio = this.getLandmarkPos(LANDMARKS[1]);
    const pTree = this.getLandmarkPos(LANDMARKS[2]);
    const pWin = this.getLandmarkPos(LANDMARKS[3]);
    const center = { x: this.width * 0.5, y: this.height * 0.57 };

    const paths = [
      [pDrum, center],
      [pRadio, center],
      [pTree, center],
      [pWin, center],
    ];

    ctx.save();
    for (const [a, b] of paths) {
      const steps = 7;
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const bend = Math.sin(t * Math.PI) * 10;
        const x = lerp(a.x, b.x, t) + bend * 0.4;
        const y = lerp(a.y, b.y, t) + 12;
        ctx.fillStyle = '#d3c5b4';
        ctx.beginPath();
        ctx.ellipse(x, y, 7.5, 4.8, 0.2 * i, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ebe2d5';
        ctx.beginPath();
        ctx.ellipse(x - 1, y - 1, 5.2, 3.2, 0.2 * i, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  _drawTownProps(ctx) {
    const w = this.width;
    const h = this.height;

    const miniTrees = [
      { x: w * 0.12, y: h * 0.52, s: 0.78 },
      { x: w * 0.88, y: h * 0.51, s: 0.76 },
      { x: w * 0.50, y: h * 0.35, s: 0.68 },
      { x: w * 0.16, y: h * 0.74, s: 0.72 },
      { x: w * 0.86, y: h * 0.74, s: 0.7 },
    ];
    miniTrees.forEach((t) => this._drawMiniPine(ctx, t.x, t.y, t.s));

    // 广场弧形圣诞暖灯串（连接两盏复古路灯）
    this._drawPlazaGarland(ctx, w * 0.46, h * 0.48 - 22, w * 0.55, h * 0.73 - 22);
    this._drawStreetLamp(ctx, w * 0.46, h * 0.48);
    this._drawStreetLamp(ctx, w * 0.55, h * 0.73);
    this._drawBench(ctx, w * 0.46, h * 0.61);
    this._drawHotDrinkCart(ctx, w * 0.53, h * 0.56);
    this._drawSnowman(ctx, w * 0.40, h * 0.53);
    this._drawCandyCane(ctx, w * 0.61, h * 0.52);
  }

  _drawMiniPine(ctx, x, y, s = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = 'rgba(22, 34, 56, 0.14)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#7c5132';
    ctx.fillRect(-3, 4, 6, 9);

    const drawLayer = (ly, rw, rh) => {
      ctx.fillStyle = '#2e5a44';
      ctx.beginPath();
      ctx.moveTo(0, ly - rh);
      ctx.quadraticCurveTo(rw, ly - rh * 0.1, rw, ly);
      ctx.quadraticCurveTo(0, ly + 4, -rw, ly);
      ctx.quadraticCurveTo(-rw, ly - rh * 0.1, 0, ly - rh);
      ctx.fill();

      ctx.fillStyle = '#f8f5f0';
      ctx.beginPath();
      ctx.moveTo(0, ly - rh);
      ctx.quadraticCurveTo(rw * 0.55, ly - rh * 0.45, rw * 0.45, ly - rh * 0.35);
      ctx.quadraticCurveTo(0, ly - rh * 0.2, -rw * 0.45, ly - rh * 0.35);
      ctx.quadraticCurveTo(-rw * 0.55, ly - rh * 0.45, 0, ly - rh);
      ctx.fill();
    };
    drawLayer(6, 14, 15);
    drawLayer(-4, 11, 14);
    ctx.restore();
  }

  _drawPlazaGarland(ctx, x1, y1, x2, y2) {
    ctx.save();
    const mx = (x1 + x2) * 0.5 - 14;
    const my = (y1 + y2) * 0.5 + 16;
    ctx.strokeStyle = 'rgba(92, 114, 138, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(mx, my, x2, y2);
    ctx.stroke();

    const bulbs = 7;
    for (let i = 1; i < bulbs; i++) {
      const t = i / bulbs;
      const inv = 1 - t;
      const bx = inv * inv * x1 + 2 * inv * t * mx + t * t * x2;
      const by = inv * inv * y1 + 2 * inv * t * my + t * t * y2;
      const tw = 0.65 + 0.35 * Math.sin(this.time * 3.2 + i * 0.9);
      ctx.fillStyle = `rgba(255, 218, 128, ${tw.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawStreetLamp(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    const halo = ctx.createRadialGradient(0, -24, 2, 0, -24, 24);
    halo.addColorStop(0, 'rgba(255, 209, 102, 0.65)');
    halo.addColorStop(1, 'rgba(255, 209, 102, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, -24, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#3a4659';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.lineTo(0, -24);
    ctx.stroke();

    ctx.fillStyle = '#d94f4f';
    ctx.beginPath();
    ctx.arc(-2.5, -12, 2.6, 0, Math.PI * 2);
    ctx.arc(2.5, -12, 2.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(0, -24, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawBench(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(22, 34, 56, 0.14)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 14, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#8c5e3c';
    ctx.fillRect(-11, -3, 22, 4);
    ctx.fillRect(-11, 2, 22, 3.5);
    ctx.fillStyle = '#5f3d25';
    ctx.fillRect(-9, 5, 2.5, 4);
    ctx.fillRect(6.5, 5, 2.5, 4);
    ctx.restore();
  }

  _drawHotDrinkCart(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#8c5e3c';
    ctx.beginPath();
    ctx.roundRect(-10, -7, 20, 11, 3);
    ctx.fill();

    ctx.fillStyle = '#d94f4f';
    ctx.beginPath();
    ctx.roundRect(-12, -16, 24, 6, 3);
    ctx.fill();
    ctx.fillStyle = '#f8f5f0';
    ctx.fillRect(-6, -16, 4, 6);
    ctx.fillRect(2, -16, 4, 6);

    ctx.fillStyle = '#4a3525';
    ctx.beginPath();
    ctx.arc(-6, 5, 3, 0, Math.PI * 2);
    ctx.arc(6, 5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawSnowman(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y - Math.sin(this.snowmanWiggle * Math.PI) * 10);
    ctx.rotate(Math.sin(this.snowmanWiggle * Math.PI * 4) * this.snowmanWiggle * 0.18);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 2, 7.5, 0, Math.PI * 2);
    ctx.arc(0, -7, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#d94f4f';
    ctx.fillRect(-5.5, -3.5, 11, 2.8);
    ctx.fillRect(2.5, -2, 2.4, 5.5);

    ctx.fillStyle = '#f4a261';
    ctx.save();
    ctx.translate(1.5, -7);
    ctx.rotate(this.snowmanWiggle * 0.6);
    ctx.beginPath();
    ctx.moveTo(0, -1.5); ctx.lineTo(6, 1); ctx.lineTo(0, 1.5); ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  _drawCandyCane(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = '#f8f5f0';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(0, -8);
    ctx.arc(3.5, -8, 3.5, Math.PI, 0, false);
    ctx.stroke();

    ctx.strokeStyle = '#d94f4f';
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.restore();
  }

  _drawLandmarks(ctx) {
    for (const lm of LANDMARKS) {
      const pos = this.getLandmarkPos(lm);
      const completed = store.isCompleted(lm.id);
      const orderIdx = this.selectedQueue.indexOf(lm.id);
      const isSelected = orderIdx !== -1;
      const pulse = this.landmarkPulse[lm.id] || 0;
      const breath = 1 + Math.sin(this.time * 2.4 + lm.nx * 8) * 0.018 + pulse * 0.14;

      ctx.save();
      ctx.translate(pos.x, pos.y);

      if (isSelected || completed) {
        const ringColor = isSelected ? 'rgba(255, 209, 102, 0.55)' : 'rgba(255, 224, 138, 0.30)';
        ctx.fillStyle = ringColor;
        ctx.beginPath();
        ctx.ellipse(0, 14, 42 + pulse * 8, 18 + pulse * 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = 'rgba(22, 34, 56, 0.16)';
      ctx.beginPath();
      ctx.ellipse(0, 15, 34, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.scale(breath, breath);

      if (lm.id === 'drum') this._drawDrumStump(ctx, completed);
      else if (lm.id === 'radio') this._drawCatCottage(ctx, completed);
      else if (lm.id === 'tree') this._drawPlazaTree(ctx, completed);
      else if (lm.id === 'window') this._drawFrostCabin(ctx, completed);

      ctx.restore();

      this._drawLandmarkTag(ctx, pos.x, pos.y + 34, lm.label, completed, isSelected ? orderIdx + 1 : 0);

      if (completed) {
        const starY = pos.y - 46 + Math.sin(this.time * 3.2 + lm.nx * 5) * 3;
        this._drawStar(ctx, pos.x, starY, 8.5, '#ffd166', '#fff9e6');
      }
    }
  }

  _drawDrumStump(ctx, lit) {
    ctx.fillStyle = '#8c5e3c';
    ctx.beginPath();
    ctx.roundRect(-26, -6, 52, 22, 10);
    ctx.fill();

    ctx.fillStyle = '#d4a373';
    ctx.beginPath();
    ctx.ellipse(0, -6, 26, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a8764b';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, -6, 17, 6, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#d94f4f';
    ctx.beginPath();
    ctx.roundRect(-14, -20, 16, 12, 4);
    ctx.fill();
    ctx.fillStyle = '#f8f5f0';
    ctx.beginPath();
    ctx.ellipse(-6, -20, 8, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#c8a96e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(10, -8);
    ctx.lineTo(10, -24);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.ellipse(10, -24, 8, 2.6, -0.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2d3b52';
    ctx.beginPath();
    ctx.ellipse(1, -18, 9, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8f5f0';
    ctx.beginPath();
    ctx.ellipse(1, -16, 5.5, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d94f4f';
    ctx.beginPath();
    ctx.arc(1, -26, 6.2, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#fffdf7';
    ctx.beginPath();
    ctx.arc(1, -32, 2.4, 0, Math.PI * 2);
    ctx.fill();

    // 热美式咖啡杯微彩蛋
    ctx.fillStyle = '#f8f5f0';
    ctx.fillRect(19, 4, 6, 7);
    ctx.fillStyle = '#8c5e3c';
    ctx.fillRect(19, 6, 6, 2.5);

    this._drawFairyDots(ctx, [-20, -10, 0, 10, 20], [2, 6, 7, 6, 2], lit);
  }

  _drawCatCottage(ctx, lit) {
    ctx.fillStyle = '#b94848';
    ctx.fillRect(11, -38, 10, 18);
    ctx.fillStyle = '#f8f5f0';
    ctx.beginPath();
    ctx.roundRect(9.5, -40, 13, 4.5, 2);
    ctx.fill();

    ctx.fillStyle = '#c98a5b';
    ctx.beginPath();
    ctx.roundRect(-27, -18, 54, 33, 14);
    ctx.fill();

    ctx.fillStyle = '#d94f4f';
    ctx.beginPath();
    ctx.moveTo(-31, -14);
    ctx.quadraticCurveTo(0, -45, 31, -14);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f8f5f0';
    ctx.beginPath();
    ctx.moveTo(-29, -15);
    ctx.quadraticCurveTo(0, -43, 29, -15);
    ctx.quadraticCurveTo(18, -10, 10, -15);
    ctx.quadraticCurveTo(0, -9, -10, -15);
    ctx.quadraticCurveTo(-19, -10, -29, -15);
    ctx.fill();

    ctx.strokeStyle = '#526582';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-10, -30);
    ctx.lineTo(-17, -42);
    ctx.stroke();
    ctx.fillStyle = '#f8f5f0';
    ctx.beginPath();
    ctx.arc(-17, -42, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = lit ? '#ffe082' : '#ffd166';
    ctx.beginPath();
    ctx.arc(-9, -1, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8c5e3c';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#8c5e3c';
    ctx.beginPath();
    ctx.roundRect(6, -5, 13, 20, [7, 7, 2, 2]);
    ctx.fill();
    ctx.strokeStyle = '#2e5a44';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(12.5, 3, 3.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(12.5, 6.2, 1.5, 0, Math.PI * 2);
    ctx.fill();

    this._drawFairyDots(ctx, [-22, -11, 0, 11, 22], [-13, -11, -10, -11, -13], lit);
  }

  _drawPlazaTree(ctx, lit) {
    ctx.fillStyle = '#7c5132';
    ctx.fillRect(-5, 4, 10, 12);

    ctx.fillStyle = '#c89258';
    ctx.beginPath();
    ctx.roundRect(10, 4, 14, 10, 4);
    ctx.fill();
    ctx.fillStyle = '#d94f4f';
    ctx.beginPath();
    ctx.arc(15, 3, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(20, 3.5, 2.5, 0, Math.PI * 2);
    ctx.fill();

    const layers = [
      { y: 6, w: 28, h: 22 },
      { y: -8, w: 23, h: 20 },
      { y: -21, w: 17, h: 18 },
    ];
    for (const l of layers) {
      ctx.fillStyle = '#2e5a44';
      ctx.beginPath();
      ctx.moveTo(0, l.y - l.h);
      ctx.quadraticCurveTo(l.w, l.y - 4, l.w, l.y);
      ctx.quadraticCurveTo(0, l.y + 6, -l.w, l.y);
      ctx.quadraticCurveTo(-l.w, l.y - 4, 0, l.y - l.h);
      ctx.fill();
    }

    this._drawStar(ctx, 0, -40, 7.5, lit ? '#ffe680' : '#ffd166', '#ffffff');

    const count = Math.max(3, store.getState().unlockedOrnaments.length + 2);
    const spots = [
      [-11, -2, '#d94f4f'],
      [10, -1, '#ffd166'],
      [-7, -14, '#ffd166'],
      [8, -15, '#ff8fab'],
      [0, -25, '#f8f5f0'],
      [0, 3, '#72efdd'],
    ];
    for (let i = 0; i < Math.min(count, spots.length); i++) {
      const [ox, oy, col] = spots[i];
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(ox, oy, lit ? 3.5 : 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawFrostCabin(ctx, lit) {
    ctx.fillStyle = '#b94848';
    ctx.fillRect(-21, -37, 9, 17);
    ctx.fillStyle = '#f8f5f0';
    ctx.beginPath();
    ctx.roundRect(-22.5, -39, 12, 4, 2);
    ctx.fill();

    ctx.fillStyle = '#9c6b45';
    ctx.beginPath();
    ctx.roundRect(-26, -18, 52, 33, 12);
    ctx.fill();

    ctx.fillStyle = '#4c6788';
    ctx.beginPath();
    ctx.moveTo(-31, -14);
    ctx.lineTo(0, -40);
    ctx.lineTo(31, -14);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f8f5f0';
    ctx.beginPath();
    ctx.moveTo(-30, -15);
    ctx.lineTo(0, -39);
    ctx.lineTo(30, -15);
    ctx.lineTo(25, -12);
    ctx.lineTo(0, -31);
    ctx.lineTo(-25, -12);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = lit ? '#ffe38f' : '#e7eef6';
    ctx.beginPath();
    ctx.roundRect(-14, -10, 28, 20, 6);
    ctx.fill();

    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 14);
    glow.addColorStop(0, 'rgba(255, 209, 102, 0.75)');
    glow.addColorStop(1, 'rgba(255, 209, 102, 0.05)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.roundRect(-14, -10, 28, 20, 6);
    ctx.fill();

    ctx.strokeStyle = '#6c472c';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-14, -10, 28, 20, 6);
    ctx.moveTo(0, -10);
    ctx.lineTo(0, 10);
    ctx.moveTo(-14, 0);
    ctx.lineTo(14, 0);
    ctx.stroke();

    this._drawFairyDots(ctx, [-21, -10, 0, 10, 21], [-13, -12, -11, -12, -13], lit);
  }

  _drawFairyDots(ctx, xs, ys, lit) {
    for (let i = 0; i < xs.length; i++) {
      const twinkle = 0.65 + 0.35 * Math.sin(this.time * 4 + i * 1.3);
      ctx.fillStyle = lit
        ? `rgba(255, 224, 120, ${twinkle.toFixed(2)})`
        : `rgba(255, 209, 102, ${(twinkle * 0.8).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(xs[i], ys[i], lit ? 2.6 : 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawLandmarkTag(ctx, x, y, text, completed, routeOrder) {
    ctx.save();
    ctx.font = '700 11.5px "PingFang SC", "Songti SC", system-ui, sans-serif';
    // 移除数字编号，选中态仅用典雅星芒 ✦ 轻点缀
    const label = routeOrder ? `✦ ${text}` : text;
    const textW = ctx.measureText(label).width;
    const padX = 9;
    const boxW = textW + padX * 2;
    const boxH = 22;

    ctx.fillStyle = routeOrder
      ? '#ffd166'
      : completed
      ? 'rgba(255, 249, 230, 0.95)'
      : 'rgba(22, 34, 56, 0.78)';
    ctx.beginPath();
    ctx.roundRect(x - boxW / 2, y - boxH / 2, boxW, boxH, 999);
    ctx.fill();

    ctx.strokeStyle = routeOrder
      ? '#b37b17'
      : completed
      ? '#f0c351'
      : 'rgba(255, 209, 102, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = routeOrder || completed ? '#4a3525' : '#f8f5f0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y + 0.5);
    ctx.restore();
  }

  _drawSmoke(ctx) {
    for (const p of this.smokeParticles) {
      const alpha = (p.life / p.maxLife) * 0.52;
      ctx.fillStyle = `rgba(248, 245, 240, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawFlightPath(ctx) {
    if (this.mode === 'airdropping') return;

    // 虚线固定在原航线上，仅让飞过的部分原地淡出；不移动虚线相位。
    if (this.mode === 'flying' && this.flight && this.flight.points.length >= 2) {
      const pts = this.flight.points;
      const cursor = this.flight.cursor;
      const fadeSpan = 18;
      let distance = 0;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 1; i < pts.length; i++) {
        const from = pts[i - 1];
        const to = pts[i];
        const length = Math.hypot(to.x - from.x, to.y - from.y);
        const alpha = Math.max(0, 1 - Math.max(0, cursor - i) / fadeSpan);
        if (alpha > 0) {
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.moveTo(from.x, from.y);
          ctx.lineTo(to.x, to.y);
          ctx.setLineDash([]);
          ctx.strokeStyle = 'rgba(255, 209, 102, 0.26)';
          ctx.lineWidth = 7;
          ctx.stroke();
          ctx.setLineDash([8, 8]);
          // 从航线起点累计距离，保证各段虚线位置始终固定。
          ctx.lineDashOffset = distance % 16;
          ctx.strokeStyle = '#fff3c4';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
        distance += length;
      }
      ctx.restore();
      return;
    }

    if (this.rawPath.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.strokeStyle = 'rgba(255, 209, 102, 0.34)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(this.rawPath[0].x, this.rawPath[0].y);
    for (let i = 1; i < this.rawPath.length; i++) {
      ctx.lineTo(this.rawPath[i].x, this.rawPath[i].y);
    }
    ctx.stroke();

    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 8]);
    ctx.lineDashOffset = 0;
    ctx.stroke();
    ctx.restore();
  }

  _drawTrailStars(ctx) {
    for (const s of this.trailStars) {
      const alpha = s.life / s.maxLife;
      ctx.save();
      ctx.globalAlpha = alpha;
      this._drawStar(ctx, s.x, s.y, s.size, '#ffd166', '#ffffff');
      ctx.restore();
    }
  }

  _drawParachute(ctx) {
    if (!this.parachute) return;
    const p = this.parachute;
    const ease = 1 - Math.pow(1 - p.t, 2);
    const sway = Math.sin(p.t * Math.PI * 3.5) * 10 * (1 - p.t);
    const x = lerp(p.startX, p.endX, ease) + sway;
    const y = lerp(p.startY, p.endY, ease);

    ctx.save();
    ctx.translate(x, y);

    ctx.strokeStyle = '#f8f5f0';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-12, -14);
    ctx.lineTo(-3, 2);
    ctx.moveTo(12, -14);
    ctx.lineTo(3, 2);
    ctx.moveTo(0, -16);
    ctx.lineTo(0, 2);
    ctx.stroke();

    ctx.fillStyle = '#d94f4f';
    ctx.beginPath();
    ctx.arc(0, -14, 13, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f8f5f0';
    ctx.beginPath();
    ctx.arc(0, -14, 13, Math.PI * 1.32, Math.PI * 1.68);
    ctx.lineTo(0, -14);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.roundRect(-6, 1, 12, 11, 2.5);
    ctx.fill();
    ctx.fillStyle = '#d94f4f';
    ctx.fillRect(-1.3, 1, 2.6, 11);
    ctx.fillRect(-6, 5.2, 12, 2.5);

    ctx.restore();
  }

  _drawPlane(ctx) {
    ctx.save();
    ctx.translate(this.plane.x, this.plane.y);
    ctx.rotate(this.plane.angle);
    if (this.mode === 'finale') ctx.scale(2.25, 2.25);

    const rollScaleY = Math.cos(this.plane.roll);
    ctx.scale(1, Math.abs(rollScaleY) < 0.18 ? 0.18 : rollScaleY);

    ctx.fillStyle = 'rgba(255, 209, 102, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 28, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    const wave = Math.sin(this.time * 16) * 3;
    ctx.strokeStyle = '#d94f4f';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -8);
    ctx.quadraticCurveTo(-14, -12 + wave, -22, -7 - wave);
    ctx.stroke();

    ctx.fillStyle = '#d94f4f';
    ctx.beginPath();
    ctx.roundRect(-24, -11, 9, 12, 3);
    ctx.fill();

    ctx.fillStyle = '#f8f5f0';
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#d94f4f';
    ctx.beginPath();
    ctx.roundRect(-16, -2.5, 34, 5, 2.5);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(19, 0, 6.2, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.fill();

    ctx.fillStyle = '#e09f5a';
    ctx.beginPath();
    ctx.arc(-1, -10, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-6, -14);
    ctx.lineTo(-4, -20);
    ctx.lineTo(-1, -15);
    ctx.moveTo(1, -15);
    ctx.lineTo(4, -20);
    ctx.lineTo(6, -14);
    ctx.fill();
    ctx.fillStyle = '#3b4f6b';
    ctx.beginPath();
    ctx.roundRect(-1, -13, 8, 4.5, 2);
    ctx.fill();
    ctx.fillStyle = '#9be7ff';
    ctx.beginPath();
    ctx.roundRect(1, -12.2, 5.2, 2.8, 1.4);
    ctx.fill();

    ctx.fillStyle = '#fffdf7';
    ctx.strokeStyle = '#d94f4f';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(3, 5, 11, 4.2, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const propH = 12 * Math.sin(this.plane.propAngle);
    ctx.strokeStyle = 'rgba(248, 245, 240, 0.9)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(25.5, -propH);
    ctx.lineTo(25.5, propH);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(25.5, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawFinaleBanner(ctx) {
    if (this.mode !== 'finale' || !this.finale) return;
    const bannerW = Math.min(330, this.width - 36);
    // 横幅相对飞机悬挂，进场、悬停和离场都使用同一组坐标。
    const x = this.plane.x - this.width * 0.04;
    const y = this.plane.y + this.height * 0.21 + Math.sin(this.finale.elapsed * 3) * 2;
    ctx.save();
    ctx.strokeStyle = '#e5c687';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(this.plane.x - 20, this.plane.y + 15);
    ctx.lineTo(x - bannerW / 2 + 14, y);
    ctx.moveTo(this.plane.x + 20, this.plane.y + 15);
    ctx.lineTo(x + bannerW / 2 - 14, y);
    ctx.stroke();
    ctx.fillStyle = '#fff8e9';
    ctx.strokeStyle = '#d94f4f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x - bannerW / 2, y, bannerW, 86, 14);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#943e3e';
    ctx.textAlign = 'center';
    ctx.font = 'bold 25px Georgia, serif';
    ctx.fillText('Merry Christmas!', x, y + 34);
    ctx.font = '13px "PingFang SC", sans-serif';
    ctx.fillStyle = '#5a4934';
    ctx.fillText('各个温暖角落都点亮啦，今晚的圣诞派送圆满完成', x, y + 60);
    ctx.restore();
  }

  _drawSparkles(ctx) {
    for (const s of this.sparkles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, s.life);
      this._drawStar(ctx, s.x, s.y, s.size, s.color, '#ffffff');
      ctx.restore();
    }
  }

  _drawSnowflakes(ctx) {
    for (const f of this.snowflakes) {
      ctx.fillStyle = `rgba(248, 245, 240, ${f.alpha})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawStar(ctx, cx, cy, r, fill, inner) {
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
    if (inner) {
      ctx.fillStyle = inner;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
