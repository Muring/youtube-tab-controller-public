// popup.js — 팝업의 탭 카드와 메인 루프 (common.js 다음, 다른 팝업 파일보다 먼저 로드)
'use strict';

// ── 탭 통신 ──────────────────────────────────

async function sendMsg(tabId, payload) {
  try { return await chrome.tabs.sendMessage(tabId, payload); }
  catch { return null; }
}

async function getWatchTabs() {
  return chrome.tabs.query({ url: 'https://www.youtube.com/watch*' });
}

// 일반 inject
async function ensureInjected(tabId) {
  const pong = await sendMsg(tabId, { action: 'ping' });
  if (pong?.pong) return true;
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
    for (let attempt = 0; attempt < 5; attempt++) {
      await sleep(200);
      const reply = await sendMsg(tabId, { action: 'ping' });
      if (reply?.pong) return true;
    }
  } catch {}
  return false;
}

// 음량 읽기·쓰기 (0~100). video.volume을 직접 바꾸면 YouTube가 자기 값으로
// 되돌리므로 페이지 쪽 플레이어 API를 쓴다. 실패하면 null.
async function playerVolume(tabId, value = null) {
  try {
    const [res] = await chrome.scripting.executeScript({
      target: { tabId }, world: 'MAIN', args: [value],
      func: (level) => {
        const player = document.querySelector('#movie_player');
        const video = player?.querySelector('video');
        if (!video) return null;
        const api = typeof player.setVolume === 'function' && typeof player.getVolume === 'function';
        if (level !== null) {
          if (api) player.setVolume(level); else video.volume = level / 100;
          if (level > 0) { player.unMute?.(); video.muted = false; }
        }
        return { volume: Math.round(api ? player.getVolume() : video.volume * 100), muted: video.muted };
      },
    });
    return res?.result ?? null;
  } catch { return null; }
}

// 탭 상태 조회
// content.js가 답하지 않으면 inject하고 다시 묻는다.
// 그래도 실패하면(지연 복원 탭 등) 탭 제목만 담아 "미로드" 상태로 반환한다.
// 응답 없는 탭 하나가 전체 갱신을 막지 않도록 시간을 제한한다.
const STATE_TIMEOUT_MS = 2500;

async function queryState(tab) {
  const ask = () => sendMsg(tab.id, { action: 'getState' });
  let reply = await ask();
  if (!reply && await ensureInjected(tab.id)) reply = await ask();
  if (!reply?.found) return null;
  // 음량은 컨트롤이 보이는 탭만 읽는다
  const needVolume = reply.ready && (!reply.paused || tab.id === focusId);
  return { ...reply, ...(needVolume ? await playerVolume(tab.id) : null) };
}

async function fetchState(tab) {
  const state = await Promise.race([
    queryState(tab),
    sleep(STATE_TIMEOUT_MS, { busy: true }),
  ]);
  if (state?.found) return state;
  return {
    busy:        !!state?.busy, // 탭이 바빠 답이 늦음. 준비되지 않은 것과 구분한다
    sleeping:    !state?.busy && (tab.discarded || tab.status === 'unloaded'), // Chrome이 재운 탭
    found:       true,
    ready:       false,   // 컨트롤 비활성
    paused:      true,
    muted:       false,
    currentTime: 0,
    duration:    0,
    title:       tab.title?.replace(/ - YouTube$/, '') || msg('unloadedTab'),
  };
}

// ── 진행 바 틱 ───────────────────────────────
const registry = new Map();
let ticker = null;

function startTick() {
  stopTick();
  ticker = setInterval(async () => {
    await Promise.all([...registry].map(async ([id, { refs }]) => {
      if (!refs.barBg.offsetWidth) return; // 접힌 탭
      const reply = await sendMsg(id, { action: 'getTime' });
      if (reply?.found && reply.duration > 0) {
        refs.fill.style.width = percent(reply.currentTime, reply.duration);
        refs.cur.textContent  = fmt(reply.currentTime);
      }
    }));
  }, 250);
}
function stopTick() {
  if (ticker) { clearInterval(ticker); ticker = null; }
}

// ── DOM 패치 ─────────────────────────────────
const REPEAT_LABELS = { off: msg('repeatOff'), all: msg('repeatAll'), one: msg('repeatOne') };

