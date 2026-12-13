/**
 * 动物森友会风圆角对话气泡控制器
 * - 支持逐字弹出 + 同步 Animalese 动森口音
 * - 支持点击加速显示全文 / 点击进入下一句
 * - 支持不阻塞操作的短气泡（如特技飞行惊呼）
 */

import { audio } from './audio.js';

const SPEAKER_COLORS = {
  柴犬机长: { bg: '#d94f4f', shadow: '#b33838' },
  小企鹅: { bg: '#2e5a44', shadow: '#1e3e2f' },
  小白熊: { bg: '#5a7d9a', shadow: '#3c5870' },
  困困小猫: { bg: '#df7d97', shadow: '#b55670' },
  圣诞小镇: { bg: '#4b6896', shadow: '#32486b' },
};

class DialogueManager {
  constructor() {
    this.root = document.getElementById('ac-dialogue');
    this.speakerEl = document.getElementById('ac-speaker-tag');
    this.textEl = document.getElementById('ac-dialogue-text');
    this.nextEl = document.getElementById('ac-dialogue-next');

    this.queue = [];
    this.currentLine = null;
    this.typingTimer = null;
    this.autoHideTimer = null;
    this.charIndex = 0;
    this.isTyping = false;
    this.resolveAll = null;

    this.root.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this._handleAdvance();
    });
  }

  /**
   * 播放一组对话，等待玩家逐句点完后 resolve
   * @param {string|string[]} lines
   * @param {{speaker?: string, voice?: string, speed?: number}} options
   */
  say(lines, options = {}) {
    this.clear();
    const list = Array.isArray(lines) ? lines : [lines];
    const speaker = options.speaker || '柴犬机长';
    const voice = options.voice || 'shiba';
    const speed = options.speed || 42;

    this.queue = list.map((text) => ({ text, speaker, voice, speed }));
    this.nextEl.classList.remove('hidden');

    return new Promise((resolve) => {
      this.resolveAll = resolve;
      this._showNext();
    });
  }

  /**
   * 非阻塞短气泡（自动在 duration 后淡出，适合飞行途中的小惊呼）
   */
  toast(text, options = {}) {
    this.clear();
    const speaker = options.speaker || '柴犬机长';
    const voice = options.voice || 'shiba';
    const speed = options.speed || 32;
    const holdMs = options.holdMs || 2200;

    this.nextEl.classList.add('hidden');
    this.queue = [{ text, speaker, voice, speed, autoHideMs: holdMs }];
    this._showNext();
  }

  clear() {
    if (this.typingTimer) {
      clearTimeout(this.typingTimer);
      this.typingTimer = null;
    }
    if (this.autoHideTimer) {
      clearTimeout(this.autoHideTimer);
      this.autoHideTimer = null;
    }
    this.queue = [];
    this.currentLine = null;
    this.isTyping = false;
    this.root.classList.add('hidden');
    if (this.resolveAll) {
      const fn = this.resolveAll;
      this.resolveAll = null;
      fn();
    }
  }

  _applySpeakerStyle(speaker) {
    this.speakerEl.textContent = speaker;
    const theme = SPEAKER_COLORS[speaker] || SPEAKER_COLORS['柴犬机长'];
    this.speakerEl.style.background = theme.bg;
    this.speakerEl.style.boxShadow = `0 3px 0 ${theme.shadow}`;
  }

  _showNext() {
    if (this.queue.length === 0) {
      this.clear();
      return;
    }

    this.currentLine = this.queue.shift();
    this._applySpeakerStyle(this.currentLine.speaker);
    this.textEl.textContent = '';
    this.charIndex = 0;
    this.isTyping = true;
    this.root.classList.remove('hidden');

    const step = () => {
      if (!this.currentLine) return;
      const full = this.currentLine.text;
      if (this.charIndex < full.length) {
        const ch = full[this.charIndex];
        this.textEl.textContent += ch;
        this.charIndex += 1;
        // 每 2 个字发一次动森音节，听感更轻盈不吵耳
        if (this.charIndex % 2 === 1) {
          audio.playAnimaleseChar(ch, this.currentLine.voice);
        }
        this.typingTimer = setTimeout(step, this.currentLine.speed);
      } else {
        this.isTyping = false;
        if (this.currentLine.autoHideMs) {
          this.autoHideTimer = setTimeout(() => {
            this.clear();
          }, this.currentLine.autoHideMs);
        }
      }
    };

    step();
  }

  _handleAdvance() {
    if (!this.currentLine) return;
    if (this.isTyping) {
      // 点击瞬间补全当前句子
      clearTimeout(this.typingTimer);
      this.typingTimer = null;
      this.textEl.textContent = this.currentLine.text;
      this.isTyping = false;
      audio.playTap();
      if (this.currentLine.autoHideMs) {
        this.autoHideTimer = setTimeout(() => this.clear(), 1000);
      }
      return;
    }

    audio.playTap();
    if (this.autoHideTimer) {
      clearTimeout(this.autoHideTimer);
      this.autoHideTimer = null;
    }
    this._showNext();
  }
}

export const dialogue = new DialogueManager();
