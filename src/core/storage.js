/**
 * 纯本地进度与收藏存储模块（localStorage，零网络请求）
 */

const STORAGE_KEY = 'gemini_christmas_diorama_v1';

export const THEATER_META = {
  drum: {
    id: 'drum',
    number: 1,
    name: '小企鹅的鼓手木桩',
    shortName: '鼓手木桩',
    icon: '🥁',
    ornamentId: 'drumstick',
    ornamentName: '小鼓槌挂件',
    stageLabel: '第二步将上线完整版',
    irisShape: 'star',
  },
  radio: {
    id: 'radio',
    number: 2,
    name: '小猫的暖灯卧室',
    shortName: '暖灯卧室',
    icon: '📻',
    ornamentId: 'sleepy_cat',
    ornamentName: '睡着的小猫挂件',
    stageLabel: '第二步将上线完整版',
    irisShape: 'cat',
  },
  tree: {
    id: 'tree',
    number: 3,
    name: '广场圣诞展示树',
    shortName: '圣诞展示树',
    icon: '🎄',
    ornamentId: 'plane',
    ornamentName: '小飞机挂件',
    stageLabel: '第三步将上线完整版',
    irisShape: 'tree',
  },
  window: {
    id: 'window',
    number: 5,
    name: '起雾的小木窗',
    shortName: '起雾小木窗',
    icon: '🪟',
    ornamentId: 'wax_card',
    ornamentName: '火漆小贺卡',
    stageLabel: '第三步将上线完整版',
    irisShape: 'star',
  },
};

export const THEATER_ORDER = ['drum', 'radio', 'tree', 'window'];

function createDefaultState() {
  return {
    completed: {
      drum: false,
      radio: false,
      tree: false,
      window: false,
    },
    unlockedOrnaments: [],
    treePlacements: [],
    cardUnlocked: false,
    grandFinaleShown: false,
    introSeen: false,
    muted: false,
  };
}

class ProgressStore {
  constructor() {
    this.state = this._load();
    this.listeners = new Set();
  }

  _load() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      const base = createDefaultState();
      return {
        ...base,
        ...parsed,
        completed: { ...base.completed, ...(parsed.completed || {}) },
        unlockedOrnaments: Array.isArray(parsed.unlockedOrnaments) ? parsed.unlockedOrnaments : [],
        treePlacements: Array.isArray(parsed.treePlacements) ? parsed.treePlacements : [],
      };
    } catch {
      return createDefaultState();
    }
  }

  _save() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Safari 无痕模式等场景静默兜底
    }
    this.listeners.forEach((fn) => fn(this.state));
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  getState() {
    return this.state;
  }

  isCompleted(theaterId) {
    return Boolean(this.state.completed[theaterId]);
  }

  getCompletedCount() {
    return THEATER_ORDER.filter((id) => this.state.completed[id]).length;
  }

  isAllCompleted() {
    return this.getCompletedCount() === THEATER_ORDER.length;
  }

  markCompleted(theaterId) {
    if (!THEATER_META[theaterId]) return false;
    const wasCompleted = this.state.completed[theaterId];
    this.state.completed[theaterId] = true;

    const ornamentId = THEATER_META[theaterId].ornamentId;
    if (ornamentId && !this.state.unlockedOrnaments.includes(ornamentId)) {
      this.state.unlockedOrnaments.push(ornamentId);
    }
    if (theaterId === 'window') {
      this.state.cardUnlocked = true;
    }

    this._save();
    return !wasCompleted;
  }

  markIntroSeen() {
    if (!this.state.introSeen) {
      this.state.introSeen = true;
      this._save();
    }
  }

  markGrandFinaleShown() {
    if (!this.state.grandFinaleShown) {
      this.state.grandFinaleShown = true;
      this._save();
    }
  }

  setMuted(muted) {
    this.state.muted = Boolean(muted);
    this._save();
  }

  saveTreePlacements(placements) {
    this.state.treePlacements = placements;
    this._save();
  }

  resetAll() {
    const muted = this.state.muted;
    this.state = createDefaultState();
    this.state.muted = muted;
    this._save();
  }
}

export const store = new ProgressStore();