function percent(time, duration) {
  return duration > 0 ? Math.min(100, time / duration * 100).toFixed(3) + '%' : '0%';
}

function patchCard(refs, state) {
  if (state.busy && refs.patched) return; // 답이 늦는 동안에는 마지막 상태를 유지한다
  refs.patched = true;
  const playing    = !!state.ready && !state.paused;
  refs.playing     = playing;
  const muted      = !!state.muted;
  // 열기 전 탭: 뒤에서 열었거나 Chrome이 재워서 영상이 아직 없다. 재생을 누르면 뒤에서 깨운다.
  const asleep     = !state.ready && !!(state.unseen || state.sleeping);
  refs.asleep      = asleep;
  if (state.ready) refs.needOpen = false;

  if (state.title && refs.titleEl.textContent !== state.title) {
    stopSlide(refs.titleEl); // 길이가 달라지므로 처음부터
    refs.titleEl.textContent = state.title;
  }
  refs.dot.classList.toggle('playing', playing);
  refs.statusText.textContent = refs.waking ? msg('loadingList')
    : asleep ? (refs.needOpen ? msg('needOpen') : msg('notOpened'))
    : !state.ready ? msg('loading') : (playing ? msg('playing') : msg('statusPaused'));
  if (state.channel !== undefined && refs.channelEl.textContent !== state.channel) {
    refs.channelEl.textContent = state.channel;
    refs.channelEl.title = msg('channelTitle', state.channel);
  }
  refs.dur.textContent        = fmt(state.duration);
  refs.duration               = state.duration;

  for (const btn of [refs.playBtn, refs.rowPlay]) {
    setIcon(btn, playing ? IC.pause : IC.play);
    setLabel(btn, playing ? msg('actionPause') : refs.needOpen ? msg('playInTab') : msg('actionPlay'));
  }
  refs.playBtn.disabled = (!state.ready && !asleep) || !!refs.waking; // video 미로드 시 컨트롤 비활성
  refs.muteBtn.disabled = !state.ready;
  if (Date.now() > refs.volBusyUntil) { // 조절 중에는 덮어쓰지 않는다
    patchVolume(refs, state.volume, muted);
    if (state.volume > 0) refs.lastVolume = state.volume; // 끄는 도중의 값은 남기지 않는다
  }
  refs.inPlaylist = !!state.inPlaylist;
  refs.channelUrl = state.channelUrl || "";
  refs.pip        = !!state.pip;
  syncHeaderList();
  patchPlayMode(refs, state);
}

// 헤더의 재생목록 버튼은 펼친 탭(재생 중이거나 마지막으로 재생한 탭)의 목록을 연다
function syncHeaderList() {
  if (typeof syncSaveBtn === 'function') syncSaveBtn();
  if (typeof syncListView === 'function') syncListView(); // links.js
  syncPipBtn();
  const refs = registry.get(focusId)?.refs;
  headerList.hidden = !refs;
  if (!refs) return;
  headerList.classList.toggle('is-on', !!plTab);
  setLabel(headerList, plTab ? msg('listClose') : msg('listOpen'));
}

// 음소거 중에는 슬라이더를 0으로 보여준다
function patchVolume(refs, volume, muted) {
  const known  = Number.isFinite(volume);
  const silent = muted || volume === 0;
  setIcon(refs.muteBtn, silent ? IC.muted : IC.unmuted);
  refs.muteBtn.classList.toggle('is-muted', silent);
  setLabel(refs.muteBtn, silent ? msg('unmute') : msg('mute'));
  refs.volInput.disabled = !known;
  if (!known) return;
  refs.volume = silent ? 0 : volume;
  refs.volInput.value = refs.volume;
  refs.volInput.style.setProperty('--vol', refs.volume + '%');
}

// 랜덤·반복. 둘은 따로 켜지며, 한 곡 반복 중에는 랜덤이 쉬고 있다가 풀면 이어진다.
function patchPlayMode(refs, { ready, inPlaylist, shuffle, repeat = 'off' }) {
  const random = !!inPlaylist && !!shuffle;
  refs.shuffleBtn.classList.toggle('is-on', random);
  refs.shuffleBtn.disabled = !ready || !inPlaylist;
  refs.shuffleBtn.setAttribute('aria-pressed', random);
  setLabel(refs.shuffleBtn, !inPlaylist ? msg('shuffleOnlyPlaylist') : random ? msg('shuffleOn') : msg('shuffleOff'));
  setIcon(refs.repeatBtn, repeat === 'one' ? IC.repeat1 : IC.repeat);
  refs.repeatBtn.classList.toggle('is-on', repeat !== 'off');
  refs.repeatBtn.disabled = !ready;
  setLabel(refs.repeatBtn, REPEAT_LABELS[repeat]);
}

