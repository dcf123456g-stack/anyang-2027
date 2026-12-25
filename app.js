/* @uknow_anyang · 안양·범계·평촌 상황별 맛집·꿀정보 웹앱 (anyang-2027)
   - 데이터: data.js (window.ANYANG_DATA) — 03-anyang-guide-2027 검증 데이터 그대로
   - 외부 프레임워크 0 · 서버 0 · 외부 요청은 GoatCounter(99kgs) 선택적 1건뿐
   - 저장(체크)은 이 기기 localStorage에만 보관 */
(function () {
  'use strict';

  var DATA = window.ANYANG_DATA || { places: [], tips: [], keyDates: [] };
  var PLACES = DATA.places || [];
  var TIPS = DATA.tips || [];
  var KEY_DATES = DATA.keyDates || [];

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function norm(s) { return String(s == null ? '' : s).toLowerCase().replace(/\s+/g, ' ').trim(); }
  /* 전화번호(02-1234-5678 꼴)는 줄바꿈으로 끊기지 않게 감싼다 — 글자는 그대로 */
  function fmt(s) {
    return esc(s).replace(/(\d{2,3}-\d{3,4}-\d{4})/g, '<span class="nw">$1</span>');
  }

  /* 필터 칩 — 데이터의 상황 태그와 1:1 대응 */
  var SITUATIONS = [
    { key: '혼밥', label: '혼밥' },
    { key: '심야', label: '심야' },
    { key: '브레이크없음', label: '브레이크타임X' },
    { key: '주차', label: '주차편함' },
    { key: '아기의자', label: '아기동반' },
    { key: '카페', label: '카페' }
  ];
  var TIP_GROUPS = ['주차·교통', '생활·행정', '팝업·혜택', '나들이'];

  var NOTION_URL = 'https://scented-wheel-8e9.notion.site/4-uknow_anyang-441512aa347181cb8267d5b7ed4077e1';
  var STORE_SAVED = 'anyang-2027.saved.v1';

  /* =========================================================
     전환 추적 슬롯 (GoatCounter · 선택적)
     - index.html의 window.GOATCOUNTER_CODE가 비어 있으면 아무것도 로드·전송하지 않음
       (광고차단·오프라인에서도 앱 동작은 100% 동일)
     - 코드가 있으면 https://gc.zgo.at/count.js 를 불러오고, 커스텀 이벤트 path 앞에
       /anyang-2027/ 프리픽스를 붙여 sanpapa-2027 통계와 구분합니다.
     - UTM(utm_source·utm_campaign)은 이벤트 path 끝에 붙여 보냅니다.
     - 커스텀 이벤트: tab_switch · spot_filter · search_use · tip_toggle · notion_click · map_click
     ========================================================= */
  var GC = (function () {
    var CODE_RE = /^[a-z0-9][a-z0-9-]{1,62}$/;
    var PREFIX = '/anyang-2027/';
    var code = (typeof window.GOATCOUNTER_CODE === 'string') ? window.GOATCOUNTER_CODE.trim().toLowerCase() : '';
    var enabled = CODE_RE.test(code);
    var utm = {};
    try {
      var qs = new URLSearchParams(window.location.search || '');
      ['utm_source', 'utm_campaign'].forEach(function (k) {
        var v = qs.get(k);
        if (v) utm[k] = String(v).replace(/[^A-Za-z0-9._-]/g, '').slice(0, 40);
      });
    } catch (e) { /* 구형 브라우저 */ }
    var queue = [];

    function ready() {
      return !!(window.goatcounter && typeof window.goatcounter.count === 'function');
    }
    function flush() {
      if (!enabled || !ready()) return;
      while (queue.length) {
        try { window.goatcounter.count(queue.shift()); } catch (e) { /* 무시 */ }
      }
    }
    function event(name, extra) {
      if (!enabled) return;
      var parts = [];
      if (extra) {
        Object.keys(extra).forEach(function (k) {
          if (extra[k] !== undefined && extra[k] !== null && extra[k] !== '') {
            parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(String(extra[k])));
          }
        });
      }
      if (utm.utm_source) parts.push('utm_source=' + encodeURIComponent(utm.utm_source));
      if (utm.utm_campaign) parts.push('utm_campaign=' + encodeURIComponent(utm.utm_campaign));
      var path = PREFIX + name + (parts.length ? '?' + parts.join('&') : '');
      queue.push({ path: path, title: name, event: true });
      flush();
    }
    function load() {
      if (!enabled || document.querySelector('script[data-goatcounter]')) return;
      try {
        var s = document.createElement('script');
        s.async = true;
        s.src = 'https://gc.zgo.at/count.js';
        s.setAttribute('data-goatcounter', 'https://' + code + '.goatcounter.com/count');
        s.onload = flush;
        s.onerror = function () { /* 광고차단·오프라인 등으로 못 불러와도 조용히 무시 */ };
        document.head.appendChild(s);
      } catch (e) { /* 무시 */ }
    }
    return { enabled: enabled, utm: utm, prefix: PREFIX, event: event, load: load };
  })();
  GC.load();

  /* =========================================================
     토스트
     ========================================================= */
  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 1900);
  }

  /* =========================================================
     탭 이동
     ========================================================= */
  var TABS = ['spot', 'tip', 'kit'];
  var currentTab = null;

  function activateTab(id, opts) {
    opts = opts || {};
    if (TABS.indexOf(id) === -1) id = 'spot';
    var prev = currentTab;
    TABS.forEach(function (t) {
      var btn = $('#tab-' + t), panel = $('#panel-' + t);
      if (!btn || !panel) return;
      var on = t === id;
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
      btn.tabIndex = on ? 0 : -1;
      panel.hidden = !on;
    });
    if (!opts.noHash) {
      try { window.history.replaceState(null, '', '#' + id); } catch (e) { /* file:// 등 */ }
    }
    if (!opts.noScroll) window.scrollTo(0, 0);
    if (opts.track && prev !== id) GC.event('tab_switch', { tab: id });
    currentTab = id;
  }

  $$('.tab').forEach(function (btn) {
    btn.addEventListener('click', function () { activateTab(btn.dataset.tab, { track: true }); });
  });
  var tabsIn = $('.tabs-in');
  if (tabsIn) {
    tabsIn.addEventListener('keydown', function (e) {
      var idx = TABS.indexOf(e.target.dataset && e.target.dataset.tab);
      if (idx === -1) return;
      var next = -1;
      if (e.key === 'ArrowRight') next = (idx + 1) % TABS.length;
      else if (e.key === 'ArrowLeft') next = (idx + TABS.length - 1) % TABS.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = TABS.length - 1;
      if (next !== -1) {
        e.preventDefault();
        $('#tab-' + TABS[next]).focus();
        activateTab(TABS[next], { track: true });
      }
    });
  }
  window.addEventListener('hashchange', function () {
    activateTab((location.hash || '').replace('#', ''), { noHash: true, noScroll: true });
  });

  /* =========================================================
     탭 1 · 맛집·카페 (50곳)
     ========================================================= */
  var spotState = { region: 'all', sit: null, q: '' };

  function buildSitChips() {
    var host = $('#sit-chips');
    if (!host) return;
    host.innerHTML = SITUATIONS.map(function (s) {
      var n = PLACES.filter(function (p) { return p.tags.indexOf(s.key) >= 0; }).length;
      return '<button type="button" class="chip" data-sit="' + esc(s.key) + '" aria-pressed="false">' +
        esc(s.label) + '<span class="chip-n">' + n + '</span></button>';
    }).join('');
  }

  function haystack(p) {
    return norm([p.name, p.area, p.category, p.tags.join(' '), p.hours, p.park, p.price].join(' '));
  }

  function filterPlaces() {
    var q = norm(spotState.q);
    var tokens = q ? q.split(' ').filter(Boolean) : [];
    return PLACES.filter(function (p) {
      if (spotState.region !== 'all' && p.region !== spotState.region) return false;
      if (spotState.sit && p.tags.indexOf(spotState.sit) < 0) return false;
      if (tokens.length) {
        var h = haystack(p);
        for (var i = 0; i < tokens.length; i++) { if (h.indexOf(tokens[i]) < 0) return false; }
      }
      return true;
    });
  }

  function kakaoUrl(name) { return 'https://map.kakao.com/?q=' + encodeURIComponent(name); }
  function naverUrl(name) { return 'https://map.naver.com/p/search/' + encodeURIComponent(name); }

  function spotCard(p) {
    var ok = p.status === '확인 완료';
    var tags = p.tags.map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('');
    var no = (p.no < 10 ? '0' : '') + p.no;
    return '<article class="spot" data-id="' + esc(p.id) + '">' +
      '<div class="spot-top">' +
        '<p class="spot-cat"><span class="spot-no">NO.' + no + '</span>' + esc(p.category) + '</p>' +
        '<span class="pill ' + (ok ? 'ok' : 'warn') + '">' + esc(p.status) + '</span>' +
      '</div>' +
      '<h3 class="spot-name">' + esc(p.name) + '</h3>' +
      '<p class="spot-area">' + esc(p.area) + '</p>' +
      '<div class="tags">' + tags + '</div>' +
      '<dl class="facts">' +
        '<div><dt>영업시간</dt><dd>' + fmt(p.hours) + '</dd></div>' +
        '<div><dt>주차·아기</dt><dd>' + fmt(p.park) + '</dd></div>' +
        '<div><dt>가격대</dt><dd>' + fmt(p.price) + '</dd></div>' +
      '</dl>' +
      '<div class="spot-foot">' +
        '<span class="spot-day">' + esc(p.day) + ' 확인</span>' +
        '<div class="map-links">' +
          '<a class="map-btn" data-map="kakao" data-id="' + esc(p.id) + '" data-name="' + esc(p.name) + '" href="' + esc(kakaoUrl(p.name)) + '" target="_blank" rel="noopener">' +
            '<i class="dot kakao" aria-hidden="true"></i>카카오맵</a>' +
          '<a class="map-btn" data-map="naver" data-id="' + esc(p.id) + '" data-name="' + esc(p.name) + '" href="' + esc(naverUrl(p.name)) + '" target="_blank" rel="noopener">' +
            '<i class="dot naver" aria-hidden="true"></i>네이버지도</a>' +
        '</div>' +
      '</div>' +
    '</article>';
  }
  // 지도 링크는 가게 이름 검색 URL(공식 검색 경로). 카드에 적힌 주소·역과 함께 대조해서 누르도록 안내.

  function syncSpotChips() {
    $$('#region-chips .chip').forEach(function (b) {
      var on = b.dataset.region === spotState.region;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    $$('#sit-chips .chip').forEach(function (b) {
      var on = b.dataset.sit === spotState.sit;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function renderSpots() {
    var list = filterPlaces();
    var host = $('#spot-list');
    if (!host) return list;
    if (!list.length) {
      host.innerHTML = '<div class="empty"><p class="empty-title">조건에 맞는 가게가 없어요</p>' +
        '<p class="muted">검색어를 줄이거나 필터를 풀어 보세요.</p>' +
        '<button type="button" class="btn btn-ghost" data-reset="spots">필터 초기화</button></div>';
    } else {
      host.innerHTML = list.map(spotCard).join('');
    }
    var countEl = $('#spot-count');
    if (countEl) countEl.textContent = list.length + '곳';
    var filtered = spotState.region !== 'all' || !!spotState.sit || !!spotState.q.trim();
    var resetBtn = $('#spot-reset');
    if (resetBtn) resetBtn.hidden = !filtered;
    var clearBtn = $('#spot-clear');
    if (clearBtn) clearBtn.hidden = !spotState.q;
    syncSpotChips();
    return list;
  }

  function resetSpotFilters(track) {
    spotState.region = 'all';
    spotState.sit = null;
    spotState.q = '';
    var input = $('#spot-search');
    if (input) input.value = '';
    var list = renderSpots();
    if (track) GC.event('spot_filter', { type: 'reset', hits: list.length });
  }

  (function bindSpots() {
    var regionHost = $('#region-chips');
    if (regionHost) {
      regionHost.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('.chip') : null;
        if (!btn || !btn.dataset.region) return;
        spotState.region = btn.dataset.region;
        var list = renderSpots();
        GC.event('spot_filter', { type: 'region', v: spotState.region, hits: list.length });
      });
    }
    var sitHost = $('#sit-chips');
    if (sitHost) {
      sitHost.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('.chip') : null;
        if (!btn || !btn.dataset.sit) return;
        spotState.sit = (spotState.sit === btn.dataset.sit) ? null : btn.dataset.sit;
        var list = renderSpots();
        GC.event('spot_filter', { type: 'sit', v: spotState.sit || 'all', hits: list.length });
      });
    }
    var input = $('#spot-search');
    var searchTimer = null, lastTracked = '';
    if (input) {
      input.addEventListener('input', function () {
        spotState.q = input.value;
        renderSpots();
        clearTimeout(searchTimer);
        searchTimer = setTimeout(function () {
          var q = norm(spotState.q);
          if (!q || q === lastTracked) return;
          lastTracked = q;
          // 검색어 원문은 보내지 않고 길이와 결과 수만 익명 집계
          GC.event('search_use', { len: q.length, hits: filterPlaces().length });
        }, 700);
      });
    }
    var clearBtn = $('#spot-clear');
    if (clearBtn && input) {
      clearBtn.addEventListener('click', function () {
        input.value = '';
        spotState.q = '';
        renderSpots();
        input.focus();
      });
    }
    var resetBtn = $('#spot-reset');
    if (resetBtn) resetBtn.addEventListener('click', function () { resetSpotFilters(true); });

    var listHost = $('#spot-list');
    if (listHost) {
      listHost.addEventListener('click', function (e) {
        var t = e.target.closest ? e.target.closest('[data-reset="spots"]') : null;
        if (t) resetSpotFilters(true);
      });
    }
  })();

  /* 지도 링크 클릭 추적 (탭 1 카드의 카카오맵·네이버지도) */
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a.map-btn') : null;
    if (!a) return;
    GC.event('map_click', { to: a.dataset.map || '', id: a.dataset.id || '' });
  });

  /* =========================================================
     탭 2 · 꿀정보·체크 (34건)
     ========================================================= */
  var saved = loadSaved();

  function loadSaved() {
    var out = {};
    try {
      var raw = window.localStorage.getItem(STORE_SAVED);
      var arr = raw ? JSON.parse(raw) : [];
      if (Array.isArray(arr)) {
        var ids = {};
        TIPS.forEach(function (t) { ids[t.id] = true; });
        arr.forEach(function (id) { if (ids[id]) out[id] = true; });
      }
    } catch (e) { /* 저장소를 못 쓰면 빈 상태로 시작 */ }
    return out;
  }
  function persistSaved() {
    try {
      window.localStorage.setItem(STORE_SAVED, JSON.stringify(Object.keys(saved)));
    } catch (e) { /* 사파리 비공개 모드 등 — 화면 동작은 유지 */ }
  }

  var tipState = { group: 'all', onlySaved: false };

  function tipPillClass(status) {
    if (status === '확인 완료') return 'ok';
    if (status === '확인 불가') return 'na';
    return 'warn';
  }

  function buildTipChips() {
    var host = $('#tip-chips');
    if (!host) return;
    var html = '<button type="button" class="chip is-on" data-group="all" aria-pressed="true">전체<span class="chip-n">' + TIPS.length + '</span></button>';
    TIP_GROUPS.forEach(function (g) {
      var n = TIPS.filter(function (t) { return t.group === g; }).length;
      html += '<button type="button" class="chip" data-group="' + esc(g) + '" aria-pressed="false">' +
        esc(g) + '<span class="chip-n">' + n + '</span></button>';
    });
    host.innerHTML = html;
  }

  function syncTipChips() {
    $$('#tip-chips .chip').forEach(function (b) {
      var on = b.dataset.group === tipState.group;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var only = $('#only-saved');
    if (only) {
      only.setAttribute('aria-pressed', tipState.onlySaved ? 'true' : 'false');
    }
  }

  function filterTips() {
    return TIPS.filter(function (t) {
      if (tipState.group !== 'all' && t.group !== tipState.group) return false;
      if (tipState.onlySaved && !saved[t.id]) return false;
      return true;
    });
  }

  var STAR_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.6 9.7l5.8-.8z"/></svg>';

  function tipCard(t) {
    var on = !!saved[t.id];
    return '<article class="tip" data-id="' + esc(t.id) + '">' +
      '<div class="tip-top">' +
        '<span class="tip-kind">' + esc(t.kind) + '</span>' +
        '<span class="pill ' + tipPillClass(t.status) + '">' + esc(t.status) + '</span>' +
      '</div>' +
      '<h3 class="tip-title">' + esc(t.title) + '</h3>' +
      '<p class="tip-sum">' + fmt(t.summary) + '</p>' +
      '<dl class="tip-meta">' +
        '<div><dt>기간·대상</dt><dd>' + fmt(t.period) + '</dd></div>' +
        '<div><dt>출처</dt><dd>' + fmt(t.source) + '</dd></div>' +
      '</dl>' +
      '<div class="tip-foot">' +
        '<span class="tip-day">' + esc(t.day) + ' 확인</span>' +
        '<button type="button" class="save-btn" data-save="' + esc(t.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
          STAR_SVG + '<span class="save-label">' + (on ? '저장됨' : '저장') + '</span></button>' +
      '</div>' +
    '</article>';
  }

  function renderTips() {
    var list = filterTips();
    var host = $('#tip-list');
    if (!host) return list;
    if (!list.length) {
      if (tipState.onlySaved) {
        host.innerHTML = '<div class="empty"><p class="empty-title">아직 저장한 꿀정보가 없어요</p>' +
          '<p class="muted">마음에 드는 항목의 <b>저장</b> 버튼을 누르면 여기에 모여요.</p>' +
          '<button type="button" class="btn btn-ghost" data-tip-reset="1">전체 보기</button></div>';
      } else {
        host.innerHTML = '<div class="empty"><p class="empty-title">이 분류에 항목이 없어요</p>' +
          '<button type="button" class="btn btn-ghost" data-tip-reset="1">전체 보기</button></div>';
      }
    } else {
      host.innerHTML = list.map(tipCard).join('');
    }
    var countEl = $('#tip-count');
    if (countEl) countEl.textContent = list.length + '건';
    syncTipChips();
    return list;
  }

  function updateSavedUI() {
    var count = TIPS.filter(function (t) { return saved[t.id]; }).length;
    var total = TIPS.length;
    var pct = total ? Math.round(count / total * 100) : 0;
    var c = $('#saved-count'), tot = $('#saved-total'), pctEl = $('#pg-pct'), fill = $('#pg-fill'), bar = $('#pg-bar');
    if (c) c.textContent = count;
    if (tot) tot.textContent = total;
    if (pctEl) pctEl.textContent = pct + '%';
    if (fill) fill.style.width = pct + '%';
    if (bar) bar.setAttribute('aria-valuenow', String(pct));
    return count;
  }

  function setSaved(id, on) {
    if (on) saved[id] = true; else delete saved[id];
    persistSaved();
    renderTips();
    updateSavedUI();
  }

  function renderDates() {
    var host = $('#dates-list');
    if (!host) return;
    host.innerHTML = KEY_DATES.map(function (d) {
      return '<li><span class="date-when">' + esc(d.date) + '</span>' +
        '<span class="date-body"><b>' + esc(d.text) + '</b><small>' + esc(d.sub) + '</small></span></li>';
    }).join('');
    var acc = $('#dates-acc .acc-count');
    if (acc) acc.textContent = KEY_DATES.length + '개';
  }

  (function bindTips() {
    var chipHost = $('#tip-chips');
    if (chipHost) {
      chipHost.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('.chip') : null;
        if (!btn || !btn.dataset.group) return;
        tipState.group = btn.dataset.group;
        renderTips();
      });
    }
    var only = $('#only-saved');
    if (only) {
      only.addEventListener('click', function () {
        tipState.onlySaved = !tipState.onlySaved;
        renderTips();
      });
    }
    var listHost = $('#tip-list');
    if (listHost) {
      listHost.addEventListener('click', function (e) {
        var reset = e.target.closest ? e.target.closest('[data-tip-reset]') : null;
        if (reset) {
          tipState.group = 'all';
          tipState.onlySaved = false;
          renderTips();
          return;
        }
        var btn = e.target.closest ? e.target.closest('[data-save]') : null;
        if (!btn) return;
        var id = btn.dataset.save;
        var on = !saved[id];
        setSaved(id, on);
        var tip = TIPS.filter(function (t) { return t.id === id; })[0];
        GC.event('tip_toggle', { id: id, on: on ? 1 : 0 });
        toast(on ? '저장했어요 · 이 기기에만 보관돼요' : '저장을 취소했어요');
        if (tip && on) { /* no-op — 접근성: 저장 후에도 목록 유지 */ }
      });
    }
    var resetBtn = $('#reset-saved');
    var confirmBox = $('#reset-confirm');
    var yes = $('#reset-yes');
    var no = $('#reset-no');
    if (resetBtn && confirmBox && yes && no) {
      resetBtn.addEventListener('click', function () { confirmBox.classList.add('show'); });
      no.addEventListener('click', function () { confirmBox.classList.remove('show'); });
      yes.addEventListener('click', function () {
        saved = {};
        persistSaved();
        confirmBox.classList.remove('show');
        renderTips();
        updateSavedUI();
        toast('저장한 꿀정보를 모두 지웠어요');
      });
    }
  })();

  /* =========================================================
     탭 3 · 정리본 받기
     ========================================================= */
  var notionBtn = $('#notion-btn');
  if (notionBtn) {
    notionBtn.addEventListener('click', function () {
      GC.event('notion_click', { from: 'kit' });
    });
  }

  /* =========================================================
     시작
     ========================================================= */
  buildSitChips();
  buildTipChips();
  renderDates();
  renderSpots();
  renderTips();
  updateSavedUI();
  activateTab((location.hash || '').replace('#', '') || 'spot', { noHash: false, noScroll: true, track: false });

  // QA·디버그용 읽기 전용 핸들
  window.Anyang2027 = {
    version: DATA.updated || '',
    places: PLACES.length,
    tips: TIPS.length,
    track: { enabled: GC.enabled, utm: GC.utm, prefix: GC.prefix },
    notionUrl: NOTION_URL
  };
})();
