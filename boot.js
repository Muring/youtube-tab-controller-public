// boot.js — 모든 팝업 파일을 불러온 뒤 시작한다 (맨 마지막에 로드)
'use strict';

// Esc는 맨 위에 열린 것부터 하나씩 닫는다. 화면이 늘면 여기에 순서대로 더한다.
// 우클릭 메뉴·설정, 이미지 확대, 현재 재생목록 순서로 닫는다.
const ESCAPE_LAYERS = [
  { isOpen: () => !ctx.hidden,      close: () => { const card = ctxFor; closeMenu(); card?.focus?.(); } },
  { isOpen: () => !zoom.hidden,     close: () => closeZoom() },
  { isOpen: () => !setBox.hidden,   close: () => closeSettings() },
  { isOpen: () => !!saving, close: () => closeSave() },
  { isOpen: () => !!listTab, close: () => closeListView() },
  { isOpen: () => !plBox.hidden,    close: () => closePlaylist() },
];
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  const layer = ESCAPE_LAYERS.find(item => item.isOpen());
  if (!layer) return;
  event.preventDefault();
  layer.close();
});

// 되살릴 재생목록이 있으면 준비될 때까지 가려, 평소 화면이 스치지 않게 한다
if (restorePlaylist) root.style.visibility = 'hidden';
tick();
setInterval(tick, 2000);