// ── 카드 생성 ─────────────────────────────────
// 상태에 따라 달라지는 내용은 비워 두고 patchCard가 채운다
function cardHtml(thumb) {
  return `
    <div class="tab-top">
      <div class="thumb-wrap">
        ${thumb ? `<img src="${esc(thumb)}" alt="">` : ''}
        <div class="thumb-fallback">${IC.yt}</div>
      </div>
      <div class="tab-meta">
        <div class="tab-title" title="${msg('goToTabTitle')}"><span></span></div>
        <div class="tab-status">
          <div class="dot"></div>
          <span class="status-text"></span>
          <span class="channel"></span>
        </div>
      </div>
    </div>
    <div class="progress">
      <div class="times">
        <span class="cur"></span>
        <span class="dur"></span>
      </div>
      <div class="bar-bg">
        <div class="bar-fill"></div>
      </div>
    </div>
    <div class="controls">
      <button class="btn btn-repeat"></button>
      <button class="btn btn-prev-v" title="${msg('prevVideo')}">${IC.prevV}</button>
      <button class="btn btn-skip-b" title="${msg('back10')}">${IC.skipB}</button>
      <button class="btn btn-play"></button>
      <button class="btn btn-skip-f" title="${msg('forward10')}">${IC.skipF}</button>
      <button class="btn btn-next-v" title="${msg('nextVideo')}">${IC.nextV}</button>
      <div class="vol">
        <div class="vol-pop"><div class="vol-box">
          <input class="vol-input" type="range" min="0" max="100" step="1" aria-label="${msg('volume')}">
        </div></div>
        <button class="btn btn-mute"></button>
      </div>
      <button class="btn btn-shuffle">${IC.shuffle}</button>
    </div>
    <button class="btn row-play"></button>
    <button class="btn btn-close" type="button">${IC.close}</button>
  `;
}

function createCard(tab, state) {
  const card = document.createElement('div');
  card.className = 'tab-card';
  card.innerHTML = cardHtml(thumbUrl(tab.url));
  const refs = cardRefs(card, tab, state);
  patchCard(refs, state);
  refs.fill.style.width = percent(state.currentTime, state.duration);
  refs.cur.textContent  = fmt(state.currentTime);
  bindCardEvents(card, refs, tab);
  return { cardEl: card, refs };
}

// 카드 안에서 patchCard와 이벤트가 쓰는 요소와 상태
function cardRefs(card, tab, state) {
  const query = (sel) => card.querySelector(sel);
  return {
    playBtn:    query('.btn-play'),
    dot:        query('.dot'),
    statusText: query('.status-text'),
    channelEl:  query('.channel'),
    titleEl:    query('.tab-title span'),
    muteBtn:    query('.btn-mute'),
    volInput:   query('.vol-input'),
    volBusyUntil: 0,
    lastVolume: 50,
    fill:       query('.bar-fill'),
    cur:        query('.cur'),
    dur:        query('.dur'),
    barBg:      query('.bar-bg'),
    img:        query('.thumb-wrap img'),
    shuffleBtn: query('.btn-shuffle'),
    repeatBtn:  query('.btn-repeat'),
    tab,
    rowPlay:    query('.row-play'),
    videoId:    videoId(tab.url),
    duration:   state.duration,
  };
}

