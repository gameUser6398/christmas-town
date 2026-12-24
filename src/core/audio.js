/**
 * 全局动森风音效与 Web Audio 合成引擎
 * - 兼容 iOS Safari 首次点击解锁
 * - 内置 Animalese 动森口音合成
 * - 内置木琴/八音盒/军鼓/铜镲/雪橇铃铛/螺旋桨/转场音效
 * - 内置 1 号剧场《Jingle Bells》Solo、电台调频底噪与《Silent Night》八音盒；歌曲使用真实录音
 */

const VOICE_PROFILES = {
  shiba: { baseFreq: 420, range: 140, type: 'triangle', duration: 0.055, gain: 0.12 },
  penguin: { baseFreq: 520, range: 170, type: 'sine', duration: 0.05, gain: 0.11 },
  cat: { baseFreq: 660, range: 190, type: 'sine', duration: 0.048, gain: 0.1 },
  whisper: { baseFreq: 560, range: 110, type: 'sine', duration: 0.042, gain: 0.055 },
};

// 电台恢复用户原录音，只截取短片段；不使用加工版或合成曲替代。
export const MEDIA_ASSETS = {
  radioTracks: {
    love_119: './assets/audio/love_119.m4a',
    tokyo_miao: './assets/audio/tokyo_miao.m4a',
    zaifeixing: './assets/audio/zaifeixing.m4a',
    borrowed_cat: './assets/audio/borrowed_cat.m4a',
    montagem_miau: './assets/audio/montagem_miau.m4a',
    get_a_guitar: './assets/audio/get_a_guitar.mp3',
  },
  windowVideo: './assets/video/window_scene.mp4',
  festRadioTrack: './assets/audio/splatoon_fest.m4a',
  finaleVideo: './assets/video/splatoon_christmas_finale.mp4',
};

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
    this.recordingOnly = false;
    this.unlocked = false;
    this.planeNodes = null;
    this.radioStaticNodes = null;
    this.activeHtmlAudio = null;
    this.clipOffsets = new Map();
    this.radioAudioCache = new Map();
    this.cancelPendingAudio = null;
    this.scheduledTimers = [];
  }

  /**
   * 必须在用户手势事件（pointerdown / click）中调用以解锁 iOS Safari 音频
   */
  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = (this.muted || this.recordingOnly) ? 0 : 0.78;
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.unlocked && this.ctx) {
      try {
        const buffer = this.ctx.createBuffer(1, 1, 22050);
        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(this.ctx.destination);
        source.start(0);
        this.unlocked = true;
      } catch {
        // ignore
      }
    }
    return true;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime((this.muted || this.recordingOnly) ? 0 : 0.78, this.ctx.currentTime, 0.02);
    }
    if (this.activeHtmlAudio) {
      this.activeHtmlAudio.muted = this.muted;
    }
  }

  setRecordingOnly(enabled) {
    this.recordingOnly = Boolean(enabled);
    if (this.masterGain && this.ctx) {
      // 静音合成总线而非 HTML 录音，连已经响起的口音/底噪也一起关闭。
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setValueAtTime((this.muted || this.recordingOnly) ? 0 : 0.78, this.ctx.currentTime);
    }
  }

  isMuted() {
    return this.muted;
  }

  _ready() {
    if (this.muted || this.recordingOnly) return false;
    if (!this.ctx) this.unlock();
    if (!this.ctx) return false;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  _addTimer(fn, ms) {
    const id = setTimeout(() => {
      this.scheduledTimers = this.scheduledTimers.filter((t) => t !== id);
      fn();
    }, ms);
    this.scheduledTimers.push(id);
    return id;
  }

  stopAllMusic() {
    this.stopExternalAudio();
    this.stopRadioStatic();
    this.scheduledTimers.forEach((id) => clearTimeout(id));
    this.scheduledTimers = [];
  }

  /**
   * 动森口音（Animalese）
   */
  playAnimaleseChar(char = 'a', voice = 'shiba') {
    if (!this._ready()) return;
    if (/[\s，。！？、…—～·\n♪]/.test(char)) return;

    const profile = VOICE_PROFILES[voice] || VOICE_PROFILES.shiba;
    const now = this.ctx.currentTime;
    const code = char.charCodeAt(0);
    const pseudoRand = ((code * 37) % 100) / 100;
    const freq = profile.baseFreq + pseudoRand * profile.range + (Math.random() - 0.5) * 32;

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = profile.type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.14, now + profile.duration * 0.55);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.96, now + profile.duration);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq * 1.6, now);
    filter.Q.value = 1.6;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(profile.gain, now + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.001, now + profile.duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + profile.duration + 0.01);
  }

  /**
   * 温暖木琴 / 八音盒单音
   */
  playXylophone(freq, startOffset = 0, duration = 0.28, volume = 0.16) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime + startOffset;

    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const overtoneGain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    overtoneGain.gain.setValueAtTime(0.001, now);
    overtoneGain.gain.linearRampToValueAtTime(volume * 0.28, now + 0.005);
    overtoneGain.gain.exponentialRampToValueAtTime(0.001, now + duration * 0.45);

    osc.connect(gain);
    overtone.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + duration + 0.02);
    overtone.stop(now + duration * 0.5);
  }

  /**
   * 晶莹八音盒单音（用于 2 号剧场《Silent Night》）
   */
  playMusicBoxNote(freq, startOffset = 0, duration = 0.72, volume = 0.11) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime + startOffset;

    const osc = this.ctx.createOscillator();
    const bell = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const bellGain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    bell.type = 'sine';
    bell.frequency.setValueAtTime(freq * 3, now);

    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    bellGain.gain.setValueAtTime(0.0008, now);
    bellGain.gain.linearRampToValueAtTime(volume * 0.16, now + 0.004);
    bellGain.gain.exponentialRampToValueAtTime(0.0008, now + duration * 0.35);

    osc.connect(gain);
    bell.connect(bellGain);
    bellGain.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    bell.start(now);
    osc.stop(now + duration + 0.03);
    bell.stop(now + duration * 0.4);
  }

  playTap() {
    this.playXylophone(659.25, 0, 0.12, 0.12);
  }

  playRouteNode(orderIndex = 0) {
    const scale = [523.25, 587.33, 659.25, 783.99, 1046.5];
    const freq = scale[Math.min(orderIndex, scale.length - 1)];
    this.playXylophone(freq, 0, 0.26, 0.18);
    this.playXylophone(freq * 1.5, 0.04, 0.18, 0.07);
  }

  playIrisPop() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.07);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.15);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playParachuteDrop() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.14);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playDoorChime() {
    this.playXylophone(523.25, 0, 0.34, 0.14);
    this.playXylophone(659.25, 0.08, 0.36, 0.14);
    this.playXylophone(783.99, 0.16, 0.45, 0.15);
  }

  playSleighBells(startOffset = 0, bursts = 4) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime + startOffset;
    const freqs = [2280, 2790, 3320, 3960];

    for (let burst = 0; burst < bursts; burst++) {
      const t = now + burst * 0.12;
      freqs.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f + idx * 45 + Math.random() * 60, t);

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.042, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.16);

        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.18);
      });
    }
  }

  playWhoosh(duration = 0.42, peakFreq = 900) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(220, now);
    filter.frequency.exponentialRampToValueAtTime(peakFreq, now + duration * 0.45);
    filter.frequency.exponentialRampToValueAtTime(260, now + duration);
    filter.Q.value = 1.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + duration * 0.35);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + duration + 0.02);
  }

  playStuntWhoosh() {
    this.playWhoosh(0.45, 1350);
    this.playXylophone(783.99, 0.05, 0.22, 0.12);
    this.playXylophone(1046.5, 0.14, 0.28, 0.14);
  }

  playHouseLit() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.playXylophone(n, i * 0.08, 0.35, 0.15));
  }

  playGrandFinaleJingle() {
    const melody = [
      [659.25, 0.0],
      [659.25, 0.16],
      [659.25, 0.32],
      [659.25, 0.62],
      [659.25, 0.78],
      [659.25, 0.94],
      [659.25, 1.24],
      [783.99, 1.4],
      [523.25, 1.56],
      [587.33, 1.72],
      [659.25, 1.88],
    ];
    melody.forEach(([freq, offset]) => {
      this.playXylophone(freq, offset, 0.36, 0.16);
    });
    this.playSleighBells(0.3, 4);
  }

  // =========================================================
  // 1 号剧场：《圣诞小鼓手》专属打击乐与 Lo-fi Jingle Bells Solo
  // =========================================================

  playBeatCue() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.045);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /** 第 1 拍喜剧失误：鼓槌“嗖”地飞到帽子上 */
  playStickSlip() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.3);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  /** 第 2 拍喜剧失误：一槌敲在热美式陶瓷杯上“叮！” */
  playCoffeeClink() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    [1760, 2680, 3510].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.13 / (i + 1), now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.42 - i * 0.08);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.45);
    });
  }

  /** 第 3 拍蓄力：深呼吸认真起来的暖音 */
  playDrumReadyChime() {
    this.playXylophone(523.25, 0, 0.22, 0.13);
    this.playXylophone(659.25, 0.1, 0.3, 0.15);
  }

  /** 小军鼓 */
  playSnare(startOffset = 0, volume = 0.2) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime + startOffset;

    const bufferSize = Math.floor(this.ctx.sampleRate * 0.14);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1100;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(volume, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 0.14);

    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.08);
    oGain.gain.setValueAtTime(volume * 0.85, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(oGain);
    oGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  /** 暖木低音底鼓 */
  playKick(startOffset = 0, volume = 0.24) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime + startOffset;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.12);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  /** 清脆小吊镲 Crash Cymbal */
  playCrashCymbal(startOffset = 0, volume = 0.16) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime + startOffset;
    const duration = 0.95;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 5400;
    filter.Q.value = 0.7;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + duration + 0.03);
  }

  /**
   * 第 4 拍触发：《Jingle Bells》4 秒 Lo-fi 木琴 + 军鼓 + 雪橇铃铛收尾 Solo
   */
  playJingleBellsSolo() {
    if (!this._ready()) return;
    // 开场重音 “咚咚哒！嚓——！”
    this.playKick(0.0, 0.26);
    this.playKick(0.14, 0.24);
    this.playSnare(0.28, 0.24);
    this.playCrashCymbal(0.32, 0.18);

    // 紧接着无缝切入 4 秒 Jingle Bells 轻快木琴副歌
    const base = 0.48;
    const step = 0.21;
    const melody = [
      // E E E - | E E E - | E G C D | E - - - | F F F F | F E E E | G G F D | C -
      [659.25, 0],
      [659.25, 1],
      [659.25, 2],
      [659.25, 4],
      [659.25, 5],
      [659.25, 6],
      [659.25, 8],
      [783.99, 9],
      [523.25, 10],
      [587.33, 11],
      [659.25, 12],
      [698.46, 14],
      [698.46, 15],
      [659.25, 16],
      [587.33, 17],
      [523.25, 18],
    ];

    melody.forEach(([freq, idx]) => {
      const t = base + idx * step;
      this.playXylophone(freq, t, 0.34, 0.16);
      if (idx % 4 === 0) this.playKick(t, 0.16);
      if (idx % 4 === 2) this.playSnare(t, 0.13);
    });

    // 轻快雪橇铃铛铺底
    this.playSleighBells(base + 0.1, 3);
    this.playSleighBells(base + 1.75, 3);
    // 尾声清脆吊镲收尾
    this.playCrashCymbal(base + 18 * step, 0.17);
  }

  // =========================================================
  // 2 号剧场：《小猫的睡前调频》白噪音 + 4 首随机彩蛋合成兜底 + Silent Night
  // =========================================================

  startRadioStatic() {
    if (!this._ready() || this.radioStaticNodes) return;
    const now = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.65;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1450;
    filter.Q.value = 0.9;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.038, now + 0.15);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);

    this.radioStaticNodes = { noise, filter, gain };
  }

  setRadioStaticLevel(level = 0.04) {
    if (!this.radioStaticNodes || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.radioStaticNodes.gain.gain.setTargetAtTime(Math.max(0.0001, level), now, 0.06);
  }

  stopRadioStatic() {
    if (!this.radioStaticNodes || !this.ctx) return;
    const { noise, gain } = this.radioStaticNodes;
    const now = this.ctx.currentTime;
    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0.0001, now, 0.04);
      noise.stop(now + 0.15);
    } catch {
      // ignore
    }
    this.radioStaticNodes = null;
  }

  /** 拍拍收音机顶（抖落积雪）的木箱闷响 */
  playRadioKnock() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(82, now + 0.08);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  /** 积雪卡顿的短促“滋啦”杂音 */
  playRadioGlitch() {
    this.playWhoosh(0.24, 2400);
  }

  /** 彩蛋合成兜底 1：Get A Guitar（律动 Funk 吉他 Riff） */
  playSynthGetAGuitar() {
    if (!this._ready()) return;
    const riff = [
      [329.63, 0.0, 0.14],
      [392.0, 0.16, 0.12],
      [440.0, 0.32, 0.16],
      [493.88, 0.56, 0.14],
      [440.0, 0.72, 0.12],
      [392.0, 0.88, 0.18],
      [329.63, 1.12, 0.14],
      [440.0, 1.32, 0.14],
      [523.25, 1.52, 0.18],
      [493.88, 1.76, 0.14],
      [392.0, 1.96, 0.24],
      [329.63, 2.28, 0.14],
      [392.0, 2.44, 0.12],
      [440.0, 2.6, 0.18],
      [587.33, 2.86, 0.28],
    ];
    const now = this.ctx.currentTime;
    riff.forEach(([freq, offset, dur]) => {
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1900, t);
      filter.frequency.exponentialRampToValueAtTime(520, t + dur);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    });
    this.playKick(0.0, 0.14);
    this.playSnare(0.56, 0.1);
    this.playKick(1.12, 0.14);
    this.playSnare(1.68, 0.1);
    this.playKick(2.24, 0.14);
  }

  /** 彩蛋合成兜底 2：Love 119（欢快合成器流行 + 萌系 119 动机） */
  playSynthLove119() {
    if (!this._ready()) return;
    const notes = [
      [523.25, 0.0],
      [659.25, 0.18],
      [783.99, 0.36],
      [880.0, 0.56],
      [783.99, 0.78],
      [659.25, 0.98],
      [698.46, 1.24],
      [880.0, 1.44],
      [783.99, 1.66],
      [659.25, 1.9],
      [587.33, 2.15],
      [659.25, 2.38],
      [783.99, 2.62],
    ];
    notes.forEach(([freq, t]) => this.playXylophone(freq, t, 0.28, 0.14));
    // 萌系轻警报双音点缀
    const now = this.ctx.currentTime;
    [1.1, 2.2].forEach((offset) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(980, now + offset);
      osc.frequency.setValueAtTime(1240, now + offset + 0.14);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(0.06, now + offset + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.3);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.32);
    });
  }

  /** 彩蛋合成兜底 3：星游记（燃系热血上行琶音） */
  playSynthXingyouji() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const anthem = [
      [392.0, 0.0, 0.22],
      [440.0, 0.22, 0.22],
      [523.25, 0.44, 0.32],
      [587.33, 0.78, 0.2],
      [659.25, 0.98, 0.36],
      [783.99, 1.38, 0.42],
      [659.25, 1.84, 0.2],
      [783.99, 2.04, 0.22],
      [880.0, 2.28, 0.52],
    ];
    anthem.forEach(([freq, offset, dur]) => {
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.095, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + dur + 0.03);
    });
    [0.0, 0.44, 0.98, 1.38, 1.84, 2.28].forEach((t) => this.playKick(t, 0.16));
    [0.44, 1.38, 2.28].forEach((t) => this.playSnare(t + 0.2, 0.11));
  }

  /** 彩蛋合成兜底 4：借来的猫 / Montagem Miau（魔性节拍喵喵声） */
  playSynthMiau() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const beats = [0.0, 0.34, 0.68, 1.02, 1.36, 1.7, 2.04, 2.38];
    const pitches = [620, 740, 680, 820, 620, 780, 860, 700];

    beats.forEach((offset, idx) => {
      const t = now + offset;
      this.playKick(offset, 0.16);

      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      const f0 = pitches[idx];
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f0 * 0.85, t);
      osc.frequency.exponentialRampToValueAtTime(f0 * 1.28, t + 0.09);
      osc.frequency.exponentialRampToValueAtTime(f0 * 0.78, t + 0.24);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400, t);
      filter.Q.value = 3.2;

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  /**
   * 2 号剧场目标频道 12.25 MHz：《Silent Night（平安夜）》八音盒
   * @param {{ glitchAtSec?: number, onGlitch?: () => void }} opts
   */
  playSilentNightMusicBox(opts = {}) {
    if (!this._ready()) return;
    const { glitchAtSec = 0, onGlitch } = opts;

    // G4 A4 G4 E4 | G4 A4 G4 E4 | D5 D5 B4 | C5 C5 G4
    const notes = [
      [392.0, 0.0, 0.8],
      [440.0, 0.55, 0.4],
      [392.0, 0.82, 0.6],
      [329.63, 1.25, 1.05],

      [392.0, 2.2, 0.8],
      [440.0, 2.75, 0.4],
      [392.0, 3.02, 0.6],
      [329.63, 3.45, 1.05],

      [587.33, 4.4, 0.85],
      [587.33, 5.1, 0.45],
      [493.88, 5.45, 1.05],

      [523.25, 6.4, 0.85],
      [523.25, 7.1, 0.45],
      [392.0, 7.45, 1.2],
    ];

    notes.forEach(([freq, offset, dur]) => {
      if (glitchAtSec > 0 && offset >= glitchAtSec) return;
      this._addTimer(() => {
        this.playMusicBoxNote(freq * 2, 0, dur, 0.095);
        this.playMusicBoxNote(freq, 0, dur * 0.9, 0.06);
      }, offset * 1000);
    });

    if (glitchAtSec > 0) {
      this._addTimer(() => {
        this.playRadioGlitch();
        onGlitch?.();
      }, glitchAtSec * 1000);
    }
  }

  /**
   * 飞行时极轻柔可爱的螺旋桨“噗噗”声
   */
  startPlaneHum() {
    if (!this._ready() || this.planeNodes) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115, now);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(16, now);
    lfoGain.gain.setValueAtTime(14, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.032, now + 0.15);

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    lfo.start(now);

    this.planeNodes = { osc, lfo, gain };
  }

  stopPlaneHum() {
    if (!this.planeNodes || !this.ctx) return;
    const { osc, lfo, gain } = this.planeNodes;
    const now = this.ctx.currentTime;
    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0.0001, now, 0.05);
      osc.stop(now + 0.18);
      lfo.stop(now + 0.18);
    } catch {
      // ignore
    }
    this.planeNodes = null;
  }

  // =========================================================
  // 3 号剧场（圣诞树）与 5 号剧场（擦窗 & 火漆贺卡）专属音效
  // =========================================================

  /** 挂上圣诞挂件的清脆“叮铃” */
  playOrnamentHang() {
    this.playMusicBoxNote(1174.66, 0, 0.36, 0.13);
    this.playMusicBoxNote(1567.98, 0.055, 0.42, 0.11);
  }

  /** 长按树顶星星点亮整棵树的暖金竖琴琶音 */
  playTreeLightUp() {
    const harp = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51, 1567.98];
    harp.forEach((freq, i) => {
      this.playMusicBoxNote(freq, i * 0.075, 0.85, 0.12);
    });
    this.playSleighBells(0.22, 4);
  }

  /** 擦拭霜窗时的柔和微沙沙声（内部节流，避免高频噪音） */
  playFrostWipe() {
    if (!this._ready()) return;
    const nowMs = performance.now();
    if (this._lastWipeMs && nowMs - this._lastWipeMs < 110) return;
    this._lastWipeMs = nowMs;
    this.playWhoosh(0.11, 1600);
  }

  /** 解开礼盒丝带时的轻柔绸缎摩挲声（内部节流，手感顺滑不吵） */
  playRibbonSlide() {
    if (!this._ready()) return;
    const nowMs = performance.now();
    if (this._lastRibbonMs && nowMs - this._lastRibbonMs < 130) return;
    this._lastRibbonMs = nowMs;
    this.playWhoosh(0.09, 2100);
  }

  /** 拉开丝带打开平安果礼盒的丝滑轻响 + 晶莹八音盒平安和弦 */
  playGiftBoxOpen() {
    this.playWhoosh(0.22, 1650);
    this.playIrisPop();
    this.playMusicBoxNote(523.25, 0.1, 0.55, 0.09);
    this.playMusicBoxNote(659.25, 0.19, 0.62, 0.1);
    this.playMusicBoxNote(783.99, 0.28, 0.72, 0.11);
    this.playMusicBoxNote(1046.5, 0.39, 0.95, 0.12);
    this.playSleighBells(0.26, 2);
  }

  /** 划开火漆信封的轻脆“啵”+ 纸张展开声（保留兼容） */
  playEnvelopeOpen() {
    this.playGiftBoxOpen();
  }

  // =========================================================
  // 层次二跨界联动音效：无线电派单提示音、果冻彩墨溅屏音、海边祭典短节拍、结算兜底配乐
  // =========================================================

  /** 熊先生加急派单无线电呼叫提示音（清脆双频对讲机嘀嘀 + 轻微电流质感） */
  playRadioDispatchBeep() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const beeps = [
      [1320, 0.0, 0.075],
      [1760, 0.095, 0.085],
      [1320, 0.24, 0.07],
      [1975.53, 0.33, 0.12],
    ];
    beeps.forEach(([freq, offset, dur]) => {
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, t);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1800, t);
      filter.Q.value = 2.4;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    });
    this.playWhoosh(0.14, 2100);
  }

  /** 果冻感圣诞彩墨“啪啪”溅屏音效 */
  playInkSplatPop(delaySec = 0) {
    if (!this._ready()) return;
    const pops = [0, 0.11, 0.22, 0.34];
    pops.forEach((p, idx) => {
      const t = this.ctx.currentTime + delaySec + p;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      const base = 260 + idx * 45;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * 1.9, t);
      osc.frequency.exponentialRampToValueAtTime(base * 0.65, t + 0.065);
      osc.frequency.exponentialRampToValueAtTime(base * 1.25, t + 0.11);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1600, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.16, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.14);
    });
  }

  /**
   * 11.60 MHz 神秘海边祭典电台 3.6 秒合成节拍兜底（共振低通咕噜滤波 + 气泡音，音量饱满清晰，播完即停）
   * @param {{ onClipEnd?: () => void }} opts
   */
  playSynthSquidFest(opts = {}) {
    const durationMs = 3600;
    if (!this._ready()) {
      this._addTimer(() => opts.onClipEnd?.(), durationMs);
      return;
    }
    const now = this.ctx.currentTime;
    // 鲜明欢快的海边祭典主旋律（采用高共振 lowpass 包络保留基频响度，同时呈现鱿鱼咕噜哇音感）
    const lead = [
      [587.33, 0.0, 0.17],
      [659.25, 0.19, 0.16],
      [783.99, 0.38, 0.23],
      [880.0, 0.65, 0.17],
      [783.99, 0.84, 0.17],
      [1046.5, 1.05, 0.28],
      [987.77, 1.42, 0.17],
      [783.99, 1.61, 0.17],
      [659.25, 1.82, 0.21],
      [783.99, 2.08, 0.21],
      [880.0, 2.34, 0.2],
      [1174.66, 2.58, 0.46],
    ];
    lead.forEach(([freq, offset, dur], idx) => {
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      const sub = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      const subGain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq * 0.92, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.05, t + dur * 0.42);
      osc.frequency.exponentialRampToValueAtTime(freq, t + dur);

      sub.type = 'triangle';
      sub.frequency.setValueAtTime(freq, t);

      // 共振低通哇音包络：既完整保留基频音量，又有浓厚液态“咕噜”滑音感
      filter.type = 'lowpass';
      filter.Q.value = 6.2;
      filter.frequency.setValueAtTime(480 + (idx % 3) * 180, t);
      filter.frequency.exponentialRampToValueAtTime(3400, t + dur * 0.48);
      filter.frequency.exponentialRampToValueAtTime(760, t + dur);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.24, t + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.03);

      subGain.gain.setValueAtTime(0.001, t);
      subGain.gain.linearRampToValueAtTime(0.13, t + 0.01);
      subGain.gain.exponentialRampToValueAtTime(0.001, t + dur);

      osc.connect(filter);
      filter.connect(gain);
      sub.connect(subGain);
      subGain.connect(gain);
      gain.connect(this.masterGain);

      osc.start(t);
      sub.start(t);
      osc.stop(t + dur + 0.04);
      sub.stop(t + dur + 0.03);
    });

    // 穿插俏皮的彩墨气泡“咕噜噜”水珠上滑音
    [0.32, 0.98, 1.76, 2.52, 3.05].forEach((offset, i) => {
      const t = now + offset;
      const bub = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      const f0 = 520 + (i % 3) * 140;
      bub.type = 'sine';
      bub.frequency.setValueAtTime(f0, t);
      bub.frequency.exponentialRampToValueAtTime(f0 * 2.35, t + 0.085);
      bGain.gain.setValueAtTime(0.001, t);
      bGain.gain.linearRampToValueAtTime(0.14, t + 0.012);
      bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
      bub.connect(bGain);
      bGain.connect(this.masterGain);
      bub.start(t);
      bub.stop(t + 0.11);
    });

    // 活泼 Funk 低音与祭典鼓点切分
    const bass = [
      [196.0, 0.0],
      [196.0, 0.38],
      [220.0, 0.76],
      [261.63, 1.08],
      [246.94, 1.46],
      [196.0, 1.84],
      [220.0, 2.24],
      [293.66, 2.58],
    ];
    bass.forEach(([freq, offset]) => {
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.3);
    });

    [0.0, 0.54, 1.06, 1.6, 2.14, 2.58].forEach((offset) => this.playKick(offset, 0.22));
    [0.27, 0.8, 1.34, 1.88, 2.36, 2.86].forEach((offset) => this.playSnare(offset, 0.16));
    this.playSleighBells(2.56, 3);

    this._addTimer(() => {
      opts.onClipEnd?.();
    }, durationMs);
  }

  /** 擦窗到 50% 时窗外偷看的小章鱼“噗噜”潜墨躲进雪堆的轻巧气泡水珠音 */
  playOctoStealthDive() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    // 第一声短促惊叹上扬音 “啾！”
    const chirp = this.ctx.createOscillator();
    const cGain = this.ctx.createGain();
    chirp.type = 'sine';
    chirp.frequency.setValueAtTime(680, now);
    chirp.frequency.exponentialRampToValueAtTime(1180, now + 0.075);
    cGain.gain.setValueAtTime(0.001, now);
    cGain.gain.linearRampToValueAtTime(0.11, now + 0.012);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    chirp.connect(cGain);
    cGain.connect(this.masterGain);
    chirp.start(now);
    chirp.stop(now + 0.1);

    // 紧接着潜入雪下彩墨的柔和“噗噜噜”液态气泡音
    [0.12, 0.2, 0.28].forEach((offset, idx) => {
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      const f0 = 460 - idx * 65;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0 * 1.35, t);
      osc.frequency.exponentialRampToValueAtTime(f0 * 0.62, t + 0.055);
      osc.frequency.exponentialRampToValueAtTime(f0 * 1.15, t + 0.095);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.12);
    });
  }

  /** 盖章“CLEAR!”重音音效（用于结算兜底动画收尾） */
  playStampClear() {
    if (!this._ready()) return;
    this.playKick(0, 0.28);
    this.playSnare(0.02, 0.18);
    this.playXylophone(523.25, 0.08, 0.32, 0.16);
    this.playXylophone(659.25, 0.16, 0.34, 0.16);
    this.playXylophone(783.99, 0.24, 0.38, 0.17);
    this.playXylophone(1046.5, 0.34, 0.55, 0.19);
    this.playSleighBells(0.32, 3);
  }

  /** 预加载真实录音；不播放、不替换成合成曲。 */
  preloadRadioTracks(urls) {
    if (typeof Audio !== 'function') return;
    for (const url of urls) {
      if (!url || this.radioAudioCache.has(url)) continue;
      const el = new Audio();
      el.src = url;
      el.preload = 'auto';
      this.radioAudioCache.set(url, el);
      el.load();
    }
  }

  /**
   * 点击「开启音效并起飞」后按需加载电台音乐资源，并通过回调实时驱动加载进度动画
   * @param {{ onProgress?: (ratio: number) => void, timeoutMs?: number }} opts
   */
  loadGameAudioOnStart(opts = {}) {
    const { onProgress, timeoutMs = 3400 } = opts;
    const coreUrls = [
      MEDIA_ASSETS.radioTracks.love_119,
      MEDIA_ASSETS.radioTracks.tokyo_miao,
      MEDIA_ASSETS.radioTracks.zaifeixing,
      MEDIA_ASSETS.radioTracks.borrowed_cat,
      MEDIA_ASSETS.radioTracks.montagem_miau,
    ].filter(Boolean);

    if (typeof Audio !== 'function' || coreUrls.length === 0) {
      onProgress?.(1);
      return Promise.resolve();
    }

    let settledCount = 0;
    const total = coreUrls.length;
    onProgress?.(0.08);

    return new Promise((resolve) => {
      let finished = false;
      const doneAll = () => {
        if (finished) return;
        finished = true;
        clearTimeout(guardTimer);
        onProgress?.(1);
        resolve();
      };

      const guardTimer = setTimeout(doneAll, timeoutMs);

      coreUrls.forEach((url) => {
        let el = this.radioAudioCache.get(url);
        if (!el) {
          el = new Audio();
          el.src = url;
          el.preload = 'auto';
          this.radioAudioCache.set(url, el);
        }

        if (el.readyState >= 2) {
          settledCount += 1;
          onProgress?.(Math.min(0.98, 0.08 + (settledCount / total) * 0.9));
          if (settledCount >= total) doneAll();
          return;
        }

        let itemDone = false;
        const markOne = () => {
          if (itemDone) return;
          itemDone = true;
          el.removeEventListener?.('canplaythrough', markOne);
          el.removeEventListener?.('loadeddata', markOne);
          el.removeEventListener?.('error', markOne);
          settledCount += 1;
          onProgress?.(Math.min(0.98, 0.08 + (settledCount / total) * 0.9));
          if (settledCount >= total) doneAll();
        };

        el.addEventListener?.('canplaythrough', markOne, { once: true });
        el.addEventListener?.('loadeddata', markOne, { once: true });
        el.addEventListener?.('error', markOne, { once: true });
        try {
          el.load?.();
        } catch {
          markOne();
        }
      });
    });
  }

  /** 在调频手势中立即调用 play，避免等待 canplay 后丢失播放授权。 */
  playRadioRecording(url, { onEnded, onClipEnd, onError, onPlaying, onWaiting, recordingOnly = false, maxPlayMs = 5000 } = {}) {
    this.stopExternalAudio();
    this.setRecordingOnly(recordingOnly);
    let el = this.radioAudioCache.get(url);
    if (!el) {
      el = new Audio();
      el.src = url;
      el.preload = 'auto';
      this.radioAudioCache.set(url, el);
    }
    el.muted = this.muted;
    el.volume = 0.86;
    el.clipKey = url;
    this.activeHtmlAudio = el;
    const offset = this.clipOffsets.get(url) || 0;
    el.resumeApplied = offset === 0;
    return new Promise((resolve) => {
      let cancelled = false;
      let settled = false;
      let waitTimer = null;
      let clipTimer = null;
      let fadeTimer = null;
      let fadeFrame = null;
      let clipStart = offset;
      const clearClipTimers = () => {
        clearTimeout(clipTimer); clearTimeout(fadeTimer);
        if (fadeFrame !== null) cancelAnimationFrame(fadeFrame);
        clipTimer = null; fadeTimer = null; fadeFrame = null;
      };
      const listeners = [];
      const listen = (name, fn) => { el.addEventListener(name, fn); listeners.push([name, fn]); };
      const current = () => !cancelled && this.activeHtmlAudio === el;
      const finish = (result) => { if (!settled) { settled = true; resolve(result); } };
      const cancel = () => {
        cancelled = true;
        clearTimeout(waitTimer);
        clearClipTimers();
        for (const [name, fn] of listeners) el.removeEventListener(name, fn);
        el.pause();
        finish({ source: 'cancelled' });
      };
      this.cancelPendingAudio = cancel;
      const fail = () => {
        if (!current()) return;
        finish({ source: 'error' });
        this.stopExternalAudio();
        onError?.();
      };
      const waiting = () => {
        if (!current()) return;
        clearClipTimers();
        clearTimeout(waitTimer);
        onWaiting?.();
        // 给慢网加载时间，超时明确重试，绝不冒充原曲播放合成音。
        waitTimer = setTimeout(fail, 12000);
      };
      const finishClip = () => {
        if (!current()) return;
        const reachedEnd = el.ended || (Number.isFinite(el.duration) && el.currentTime >= el.duration);
        this.stopExternalAudio();
        if (reachedEnd) onEnded?.();
        else onClipEnd?.();
      };
      const playing = () => {
        if (!current()) return;
        clearTimeout(waitTimer);
        if (clipTimer === null) {
          const remaining = Math.max(0, maxPlayMs - Math.max(0, el.currentTime - clipStart) * 1000);
          el.volume = 0.84;
          const fadeMs = Math.min(650, remaining / 2);
          fadeTimer = setTimeout(() => {
            if (!current()) return;
            const start = performance.now();
            const fade = now => {
              if (!current()) return;
              const progress = Math.min(1, Math.max(0, (now - start) / Math.max(1, fadeMs)));
              el.volume = 0.84 * (1 - progress);
              if (progress < 1) fadeFrame = requestAnimationFrame(fade);
            };
            fadeFrame = requestAnimationFrame(fade);
          }, Math.max(0, remaining - fadeMs));
          clipTimer = setTimeout(finishClip, remaining);
        }
        finish({ source: 'local-file', audio: el });
        onPlaying?.();
      };
      const seek = () => {
        if (!current()) return;
        const position = Number.isFinite(el.duration) && offset >= el.duration ? 0 : offset;
        try { el.currentTime = position; clipStart = position; el.resumeApplied = true; } catch { /* loadedmetadata will retry */ }
      };
      listen('loadedmetadata', seek);
      listen('playing', playing);
      listen('waiting', waiting);
      listen('stalled', waiting);
      listen('timeupdate', () => {
        if (current() && el.currentTime - clipStart >= maxPlayMs / 1000) {
          finishClip();
        }
      });
      listen('error', fail);
      listen('ended', () => {
        if (!current()) return;
        this.clipOffsets.set(url, 0);
        this.stopExternalAudio();
        onEnded?.();
      });
      if (el.error) el.load();
      if (el.readyState >= 1) seek();
      waiting();
      try {
        // 同步发起，Promise 仅用于确认结果；静音也建立播放会话，开声音即可恢复。
        el.play().then(playing).catch(fail);
      } catch { fail(); }
    });
  }

  stopExternalAudio() {
    if (this.activeHtmlAudio?.clipKey && this.activeHtmlAudio.resumeApplied) {
      const el = this.activeHtmlAudio;
      const next = el.ended ? 0 : el.currentTime;
      this.clipOffsets.set(el.clipKey, next);
    }
    if (this.cancelPendingAudio) {
      this.cancelPendingAudio();
      this.cancelPendingAudio = null;
    }
    if (this.activeHtmlAudio) {
      try {
        this.activeHtmlAudio.pause();
        this.activeHtmlAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.activeHtmlAudio = null;
    }
    this.setRecordingOnly(false);
  }
}

export const audio = new AudioEngine();
