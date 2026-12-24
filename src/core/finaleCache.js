// 只缓存本游戏的完整正片。更换成片时同步更新版本和字节数。
const VERSION = 'e589eb9b8322';
const VIDEO_BYTES = 6739032;
const CACHE_NAME = 'christmas-town-finale';

function completeVideo(blob, expectedBytes = VIDEO_BYTES) {
  return blob?.size === expectedBytes && blob.type.split(';')[0] === 'video/mp4';
}

export function prepareFinale(src, onProgress) {
  const url = new URL(src, document.baseURI);
  url.searchParams.set('v', VERSION);
  const key = url.href;
  let request;
  let stallTimer;
  let finish;
  const state = {
    source: null,
    ready: new Promise((resolve) => { finish = resolve; }),
    useNetwork() {
      clearTimeout(stallTimer);
      if (state.source?.startsWith('blob:')) URL.revokeObjectURL(state.source);
      state.source = src;
      finish();
      request?.abort();
    },
  };

  // 慢速下载只要有进展就继续。连续 20 秒无数据时改用原生播放器。
  function resetTimer() {
    clearTimeout(stallTimer);
    stallTimer = setTimeout(state.useNetwork, 20000);
  }

  async function load() {
    let cache;
    resetTimer();
    try {
      cache = await window.caches?.open(CACHE_NAME);
      const hit = await cache?.match(key);
      const blob = await hit?.blob();
      if (completeVideo(blob)) return blob;
      // 同一部短片的旧版已完整缓存在本机时，沿用它，无需再次下载。
      if (cache) {
        const previous = new URL(key);
        previous.searchParams.set('v', '7dfc7d9e04b9');
        const old = await cache.match(previous.href);
        const original = await old?.blob();
        if (completeVideo(original, 24911714)) return original;
      }
    } catch {
      // 无痕模式或存储受限时，仍可在当前页面使用完整视频。
    }
    if (state.source) return null;

    // 直接接收 Blob，避免逐块拼接整部视频时占用多份内存。
    const blob = await new Promise((resolve) => {
      request = new XMLHttpRequest();
      request.open('GET', key);
      request.responseType = 'blob';
      request.onprogress = ({ loaded }) => {
        resetTimer();
        onProgress(Math.min(99, Math.floor(loaded * 100 / VIDEO_BYTES)), loaded, VIDEO_BYTES);
      };
      request.onloadend = () => resolve(request.status === 200 ? request.response : null);
      request.send();
    });
    if (!completeVideo(blob)) return null;
    if (cache && typeof Response !== 'undefined') {
      // 不让写入磁盘拖延已经可以播放的正片。
      cache.put(key, new Response(blob)).catch(() => {});
    }
    return blob;
  }

  load().then((blob) => {
    if (blob && !state.source) state.source = URL.createObjectURL(blob);
  }).catch(() => {
    // 下载或 Blob URL 不可用时继续走原有在线播放流程。
  }).finally(() => {
    clearTimeout(stallTimer);
    request = null;
    state.source ||= src;
    finish();
  });
  return state;
}