// 카드 자체의 동작: 썸네일 대체, 긴 제목 흐르기, 누르면 탭 이동·확대·채널 목록
function bindCardEvents(card, refs, tab) {
  // 썸네일이 없으면 img를 지워 뒤의 대체 아이콘을 드러낸다 (없는 영상은 120px 자리표시 이미지가 온다)
  refs.img?.addEventListener('error', () => refs.img.remove());
  refs.img?.addEventListener('load', () => { if (refs.img.naturalWidth <= 120) refs.img.remove(); });

  // 펼친 카드는 제목 영역과 탭 닫기, 접힌 탭은 행 전체
  setupSlide(card, refs.titleEl, (target) =>
    !card.classList.contains('is-focus') || !!target.closest('.tab-top, .btn-close'));

  // 탭 이동 영역: 펼친 카드는 제목만, 접힌 행은 행 전체, 컴팩트는 썸네일·제목
  card.addEventListener('click', (event) => {
    if (event.target.closest('button')) return;
    const focused = card.classList.contains('is-focus');
    // 펼친 카드의 채널 이름: YouTube 채널 페이지를 연다 (links.js)
    if (focused && event.target.closest('.channel') && refs.videoId) { openChannel(refs); return; }
    if (isLarge() && focused && event.target.closest('.thumb-wrap')) {
      openZoom(refs);
      return;
    }
    const area = !isLarge() ? '.tab-top' : focused ? '.tab-title' : '.tab-card';
    if (!event.target.closest(area)) return;
    goToTab(refs.tab);
  });
  bindCardControls(card, refs, tab);
}

// 컨트롤 버튼(재생·반복·랜덤·음량·이동)과 진행 바, 탭 닫기
function bindCardControls(card, refs, tab) {
  const query   = (sel) => card.querySelector(sel);
  const onClick = (el, handler) => el.addEventListener('click', handler);
  const send    = (action, extra) => sendMsg(tab.id, { action, ...extra });
  const refresh = async () => patchCard(refs, await fetchState(tab));

  for (const btn of [refs.playBtn, refs.rowPlay]) {
    onClick(btn, async () => { if (await togglePlay(tab)) await refresh(); });
  }
  onClick(refs.shuffleBtn, async () => { await send('toggleShuffle'); await refresh(); });
  onClick(refs.repeatBtn, async () => { await send('cycleRepeat'); await refresh(); });
  onClick(refs.muteBtn, async () => {
    const cur = await fetchState(tab);
    // 음량이 0이면 음소거를 풀어도 들리지 않으므로 직전 음량으로 되돌린다
    if (cur.volume === 0) await playerVolume(tab.id, refs.lastVolume);
    else await send('toggleMute');
    refs.volBusyUntil = 0;
    await refresh();
  });
  setupVolume(query('.vol'), refs, tab.id);
  onClick(query('.btn-skip-b'), () => send('skip', { seconds: -10 }));
  onClick(query('.btn-skip-f'), () => send('skip', { seconds: 10 }));
  onClick(query('.btn-prev-v'), () => { send('prevVideo'); refreshSoon(); });
  onClick(query('.btn-next-v'), () => { send('nextVideo'); refreshSoon(); });
  onClick(refs.barBg, (event) => {
    if (!refs.duration) return;
    const rect  = refs.barBg.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    send('seek', { to: ratio * refs.duration });
  });

  setupClose(query('.btn-close'), tab.id);
}

async function pauseOthers(tabId) {
  if (!soloPlay) return;
  const others = (await getWatchTabs()).filter(otherTab => otherTab.id !== tabId);
  await Promise.all(others.map(async otherTab => {
    await sendMsg(otherTab.id, { action: 'pause' });
    const entry = registry.get(otherTab.id);
    if (entry) patchCard(entry.refs, await fetchState(otherTab));
  }));
}

// 재생하면 다른 탭을 모두 멈추고(한 탭만 재생이 켜진 경우) 이 탭을 펼친다. 아직 준비되지 않은 탭이면 false.
async function togglePlay(tab) {
  const cur = await fetchState(tab);
  if (!cur.ready) return cur.unseen || cur.sleeping ? wakeAndPlay(tab, cur) : false;
  if (!cur.paused) {
    await sendMsg(tab.id, { action: 'pause' });
    return true;
  }
  await pauseOthers(tab.id);
  await sendMsg(tab.id, { action: 'play' });
  focusedAt = Date.now();
  setFocus(tab.id);
  return true;
}

