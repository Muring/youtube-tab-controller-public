// settings.js — 설정 화면, 탭 우클릭 메뉴 (links.js 다음에 로드)
'use strict';

// ── 설정 화면 ─────────────────────────────────
const setBtn   = document.getElementById('setBtn');
const setBox   = document.getElementById('settings');
const setSolo  = setBox.querySelector('.set-solo');
const setKeys  = setBox.querySelector('.set-keys');
const setThemes = setBox.querySelector('.set-themes');
const setLooks  = setBox.querySelector('.set-appearance');
const setEdit  = setBox.querySelector('.set-edit');

setBtn.innerHTML   = IC.gear;

function syncSetBtn() {
  const open = !setBox.hidden;
  setBtn.classList.toggle('is-on', open);
  setLabel(setBtn, open ? msg('settingsClose') : msg('settings'));
}
// popup.js가 저장된 값을 읽은 뒤에도 부른다
function patchSolo() {
  setSolo.setAttribute('aria-checked', soloPlay);
}

function openSettings() {
  closeSave(true);
  updateAccountStatus();
  setBox.style.top = `${document.querySelector('.header').offsetHeight}px`;
  patchSolo();
  renderKeys();
  setBox.hidden = false;
  syncSetBtn();
  setSolo.focus();
}
function closeSettings() {
  if (setBox.hidden) return;
  setBox.hidden = true;
  syncSetBtn();
  setBtn.focus({ preventScroll: true });
}

setBtn.addEventListener('click', () => (setBox.hidden ? openSettings() : closeSettings()));

// 테마 색: 색 견본을 누르면 팝업과 툴바 아이콘이 함께 바뀐다 (popup.js setTheme, background.js)
setThemes.replaceChildren(...THEMES.map(theme => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'set-theme';
  button.dataset.id = theme.id;
  button.setAttribute('role', 'radio');
  button.style.setProperty('--swatch', theme.color);
  setLabel(button, msg(theme.name));
  button.addEventListener('click', () => setTheme(theme.id)); // popup.js
  return button;
}));
// 화면 밝기: 어둡게 · 밝게 · 시스템 설정 (popup.js setAppearance)
setLooks.replaceChildren(...APPEARANCES.map(option => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'set-seg-item';
  button.dataset.id = option.id;
  button.setAttribute('role', 'radio');
  button.textContent = msg(option.name);
  button.addEventListener('click', () => setAppearance(option.id)); // popup.js
  return button;
}));
function patchThemes() {
  for (const button of setThemes.children) button.setAttribute('aria-checked', button.dataset.id === themeId);
  for (const button of setLooks.children) button.setAttribute('aria-checked', button.dataset.id === appearance);
}
patchThemes();
setSolo.addEventListener('click', () => {
  soloPlay = !soloPlay;
  patchSolo();
  chrome.storage.local.set({ soloPlay });
  if (soloPlay) keepOnePlaying();
});

// 켜는 순간 이미 여러 탭이 재생 중이면 하나만 남긴다. 어느 탭에서 켜든 같은 기준이다.
// 펼친 카드가 재생 중이면 그 탭, 아니면 마지막으로 재생을 시작한 탭을 남긴다.
async function keepOnePlaying() {
  const tabs = await getWatchTabs();
  const playing = (await Promise.all(tabs.map(async watchTab => ({ id: watchTab.id, state: await fetchState(watchTab) }))))
    .filter(pair => pair.state.ready && !pair.state.paused).map(pair => pair.id);
  if (playing.length < 2) return;
  const { lastStarted } = await chrome.storage.local.get('lastStarted');
  const keep = [focusId, lastStarted].find(id => playing.includes(id)) ?? playing[0];
  await Promise.all(playing.filter(id => id !== keep).map(id => sendMsg(id, { action: 'pause' })));
  tick();
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.soloPlay) { soloPlay = changes.soloPlay.newValue ?? true; patchSolo(); }
});

// Chrome은 키 이름을 브라우저 언어로 번역해 돌려준다 (예: 한국어 '마침표', '콤마'). 기호로 보여준다.
const KEY_SYMBOLS = { '마침표': '.', 'Period': '.', '콤마': ',', '쉼표': ',', 'Comma': ',' };
function keyText(shortcut) {
  return shortcut.split('+').map(part => KEY_SYMBOLS[part.trim()] ?? part).join('+');
}

const KEY_ORDER = ['_execute_action', 'toggle-mode', 'toggle-play', 'next-video', 'prev-video',
  'seek-forward', 'seek-back', 'cycle-repeat', 'toggle-shuffle', 'toggle-pip',
  'go-to-tab'];

