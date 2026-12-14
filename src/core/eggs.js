/** 五个可选的小秘密；发现不影响主线通关。 */
import { store } from './storage.js';

export const EASTER_EGGS = [
  { id: 'moon', name: '摘一颗冬夜流星', icon: '🌠' },
  { id: 'cat', name: '小猫的安心梦', icon: '🐾' },
  { id: 'bear', name: '小白熊的私藏挂件', icon: '🧣' },
  { id: 'snowman', name: '怕痒的小雪人', icon: '⛄' },
  { id: 'drum', name: '午夜自由小鼓手', icon: '🥁' },
];

export function discoverEgg(id) {
  if (!EASTER_EGGS.some(egg => egg.id === id)) return false;
  return store.discoverEgg(id);
}

export function eggListMarkup(state) {
  if (!state.grandFinaleShown) return '<p class="egg-note">今晚的派送完成后，这里会留下小镇的秘密名字。</p>';
  const found = state.discoveredEggs || [];
  return EASTER_EGGS.map(egg => `<div class="egg-row ${found.includes(egg.id) ? 'found' : ''}"><span>${egg.icon} ${egg.name}</span><span>${found.includes(egg.id) ? '已发现 ✦' : '等你发现'}</span></div>`).join('');
}