// 열기 전 탭 재생. Chrome이 보인 적 없는 탭의 영상을 불러오지 않아 background.js가 그 탭을 잠깐 띄웠다가 되돌린다.
// 탭이 바뀌면 팝업이 닫힐 수 있지만 처리는 background.js에서 끝난다.
// 실패하면 안내를 남기고, 다음에 누르면 탭으로 보낸다.
async function wakeAndPlay(tab, cur) {
  const refs = registry.get(tab.id)?.refs;
  if (refs?.needOpen) {
    goToTab(tab);
    return false;
  }
  if (refs) { refs.waking = true; patchCard(refs, cur); }
  const reply = await chrome.runtime.sendMessage({ action: 'wakePlay', tabId: tab.id }).catch(() => null);
  if (refs) { refs.waking = false; refs.needOpen = !reply?.ok; }
  if (!reply?.ok) return true; // 안내를 그리도록 갱신한다
  focusedAt = Date.now();
  setFocus(tab.id);
  return true;
}

// 음량 슬라이더. 빠르게 끌어도 마지막 값만 차례로 보낸다.
function setupVolume(area, refs, tabId) {
  let sending = false;
  let next    = null;

  async function set(value) {
    value = Math.max(0, Math.min(100, Math.round(value)));
    refs.volBusyUntil = Date.now() + 1000;
    patchVolume(refs, value, false);
    next = value;
    if (sending) return;
    sending = true;
    while (next !== null) {
      const pending = next;
      next = null;
      await playerVolume(tabId, pending);
    }
    sending = false;
  }
  refs.volInput.addEventListener('input', () => set(Number(refs.volInput.value)));
  area.addEventListener('wheel', (event) => {
    event.preventDefault();
    if (refs.volInput.disabled || !event.deltaY) return;
    set(refs.volume + (event.deltaY < 0 ? 5 : -5));
  }, { passive: false });
}

// 실수로 닫지 않도록 한 번 더 눌러야 닫는다. 더블클릭·키 반복은 확인으로 치지 않는다.
const CLOSE_CONFIRM_MS = 3000;
const CLOSE_GUARD_MS   = 400;

function setupClose(btn, tabId) {
  let armedAt = 0;
  let timer   = null;

  const arm = (on) => {
    clearTimeout(timer);
    armedAt = on ? Date.now() : 0;
    btn.classList.toggle('is-armed', on);
    setLabel(btn, on ? msg('closeConfirm') : msg('closeTab'));
    if (on) timer = setTimeout(() => arm(false), CLOSE_CONFIRM_MS);
  };

  arm(false);
  btn.addEventListener('blur', () => arm(false));
  btn.addEventListener('click', async (event) => {
    if (!armedAt) { arm(true); return; }
    if (event.detail > 1 || Date.now() - armedAt < CLOSE_GUARD_MS) return;
    arm(false);
    // 페이지가 닫기를 막을 수 있으므로 카드는 직접 지우지 않고 다시 조회해 반영한다
    try { await chrome.tabs.remove(tabId); } catch {}
    tick();
  });
}

// ── 화면 모드 ─────────────────────────────────
// large: 재생 중인 탭 하나를 크게 펼침 / compact: 기존 UI
const modeBtn = document.getElementById('modeBtn');
const headerList = document.getElementById('listBtn');
headerList.innerHTML = IC.list;
headerList.addEventListener('click', () => {
  if (saving && plTab) { closeSave(); return; }
  // 저장 화면 밑에 재생목록이 열려 있었으면 저장 화면만 닫아 재생목록을 다시 보여준다
  closeSettings(); // settings.js
  const refs = registry.get(focusId)?.refs;
  if (plTab) closePlaylist();
  else if (refs) openPlaylist(refs.tab); // 저장 화면은 재생목록이 나타날 때 같이 닫는다
});

