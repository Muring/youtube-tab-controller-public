// background.js
// MV3 서비스 워커는 비영구적이므로 onStartup 시점에 탭이 아직
// 로딩 중일 수 있다. 재시도 로직으로 보완한다.
// 단, 팝업(popup.js)도 자체 inject 폴백을 가지므로
// background.js가 놓쳐도 팝업을 열면 항상 복구된다.

importScripts('i18n.js', 'themes.js'); // msg(문구), THEMES, themeOf, themeIconPaths
importScripts('youtube-api.js');
const youtubeApi = createYouTubeApi({identity:chrome.identity,storage:chrome.storage.local,manifest:chrome.runtime.getManifest(),fetch});
chrome.runtime.onMessage.addListener((message,sender,reply) => {
  if (message.action !== 'youtubeApi') return;
  // YouTube content scripts must never turn this into a credentialed request proxy.
  if (sender.id !== chrome.runtime.id || sender.url !== chrome.runtime.getURL('popup.html')) {
    reply({error:'forbidden'}); return;
  }
  youtubeApi.dispatch(message.op,message.args).then(reply,()=>reply({error:'failed'}));
  return true;
});
chrome.identity.onSignInChanged.addListener((_account,signedIn) => {
  if (!signedIn) youtubeApi.invalidate();
});

const YT = 'https://www.youtube.com/*';

// 배지 색. 켜짐은 테마 색(themes.js)을 따르고, 나머지는 popup.css의 회색과 맞춘다
const BADGE_OFF  = '#555555'; // --gray-600
const BADGE_TEXT = '#ffffff'; // --white

// ── 테마 색 ────────────────────────────────────
// 툴바 아이콘은 Chrome을 다시 켜면 manifest의 기본(주황)으로 돌아가므로 시작할 때마다 다시 정한다.
// chrome://extensions에 보이는 아이콘은 manifest 것이라 바뀌지 않는다.
async function applyThemeIcon() {
  const { theme } = await chrome.storage.local.get('theme');
  await chrome.action.setIcon({ path: themeIconPaths(theme) }).catch(() => {});
}
chrome.runtime.onInstalled.addListener(applyThemeIcon);
chrome.runtime.onStartup.addListener(applyThemeIcon);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.theme) applyThemeIcon();
});

async function inject(tabId) {
  try {
    const res = await chrome.tabs.sendMessage(tabId, { action: 'ping' }).catch(() => null);
    if (res?.pong) return true;
    await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
    return true;
  } catch {
    return false;
  }
}

// 재시도 포함 inject (탭이 아직 로딩 중일 수 있으므로)
async function injectWithRetry(tabId, retries = 5, delay = 1000) {
  for (let attempt = 0; attempt < retries; attempt++) {
    const ok = await inject(tabId);
    if (ok) return;
    await sleep(delay);
  }
}

async function injectAllYouTubeTabs() {
  const tabs = await chrome.tabs.query({ url: YT });
  for (const tab of tabs) injectWithRetry(tab.id);
}

chrome.runtime.onInstalled.addListener(injectAllYouTubeTabs);
chrome.runtime.onStartup.addListener(injectAllYouTubeTabs);

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status !== 'complete') return;
  if (!tab.url?.startsWith('https://www.youtube.com/')) return;
  const pong = await chrome.tabs.sendMessage(tabId, { action: 'ping' }).catch(() => null);
  if (pong?.pong || !await inject(tabId)) return;
  // 주입 전에 이미 재생을 시작한 새 탭은 재생 알림을 놓치므로 직접 확인한다
  const state = await chrome.tabs.sendMessage(tabId, { action: 'getState' }).catch(() => null);
  if (state?.found && !state.paused) pauseOthers(tabId);
});

// ── 한 탭만 재생 ──────────────────────────────
// 켜져 있으면 새로 재생한 탭만 남기고 다른 영상 탭을 멈춘다. 팝업이 닫혀 있어도 동작한다.
// 기본값은 켜짐이며 팝업(popup.js)이 같은 키를 쓴다.
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message.action === 'playStarted' && sender.tab) {
    chrome.storage.local.set({ lastStarted: sender.tab.id }); // 한 탭만 재생을 켤 때 남길 탭을 고른다 (settings.js)
    pauseOthers(sender.tab.id);
  }
  if (message.action === 'wakePlay') { wakePlay(message.tabId).then(reply); return true; }
});

