// playlist.js — 재생목록 보기와 플레이어 아래 영역 (zoom.js 다음에 로드)
'use strict';

// ── 재생목록 ──────────────────────────────────
const plBox   = document.getElementById('playlist');
const plTitle = plBox.querySelector('.pl-title');
const plCount = plBox.querySelector('.pl-count');
const plClose = plBox.querySelector('.pl-close');
const plItems = plBox.querySelector('.pl-items');
let plTab = null; // 목록을 연 탭
let plMix = false; // 곡이 계속 이어지는 믹스
let plKey = '';   // 그려진 목록. 같으면 다시 그리지 않아 스크롤을 유지한다
// 머리글의 두 탭: 지금 재생목록(now) | 내 재생목록(mine, links.js)
const plTabs = [...plBox.querySelectorAll('.pl-tab')];
let plPane = 'now';
let plCurrent = ''; // 지금 재생목록에서 재생 중인 곡
let plNamed = '';   // 첫 탭에 이름을 채운 목록 ('탭|목록'). 다시 열 때 같은 목록이면 이름을 그대로 둔다
const plNameKey = (tab) => `${tab.id}|${listParam(registry.get(tab.id)?.refs.tab.url ?? tab.url)}`; // common.js

function setPlPane(pane) {
  plPane = pane;
  for (const paneTab of plTabs) {
    const on = paneTab.dataset.pane === pane;
    paneTab.classList.toggle('is-on', on);
    paneTab.setAttribute('aria-selected', on);
  }
  plItems.hidden = pane !== 'now';
  plBox.querySelector('.pl-mine').hidden = pane !== 'mine';
  if (pane === 'now') markCurrent(plCurrent);
  else plCount.textContent = mineCount; // links.js
}
for (const paneTab of plTabs) {
  paneTab.addEventListener('click', () => {
    if (!plTab || paneTab.disabled || paneTab.dataset.pane === plPane) return;
    setPlPane(paneTab.dataset.pane);
    if (plPane === 'mine') loadMine(plTab); // links.js
  });
}

plClose.innerHTML = IC.close;
setLabel(plClose, msg('listClose'));
plClose.addEventListener('click', closePlaylist);

const PL_WAIT_MS = 400; // 이보다 늦으면 불러오는 중 표시로 먼저 연다

// 팝업을 닫았다 열어도 재생목록을 이어서 보여준다
const PL_OPEN_KEY = 'playlistOpen';
let restorePlaylist = false;
restorePlaylist = readLocal(PL_OPEN_KEY) === '1';
function rememberPlaylist(open) {
  writeLocal(PL_OPEN_KEY, open ? '1' : '0');
}

// pane: 'now' | 'mine'. 정하지 않으면 재생목록으로 재생 중일 때 지금 재생목록, 아니면 내 재생목록
async function openPlaylist(tab, instant = false, pane = null) {
  if (!plBox.hidden) { closePlaylist(); return; }
  if (plTab) return; // 여는 중
  plTab = tab;
  plKey = '';
  plCurrent = '';
  const inPlaylist = !!registry.get(tab.id)?.refs.inPlaylist;
  // 곡 목록에서 ←로 돌아올 때처럼 같은 목록을 다시 열면, 이름이 잠깐 '재생목록'으로 바뀌지 않게 그대로 둔다
  if (!inPlaylist || plNamed !== plNameKey(tab)) {
    plNamed = '';
    plTitle.textContent = inPlaylist ? msg('playlist') : msg('nowPlaylist');
    setLabel(plTitle, inPlaylist ? msg('nowPlaylist') : msg('notInPlaylist'));
    showPlaylistMessage(msg('loadingList')); // 같은 목록이면 그려 둔 곡을 그대로 쓴다
  }
  plTitle.disabled = !inPlaylist;
  plCount.textContent = '';
  setPlPane(pane ?? (inPlaylist ? 'now' : 'mine'));
  // 내용을 먼저 채워 빈 목록이 스치지 않게 한다
  await Promise.race([plPane === 'now' ? refreshPlaylist() : loadMine(tab), sleep(PL_WAIT_MS)]);
  if (plTab !== tab) return;
  const show = () => {
    if (plTab !== tab) return;
    setFocus(tab.id);
    closeSave(true);
    closeListView(true);
    plBox.hidden = false;
    syncLower();
    syncHeaderList();
    plItems.querySelector('.is-current')?.scrollIntoView({ block: 'center' });
    rememberPlaylist(true);
  };
  if (instant) { show(); return; }
  await swapView(show);
  if (plTab === tab) plClose.focus();
}

