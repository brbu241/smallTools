import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve, sep } from 'node:path';

const root = process.cwd();
const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const host = '127.0.0.1';
const profileDirectory = await mkdtemp(join(tmpdir(), 'pitch-destructive-review-'));

const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8'
};

const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, `http://${host}`).pathname);
    const relative = pathname.endsWith('/') ? `${pathname}index.html` : pathname;
    const absolute = normalize(resolve(root, relative.replace(/^[/\\]+/, '')));
    if (absolute !== root && !absolute.startsWith(`${root}${sep}`)) throw new Error('Path escaped test root');
    response.setHeader('Content-Type', mimeTypes[extname(absolute)] || 'application/octet-stream');
    response.end(await readFile(absolute));
  } catch (error) {
    response.statusCode = 404;
    response.end(String(error));
  }
});

async function getAvailablePort() {
  const probe = createServer();
  await new Promise(resolveListen => probe.listen(0, host, resolveListen));
  const { port } = probe.address();
  await new Promise(resolveClose => probe.close(resolveClose));
  return port;
}

await new Promise(resolveListen => server.listen(0, host, resolveListen));
const port = server.address().port;
const debugPort = await getAvailablePort();
const pageUrl = `http://${host}:${port}/tools/absurd-ideas/pitch/`;
const chrome = spawn(chromePath, [
  '--headless=new',
  `--remote-debugging-port=${debugPort}`,
  `--user-data-dir=${profileDirectory}`,
  '--no-first-run',
  '--no-default-browser-check',
  'about:blank'
], { stdio: 'ignore' });

