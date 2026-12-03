// themes.js — 테마 색 (팝업과 background.js가 함께 쓴다)
'use strict';

// 설정에서 고르는 강조색. 툴바 아이콘은 색마다 미리 만들어 둔다 (icons/theme-<id>-<크기>.png, 원본 icons/icon.svg).
// 새 색을 넣으려면 여기에 한 줄 더하고 같은 이름으로 아이콘을 만든다.
const THEMES = [
  { id: 'orange', name: 'themeOrange', color: '#f57c00' }, // name은 _locales의 문구 키
  { id: 'green',  name: 'themeGreen',  color: '#1db954' },
  { id: 'blue',   name: 'themeBlue',   color: '#2f80ed' },
  { id: 'purple', name: 'themePurple', color: '#7c4dff' },
  { id: 'pink',   name: 'themePink',   color: '#e8457c' },
  { id: 'teal',   name: 'themeTeal',   color: '#00a5a8' },
];
const DEFAULT_THEME = 'orange';

// 화면 밝기. system은 운영체제의 밝은·어두운 모드를 따른다.
const APPEARANCES = [
  { id: 'dark',   name: 'appearanceDark' },
  { id: 'light',  name: 'appearanceLight' },
  { id: 'system', name: 'appearanceSystem' },
];
const DEFAULT_APPEARANCE = 'dark';
const ICON_SIZES = [16, 32, 48, 128];

function themeOf(id) {
  return THEMES.find(theme => theme.id === id) ?? THEMES.find(theme => theme.id === DEFAULT_THEME);
}

// 강조색 하나로 나머지 색을 만든다.
// - 채우는 색(버튼·막대·스위치): 강조색 그대로, 올렸을 때·누를 때만 조금 바꾼다
// - 바탕(켜진 버튼·지금 곡 줄): 팝업 바탕(어두우면 #0f0f0f, 밝으면 흰색)에 강조색을 조금 섞는다
// - 글자·아이콘: 그 바탕 위에서 명암비 5.5 이상(일반 글자의 접근성 기준 4.5보다 여유 있게)이 될 때까지
//   어두운 화면에서는 밝게, 밝은 화면에서는 진하게 한다. 파랑·보라처럼 어두운 색도 읽히게 하려는 것
const rgbOf = (hex) => [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16));
const hexOf = (rgb) => '#' + rgb.map(part => Math.round(part).toString(16).padStart(2, '0')).join('');
const mixRgb = (from, to, ratio) => from.map((value, index) => value + (to[index] - value) * ratio);
function contrast(first, second) {
  const lum = (rgb) => {
    const [red, green, blue] = rgb.map(part => { part /= 255; return part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const [lighter, darker] = [lum(first), lum(second)].sort((left, right) => right - left);
  return (lighter + 0.05) / (darker + 0.05);
}
// color를 toward 쪽으로 조금씩 옮겨 bg 위에서 명암비 min을 넘는 첫 색
function readable(color, bg, toward, min) {
  for (let ratio = 0; ratio <= 1.001; ratio += 0.05) {
    const candidate = mixRgb(color, toward, ratio);
    if (contrast(candidate, bg) >= min) return candidate;
  }
  return toward;
}

function themeShades(color, light = false) {
  const rgb = rgbOf(color), white = [255, 255, 255], black = [0, 0, 0], dark = [15, 15, 15];
  const shades = (lightMode) => {
    const base = lightMode ? white : dark;
    const toward = lightMode ? black : white;
    const bgHi = mixRgb(base, rgb, lightMode ? 0.18 : 0.24);
    return {
      bg:     mixRgb(base, rgb, lightMode ? 0.12 : 0.18),
      bgHi,
      text:   readable(rgb, bgHi, toward, 5.5),
      textHi: readable(rgb, bgHi, toward, 7),
    };
  };
  const current = shades(light), darkShades = shades(false);
  return {
    '--accent':           color,
    '--accent-hi':        hexOf(light ? mixRgb(rgb, black, 0.15) : mixRgb(rgb, white, 0.25)),
    '--accent-press':     hexOf(mixRgb(rgb, black, 0.12)),
    '--accent-bg':        hexOf(current.bg),
    '--accent-bg-hi':     hexOf(current.bgHi),
    '--accent-text':      hexOf(current.text),
    '--accent-text-hi':   hexOf(current.textHi),
    '--accent-text-dark': hexOf(darkShades.textHi), // 사진 위처럼 화면 밝기와 관계없이 어두운 곳
  };
}

function isLight(appearanceId) {
  if (appearanceId === 'system') return matchMedia('(prefers-color-scheme: light)').matches;
  return appearanceId === 'light';
}

// 팝업: 화면 밝기(popup.css의 data-appearance)와 강조색 변수(--accent…)를 정한다
function applyTheme(id, appearanceId = DEFAULT_APPEARANCE) {
  const docRoot = document.documentElement;
  const light = isLight(appearanceId);
  docRoot.dataset.appearance = light ? 'light' : 'dark';
  docRoot.style.colorScheme = light ? 'light' : 'dark'; // 스크롤바·입력칸 같은 기본 요소도 맞춘다
  for (const [name, value] of Object.entries(themeShades(themeOf(id).color, light))) {
    docRoot.style.setProperty(name, value);
  }
}

// background.js: 툴바 아이콘 (icons/theme-<id>-<크기>.png)
function themeIconPaths(id) {
  return Object.fromEntries(ICON_SIZES.map(size => [size, `icons/theme-${themeOf(id).id}-${size}.png`]));
}
