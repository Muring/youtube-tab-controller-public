// content.js
if (window.__ytcPublic) {
  // 이미 실행됨 — 종료
} else {
  window.__ytcPublic = true;

  (function () {

    function isWatchPage() {
      return location.pathname === '/watch' && !!new URLSearchParams(location.search).get('v');
    }

    // 메인 플레이어 video 반환. 없으면 null.
    function getVideo() {
      const video = document.querySelector('#movie_player video');
      if (video && video.readyState >= 1) return video;
      const list = Array.from(document.querySelectorAll('video'))
        .filter(candidate => candidate.readyState >= 1 && candidate.duration > 1);
      if (!list.length) return null;
      return list.reduce((best, other) => best.duration > other.duration ? best : other);
    }

    // 뒤에서 열어 한 번도 보지 않은 탭은 유튜브가 영상을 불러오지 않는다. 팝업이 이런 탭을 따로 보여주도록 알린다.
    let seen = document.visibilityState === 'visible';
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') seen = true;
    });

    // 재생을 시작하면 알린다. 다른 탭을 멈출지는 background.js가 정한다.
    // 뒤에서 열린 새 탭은 play가 주입 전에 지나가고 탭을 볼 때 비로소 재생되므로 playing도 받는다.
    // 숨은 탭에서 영상 데이터가 없을 때의 play는 알리지 않는다. Chrome은 보인 적 없는 탭(세션 복원 등)의
    // 영상 로드를 미뤄서 play만 먼저 오고 실제 소리는 탭을 열 때 난다. 그때 오는 playing으로 알린다.
    // 데이터가 있으면(멈췄다 다시 재생, 다음 곡) 곧바로 소리가 나므로 예전처럼 play에서 알린다.
    // 끊겼다 이어지는 playing은 다시 알리지 않는다. 주입 때 이미 재생 중이면 background.js가 확인한다.
    const initialVideo = document.querySelector('#movie_player video');
    let announced = !!initialVideo && !initialVideo.paused && initialVideo.readyState >= 3;
    const announce = (event) => {
      if (!chrome.runtime?.id || !isWatchPage() || !event.target.closest?.('#movie_player')) return;
      if (event.type === 'play' && document.visibilityState === 'hidden' && event.target.readyState < 3) return;
      if (event.type === 'playing' && announced) return;
      announced = true;
      chrome.runtime.sendMessage({ action: 'playStarted' }).catch(() => {});
    };
    window.addEventListener('play', announce, true);
    window.addEventListener('playing', announce, true);
    window.addEventListener('pause', () => { announced = false; }, true);

    // ── 재생 모드 (반복 / 랜덤) ─────────────────
    // YouTube 자체 반복·셔플 버튼은 상태를 언어별 라벨로만 드러내므로
    // 버튼을 누르는 대신 video.loop으로 YouTube의 자동 넘김을 막고,
    // 끝에서 처음으로 되감기는 순간 다음 곡을 직접 고른다.
    // (ended 이벤트는 가로채도 YouTube가 먼저 다음 영상으로 넘어간다.)
    // 설정은 탭 단위(sessionStorage)라 새로고침해도 유지된다.
    const MODE_KEY = '__ytc_public_mode';
    const mode = { repeat: 'off', shuffle: false, list: null, history: [], played: [] };
    try { Object.assign(mode, JSON.parse(sessionStorage.getItem(MODE_KEY) || '{}')); } catch {}

    function saveMode() {
      try { sessionStorage.setItem(MODE_KEY, JSON.stringify(mode)); } catch {}
    }
    function param(name, href = location.href) {
      try { return new URL(href, location.origin).searchParams.get(name); } catch { return null; }
    }
    function resetShuffle() {
      mode.list    = param('list');
      mode.history = [];
      mode.played  = [];
    }

    // 재생목록 패널의 재생 가능한 항목. 재생목록이 아니면 빈 배열.
    function getPlaylist() {
      const listId = param('list');
      if (!isWatchPage() || !listId) return [];
      const listed = new Set();
      const items = [];
      document.querySelectorAll('ytd-watch-flexy ytd-playlist-panel-video-renderer').forEach(el => {
        const link = el.querySelector('a#wc-endpoint');
        const href = link?.getAttribute('href');
        const id   = href && param('v', href);
        if (!id || param('list', href) !== listId || listed.has(id)) return;
        const bad = el.querySelector('#unplayableText');
        if (bad && !bad.hidden && bad.textContent.trim()) return;
        listed.add(id);
        items.push({ id, link, el });
      });
      return items;
    }

    // ── 믹스에서 지나간 곡 ─────────────────────
    // YouTube는 믹스를 50곡까지만 두고 앞쪽 곡을 버린다. 같은 믹스를 듣는 동안 버려진 곡을 기억해 앞에 이어 붙인다.
    const MIX_KEY = '__ytc_public_mix';
    const MIX_MAX = 200;
    let mixLog = { list: null, items: [] };
    try { mixLog = JSON.parse(sessionStorage.getItem(MIX_KEY)) ?? mixLog; } catch {}

    function isMix() {
      return !!param('list')?.startsWith('RD');
    }

    function describe({ id, el }) {
      const text = (sel) => el.querySelector(sel)?.textContent?.trim() ?? '';
      return { id, title: text('#video-title'), byline: text('#byline') };
    }

    // 지금 패널의 곡(live)을 기억한 곡에 합친다.
    // 한 번 보인 곡은 옮기지 않고, 처음 보는 곡만 패널에서 바로 앞에 있던 곡 뒤에 끼운다.
    function mergeSongs(old, live) {
      const fresh = new Map(live.map(entry => [entry.id, entry]));
      const songs = old.map(entry => fresh.get(entry.id) ?? entry);
      const known = new Set(old.map(entry => entry.id));
      const first = songs.findIndex(entry => fresh.has(entry.id));
      let at = first < 0 ? songs.length : first; // 다음 새 곡을 넣을 자리
      for (const song of live) {
        if (known.has(song.id)) at = songs.findIndex(entry => entry.id === song.id) + 1;
        else songs.splice(at++, 0, song);
      }
      // 한도를 넘으면 패널에 없는 곡을 오래된 앞쪽부터 뺀다. 앞으로 되돌아와 있으면 먼 뒤쪽부터 뺀다.
      while (songs.length > MIX_MAX) {
        const gone = fresh.has(songs[0].id)
          ? songs.findLastIndex(entry => !fresh.has(entry.id))
          : 0;
        if (gone < 0) break;
        songs.splice(gone, 1);
      }
      return songs;
    }

    // 화면에 보여줄 곡 전체. 믹스가 아니거나 패널이 비어 있으면 패널 그대로다.
    function listSongs(items = getPlaylist()) {
      const live = items.map(describe);
      if (!isMix() || !live.length) return live;
      const list = param('list');
      if (mixLog.list !== list) mixLog = { list, items: [] };
      const songs = mergeSongs(mixLog.items, live);
      if (JSON.stringify(songs) !== JSON.stringify(mixLog.items)) {
        mixLog.items = songs;
        try { sessionStorage.setItem(MIX_KEY, JSON.stringify(mixLog)); } catch {}
      }
      return songs;
    }

    function effectiveRepeat(inPlaylist) {
      return mode.repeat === 'all' && !inPlaylist ? 'off' : mode.repeat;
    }

    // 다음 항목. 더 재생할 것이 없으면 null.
    function pickNext(items) {
      const cur = param('v');
      if (mode.shuffle) {
        if (mode.list !== param('list')) resetShuffle();
        if (!mode.played.includes(cur)) mode.played.push(cur);
        let pool = items.filter(entry => !mode.played.includes(entry.id));
        if (!pool.length && mode.repeat === 'all') {
          mode.played = [cur];
          pool = items.filter(entry => entry.id !== cur);
        }
        if (!pool.length) return null;
        mode.history.push(cur);
        return pool[Math.floor(Math.random() * pool.length)];
      }
      const idx = items.findIndex(entry => entry.id === cur);
      if (idx >= 0 && idx + 1 < items.length) return items[idx + 1];
      return mode.repeat === 'all' ? items[0] ?? null : null;
    }

    function replay(video) {
      lastTime = 0;
      video.currentTime = 0;
      video.play().catch(() => {});
    }

    function advance(video, items) {
      const next = pickNext(items);
      saveMode();
      if (!next) return false;
      if (next.id === param('v')) replay(video); // 한 곡짜리 재생목록
      else next.link.click();
      return true;
    }

    // 영상 끝을 우리가 처리해야 하는 상태인지
    function needsControl(video) {
      if (!isWatchPage() || video.closest('.ad-showing')) return false; // 광고는 YouTube에 맡긴다
      if (mode.repeat === 'one') return true;
      if (!mode.shuffle && mode.repeat !== 'all') return false;
      const items = getPlaylist();
      if (!items.length) return false;
      return mode.shuffle || items[items.length - 1].id === param('v');
    }

    // loop을 우리가 켠 경우에만 되돌려, 사용자가 켠 YouTube 자체 연속 재생은 건드리지 않는다.
    function syncLoop() {
      const video = getVideo();
      if (!video) return;
      const need = needsControl(video);
      if (need && !video.loop) { video.loop = true; video._ytcLoop = true; }
      else if (!need && video._ytcLoop) { video.loop = false; video._ytcLoop = false; }
    }

    // 재생목록 조회가 무거우므로 재생 중에는 1초에 한 번, 주소가 바뀌면 바로 확인한다
    const SYNC_MS = 1000;
    let syncedAt   = 0;
    let syncedHref = '';

    let lastTime = 0; // 직전 재생 위치 — 끝에서 처음으로 되감겼는지 판별용

    function onTimeUpdate(event) {
      const video = getVideo();
      if (event.target !== video) return;
      if (!chrome.runtime?.id) { // 익스텐션 갱신 후 남은 이전 인스턴스
        if (video._ytcLoop) { video.loop = false; video._ytcLoop = false; }
        window.removeEventListener('timeupdate', onTimeUpdate, true);
        window.removeEventListener('seeking', onSeeking, true);
        return;
      }
      lastTime = video.currentTime;
      const now = Date.now();
      if (now - syncedAt < SYNC_MS && location.href === syncedHref) return;
      syncedAt   = now;
      syncedHref = location.href;
      syncLoop();
      if (isMix()) listSongs(); // 팝업이 닫혀 있어도 지나간 곡을 남긴다
    }

    function onSeeking(event) {
      const video = getVideo();
      if (event.target !== video || !video._ytcLoop) return;
      const wrapped = video.currentTime < 0.5 && video.duration > 1 && lastTime > video.duration - 1;
      lastTime = video.currentTime;
      if (!wrapped || !needsControl(video) || mode.repeat === 'one') return;
      if (!advance(video, getPlaylist())) {
        // 랜덤 + 반복 없음에서 전곡을 다 재생했으면 멈춘다.
        resetShuffle();
        saveMode();
        video.pause();
      }
    }

    window.addEventListener('timeupdate', onTimeUpdate, true);
    window.addEventListener('seeking', onSeeking, true);
    window.addEventListener('emptied', (event) => { if (event.target instanceof HTMLVideoElement) lastTime = 0; }, true);

    // ── 메시지 핸들러 ───────────────────────────
    // 곡을 바꾸면 페이지 제목은 몇 초 늦게 바뀌므로, 재생목록에 있는 곡이면 그 제목을 먼저 쓴다
    function getTitle(items = getPlaylist()) {
      const text = (sel, root = document) => root.querySelector(sel)?.textContent?.trim();
      const item = items.find(entry => entry.id === param('v'));
      return (item && text('#video-title', item.el)) ||
        text('h1.ytd-video-primary-info-renderer yt-formatted-string') ||
        text('h1.style-scope.ytd-watch-metadata yt-formatted-string') ||
        document.title.replace(/ - YouTube$/, '').trim() ||
        chrome.i18n.getMessage('loading');
    }

    // 채널 이름. 영상 전환 중에는 이전 영상의 정보가 남아 있으므로 페이지가 같은 영상을 가리킬 때만 읽는다
    function getChannel(items = getPlaylist()) {
      const current    = param('v');
      const item = items.find(entry => entry.id === current);
      const text = (sel, root = document) => root.querySelector(sel)?.textContent?.trim();
      if (item) { const by = text('#byline', item.el); if (by) return by; }
      if (document.querySelector('ytd-watch-flexy')?.getAttribute('video-id') !== current) return '';
      return text('ytd-watch-metadata #owner ytd-channel-name #text') ||
        text('#upload-info ytd-channel-name #text') || '';
    }

    // 직접 이동. 되감김으로 보지 않도록 직전 위치를 지운다.
    function seekTo(getTime) {
      lastTime = 0;
      const video = getVideo();
      if (video) video.currentTime = Math.max(0, Math.min(getTime(video), video.duration));
      return { ok: true };
    }

    const handlers = {
      ping: () => ({ pong: true }),

      // watch 페이지면 video 로드 여부와 무관하게 found:true 반환
      // → video 미로드 상태(Chrome 재시작 직후 등)에도 팝업에 탭이 표시됨
      getState() {
        if (!isWatchPage()) return { found: false };
        const video          = getVideo();
        const items      = getPlaylist();
        const inPlaylist = items.length > 0;
        return {
          found:       true,
          ready:       !!video, // video가 실제로 로드됐는지 팝업이 알 수 있게
          unseen:      !video && !seen,
          paused:      video?.paused ?? true,
          muted:       video?.muted ?? false,
          currentTime: video?.currentTime ?? 0,
          duration:    video?.duration ?? 0,
          inPlaylist,
          repeat:      effectiveRepeat(inPlaylist),
          shuffle:     inPlaylist && mode.shuffle,
          title:       getTitle(items),
          channel:     getChannel(items),
          channelUrl:  document.querySelector("ytd-watch-metadata #owner a[href], #upload-info ytd-channel-name a[href]")?.href ?? "",
          pip:         !!document.pictureInPictureElement,
        };
      },

      getTime() {
        const video = getVideo();
        return video ? { found: true, currentTime: video.currentTime, duration: video.duration } : { found: false };
      },

      play() {
        getVideo()?.play().catch(() => {});
        return { ok: true };
      },

      pause() {
        const video = getVideo();
        if (video) video.pause();
        return { ok: true };
      },

      // 반복: 꺼짐 → 전체 → 한 곡 (재생목록이 아니면 꺼짐 ↔ 한 곡)
      cycleRepeat() {
        const inPlaylist = getPlaylist().length > 0;
        const order = inPlaylist ? ['off', 'all', 'one'] : ['off', 'one'];
        mode.repeat = order[(order.indexOf(effectiveRepeat(inPlaylist)) + 1) % order.length];
        saveMode();
        syncLoop();
        return { ok: true };
      },

      // 랜덤: 한 곡 반복 중에도 켜 둘 수 있고, 한 곡 반복을 끄면 이어진다
      toggleShuffle() {
        if (!getPlaylist().length) return { ok: false };
        mode.shuffle = !mode.shuffle;
        if (mode.shuffle) resetShuffle();
        saveMode();
        syncLoop();
        return { ok: true };
      },

      toggleMute() {
        const video = getVideo();
        if (video) video.muted = !video.muted;
        return { ok: true, muted: video?.muted ?? false };
      },

      nextVideo() {
        const items = getPlaylist();
        const atEnd = items.at(-1)?.id === param('v');
        if (items.length && (mode.shuffle || (mode.repeat === 'all' && atEnd))) {
          advance(getVideo(), items);
        } else {
          document.querySelector('.ytp-next-button')?.click(); // YouTube 플레이어의 다음 버튼
        }
        return { ok: true };
      },

      prevVideo() {
        lastTime = 0; // 직접 이동은 되감김으로 보지 않는다
        // 재생 위치가 3초 이상이면 처음으로, 아니면 이전 영상
        const video = getVideo();
        if (video && video.currentTime > 3) {
          video.currentTime = 0;
        } else if (mode.shuffle && mode.list === param('list') && mode.history.length) {
          // 랜덤 재생 중에는 실제로 재생했던 직전 영상으로
          const back = mode.history.pop();
          saveMode();
          getPlaylist().find(entry => entry.id === back)?.link.click();
        } else {
          // 재생목록의 이전 버튼 (없으면 처음으로)
          const prev = document.querySelector('.ytp-prev-button');
          if (prev && !prev.disabled) prev.click();
          else if (video) video.currentTime = 0;
        }
        return { ok: true };
      },

      // 현재 재생목록 (팝업의 목록 화면용)
      getPlaylist() {
        const panel = document.querySelector('ytd-watch-flexy ytd-playlist-panel-renderer#playlist');
        return {
          title:   panel?.querySelector('#header-description h3 .title')?.textContent?.trim() || chrome.i18n.getMessage('playlist'),
          current: param('v'),
          mix:     isMix(),
          items:   listSongs(),
        };
      },

      // 재생목록에서 고른 영상 재생
      playItem({ id }) {
        const cur = param('v');
        if (id === cur) return handlers.play();
        const item = getPlaylist().find(entry => entry.id === id);
        const past = !item && isMix() && mixLog.list === param('list') && mixLog.items.some(song => song.id === id);
        if (!item && !past) return { ok: false };
        lastTime = 0; // 직접 이동은 되감김으로 보지 않는다
        if (mode.shuffle) {
          // 랜덤 중에는 이전 버튼으로 돌아올 수 있게 순서를 남긴다
          if (mode.list !== param('list')) resetShuffle();
          if (!mode.played.includes(cur)) mode.played.push(cur);
          mode.history.push(cur);
          saveMode();
        }
        // 패널에서 빠진 곡은 누를 링크가 없어 팝업이 페이지 안에서 연다
        if (!item) return { ok: true, open: param('list') };
        item.link.click();
        return { ok: true };
      },

      skip: ({ seconds }) => seekTo(video => video.currentTime + seconds),
      seek: ({ to }) => seekTo(() => to),
    };

    chrome.runtime.onMessage.addListener((msg, _sender, respond) => {
      const handler = handlers[msg.action];
      if (handler) respond(handler(msg));
    });

  })();
}