// 단축키는 확장이 직접 바꿀 수 없어 Chrome 설정 화면을 연다. 팝업은 그 사이 닫힌다.
async function renderKeys() {
  let commands = [];
  try { commands = await chrome.commands.getAll(); } catch {}
  // Chrome은 이름순으로 주므로 쓰는 순서로 다시 놓는다
  const at = (command) => { const index = KEY_ORDER.indexOf(command.name); return index < 0 ? KEY_ORDER.length : index; };
  commands = commands
    .map(command => (command.name === '_execute_action' ? { ...command, description: msg('cmdOpen') } : command))
    .filter(command => command.description)
    .sort((left, right) => at(left) - at(right));
  setKeys.replaceChildren(...commands.map(command => {
    const row = document.createElement('div');
    row.className = 'set-key';
    const name = document.createElement('span');
    name.textContent = command.description;
    name.title = command.description;
    const key = document.createElement('kbd');
    key.textContent = command.shortcut ? keyText(command.shortcut) : msg('notSet');
    key.classList.toggle('is-empty', !command.shortcut);
    row.append(name, key);
    return row;
  }));
}
setEdit.addEventListener('click', () => {
  chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
});

// ── 탭 우클릭 메뉴 ────────────────────────────
// 펼친 플레이어와 접힌 탭 모두 우클릭(또는 메뉴 키)으로 연다. 접힌 탭은 닫기 버튼 대신 이 메뉴를 쓴다.
// 메뉴에서 고른 것이 확인이므로 탭 닫기는 한 번에 닫는다.
const ctx = document.getElementById('ctx');
let ctxFor = null; // 메뉴를 연 카드

function openMenu(posX, posY, items, card) {
  ctx.replaceChildren(...items.map(item => {
    if (item === '-') {
      const sep = document.createElement('div');
      sep.className = 'ctx-sep';
      return sep;
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ctx-item' + (item.danger ? ' is-danger' : '') + (item.state ? ' is-state' : '');
    btn.setAttribute('role', 'menuitem');
    btn.textContent = item.label;
    btn.disabled = !!item.state; // 누를 수 없는 상태 표시 (예: 재생 중)
    btn.addEventListener('click', () => { closeMenu(); item.run(); });
    return btn;
  }));
  ctxFor = card;
  ctx.hidden = false;
  // 팝업 밖으로 나가지 않게 붙인다
  const width = ctx.offsetWidth, height = ctx.offsetHeight;
  ctx.style.left = `${Math.max(4, Math.min(posX, innerWidth - width - 4))}px`;
  ctx.style.top  = `${Math.max(4, Math.min(posY, innerHeight - height - 4))}px`;
  ctx.querySelector('.ctx-item:not(:disabled)')?.focus();
}
function closeMenu() {
  if (ctx.hidden) return;
  ctx.hidden = true;
  ctxFor = null;
}

// popup.js의 카드 목록에 이벤트를 위임한다
document.addEventListener('contextmenu', (event) => {
  // 재생목록 보기의 곡: 현재 상태와 재생 (links.js)
  const row = event.target.closest?.('.pl-row');
  if (row && plTab && plItems.contains(row)) { // '내 재생목록' 탭의 목록 줄은 제외
    event.preventDefault();
    const rowTab = plTab;
    const rowRect = row.getBoundingClientRect();
    // 지금 곡: 재생 중이면 상태만 보여주고, 멈춰 있으면 이어서 재생
    const current = row.classList.contains('is-current');
    const rowPlaying = current && !!registry.get(rowTab.id)?.refs.playing;
    openMenu(event.clientX || rowRect.left + 16, event.clientY || rowRect.top + rowRect.height / 2, [
      rowPlaying ? { label: msg('playing'), state: true }
        : { label: current ? msg('resume') : msg('playThis'), run: () => row.click() },
    ], row);
    return;
  }
  const card = event.target.closest?.('.tab-card');
  if (!card) { closeMenu(); return; }
  const entry = [...registry.entries()].find(([, value]) => value.cardEl === card);
  if (!entry) return;
  event.preventDefault();
  const [tabId, { refs }] = entry;
  const tab = refs.tab;
  const playing = !!refs.playing;
  // 키보드(메뉴 키)로 열면 좌표가 0이므로 카드 위치에 연다
  const rect = card.getBoundingClientRect();
  const posX = event.clientX || rect.left + 16;
  const posY = event.clientY || rect.top + rect.height / 2;
  openMenu(posX, posY, [
    { label: playing ? msg('actionPause') : msg('actionPlay'), run: async () => { if (await togglePlay(tab)) tick(); } },
    ...(refs.videoId ? [{ label: msg('saveCurrent'), run: () => openSave(refs) }] : []), // links.js
    { label: msg('goToTab'), run: () => goToTab(tab) }, // common.js
    '-',
    { label: msg('closeTab'), danger: true, run: async () => {
      try { await chrome.tabs.remove(tabId); } catch {}
      tick();
    } },
  ], card);
});
document.addEventListener('pointerdown', (event) => { if (!ctx.contains(event.target)) closeMenu(); }, true);
document.addEventListener('scroll', closeMenu, true);
window.addEventListener('blur', closeMenu);
ctx.addEventListener('keydown', (event) => {
  const items = [...ctx.querySelectorAll('.ctx-item:not(:disabled)')];
  if (!items.length) return;
  const index = items.indexOf(document.activeElement);
  if (event.key === 'ArrowDown') { event.preventDefault(); items[(index + 1) % items.length].focus(); }
  if (event.key === 'ArrowUp')   { event.preventDefault(); items[(index - 1 + items.length) % items.length].focus(); }
  if (event.key === 'Tab') closeMenu();
});

syncSetBtn();
patchSolo();