// PiP(작은 창). 페이지가 사용자가 누른 동작을 받아야 열리므로 누른 즉시 그 탭에서 연다.
const pipBtn = document.getElementById('pipBtn');
pipBtn.innerHTML = IC.pip;
function syncPipBtn() {
  const refs = registry.get(focusId)?.refs;
  pipBtn.hidden = !refs;
  if (!refs) return;
  pipBtn.classList.toggle('is-on', !!refs.pip);
  setLabel(pipBtn, refs.pip ? msg('pipClose') : msg('pipOpen'));
}
pipBtn.addEventListener('click', async () => {
  const refs = registry.get(focusId)?.refs;
  if (!refs) return;
  let result = 'failed';
  try {
    const [res] = await chrome.scripting.executeScript({
      target: { tabId: refs.tab.id }, world: 'MAIN',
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
    result = res?.result ?? 'failed';
  } catch {}
  if (result === 'opened' || result === 'closed') {
    refs.pip = result === 'opened';
    syncPipBtn();
  } else {
    console.warn('PiP', result);
    setLabel(pipBtn, msg('pipFailed'));
  }
});

// 한 탭만 재생. 켜고 끄는 곳은 설정 화면(settings.js), 실제로 다른 탭을 멈추는 일은 background.js도 같은 값을 보고 한다.
let soloPlay = true;
chrome.storage.local.get('soloPlay').then(stored => {
  soloPlay = stored.soloPlay ?? true;
  if (typeof patchSolo === 'function') patchSolo(); // settings.js
});

// 팝업을 닫았다 열어도 마지막으로 펼친 탭을 이어서 펼친다 (재생 중인 탭이 없을 때).
// 단축키(background.js)도 같은 값을 읽고 쓴다.
let focusId   = null;
const focusLoaded = chrome.storage.local.get('focusTab')
  .then(stored => { if (focusId === null) focusId = stored.focusTab ?? null; })
  .catch(() => {});
let focusedAt = 0; // 팝업에서 재생을 눌러 펼친 시각

function isLarge() { return document.body.classList.contains('large'); }

function setMode(nextMode, remember = true) {
  if (isLarge() === (nextMode === 'large') && modeBtn.innerHTML) return;
  document.body.classList.toggle('large', nextMode === 'large');
  setIcon(modeBtn, nextMode === 'large' ? IC.shrink : IC.expand);
  setLabel(modeBtn, nextMode === 'large' ? msg('toCompact') : msg('toLarge'));
  writeLocal('mode', nextMode);
  if (remember) chrome.storage.local.set({ mode: nextMode }).catch(() => {}); // 단축키(background.js)가 읽고 바꾼다
  placeCards();
  showBestThumb();
}

function setFocus(id) {
  if (focusId === id && registry.get(id)?.cardEl.classList.contains('is-focus')) return;
  focusId = id;
  chrome.storage.local.set({ focusTab: id }).catch(() => {});
  for (const [tabId, { cardEl }] of registry) cardEl.classList.toggle('is-focus', tabId === id);
  syncHeaderList();
  placeCards();
  showBestThumb();
  loadVolume(id);
}

// 접혀 있던 탭은 음량을 읽어 두지 않았으므로 펼칠 때 읽는다
async function loadVolume(id) {
  const refs = registry.get(id)?.refs;
  if (!refs || refs.volume !== undefined) return;
  const level = await playerVolume(id);
  if (level && Date.now() > refs.volBusyUntil) patchVolume(refs, level.volume, level.muted);
}

// 펼친 카드는 위쪽 고정 영역(hero), 나머지는 스크롤 목록.
// 자리가 이미 맞는 카드는 건드리지 않아 스크롤 위치를 유지한다.
function placeCards() {
  if (!tabsList) return;
  const rest = [];
  for (const [id, { cardEl }] of registry) {
    cardEl.querySelector('.thumb-wrap').title = isLarge() && id === focusId ? msg('zoomHint') : '';
    if (id === focusId) {
      if (cardEl.parentNode !== hero) hero.replaceChildren(cardEl);
    } else rest.push(cardEl);
  }
  rest.forEach((el, index) => {
    if (tabsList.children[index] !== el) tabsList.insertBefore(el, tabsList.children[index] ?? null);
  });
}

// 펼친 카드만 고해상도 썸네일로 교체
async function showBestThumb() {
  const refs = registry.get(focusId)?.refs;
  if (!isLarge() || !refs?.img || !refs.videoId) return;
  const src = await bestImage(refs.videoId);
  if (src && refs.img.src !== src) refs.img.src = src;
}

modeBtn.addEventListener('click', () => setMode(isLarge() ? 'compact' : 'large'));

// ── 메인 루프 ─────────────────────────────────
const root = document.getElementById('root');
let tabsList = null;
let hero = null; // 펼친 카드가 놓이는 고정 영역

const LOADING_KEEP_MS = 15000; // 이보다 오래 준비되지 않으면 목록에서 뺀다
const readyAt = new Map();     // 탭별로 마지막으로 준비돼 있던 시각
const wasPaused = new Map();   // 탭별로 지난 조회 때 멈춰 있었는지

// 곡을 바꾼 직후에는 2초 주기를 기다리지 않고 바뀐 제목과 목록을 빨리 가져온다
function refreshSoon() {
  for (const ms of [300, 700, 1200]) setTimeout(tick, ms);
}

let ticking   = false;
let tickAgain = false;

// 조회가 겹치면 늦게 온 낡은 결과가 덮어쓰므로 한 번에 하나만 돌린다
async function tick() {
  if (ticking) { tickAgain = true; return; }
  ticking = true;
  try { await update(); }
  finally { ticking = false; root.style.visibility = ''; }
  if (tickAgain) { tickAgain = false; tick(); }
}

async function update() {
  await focusLoaded;
  const startedAt = Date.now();
  const tabs = await getWatchTabs();
  if (plTab) {
    if (tabs.some(watchTab => watchTab.id === plTab.id)) refreshPlaylist();
    else closePlaylist(); // 탭이 닫혔거나 영상 페이지를 벗어남
  }
  const pairs = await collectPairs(tabs);
  if (!pairs.length) { showNoTabs(); return; }
  ensureTabsList();
  syncCards(pairs);
  chooseFocus(pairs, startedAt);
  placeCards(); // 새로 생긴 카드 자리 잡기
  syncHeaderList();

  if (restorePlaylist) {
    restorePlaylist = false;
    const refs = registry.get(focusId).refs;
    if (refs.inPlaylist) await openPlaylist(refs.tab, true);
  }
  if (!ticker) startTick();
}

// 탭마다 상태를 묻고 목록에 보여줄 탭만 남긴다
async function collectPairs(tabs) {
  return (await Promise.all(
    tabs.map(async watchTab => ({ tab: watchTab, state: await fetchState(watchTab) }))
  )).filter(({ tab, state }) => {
    if (state.ready) { readyAt.set(tab.id, Date.now()); return true; }
    if (state.unseen || state.sleeping) return true; // 열기 전 탭도 보여준다
    if (registry.get(tab.id)?.refs.waking) return true; // 뒤에서 다시 불러오는 중
    if (state.busy && registry.has(tab.id)) return true;
    // 영상 전환·새로고침 중에는 보이던 카드를 로딩 상태로 남긴다
    // 재생목록을 보는 탭은 오래 걸려도 닫지 않는다
    if (registry.has(tab.id) && tab.id === plTab?.id) return true;
    return registry.has(tab.id) && Date.now() - readyAt.get(tab.id) < LOADING_KEEP_MS;
  });
}

function showNoTabs() {
  stopTick();
  registry.clear();
  tabsList = null;
  closePlaylist();
  syncHeaderList();
  root.innerHTML = `
    <div class="empty">
      <div class="icon">📺</div>
      <p>${msg('noTabs').replace(/\n/g, '<br>')}</p>
    </div>`;
}

// 펼친 카드 자리(hero)와 나머지 탭 목록
function ensureTabsList() {
  if (!tabsList || !root.contains(tabsList)) {
    stopTick();
    registry.clear();
    tabsList = document.createElement('div');
    tabsList.className = 'tabs-list';
    tabsList.dataset.empty = msg('noOtherTabs'); // popup.css의 빈 목록 안내
    hero = document.createElement('div');
    hero.className = 'hero';
    root.replaceChildren(hero, tabsList);
  }
}

// 새 탭은 카드를 만들고, 사라진 탭은 지우고, 영상이 바뀐 탭은 카드를 새로 만든다
function syncCards(pairs) {
  const incoming = new Set(pairs.map(pair => pair.tab.id));
  for (const [id, { cardEl }] of registry) {
    if (!incoming.has(id)) { cardEl.remove(); registry.delete(id); }
  }
  for (const { tab, state } of pairs) {
    if (registry.has(tab.id)) {
      const entry = registry.get(tab.id);
      // URL이 바뀌면 (다음/이전 영상 전환) 카드 전체 교체 → 썸네일·제목 갱신
      if (entry.url !== tab.url) {
        const { cardEl, refs } = createCard(tab, state);
        registry.set(tab.id, { cardEl, refs, url: tab.url });
        entry.cardEl.replaceWith(cardEl);
        if (focusId === tab.id) { cardEl.classList.add('is-focus'); showBestThumb(); }
      } else {
        entry.refs.tab = tab;
        patchCard(entry.refs, state);
      }
    } else {
      const { cardEl, refs } = createCard(tab, state);
      registry.set(tab.id, { cardEl, refs, url: tab.url });
      tabsList.appendChild(cardEl);
    }
  }
}

function chooseFocus(pairs, startedAt) {
  // 펼칠 탭: 새로 재생을 시작한 탭. 펼친 탭을 멈췄다고 이미 재생 중이던 다른 탭으로 넘기지 않는다.
  // 처음 보는 탭은 새로 시작한 것으로 본다 (팝업을 연 직후에는 재생 중인 탭이 펼쳐진다).
  // 조회 도중 사용자가 재생을 눌렀다면 이번 결과는 낡은 것이므로 쓰지 않는다.
  if (plTab) focusId = plTab.id; // 재생목록을 보는 동안에는 그 탭을 유지한다
  else if (startedAt > focusedAt) {
    const started = pairs.filter(pair => !pair.state.paused && wasPaused.get(pair.tab.id) !== false);
    if (started.length && !started.some(pair => pair.tab.id === focusId)) setFocus(started[0].tab.id);
  }
  // 답이 늦거나 준비 중인 탭은 멈춘 것처럼 오므로 기록하지 않는다
  for (const { tab, state } of pairs) if (state.ready) wasPaused.set(tab.id, !!state.paused);
  for (const id of wasPaused.keys()) if (!registry.has(id)) wasPaused.delete(id);
  // 영상 전환 중 카드가 새로 만들어졌을 수 있으므로 같은 탭이어도 펼침 상태를 다시 맞춘다
  setFocus(registry.has(focusId) ? focusId : pairs[0].tab.id);
}

// 처음 그릴 때는 바로 읽히는 localStorage를 쓰고, 팝업이 닫힌 동안 단축키로 바뀐 값이 있으면 따른다
let savedMode = null;
savedMode = readLocal('mode');
setMode(savedMode === 'compact' ? 'compact' : 'large', false);
chrome.storage.local.get('mode').then(stored => { if (stored.mode) setMode(stored.mode, false); }).catch(() => {});
chrome.storage.onChanged?.addListener((changes, area) => {
  if (area === 'local' && changes.mode?.newValue) setMode(changes.mode.newValue, false);
  if (area === 'local' && changes.theme?.newValue) setTheme(changes.theme.newValue, false);
  if (area === 'local' && changes.appearance?.newValue) setAppearance(changes.appearance.newValue, false);
});

// 테마 색과 화면 밝기 (themes.js). 화면 모드처럼 localStorage로 먼저 칠해 색이 바뀌며 깜빡이지 않게 한다.
// 툴바 아이콘은 저장된 테마 색을 보고 background.js가 바꾼다.
let themeId    = DEFAULT_THEME;
let appearance = DEFAULT_APPEARANCE;
function paintTheme() {
  applyTheme(themeId, appearance);
  if (typeof patchThemes === 'function') patchThemes(); // settings.js
}
function setTheme(id, remember = true) {
  themeId = themeOf(id).id;
  writeLocal('theme', themeId);
  if (remember) chrome.storage.local.set({ theme: themeId }).catch(() => {});
  paintTheme();
}
function setAppearance(id, remember = true) {
  appearance = APPEARANCES.some(option => option.id === id) ? id : DEFAULT_APPEARANCE;
  writeLocal('appearance', appearance);
  if (remember) chrome.storage.local.set({ appearance }).catch(() => {});
  paintTheme();
}
themeId    = themeOf(readLocal('theme')).id;
appearance = readLocal('appearance') ?? DEFAULT_APPEARANCE;
paintTheme();
chrome.storage.local.get(['theme', 'appearance']).then(stored => {
  if (stored.theme && stored.theme !== themeId) setTheme(stored.theme, false);
  if (stored.appearance && stored.appearance !== appearance) setAppearance(stored.appearance, false);
}).catch(() => {});
// 시스템 설정을 따를 때는 팝업이 열린 채로 운영체제 모드가 바뀌어도 따라간다
matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', () => { if (appearance === 'system') paintTheme(); });
