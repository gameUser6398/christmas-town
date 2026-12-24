const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const src = './assets/video/splatoon_christmas_finale.mp4';
const size = fs.statSync(path.resolve(__dirname, '..', src)).size;
const video = { type: 'video/mp4', size };
function setup(cache, response = video) {
  const requests = [], progress = [];
  let timeout;
  class TestURL extends URL {
    static createObjectURL(blob) { assert.equal(blob, response); return 'blob:local'; }
    static revokeObjectURL() {}
  }
  class Request {
    open(method, key) { requests.push(key); }
    send() {
      if (!response) return;
      this.status = 200;
      this.onprogress({ loaded: size / 2 });
      this.response = response;
      this.onloadend();
    }
    abort() { this.aborted = true; this.onloadend(); }
  }
  const context = {
    window: { caches: { open: async () => cache } },
    document: { baseURI: 'https://example.org/christmas-town/' },
    URL: TestURL, XMLHttpRequest: Request,
    Response: class { constructor(blob) { this.blob = async () => blob; } },
    setTimeout: fn => { timeout = fn; },
    clearTimeout: () => { timeout = null; },
  };
  const code = fs.readFileSync(path.join(__dirname, '../src/core/finaleCache.js'), 'utf8');
  vm.runInNewContext(code.replace('export function', 'function'), context);
  return { requests, progress, load: () => context.prepareFinale(src, n => progress.push(n)), stall: () => timeout() };
}

test('开场缓存完整视频，重新进入同一游戏无需重复下载', async () => {
  const files = new Map();
  const h = setup({ match: key => files.get(key), put: async (key,r) => files.set(key,r) });
  const first = h.load();
  await first.ready;
  assert.equal(first.source, 'blob:local');
  assert.deepEqual(h.progress, [50]);
  const second = h.load();
  await second.ready;
  assert.equal(second.source, 'blob:local');
  assert.equal(h.requests.length, 1);
  assert.ok(h.requests[0].startsWith('https://example.org/christmas-town/assets/video/'));
});

test('写入缓存被拒绝时仍使用当前页完整视频，残缺数据不写入缓存', async () => {
  const fail = setup({ match: async () => null, put: async () => { throw Error('Quota'); } }).load();
  await fail.ready;
  assert.equal(fail.source, 'blob:local');
  let writes = 0;
  const truncated = setup({ match: async () => null, put: async () => writes++ }, { ...video, size: 5 }).load();
  await truncated.ready;
  assert.equal(truncated.source, src);
  assert.equal(writes, 0);
});

test('缓存读取长时间无响应或用户选择边下边看时，结束等待，改用原始视频地址', async () => {
  const h = setup({ match: () => new Promise(() => {}) });
  const blocked = h.load();
  await new Promise(setImmediate);
  h.stall();
  await blocked.ready;
  assert.equal(blocked.source, src);
  const pending = setup(null, null).load();
  await new Promise(setImmediate);
  pending.useNetwork();
  await pending.ready;
  assert.equal(pending.source, src);
});

test('上次已缓存同一正片的高码率版本时，起飞无需再下载压缩版', async () => {
  const original = { type: 'video/mp4', size: 24911714 };
  const h = setup({
    match: async key => key.endsWith('?v=7dfc7d9e04b9') ? { blob: async () => original } : null,
  }, original);
  const state = h.load();
  await state.ready;
  assert.equal(state.source, 'blob:local');
  assert.equal(h.requests.length, 0);
});
