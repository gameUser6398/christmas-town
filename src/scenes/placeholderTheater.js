/**
 * 第一步联调占位剧场（用于测试 4 号小镇空投进屋、雪橇切场、云层返程与通关烟囱/星星联动）
 * 第二步与第三步将把 drum / radio / tree / window 替换为完整互动剧场
 */

import { audio } from '../core/audio.js';
import { dialogue } from '../core/dialogue.js';
import { store, THEATER_META } from '../core/storage.js';

const THEATER_PREVIEWS = {
  drum: '完整版将在这里开启 4 拍《节奏天国》风圣诞小鼓手互动，解锁「小鼓槌挂件」。',
  radio: '完整版将在这里转动复古旋钮调频至 12.25 MHz（含随机彩蛋电台），解锁「睡着的小猫挂件」。',
  tree: '完整版将在这里亲手把怪趣挂件和通关纪念品挂上圣诞树，并长按树顶星点亮全树。',
  window: '完整版将在这里擦开起雾窗花看雪夜窗外视频，并划开火漆信封开启正式圣诞贺卡。',
};

export function mountPlaceholderTheater({
  container,
  theaterId,
  nextStopId,
  onComplete,
  onGoNextStop,
  onReturnTown,
}) {
  const meta = THEATER_META[theaterId];
  if (!meta) return () => {};

  const render = () => {
    const done = store.isCompleted(theaterId);
    const nextMeta = nextStopId ? THEATER_META[nextStopId] : null;

    container.innerHTML = `
      <div class="theater-stub">
        <div class="stub-card">
          <div class="stub-emoji">${meta.icon}</div>
          <div class="stub-stage-tag">${meta.number} 号剧场 · ${meta.stageLabel}</div>
          <h2 class="stub-title">${meta.name}</h2>
          <p class="stub-desc">
            柴犬机长的圣诞空投已准确落入这里！<br />
            ${THEATER_PREVIEWS[theaterId] || ''}
          </p>
          <div class="stub-actions">
            <button id="stub-btn-complete" class="btn-clay ${done ? 'btn-clay-gold' : 'btn-clay-red'}" type="button">
              ${done ? `⭐ 已点亮并获得「${meta.ornamentName}」` : `✨ 模拟通关并解锁「${meta.ornamentName}」`}
            </button>
            ${
              nextMeta
                ? `<button id="stub-btn-next" class="btn-clay btn-clay-gold" type="button">🛷 滑雪橇前往下一站：${nextMeta.shortName}</button>`
                : ''
            }
            <button id="stub-btn-back" class="btn-clay btn-clay-cream" type="button">
              ☁️ 穿过云层返回雪夜小镇
            </button>
          </div>
        </div>
      </div>
    `;

    const btnComplete = container.querySelector('#stub-btn-complete');
    const btnNext = container.querySelector('#stub-btn-next');
    const btnBack = container.querySelector('#stub-btn-back');

    btnComplete?.addEventListener('click', () => {
      audio.unlock();
      const firstTime = store.markCompleted(theaterId);
      audio.playHouseLit();
      render();
      onComplete?.(theaterId, firstTime);
      dialogue.toast(
        firstTime
          ? `叮咚！「${meta.shortName}」已点亮，获得「${meta.ornamentName}」，回到小镇可以看到烟囱冒白烟哦～`
          : `「${meta.shortName}」的暖灯正亮着呢，随时可以回小镇看看～`,
        { speaker: '柴犬机长', voice: 'shiba', holdMs: 2600 }
      );
    });

    btnNext?.addEventListener('click', () => {
      audio.unlock();
      audio.playTap();
      onGoNextStop?.(nextStopId);
    });

    btnBack?.addEventListener('click', () => {
      audio.unlock();
      audio.playTap();
      onReturnTown?.();
    });
  };

  render();

  return () => {
    container.innerHTML = '';
  };
}
