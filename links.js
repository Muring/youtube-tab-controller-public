// Account actions stay on YouTube. This module never reads cookies or calls an API.
'use strict';
const saveBtn = document.getElementById('saveBtn');
saveBtn.innerHTML = IC.save;
function syncSaveBtn() {
  const refs = registry.get(focusId)?.refs;
  saveBtn.hidden = !refs?.videoId;
  setLabel(saveBtn, msg('saveOnYouTube'));
}
async function openSave(refs) {
  // Focus the original video; the user chooses YouTube's Save action themselves.
  await goToTab(refs.tab);
}
saveBtn.addEventListener('click', () => {
  const refs = registry.get(focusId)?.refs;
  if (refs?.videoId) openSave(refs);
});
let mineCount = '';
function loadMine() {
  const container = plBox.querySelector('.pl-mine');
  const note = document.createElement('p');
  note.className = 'pl-message';
  note.textContent = msg('myPlaylistsHint');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn-extra public-link';
  button.textContent = msg('myPlaylistsExternal');
  button.addEventListener('click', () => chrome.tabs.create({url:'https://www.youtube.com/feed/playlists'}));
  container.replaceChildren(note, button);
  if (plPane === 'mine') plCount.textContent = '';
}
async function openChannel(refs) {
  try {
    const url = new URL(refs.channelUrl);
    if (url.origin === 'https://www.youtube.com' && /^\/(?:@[^/]+|channel\/[^/]+|c\/[^/]+|user\/[^/]+)(?:\/|$)/.test(url.pathname)) {
      url.search = ''; url.hash = '';
      await chrome.tabs.create({url:url.href});
      return;
    }
  } catch {}
  await goToTab(refs.tab);
}
document.getElementById('privacyBtn').addEventListener('click', () => chrome.tabs.create({url:chrome.runtime.getURL('privacy.html')}));
