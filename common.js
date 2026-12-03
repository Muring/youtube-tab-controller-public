// common.js — 팝업 파일들이 함께 쓰는 도우미 (i18n.js·themes.js·icons.js 다음, 다른 팝업 파일보다 먼저 로드)
'use strict';

function fmt(sec) {
  if (!isFinite(sec) || isNaN(sec) || sec === 0) return '--:--';
  const seconds = Math.floor(sec), minutes = Math.floor(seconds / 60), hours = Math.floor(minutes / 60);
  return hours > 0
    ? `${hours}:${String(minutes % 60).padStart(2,'0')}:${String(seconds % 60).padStart(2,'0')}`
    : `${minutes}:${String(seconds % 60).padStart(2,'0')}`;
}
function esc(text) {
  return String(text ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function videoId(url) {
  try { return new URL(url).searchParams.get('v'); }
  catch { return null; }
}
// 주소의 재생목록 id (?list=)
const listParam = (url) => { try { return new URL(url).searchParams.get('list'); } catch { return null; } };
function thumbUrl(url) {
  const id = videoId(url);
  return id ? `https://i.ytimg.com/vi/${id}/mqdefault.jpg` : null;
}

// ms 뒤에 value로 끝나는 Promise
const sleep = (ms, value) => new Promise(resolve => setTimeout(resolve, ms, value));

// 그 탭으로 이동하고 창도 앞으로 가져온다
function goToTab(tab) {
  chrome.tabs.update(tab.id, { active: true });
  chrome.windows.update(tab.windowId, { focused: true });
}

// 팝업을 열 때 바로 읽히는 브라우저 저장소. 막힌 환경(시크릿 창 등)에서는 조용히 넘어간다
function readLocal(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function writeLocal(key, value) {
  try { localStorage.setItem(key, value); } catch {}
}

// 목록 자리에 안내 문구 하나만 둔다
function showMessage(box, text, className = 'loading') {
  const note = document.createElement('div');
  note.className = className;
  note.textContent = text;
  box.replaceChildren(note);
  return note;
}

// 곡 목록 한 줄 (재생목록 보기, 곡 목록 화면 links.js). subtitle은 채널 이름이나 영상 길이
function songRow(item, subtitle, onPlay) {
  const row = document.createElement('button');
  row.type = 'button';
  row.className = 'pl-row';
  row.dataset.id = item.id;
  row.innerHTML = `
    <span class="thumb-wrap">
      <img src="https://i.ytimg.com/vi/${esc(item.id)}/mqdefault.jpg" alt="" loading="lazy">
      <span class="thumb-fallback">${IC.yt}</span>
    </span>
    <span class="pl-meta">
      <span class="pl-name"><span>${esc(item.title || item.id)}</span></span>
      <span class="pl-by">${esc(subtitle)}</span>
    </span>`;
  const img = row.querySelector('img');
  img.addEventListener('error', () => img.remove());
  if (reducedMotion.matches) row.title = item.title; // 움직이지 않는 대신 툴팁으로
  setupSlide(row, row.querySelector('.pl-name span'));
  row.addEventListener('click', onPlay);
  return row;
}

// 목록에서 지금 곡 줄을 강조하고 줄 목록을 돌려준다
function markCurrentRow(box, id) {
  const rows = [...box.querySelectorAll('.pl-row')];
  for (const row of rows) {
    const on = row.dataset.id === id;
    row.classList.toggle('is-current', on);
    if (on) row.setAttribute('aria-current', 'true');
    else row.removeAttribute('aria-current');
  }
  return rows;
}

// ── 버튼 아이콘·설명 ─────────────────────────
// 같은 값을 다시 쓰면 보이던 툴팁이 사라지고 아이콘을 다시 그리므로 달라졌을 때만 쓴다
function setIcon(btn, icon) {
  if (btn.icon === icon) return;
  btn.icon = icon;
  btn.innerHTML = icon;
}
function setLabel(btn, text) {
  if (btn.title === text) return;
  btn.title = text;
  btn.setAttribute('aria-label', text);
}

// ── 긴 제목 미끄러짐 ──────────────────────────
// 잘린 제목은 마우스를 올린 동안 처음과 끝을 부드럽게 오간다.
const SLIDE_SPEED   = 40;  // px/s
const SLIDE_HOLD_MS = 600; // 양 끝에서 멈추는 시간
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// inside(target): area 안에서 제목을 움직일 자리인지. 자리끼리 옮겨 다니는 동안에는 멈추지 않는다.
function setupSlide(area, text, inside = () => true) {
  let on = false;
  const set = (next) => {
    if (next === on) return;
    on = next;
    if (on) startSlide(text); else stopSlide(text);
  };
  area.addEventListener('mouseover', (event) => set(inside(event.target)));
  area.addEventListener('mouseleave', () => set(false));
}
function startSlide(text) {
  const box = text.parentElement;
  stopSlide(text);
  if (reducedMotion.matches) return;
  // 두 줄로 펼쳐지는 큰 화면 제목은 넘치지 않으므로 움직이지 않는다
  if (getComputedStyle(box).whiteSpace !== 'nowrap') return;
  box.classList.add('is-sliding');
  const distance = box.scrollWidth - box.clientWidth;
  if (distance <= 0) { box.classList.remove('is-sliding'); return; }
  const move  = Math.max(600, distance / SLIDE_SPEED * 1000);
  const total = move + SLIDE_HOLD_MS * 2;
  const end   = `translateX(${-distance}px)`;
  text.slide = text.animate([
    { transform: 'translateX(0)', offset: 0 },
    { transform: 'translateX(0)', offset: SLIDE_HOLD_MS / total, easing: 'ease-in-out' },
    { transform: end, offset: 1 - SLIDE_HOLD_MS / total },
    { transform: end, offset: 1 },
  ], { duration: total, iterations: Infinity, direction: 'alternate' });
}
function stopSlide(text) {
  if (!text.slide) return;
  text.slide.cancel();
  text.slide = null;
  text.parentElement.classList.remove('is-sliding');
}

// ── 화면 전환 ─────────────────────────────────
// 화면이 나타나고 사라지는 대신 접히고 펼쳐지도록 이어준다. 열 때와 닫을 때 같은 움직임을 쓴다.
// 이름(view-transition-name)은 쌓임 순서를 바꾸므로 움직이는 동안에만 붙인다.
let swaps = 0;
async function swapView(applyChange) {
  // 저장 화면이 덮고 있으면 옮겨지는 조각들이 그 위로 올라와 보이므로 움직이지 않고 바꾼다
  const covered = !!document.querySelector('.sheet:not([hidden])');
  if (covered || reducedMotion.matches || !document.startViewTransition) { applyChange(); return; }
  swaps++;
  document.documentElement.classList.add('swapping');
  const transition = document.startViewTransition(applyChange);
  transition.ready.catch(() => {}); // 건너뛰어도 화면은 바뀐다
  transition.finished.catch(() => {}).finally(() => {
    if (!--swaps) document.documentElement.classList.remove('swapping');
  });
  await transition.updateCallbackDone;
}

// ── 잠깐 뜨는 알림 (재생목록에서 빼기·되돌리기) ──
const toast     = document.getElementById('toast');
const toastText = toast.querySelector('.toast-text');
const toastAct  = toast.querySelector('.toast-act');
const TOAST_MS  = 5000;
let toastTimer  = null;
let toastRun    = null;

function showToast(text, action = '', run = null) {
  clearTimeout(toastTimer);
  toastText.textContent = text;
  toastText.title = text;
  toastAct.textContent = action;
  toastAct.hidden = !action;
  toastRun = run;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; toastRun = null; }, TOAST_MS);
}
toastAct.addEventListener('click', () => {
  const run = toastRun;
  toastRun = null;
  toastAct.hidden = true;
  run?.();
});
