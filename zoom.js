// zoom.js — YouTube 제공 이미지 확대 화면 (popup.js 다음에 로드)
'use strict';

// ── 이미지 (썸네일 원본 · 영상 장면) ──────────
// 영상마다 제공 크기가 달라 큰 것부터 실제로 로드해 본다.
// 없는 크기는 404와 함께 120px 자리표시 이미지가 오므로 폭으로 걸러낸다.
const THUMB_SIZES = ['maxresdefault', 'hq720', 'sddefault', 'hqdefault', 'mqdefault'];
// YouTube가 자동으로 고른 장면 3장: maxres1, maxres2, maxres3 ...
const FRAME_SIZES = ['maxres', 'sd', 'hq', 'mq'];
const bestImages  = new Map();
const ZOOM_ORDER = [0, 1, 2, 3];

function loadWidth(src) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload  = () => resolve(img.naturalWidth);
    img.onerror = () => resolve(0);
    img.src = src;
  });
}
// frame 0 = 썸네일, 1~3 = 영상 장면
function bestImage(id, frame = 0) {
  const key = `${id}:${frame}`;
  if (!bestImages.has(key)) {
    bestImages.set(key, (async () => {
      const names = frame ? FRAME_SIZES.map(size => size + frame) : THUMB_SIZES;
      for (const name of names) {
        const src = `https://i.ytimg.com/vi/${id}/${name}.jpg`;
        if (await loadWidth(src) > 120) return src;
      }
      bestImages.delete(key); // 일시적 실패일 수 있으므로 다음에 다시 시도
      return null;
    })());
  }
  return bestImages.get(key);
}

// ── 이미지 확대 ───────────────────────────────
// 팝업을 최대 폭(800px)으로 넓혀 썸네일과 영상 장면을 자르지 않고 보여준다.
const zoom      = document.getElementById('zoom');
const zoomImg   = zoom.querySelector('.zoom-img img');
const zoomStrip = zoom.querySelector('.zoom-strip');
let zoomed = null; // { id, title, tabId, frame }

function openZoom(refs) {
  if (!refs.videoId) return;
  const current = zoomed = {
    id: refs.videoId, title: refs.titleEl.textContent, tabId: refs.tab.id, frame: 0,
  };
  zoomImg.src = refs.img?.isConnected ? refs.img.src : '';
  zoomStrip.replaceChildren();
  zoom.hidden = false;
  document.body.classList.add('zoomed');
  zoom.querySelector('.zoom-img').focus();

  // 없는 장면은 버튼을 만들지 않는다
  [0, 1, 2, 3].forEach(async frame => {
    const src = await bestImage(current.id, frame);
    if (!src || zoomed !== current) return;
    const btn = frame
      ? zoomThumb(frame, msg('autoFrame', frame), msg('autoFrameDesc'))
      : zoomThumb(frame, msg('thumbnail'), msg('thumbnailDesc'));
    btn.querySelector('img').src = src;
    btn.addEventListener('click', () => selectFrame(frame, src));
    if (frame === current.frame) selectFrame(frame, src);
  });
}
// 준비되는 순서와 상관없이 정해진 자리에 칸을 넣는다
function zoomThumb(frame, name, desc) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'zoom-thumb';
  btn.dataset.frame = frame;
  setLabel(btn, `${name}: ${desc}`);
  btn.innerHTML = `<img alt=""><span class="zoom-label">${name}</span>`;
  const place = (frameKey) => ZOOM_ORDER.indexOf(Number(frameKey));
  const after = [...zoomStrip.children].find(el => place(el.dataset.frame) > place(frame));
  zoomStrip.insertBefore(btn, after ?? null);
  return btn;
}
function selectFrame(frame, src) {
  if (!zoomed) return; // 닫히는 중
  zoomed.frame = frame;
  zoomImg.src  = src;
  for (const el of zoomStrip.children) el.classList.toggle('is-on', Number(el.dataset.frame) === frame);
}
// 내용이 사라진 뒤에 팝업 크기를 되돌린다
async function closeZoom() {
  if (!zoomed) return;
  zoomed = null;
  zoom.classList.add('is-closing');
  const anims = zoom.getAnimations({ subtree: true }).filter(anim => anim.animationName === 'zoom-out');
  await Promise.race([
    Promise.allSettled(anims.map(anim => anim.finished)),
    sleep(400), // 애니메이션이 끝나지 않을 때의 안전망
  ]);
  zoom.classList.remove('is-closing');
  zoom.hidden = true;
  document.body.classList.remove('zoomed');
}
zoom.querySelector('.zoom-img').addEventListener('click', closeZoom);