async function pauseOthers(tabId) {
  const { soloPlay = true } = await chrome.storage.local.get('soloPlay');
  if (!soloPlay) return;
  const tabs = await chrome.tabs.query({ url: 'https://www.youtube.com/watch*' });
  for (const tab of tabs) {
    if (tab.id !== tabId) chrome.tabs.sendMessage(tab.id, { action: 'pause' }).catch(() => {});
  }
}

// ── 단축키 ────────────────────────────────────
// 대상: 재생 중인 탭(팝업에서 마지막으로 펼친 탭 우선) → 마지막으로 펼친 탭 → 가장 최근에 본 탭.
// 키는 chrome://extensions/shortcuts에서 바꾼다 (팝업 설정 화면에서 연다).
// 컨트롤러 창 열기(_execute_action)는 Chrome이 직접 처리해 여기로 오지 않는다.
const COMMANDS = {
  'next-video':   { action: 'nextVideo' },
  'prev-video':   { action: 'prevVideo' },
  'seek-forward': { action: 'skip', seconds: 10 },
  'seek-back':    { action: 'skip', seconds: -10 },
  'cycle-repeat':   { action: 'cycleRepeat' },
  'toggle-shuffle': { action: 'toggleShuffle' },
};

async function askState(tabId) {
  const ask = () => Promise.race([
    chrome.tabs.sendMessage(tabId, { action: 'getState' }).catch(() => null),
    sleep(1500, null),
  ]);
  let state = await ask();
  if (!state && await inject(tabId)) state = await ask();
  return state?.found ? state : null;
}

// ── 열기 전 탭 재생 ────────────────────────────
// Chrome은 한 번도 화면에 보인 적 없는 탭의 영상을 불러오지 않는다 (뒤에서 연 새 탭, 재운 탭).
// 그 탭을 잠깐 앞에 띄워 영상을 불러오게 한 뒤 보던 탭으로 되돌리고 재생한다.
// 팝업은 탭이 바뀌면 닫힐 수 있어 여기서 처리한다.
const WAKE_MS = 15000;
const waking  = new Set();
const sleep   = (ms, value) => new Promise(resolve => setTimeout(resolve, ms, value));

async function wakePlay(tabId) {
  if (waking.has(tabId)) return { ok: false };
  waking.add(tabId);
  let back = null;
  try {
    const tab = await chrome.tabs.get(tabId);
    [back] = await chrome.tabs.query({ active: true, windowId: tab.windowId });
    if (back?.id === tabId) back = null;
    if (tab.discarded || tab.status === 'unloaded') await chrome.tabs.reload(tabId);
    const end = Date.now() + WAKE_MS;
    let shown = false;
    let ready = false;
    while (Date.now() < end) {
      const state = await askState(tabId);
      if (state?.ready) { ready = true; break; }
      // 페이지가 뜬 뒤에 띄워야 깜빡이는 시간이 짧다
      if (state && !shown) { await chrome.tabs.update(tabId, { active: true }); shown = true; }
      await sleep(100);
    }
    if (back) { await chrome.tabs.update(back.id, { active: true }).catch(() => {}); back = null; }
    if (!ready) return { ok: false };
    for (let attempt = 0; attempt < 20; attempt++) { // 재생을 시작하면 content.js가 알려 한 탭만 재생도 적용된다
      await chrome.tabs.sendMessage(tabId, { action: 'play' }).catch(() => {});
      await sleep(150);
      const state = await askState(tabId);
      if (state?.ready && !state.paused) {
        chrome.storage.local.set({ focusTab: tabId }); // 팝업을 열면 이 탭을 펼친다
        return { ok: true };
      }
    }
    return { ok: false };
  } catch {
    return { ok: false };
  } finally {
    if (back) chrome.tabs.update(back.id, { active: true }).catch(() => {});
    waking.delete(tabId);
  }
}

async function commandTarget() {
  const tabs = await chrome.tabs.query({ url: 'https://www.youtube.com/watch*' });
  const all = await Promise.all(tabs.map(async tab => ({ tab, state: await askState(tab.id) })));
  const live = all.filter(entry => entry.state?.ready);
  const { focusTab } = await chrome.storage.local.get('focusTab');
  const playing = live.filter(entry => !entry.state.paused);
  if (playing.length) return playing.find(entry => entry.tab.id === focusTab) ?? playing[0];
  // 마지막으로 펼친 탭이 열기 전 탭이면 그 탭을 대상으로 한다 (재생 단축키가 깨운다)
  const asleep = (entry) => entry.tab.discarded || entry.tab.status === 'unloaded' || entry.state?.unseen;
  const focused = all.find(entry => entry.tab.id === focusTab && (entry.state?.ready || asleep(entry)));
  if (focused) return focused.state?.ready ? focused : { ...focused, asleep: true };
  // 재우면 탭 번호가 바뀔 수 있으므로, 깨어 있는 탭이 없으면 가장 최근에 본 열기 전 탭을 고른다
  const recent = (list) => list.sort((left, right) => (right.tab.lastAccessed ?? 0) - (left.tab.lastAccessed ?? 0))[0];
  if (live.length) return recent(live);
  const sleeper = recent(all.filter(asleep));
  return sleeper ? { ...sleeper, asleep: true } : null;
}

chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'toggle-mode') {
    // 팝업이 열려 있으면 바뀐 값을 받아 바로 바꾸고, 닫혀 있으면 다음에 열 때 적용된다
    const { mode } = await chrome.storage.local.get('mode');
    chrome.storage.local.set({ mode: mode === 'compact' ? 'large' : 'compact' });
    return;
  }
  const target = await commandTarget();
  if (!target) return;
  const { tab, state } = target;
  if (target.asleep) { // 열기 전 탭은 재생만 할 수 있다
    if (command === 'toggle-play') wakePlay(tab.id);
    return;
  }
  chrome.storage.local.set({ focusTab: tab.id }); // 팝업을 열면 이 탭을 펼친다
  if (command === 'toggle-pip') { togglePip(tab.id); return; }
  if (command === 'go-to-tab') {
    chrome.tabs.update(tab.id, { active: true });
    chrome.windows.update(tab.windowId, { focused: true });
    return;
  }
  if (command === 'toggle-play') {
    // 재생을 시작하면 content.js가 알려 한 탭만 재생도 그대로 적용된다
    chrome.tabs.sendMessage(tab.id, { action: state.paused ? 'play' : 'pause' }).catch(() => {});
    return;
  }
  const request = COMMANDS[command];
  if (!request) return;
  const res = await chrome.tabs.sendMessage(tab.id, request).catch(() => null);
  // 반복·랜덤은 팝업이 닫혀 있으면 바뀐 걸 알 수 없으므로 툴바 아이콘에 잠깐 표시한다
  if (command === 'cycle-repeat' || command === 'toggle-shuffle') showModeBadge(command, tab.id, res);
});

// PiP는 사용자가 누른 동작이 있어야 열린다. 단축키를 누른 동작이 이어지도록 곧바로 부른다.
async function togglePip(tabId) {
  try {
    const [res] = await chrome.scripting.executeScript({
      target: { tabId }, world: 'MAIN',
      func: async () => {
        try {
          if (document.pictureInPictureElement) { await document.exitPictureInPicture(); return 'closed'; }
          const video = document.querySelector('#movie_player video');
          if (!video) return 'noVideo';
          await video.requestPictureInPicture();
          return 'opened';
        } catch (error) {
          return `${error.name}: ${error.message}`;
        }
      },
    });
    if (res?.result !== 'opened' && res?.result !== 'closed') console.warn('PiP', res?.result);
    return res?.result;
  } catch (error) {
    console.warn('PiP', error);
    return 'failed';
  }
}

// ── 툴바 아이콘 배지 ───────────────────────────
// 반복·랜덤 단축키를 누른 직후 바뀐 상태를 1.5초 동안 보여준다. 4글자 안쪽만 들어간다.
const BADGE_MS = 1500;
let badgeTimer = null;

async function showModeBadge(command, tabId, res) {
  const state = await chrome.tabs.sendMessage(tabId, { action: 'getState' }).catch(() => null);
  let text, on;
  if (command === 'cycle-repeat') {
    on   = state?.repeat === 'all' || state?.repeat === 'one';
    text = state?.repeat === 'all' ? msg('badgeAll') : state?.repeat === 'one' ? msg('badgeOne') : msg('badgeOff');
  } else if (res?.ok === false) {
    on = false; text = msg('badgeNA'); // 재생목록이 아닌 영상
  } else {
    on   = !!state?.shuffle;
    text = on ? msg('badgeShuffle') : msg('badgeOff');
  }
  clearTimeout(badgeTimer);
  try {
    const { theme } = await chrome.storage.local.get('theme');
    await chrome.action.setBadgeBackgroundColor({ color: on ? themeOf(theme).color : BADGE_OFF });
    await chrome.action.setBadgeTextColor?.({ color: BADGE_TEXT });
    await chrome.action.setBadgeText({ text });
  } catch {}
  badgeTimer = setTimeout(() => chrome.action.setBadgeText({ text: '' }).catch(() => {}), BADGE_MS);
}
