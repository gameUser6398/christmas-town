/**
 * 场景游戏感转场导演模块（严格还原设定集第七节 4 种转场）
 * 1. iris: 圣诞树 / 小猫头 / 星星剪影缩放定格 0.2s + “噗啾”音效
 * 2. zoomIn: 空投落烟囱 -> 小镇画面推近放大进屋
 * 3. sleigh: 小企鹅滑雪橇 + 松枝铃铛门帘扫屏
 * 4. clouds: 蓬松白云与飞雪合拢 0.4s -> 小飞机穿出回到小镇俯瞰
 */

import { audio } from './audio.js';

const IRIS_PATHS = {
  // 圆滚滚圣诞树剪影（居中于 0,0）
  tree: 'M 0 -24 C 4 -14 10 -8 14 -6 C 10 -5 8 -5 7 -5 C 12 1 17 6 20 8 C 14 9 11 9 9 9 C 15 15 21 19 24 21 L 5 21 L 5 28 L -5 28 L -5 21 L -24 21 C -21 19 -15 15 -9 9 C -11 9 -14 9 -20 8 C -17 6 -12 1 -7 -5 C -8 -5 -10 -5 -14 -6 C -10 -8 -4 -14 0 -24 Z',
  // 圆滚滚小猫头剪影
  cat: 'M -18 -22 L -7 -13 C -2 -15 2 -15 7 -13 L 18 -22 C 21 -12 20 -4 19 2 C 21 13 13 22 0 22 C -13 22 -21 13 -19 2 C -20 -4 -21 -12 -18 -22 Z',
  // 圆滚滚戴毛线帽的小企鹅剪影
  penguin: 'M 0 -27 C 3 -27 5 -25 5 -22 C 11 -20 15 -14 15 -7 C 21 -4 24 3 22 9 C 20 12 18 12 16 11 C 16 19 10 24 0 24 C -10 24 -16 19 -16 11 C -18 12 -20 12 -22 9 C -24 3 -21 -4 -15 -7 C -15 -14 -11 -20 -5 -22 C -5 -25 -3 -27 0 -27 Z',
  // 圆润五角星剪影
  star: 'M 0 -24 L 6.5 -8 L 23 -6 L 10.5 5 L 14 22 L 0 13 L -14 22 L -10.5 5 L -23 -6 L -6.5 -8 Z',
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class TransitionDirector {
  constructor() {
    this.layer = document.getElementById('transition-layer');
    this.viewport = document.getElementById('scene-viewport');

    this.irisSvg = document.getElementById('iris-svg');
    this.irisCutout = document.getElementById('iris-cutout');
    this.irisPath = document.getElementById('iris-shape-path');

    this.sleighEl = document.getElementById('sleigh-sweep');
    this.sleighCurtain = this.sleighEl.querySelector('.sleigh-curtain');

    this.cloudEl = document.getElementById('cloud-curtain');
    this.busy = false;
  }

  isBusy() {
    return this.busy;
  }

  /**
   * 1. 剪影缩放（Iris Wipe）
   */
  async iris(shape = 'tree', onMidpoint = () => {}) {
    if (this.busy) return;
    this.busy = true;

    this.irisPath.setAttribute('d', IRIS_PATHS[shape] || IRIS_PATHS.tree);
    this.layer.classList.remove('hidden');
    this.irisSvg.classList.remove('hidden');

    await this._animateIrisScale(24, 0.01, 360);
    audio.playIrisPop();
    await onMidpoint();
    await sleep(200);
    await this._animateIrisScale(0.01, 24, 380);

    this.irisSvg.classList.add('hidden');
    this.layer.classList.add('hidden');
    this.busy = false;
  }

  _animateIrisScale(from, to, duration) {
    return new Promise((resolve) => {
      const start = performance.now();
      const frame = (now) => {
        const t = Math.min(1, (now - start) / duration);
        // easeInOutCubic
        const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        const s = from + (to - from) * eased;
        this.irisCutout.setAttribute('transform', `translate(215, 466) scale(${s.toFixed(3)})`);
        if (t < 1) {
          requestAnimationFrame(frame);
        } else {
          resolve();
        }
      };
      requestAnimationFrame(frame);
    });
  }

  /**
   * 2. 空投落烟囱 -> 镜头拉近推入室内
   * @param {number} originXPercent 0~100
   * @param {number} originYPercent 0~100
   */
  async zoomIn(originXPercent, originYPercent, onMidpoint = () => {}) {
    if (this.busy) return;
    this.busy = true;

    audio.playDoorChime();
    this.viewport.style.transformOrigin = `${originXPercent}% ${originYPercent}%`;
    this.viewport.style.transform = 'scale(2.45)';
    this.viewport.style.filter = 'brightness(1.22) blur(2px)';

    await sleep(460);

    // 先将容器缩放复位为 1，再挂载室内剧场，避免画布在 2.45x 缩放态下误测尺寸
    this.viewport.style.transition = 'none';
    this.viewport.style.transformOrigin = '50% 50%';
    this.viewport.style.transform = 'scale(1)';
    this.viewport.style.filter = 'brightness(1.12)';
    void this.viewport.offsetWidth;

    await onMidpoint();

    // 柔和微缩放展开进入室内
    this.viewport.style.transform = 'scale(1.05)';
    void this.viewport.offsetWidth;
    this.viewport.style.transition = 'transform 0.36s cubic-bezier(0.22, 1, 0.36, 1), filter 0.34s ease';
    this.viewport.style.transform = 'scale(1)';
    this.viewport.style.filter = 'none';

    await sleep(370);
    window.dispatchEvent(new Event('resize'));
    this.busy = false;
  }

  /**
   * 3. 小企鹅滑雪橇 / 松枝门帘扫屏
   */
  async sleighSweep(onMidpoint = () => {}) {
    if (this.busy) return;
    this.busy = true;

    this.layer.classList.remove('hidden');
    this.sleighEl.classList.remove('hidden');
    this.sleighCurtain.classList.remove('sweeping');
    void this.sleighCurtain.offsetWidth;

    audio.playSleighBells();
    this.sleighCurtain.classList.add('sweeping');

    await sleep(440);
    await onMidpoint();
    await sleep(500);

    this.sleighCurtain.classList.remove('sweeping');
    this.sleighEl.classList.add('hidden');
    this.layer.classList.add('hidden');
    this.busy = false;
  }

  /**
   * 4. 云层与飞雪遮挡（返回 4 号小镇俯瞰视角）
   */
  async cloudReturn(onMidpoint = () => {}) {
    if (this.busy) return;
    this.busy = true;

    this.layer.classList.remove('hidden');
    this.cloudEl.classList.remove('hidden');
    this.cloudEl.classList.remove('closed');
    void this.cloudEl.offsetWidth;

    audio.playWhoosh(0.45, 780);
    this.cloudEl.classList.add('closed');

    await sleep(400);
    await onMidpoint();
    await sleep(220);

    audio.playWhoosh(0.35, 920);
    this.cloudEl.classList.remove('closed');
    await sleep(380);

    this.cloudEl.classList.add('hidden');
    this.layer.classList.add('hidden');
    this.busy = false;
  }
}

export const transitions = new TransitionDirector();