async function pollJson(path, options) {
  let lastError;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const response = await fetch(`http://${host}:${debugPort}${path}`, options);
      if (response.ok) return response.json();
      lastError = new Error(`HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    await new Promise(resolveWait => setTimeout(resolveWait, 300));
  }
  throw lastError;
}

let socket;
const results = [];
try {
  const target = await pollJson(`/json/new?${encodeURIComponent(pageUrl)}`, { method: 'PUT' });
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolveOpen, rejectOpen) => {
    socket.addEventListener('open', resolveOpen, { once: true });
    socket.addEventListener('error', rejectOpen, { once: true });
  });

  let commandId = 0;
  const pending = new Map();
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (!message.id || !pending.has(message.id)) return;
    const { resolve: resolveCommand, reject: rejectCommand } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) rejectCommand(new Error(JSON.stringify(message.error)));
    else resolveCommand(message.result);
  });

  function cdp(method, params = {}) {
    const id = ++commandId;
    socket.send(JSON.stringify({ id, method, params }));
    return new Promise((resolveCommand, rejectCommand) => pending.set(id, { resolve: resolveCommand, reject: rejectCommand }));
  }

  async function evaluate(expression, awaitPromise = false) {
    const result = await cdp('Runtime.evaluate', { expression, awaitPromise, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
    return result.result.value;
  }

  async function waitForPitchPage() {
    for (let attempt = 0; attempt < 50; attempt += 1) {
      if (await evaluate(`Boolean(document.querySelector('#pitch-button')) && typeof run === 'function'`)) return;
      await new Promise(resolveWait => setTimeout(resolveWait, 100));
    }
    assert.fail('pitch page did not load');
  }

  async function generate(item) {
    await evaluate(`(() => {
      const input = document.querySelector('#item-input');
      input.value = ${JSON.stringify(item)};
      document.querySelector('#pitch-button').click();
    })()`);
    await new Promise(resolveWait => setTimeout(resolveWait, 750));
  }

  await cdp('Runtime.enable');
  await cdp('Page.enable');
  await cdp('Network.enable');
  await cdp('Page.navigate', { url: pageUrl });
  await waitForPitchPage();

  const attack = '<img src=x onerror=alert(1)>';
  await generate(attack);
  const xss = await evaluate(`(() => ({
    cards: document.querySelectorAll('.pitch-card').length,
    images: document.querySelectorAll('.pitch-card img').length,
    eventAttributes: document.querySelectorAll('.pitch-card [onerror],.pitch-card [onclick],.pitch-card [onload]').length,
    literal: [...document.querySelectorAll('.pitch-card h3')].every(node => node.textContent.includes(${JSON.stringify(attack)}))
  }))()`);
  assert.deepEqual(xss, { cards: 3, images: 0, eventAttributes: 0, literal: true });
  results.push({ test: 'HTML/事件屬性輸入安全渲染', status: 'PASS' });

  const rapid = await evaluate(`(() => {
    document.querySelector('.pitch-card .dislike').click();
    document.querySelector('.pitch-card .dislike').click();
    const signatures = [...document.querySelectorAll('.pitch-card')].map(card => JSON.stringify({
      name: card.querySelector('h3').textContent,
      description: card.querySelector('.description').textContent,
      metric: card.querySelector('.metric').textContent
    }));
    return { cards: signatures.length, unique: new Set(signatures).size, hasUndefined: signatures.some(value => value.includes('undefined')) };
  })()`);
  assert.deepEqual(rapid, { cards: 3, unique: 3, hasUndefined: false });
  results.push({ test: '同一卡片快速連點兩次', status: 'PASS' });

  const rerolls = await evaluate(`(() => {
    const failures = [];
    for (let iteration = 1; iteration <= 100; iteration += 1) {
      document.querySelector('.pitch-card .dislike').click();
      const signatures = [...document.querySelectorAll('.pitch-card')].map(card => JSON.stringify({
        name: card.querySelector('h3').textContent,
        description: card.querySelector('.description').textContent,
        metric: card.querySelector('.metric').textContent
      }));
      if (new Set(signatures).size !== 3) failures.push(iteration);
    }
    return { attempts: 100, duplicateFailures: failures };
  })()`);
  assert.deepEqual(rerolls, { attempts: 100, duplicateFailures: [] });
  results.push({ test: '連續重抽 100 次不與當前卡片完全重複', status: 'PASS' });

  const blame = await evaluate(`(() => {
    const cards = [...document.querySelectorAll('.pitch-card')];
    const otherCardsBefore = cards.slice(1).map(card => card.textContent);
    const button = cards[0].querySelector('.blame');
    button.focus();
    button.click();
    const first = cards[0].querySelector('.scapegoat').textContent;
    button.click();
    const second = cards[0].querySelector('.scapegoat').textContent;
    return {
      first,
      second,
      changed: first !== second,
      otherCardsUnchanged: JSON.stringify(otherCardsBefore) === JSON.stringify(cards.slice(1).map(card => card.textContent)),
      focusClass: document.activeElement.className,
      visibleLabels: document.querySelectorAll('.scapegoat:not([hidden])').length
    };
  })()`);
  assert.equal(blame.first.startsWith('責任歸屬：'), true);
  assert.equal(blame.changed, true);
  assert.equal(blame.otherCardsUnchanged, true);
  assert.equal(blame.focusClass, 'blame');
  assert.equal(blame.visibleLabels, 1);
  results.push({ test: '單卡背鍋不重複、不污染其他卡並保留焦點', status: 'PASS' });

  await cdp('Browser.grantPermissions', {
    origin: `http://${host}:${port}`,
    permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite']
  });
  const copyExpected = await evaluate(`(() => {
    const card = document.querySelector('.pitch-card');
    return [
      card.querySelector('h3').textContent,
      card.querySelector('.description').textContent,
      card.querySelector('.metric').textContent.replace(/^↑\\s*/, ''),
      card.querySelector('.scapegoat').textContent
    ].join('\\n');
  })()`);
  await evaluate(`document.querySelector('.pitch-card .copy').click()`);
  await new Promise(resolveWait => setTimeout(resolveWait, 50));
  const clipboardText = await evaluate(`navigator.clipboard.readText()`, true);
  assert.equal(clipboardText.replace(/\r\n/g, '\n'), copyExpected.replace(/\r\n/g, '\n'));
  results.push({ test: '複製包含目前背鍋者', status: 'PASS' });

  const rerollState = await evaluate(`(() => {
    const button = document.querySelector('.pitch-card .dislike');
    button.focus();
    button.click();
    const card = document.querySelector('.pitch-card');
    return {
      focusClass: document.activeElement.className,
      scapegoatHidden: card.querySelector('.scapegoat').hidden,
      visibleLabels: document.querySelectorAll('.scapegoat:not([hidden])').length
    };
  })()`);
  assert.deepEqual(rerollState, { focusClass: 'dislike', scapegoatHidden: true, visibleLabels: 0 });
  results.push({ test: '單卡重抽清除背鍋者並保留焦點', status: 'PASS' });

  await evaluate(`document.querySelectorAll('.pitch-card .blame')[1].click()`);
  await generate('第二物品');
  const isolation = await evaluate(`(() => {
    const names = [...document.querySelectorAll('.pitch-card h3')].map(node => node.textContent);
    return {
      isolated: names.every(name => name.includes('第二物品') && !name.includes(${JSON.stringify(attack)})),
      visibleLabels: document.querySelectorAll('.scapegoat:not([hidden])').length
    };
  })()`);
  assert.deepEqual(isolation, { isolated: true, visibleLabels: 0 });
  results.push({ test: '新物品清除舊點子與背鍋狀態', status: 'PASS' });

  await cdp('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp('Network.setBlockedURLs', { urls: ['*://fonts.googleapis.com/*', '*://fonts.gstatic.com/*'] });
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 320,
    height: 800,
    deviceScaleFactor: 1,
    mobile: true
  });
  await generate('超級無敵宇宙級長長長長長長長長長長長長標題');
  const layout = await evaluate(`(() => {
    const card = document.querySelector('.pitch-card');
    const heading = card.querySelector('h3').getBoundingClientRect();
    const actions = card.querySelector('.card-actions').getBoundingClientRect();
    const cardBox = card.getBoundingClientRect();
    const overlap = !(heading.right <= actions.left || heading.left >= actions.right || heading.bottom <= actions.top || heading.top >= actions.bottom);
    return {
      overlap,
      actionsInsideCard: actions.left >= cardBox.left && actions.right <= cardBox.right,
      documentOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth
    };
  })()`);
  assert.deepEqual(layout, { overlap: false, actionsInsideCard: true, documentOverflow: false });
  results.push({ test: '320px、長輸入與離線字型不造成操作區重疊', status: 'PASS' });

  if (process.env.PITCH_SCREENSHOT) {
    await evaluate(`(() => {
      document.querySelector('.pitch-card .blame').click();
      document.querySelector('#toast').classList.remove('show');
    })()`);
    await new Promise(resolveWait => setTimeout(resolveWait, 100));
    const screenshot = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    await writeFile(process.env.PITCH_SCREENSHOT, Buffer.from(screenshot.data, 'base64'));
  }

  const fallback = await evaluate(`(async () => {
    window.__copyRejection = '';
    window.addEventListener('unhandledrejection', event => { window.__copyRejection = String(event.reason); }, { once: true });
    Object.defineProperty(navigator.clipboard, 'writeText', { configurable: true, value: async () => { throw new Error('primary failed'); } });
    document.execCommand = () => { throw new Error('fallback failed'); };
    document.querySelector('.pitch-card .copy').click();
    await new Promise(resolveWait => setTimeout(resolveWait, 50));
    return {
      toast: document.querySelector('#toast').textContent,
      textareas: document.querySelectorAll('textarea').length,
      rejection: window.__copyRejection
    };
  })()`, true);
  assert.deepEqual(fallback, {
    toast: '複製失敗，但點子仍然值得一輪融資。',
    textareas: 0,
    rejection: ''
  });
  results.push({ test: '剪貼簿雙重失敗會清理並提示', status: 'PASS' });

  console.log(JSON.stringify(results, null, 2));
} finally {
  socket?.close();
  server.close();
  if (!chrome.killed) {
    chrome.kill();
    await Promise.race([
      once(chrome, 'exit'),
      new Promise(resolveWait => setTimeout(resolveWait, 2000))
    ]);
  }
  await rm(profileDirectory, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
