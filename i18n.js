// i18n.js — 화면 문구 (팝업과 background.js가 함께 쓴다)
'use strict';

// 문구는 _locales/<언어>/messages.json에 있다. Chrome 언어가 한국어면 ko, 그 밖에는 en(기본).
// 문구 안의 $1, $2…는 뒤에 넘긴 값으로 바뀐다. 줄바꿈(\n)은 HTML에 넣을 때 <br>이 된다.
function msg(key, ...subs) {
  return chrome.i18n.getMessage(key, subs.map(String)) || key;
}

// 팝업 HTML의 고정 문구: data-i18n(글자), data-i18n-html(줄바꿈 있는 안내),
// data-i18n-title·data-i18n-aria·data-i18n-placeholder(속성)
function applyI18n(scope = document) {
  const escapeHtml = (text) => text.replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);
  for (const el of scope.querySelectorAll('[data-i18n]')) el.textContent = msg(el.dataset.i18n);
  for (const el of scope.querySelectorAll('[data-i18n-html]')) el.innerHTML = escapeHtml(msg(el.dataset.i18nHtml)).replace(/\n/g, '<br>');
  for (const el of scope.querySelectorAll('[data-i18n-title]')) el.title = msg(el.dataset.i18nTitle);
  for (const el of scope.querySelectorAll('[data-i18n-aria]')) el.setAttribute('aria-label', msg(el.dataset.i18nAria));
  for (const el of scope.querySelectorAll('[data-i18n-placeholder]')) el.placeholder = msg(el.dataset.i18nPlaceholder);
}

if (typeof document !== 'undefined') {
  document.documentElement.lang = chrome.i18n.getMessage('@@ui_locale').startsWith('ko') ? 'ko' : 'en'; // 실제로 쓰인 문구 파일의 언어
  applyI18n();
}
