/**
 * 纯本地进度与收藏存储模块（localStorage，零网络请求）
 */

const STORAGE_KEY = 'gemini_christmas_diorama_v1';

export const THEATER_META = {
  drum: {
    id: 'drum',
    number: 1,
    name: '圣诞小鼓手',
    shortName: '圣诞小鼓手',
    icon: '🥁',
    ornamentId: 'drumstick',
    ornamentName: '小企鹅送的祝福',
    stageLabel: '已上线',
    irisShape: 'penguin',
  },
  radio: {
    id: 'radio',
    number: 2,
    name: '调频小猫',
    shortName: '调频小猫',
    icon: '📻',
    ornamentId: 'sleepy_cat',
    ornamentName: '困困小猫送的祝福',
    stageLabel: '已上线',
    irisShape: 'cat',
  },
  tree: {
    id: 'tree',
    number: 3,
    name: '许愿圣诞树',
    shortName: '许愿圣诞树',
    icon: '🎄',
    ornamentId: 'tree_star',
    ornamentName: '小白熊送的树顶星',
    stageLabel: '已上线',
    irisShape: 'tree',
  },
  window: {
    id: 'window',
    number: 5,
    name: '冬日邮递员',
    shortName: '冬日邮递员',
    icon: '🎁',
    ornamentId: 'wax_card',
    ornamentName: '冬夜平安果礼盒',
    stageLabel: '已上线',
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
    discoveredEggs: [],
    treePlacements: [],
    cardUnlocked: false,
    grandFinaleShown: false,
    finaleVideoWatched: false,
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
      const loaded = {
        ...base,
        ...parsed,
        completed: { ...base.completed, ...(parsed.completed || {}) },
        unlockedOrnaments: Array.isArray(parsed.unlockedOrnaments) ? parsed.unlockedOrnaments : [],
        treePlacements: Array.isArray(parsed.treePlacements) ? parsed.treePlacements : [],
        discoveredEggs: Array.isArray(parsed.discoveredEggs) ? [...new Set(parsed.discoveredEggs.filter(id => ['moon', 'cat', 'bear', 'snowman', 'drum'].includes(id)))] : [],
        finaleVideoWatched: Boolean(parsed.finaleVideoWatched),
      };
      loaded.unlockedOrnaments = loaded.unlockedOrnaments.filter((id) => id !== 'plane');
      if (loaded.completed.tree && !loaded.unlockedOrnaments.includes('tree_star')) loaded.unlockedOrnaments.push('tree_star');
      if (THEATER_ORDER.every((id) => loaded.completed[id])) loaded.unlockedOrnaments.push('plane');
      return loaded;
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
    if (this.isAllCompleted() && !this.state.unlockedOrnaments.includes('plane')) {
      this.state.unlockedOrnaments.push('plane');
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

  discoverEgg(id) {
    if (!['moon', 'cat', 'bear', 'snowman', 'drum'].includes(id) || this.state.discoveredEggs.includes(id)) return false;
    this.state.discoveredEggs.push(id);
    if (id === 'bear' && !this.state.unlockedOrnaments.includes('scarf_ball')) this.state.unlockedOrnaments.push('scarf_ball');
    this._save();
    return true;
  }

  markGrandFinaleShown() {
    if (!this.state.grandFinaleShown) {
      this.state.grandFinaleShown = true;
      this._save();
    }
  }

  markFinaleVideoWatched() {
    if (!this.state.finaleVideoWatched) {
      this.state.finaleVideoWatched = true;
      this._save();
      return true;
    }
    return false;
  }

  unlockGoldenEgg() {
    if (!this.state.unlockedOrnaments.includes('golden_egg')) {
      this.state.unlockedOrnaments.push('golden_egg');
      this._save();
      return true;
    }
    return false;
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