// 플레이어 아래의 현재 재생목록과 YouTube 연결 화면.
function syncLower() {
  document.body.classList.toggle('pl-open', !plBox.hidden || !saveBox.hidden || !listBox.hidden);
  document.body.classList.toggle('save-open', !saveBox.hidden);
}

function showPlaylistMessage(text) {
  showMessage(plItems, text);
}

async function refreshPlaylist() {
  const tab = plTab;
  if (!tab) return;
  const reply = await sendMsg(tab.id, { action: 'getPlaylist' });
  if (plTab !== tab) return; // 조회 중에 닫힘
  if (!reply?.items?.length) {
    // 영상 전환 중의 빈 결과로 이미 그린 목록을 지우지 않는다
    if (!plKey) showPlaylistMessage(reply ? msg('playlistNotFound') : msg('reloadAndReopen'));
    return;
  }
  plTitle.textContent = reply.title;
  setLabel(plTitle, reply.title);
  plNamed = plNameKey(tab);
  const key = JSON.stringify(reply.items);
  const first = !plItems.querySelector('.pl-row');
  if (key !== plKey) {
    plKey = key;
    updateRows(tab, reply.items);
  }
  plMix = !!reply.mix;
  markCurrent(reply.current);
  if (first) plItems.querySelector('.is-current')?.scrollIntoView({ block: 'center' });
}

// 믹스처럼 곡이 계속 늘어나는 목록에서 깜빡이거나 위치가 튀지 않도록, 바뀌지 않은 행은 그대로 쓴다
function updateRows(tab, items) {
  const old = new Map([...plItems.querySelectorAll('.pl-row')].map(row => [row.dataset.id, row]));
  const rows = items.map(item => {
    const key = JSON.stringify(item);
    const row = old.get(item.id);
    if (row?.itemKey === key) return row;
    const made = playlistRow(tab, item);
    made.itemKey = key;
    return made;
  });
  const keep = new Set(rows);
  // 믹스는 앞쪽 곡을 버리며 뒤에 새 곡을 붙인다. 보고 있던 행이 화면에서 움직이지 않도록 그 행을 기준으로 맞춘다.
  const top    = plItems.getBoundingClientRect().top;
  const anchor = [...old.values()].find(row => keep.has(row) && row.getBoundingClientRect().bottom > top);
  const anchorTop      = anchor?.getBoundingClientRect().top;
  for (const el of [...plItems.children]) if (!keep.has(el)) el.remove();
  rows.forEach((row, index) => {
    if (plItems.children[index] !== row) plItems.insertBefore(row, plItems.children[index] ?? null);
  });
  if (anchor) plItems.scrollTop += anchor.getBoundingClientRect().top - anchorTop;
}

// 패널에 링크가 없는 곡을 새로고침 없이 연다. YouTube가 받아들이지 않으면 페이지를 새로 연다.
async function openInPage(tabId, id, list) {
  await chrome.tabs.update(tabId, { url: `https://www.youtube.com/watch?v=${encodeURIComponent(id)}&list=${encodeURIComponent(list)}` });
}

function playlistRow(tab, item) {
  return songRow(item, item.byline, async () => {
    const reply = await sendMsg(tab.id, { action: 'playItem', id: item.id });
    if (!reply?.ok) { refreshPlaylist(); return; }
    if (reply.open) await openInPage(tab.id, item.id, reply.open);
    if (plTab === tab) markCurrent(item.id);
    focusedAt = Date.now();
    setFocus(tab.id);
    closeSave(true);
    closeListView(true);
    refreshSoon();
    await pauseOthers(tab.id);
  });
}

function markCurrent(id) {
  const rows = markCurrentRow(plItems, id);
  plCurrent = id;
  if (plPane !== 'now') return; // 숫자는 보고 있는 탭의 것을 보여준다
  const idx = rows.findIndex(row => row.dataset.id === id);
  plCount.textContent = idx < 0 ? msg('songCount', rows.length) : `${idx + 1} / ${rows.length}${plMix ? '+' : ''}`;
}

async function closePlaylist() {
  if (!plTab) return;
  plTab = null;
  rememberPlaylist(false);
  await swapView(() => {
    plBox.hidden = true;
    syncLower();
    syncHeaderList();
  });
  headerList.focus({ preventScroll: true });
}
