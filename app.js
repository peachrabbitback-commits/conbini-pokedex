/* ============================================================
   Conbini-Dex · 일본 편의점 신상 도감 (Pickle Mini-App edition)
   Vanilla JS · no dependencies · offline-safe
   ============================================================ */
(function () {
  'use strict';

  var DATA = window.CONBINI_DEX_DATA;
  if (!DATA || !Array.isArray(DATA.items)) {
    document.body.innerHTML = '<p style="padding:40px 20px;text-align:center;font-weight:700">도감 데이터를 불러오지 못했어요. 새로고침해 주세요.</p>';
    return;
  }

  var ITEMS = DATA.items;
  var META = DATA.meta || {};
  var BY_ID = {};
  ITEMS.forEach(function (it) { BY_ID[it.id] = it; });

  /* one localStorage key per thing the user changes (mini-app saves key by key) */
  var KEY = {
    caught: 'conbiniDex.caught.',
    memo: 'conbiniDex.memo.',
    photo: 'conbiniDex.photo.',
    rate: 'conbiniDex.pref.rate',
    silhouette: 'conbiniDex.pref.silhouette'
  };

  var STORE_META = {
    '7-ELEVEN': { cls: 's7', short: '세븐일레븐' },
    'LAWSON': { cls: 'lawson', short: '로손' },
    'FamilyMart': { cls: 'fm', short: '패밀리마트' }
  };
  var RARITY_RANK = { UR: 3, SR: 2, R: 1 };
  var WEEK = ['일', '월', '화', '수', '목', '금', '토'];

  /* ---------- tiny DOM helpers ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function pad3(n) { return String(n).padStart(3, '0'); }
  function parseISO(iso) {
    var p = String(iso).split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  }
  function fmtDate(iso) {
    var d = parseISO(iso);
    return (d.getMonth() + 1) + '.' + d.getDate() + ' (' + WEEK[d.getDay()] + ')';
  }
  function fmtDateLong(iso) {
    var d = parseISO(iso);
    var mm = String(d.getMonth() + 1).padStart(2, '0');
    var dd = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '.' + mm + '.' + dd + ' (' + WEEK[d.getDay()] + ')';
  }
  function diffDays(iso) {
    var d = parseISO(iso);
    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((d.getTime() - today.getTime()) / 86400000);
  }
  function relDate(iso) {
    var diff = diffDays(iso);
    if (diff === 0) return { label: '오늘 발매', upcoming: true };
    if (diff === 1) return { label: '내일 발매', upcoming: true };
    if (diff > 1) return { label: 'D-' + diff, upcoming: true };
    return { label: '발매 중', upcoming: false };
  }

  /* ---------- state ---------- */
  var state = {
    caught: {},   // id -> {at}
    memos: {},    // id -> {note, rating}
    photos: {},   // id -> dataURL
    rate: typeof META.defaultRate === 'number' ? META.defaultRate : 9.4,
    silhouette: false,
    filters: { store: 'ALL', status: 'ALL', type: 'ALL', rarity: 'ALL' },
    sort: 'no'
  };

  function loadState() {
    ITEMS.forEach(function (it) {
      try {
        if (localStorage.getItem(KEY.caught + it.id)) state.caught[it.id] = { at: 0 };
      } catch (e) { /* ignore */ }
      try {
        var m = localStorage.getItem(KEY.memo + it.id);
        if (m) {
          var o = JSON.parse(m);
          if (o && typeof o === 'object') {
            state.memos[it.id] = { note: String(o.note || ''), rating: Number(o.rating) || 0 };
          }
        }
      } catch (e) { /* ignore */ }
      try {
        var p = localStorage.getItem(KEY.photo + it.id);
        if (p) state.photos[it.id] = p;
      } catch (e) { /* ignore */ }
    });
    try {
      var r = parseFloat(localStorage.getItem(KEY.rate));
      if (isFinite(r) && r > 0) state.rate = r;
      state.silhouette = localStorage.getItem(KEY.silhouette) === '1';
    } catch (e) { /* storage unavailable */ }
  }

  function saveCaught(id, on) {
    try {
      if (on) localStorage.setItem(KEY.caught + id, '1');
      else localStorage.removeItem(KEY.caught + id);
      return true;
    } catch (e) { return false; }
  }
  function saveMemoKey(id, memo) {
    try {
      if (memo) localStorage.setItem(KEY.memo + id, JSON.stringify(memo));
      else localStorage.removeItem(KEY.memo + id);
      return true;
    } catch (e) { return false; }
  }
  function savePhoto(id, dataUrl) {
    try {
      localStorage.setItem(KEY.photo + id, dataUrl);
      state.photos[id] = dataUrl;
      return true;
    } catch (e) { return false; }
  }
  function savePref(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* ignore */ }
  }

  /* ---------- money ---------- */
  function krwText(jpy) {
    var v = Math.round((jpy * state.rate) / 10) * 10;
    return v.toLocaleString('ko-KR') + '원';
  }

  /* ---------- toast ---------- */
  var toastTimer = null;
  function toast(msg) {
    var t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2300);
  }

  /* ---------- progress ---------- */
  function renderProgress() {
    var total = ITEMS.length;
    var n = 0;
    ITEMS.forEach(function (it) { if (state.caught[it.id]) n++; });
    var pct = total ? Math.round((n / total) * 100) : 0;

    $('#caughtCount').textContent = n;
    $('#caughtTotal').textContent = total;
    $('#caughtPct').textContent = pct + '%';
    $('#dexBarFill').style.width = pct + '%';
    $('#dexBar').setAttribute('aria-valuenow', String(n));
    $('#dexBar').setAttribute('aria-valuemax', String(total));

    ['7-ELEVEN', 'LAWSON', 'FamilyMart'].forEach(function (st) {
      var tot = 0, c = 0;
      ITEMS.forEach(function (it) {
        if (it.store === st) { tot++; if (state.caught[it.id]) c++; }
      });
      var el = document.querySelector('[data-store-count="' + st + '"]');
      if (el) el.textContent = c + '/' + tot;
    });

    var card = $('#dexCard');
    var complete = total > 0 && n === total;
    card.classList.toggle('complete', complete);

    var msg = $('#dexMessage');
    if (complete) msg.textContent = '전국 편의점 신상 완전 정복! 🎉';
    else if (n === 0) msg.textContent = '마음에 드는 신상을 잡아 등록해 보세요. 전체 ' + total + '종';
    else msg.textContent = n + '종을 잡았어요. ' + (total - n) + '종 남았어요!';
  }

  /* ---------- filtering / sorting ---------- */
  function filtered() {
    var f = state.filters;
    var list = ITEMS.filter(function (it) {
      if (f.store !== 'ALL' && it.store !== f.store) return false;
      if (f.type !== 'ALL' && it.type !== f.type) return false;
      if (f.rarity !== 'ALL' && it.rarity !== f.rarity) return false;
      var c = !!state.caught[it.id];
      if (f.status === 'caught' && !c) return false;
      if (f.status === 'uncaught' && c) return false;
      return true;
    });
    var sorters = {
      no: function (a, b) { return a.no - b.no; },
      'new': function (a, b) { return String(b.releaseDate).localeCompare(String(a.releaseDate)) || (a.no - b.no); },
      rarity: function (a, b) { return (RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity]) || (a.no - b.no); },
      price: function (a, b) { return (a.price - b.price) || (a.no - b.no); }
    };
    return list.sort(sorters[state.sort] || sorters.no);
  }

  /* ---------- cards ---------- */
  function cardHTML(it) {
    var c = !!state.caught[it.id];
    var hidden = state.silhouette && !c;
    var hasPhoto = !!state.photos[it.id];
    var rel = relDate(it.releaseDate);
    var dateLabel = fmtDate(it.releaseDate);
    var sm = STORE_META[it.store] || { cls: '' };

    var aria = (hidden ? '미발견 ' : '') + 'No.' + pad3(it.no) + ' ' + (hidden ? '신상' : it.nameKo) + ' 상세 보기';

    return '<article class="card' + (c ? ' caught' : '') + (hidden ? ' silhouette' : '') + '" data-id="' + esc(it.id) + '" tabindex="0" role="button" aria-label="' + esc(aria) + '">' +
      '<div class="card-top">' +
        '<span class="no-badge">No.' + pad3(it.no) + '</span>' +
        '<span class="rarity ' + esc(it.rarity) + '">' + esc(it.rarity) + '</span>' +
        '<span class="store-pill ' + esc(sm.cls) + '">' + esc(it.store) + '</span>' +
      '</div>' +
      '<div class="card-img">' +
        '<img src="' + esc(it.image) + '" alt="' + esc(hidden ? '미발견 신상' : it.nameKo) + '" loading="lazy" decoding="async">' +
        (c ? '<span class="badge-get">✓ GET</span>' : '<span class="badge-unfound">미발견</span>') +
        (hasPhoto ? '<span class="badge-photo" title="내 인증샷 있음">📷</span>' : '') +
        ((!c && rel.upcoming) ? '<span class="badge-when">' + esc(rel.label) + '</span>' : '') +
      '</div>' +
      '<div class="card-body">' +
        '<h3 class="name-ko">' + (hidden ? '???' : esc(it.nameKo)) + '</h3>' +
        '<p class="name-ja"' + (hidden ? '' : ' lang="ja"') + '>' + (hidden ? '미발견 · ' + esc(dateLabel) + ' 발매' : esc(it.nameJa)) + '</p>' +
        '<div class="price-row">' +
          (hidden
            ? '<span class="price-jpy mystery">¥???</span>'
            : '<span class="price-jpy">¥' + it.price.toLocaleString() + '</span><span class="price-krw">≈' + esc(krwText(it.price)) + '</span>') +
        '</div>' +
      '</div>' +
      '<button class="catch-btn" type="button" data-catch="' + esc(it.id) + '" aria-pressed="' + (c ? 'true' : 'false') + '">' + (c ? '✓ 잡음 · 취소' : '잡았다!') + '</button>' +
    '</article>';
  }

  function renderGrid() {
    var list = filtered();
    var grid = $('#grid');
    grid.innerHTML = list.map(cardHTML).join('');
    $('#emptyState').hidden = list.length > 0;
    var rc = $('#resultCount');
    rc.textContent = (list.length === ITEMS.length)
      ? '전체 ' + ITEMS.length + '종'
      : list.length + ' / ' + ITEMS.length + '종 표시';
    var f = state.filters;
    var anyFilter = f.store !== 'ALL' || f.status !== 'ALL' || f.type !== 'ALL' || f.rarity !== 'ALL';
    $('#clearFilters').hidden = !anyFilter;
  }

  function renderAll() {
    renderProgress();
    renderGrid();
  }

  /* ---------- controls ---------- */
  function buildChips() {
    var types = ['전체'];
    ITEMS.forEach(function (it) { if (types.indexOf(it.type) === -1) types.push(it.type); });
    var tc = $('#typeChips');
    tc.innerHTML = types.map(function (t) {
      var val = (t === '전체') ? 'ALL' : t;
      return '<button type="button" class="chip' + (val === 'ALL' ? ' on' : '') + '" data-type="' + esc(val) + '">' + esc(t) + '</button>';
    }).join('');

    var rar = ['ALL', 'UR', 'SR', 'R'];
    $('#rarityChips').innerHTML = rar.map(function (r) {
      return '<button type="button" class="chip r-' + r + (r === 'ALL' ? ' on' : '') + '" data-rarity="' + r + '">' + (r === 'ALL' ? '전체' : r) + '</button>';
    }).join('');
  }

  function syncControls() {
    $$('.store-tab').forEach(function (b) { b.classList.toggle('on', b.dataset.store === state.filters.store); });
    $$('#statusSeg button').forEach(function (b) { b.classList.toggle('on', b.dataset.status === state.filters.status); });
    $$('#typeChips .chip').forEach(function (b) { b.classList.toggle('on', b.dataset.type === state.filters.type); });
    $$('#rarityChips .chip').forEach(function (b) { b.classList.toggle('on', b.dataset.rarity === state.filters.rarity); });
    var st = $('#silhouetteToggle');
    if (st) st.checked = state.silhouette;
    var ss = $('#sortSel');
    if (ss) ss.value = state.sort;
  }

  /* ---------- catch toggle ---------- */
  function toggleCatch(id, opts) {
    opts = opts || {};
    var it = BY_ID[id];
    if (!it) return false;
    var was = !!state.caught[id];
    if (was) {
      delete state.caught[id];
    } else {
      state.caught[id] = { at: Date.now() };
    }
    var ok = saveCaught(id, !was);
    renderAll();
    if (!was) {
      var el = document.querySelector('.card[data-id="' + id + '"]');
      if (el) {
        el.classList.remove('pop');
        void el.offsetWidth;
        el.classList.add('pop');
      }
      if (!opts.silent) toast('No.' + pad3(it.no) + ' 도감에 등록!');
    } else if (!opts.silent) {
      toast('No.' + pad3(it.no) + ' 등록을 해제했어요');
    }
    if (!ok && !opts.silent) toast('저장 공간이 부족해 기록이 유지되지 않을 수 있어요');
    if (currentDetailId === id) refreshDetailState();
    return !was;
  }

  /* ============================================================
     Modals + history (Android back closes modal)
     ============================================================ */
  var modalEls = {};
  var modalStack = [];
  var closingRequested = null;
  var fallbackTimer = null;

  function openModal(name) {
    var el = modalEls[name];
    if (!el) return;
    for (var i = 0; i < modalStack.length; i++) if (modalStack[i].name === name) return;
    modalStack.push({ name: name });
    el.classList.add('open');
    el.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    var mSheet = el.querySelector('.sheet');
    if (mSheet && name !== 'scan') mSheet.scrollTop = 0;
    try {
      var st = history.state && typeof history.state === 'object' ? history.state : {};
      st.dexModal = name;
      st.dexDepth = modalStack.length;
      history.pushState(st, '');
    } catch (e) { /* history unavailable */ }
  }

  function requestCloseModal() {
    if (!modalStack.length) return;
    var top = modalStack[modalStack.length - 1];
    closingRequested = top.name;
    var backed = false;
    try { history.back(); backed = true; } catch (e) { backed = false; }
    if (!backed) {
      closingRequested = null;
      modalStack.pop();
      closeModalNow(top.name);
      return;
    }
    clearTimeout(fallbackTimer);
    fallbackTimer = setTimeout(function () {
      if (closingRequested === top.name && modalStack.length && modalStack[modalStack.length - 1] === top) {
        closingRequested = null;
        modalStack.pop();
        closeModalNow(top.name);
      }
    }, 600);
  }

  function closeModalNow(name) {
    var el = modalEls[name];
    if (el) {
      el.classList.remove('open');
      el.setAttribute('aria-hidden', 'true');
    }
    if (!modalStack.length) document.body.classList.remove('modal-open');
    if (name === 'detail') {
      if (noteTimer) { clearTimeout(noteTimer); noteTimer = null; saveMemo(); }
      currentDetailId = null;
    }
    if (name === 'scan') cleanupScan();
    if (name === 'settings') { resetArmed = false; updateResetBtn(); }
  }

  window.addEventListener('popstate', function () {
    closingRequested = null;
    clearTimeout(fallbackTimer);
    if (modalStack.length) {
      var top = modalStack.pop();
      closeModalNow(top.name);
    }
  });

  document.addEventListener('click', function (e) {
    var closer = e.target.closest && e.target.closest('[data-close]');
    if (closer) {
      var name = closer.getAttribute('data-close');
      if (modalStack.length && modalStack[modalStack.length - 1].name === name) requestCloseModal();
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modalStack.length) requestCloseModal();
  });

  /* ============================================================
     Detail modal
     ============================================================ */
  var currentDetailId = null;
  var detailView = 'official';
  var currentRating = 0;
  var noteTimer = null;

  function openDetail(id) {
    var it = BY_ID[id];
    if (!it) return;
    currentDetailId = id;
    detailView = 'official';
    fillDetail(it);
    openModal('detail');
  }

  function fillDetail(it) {
    $('#dNo').textContent = 'No.' + pad3(it.no);
    var rr = $('#dRarity');
    rr.textContent = it.rarity;
    rr.className = 'rarity ' + it.rarity;
    var sp = $('#dStore');
    sp.textContent = it.store;
    sp.className = 'store-pill ' + (STORE_META[it.store] ? STORE_META[it.store].cls : '');

    $('#dImg').src = it.image;
    $('#dImg').alt = it.nameKo;

    $('#dNameKo').textContent = it.nameKo;
    $('#dNameJa').textContent = it.nameJa;
    $('#dDesc').textContent = it.desc;
    $('#dDescJa').textContent = it.descJa || '';
    var rel = relDate(it.releaseDate);
    $('#dDate').textContent = fmtDateLong(it.releaseDate) + ' · ' + rel.label;
    $('#dPrice').textContent = '¥' + it.price.toLocaleString() + ' · ≈' + krwText(it.price);
    $('#dKcal').textContent = it.kcal ? (it.kcal + ' kcal' + (it.kcalUnit ? ' (' + it.kcalUnit + ')' : '')) : '정보 없음';
    $('#dRegion').textContent = it.region || '—';
    $('#dType').textContent = it.type;
    $('#dSpec').textContent = it.spec || '—';
    $('#dSource').href = it.sourceUrl || '#';

    var m = state.memos[it.id] || {};
    $('#dNote').value = m.note || '';
    currentRating = m.rating || 0;
    setStars(currentRating);
    $('#dNoteState').textContent = (m.note || m.rating) ? '저장됨 ✓' : '자동 저장';

    $('#dPhotoTabs').hidden = !state.photos[it.id];
    refreshDetailState();
  }

  function setStars(n) {
    $$('#dStars button').forEach(function (b) {
      b.classList.toggle('on', Number(b.dataset.v) <= n);
      b.setAttribute('aria-checked', Number(b.dataset.v) === n ? 'true' : 'false');
    });
  }

  function applyDetailView() {
    if (!currentDetailId) return;
    var it = BY_ID[currentDetailId];
    var hasPhoto = !!state.photos[it.id];
    var view = (detailView === 'mine' && hasPhoto) ? 'mine' : 'official';
    var img = $('#dImg');
    img.src = (view === 'mine') ? state.photos[it.id] : it.image;
    img.alt = (view === 'mine') ? (it.nameKo + ' 내 인증샷') : it.nameKo;
    $$('#dPhotoTabs button').forEach(function (b) {
      b.classList.toggle('on', b.dataset.view === view);
    });
    $('#dHero').classList.toggle('mine', view === 'mine');
  }

  function refreshDetailState() {
    if (!currentDetailId) return;
    var it = BY_ID[currentDetailId];
    var c = !!state.caught[it.id];
    var btn = $('#dCatchBtn');
    btn.textContent = c ? '✓ 잡음 · 등록 해제' : '잡았다! 도감에 등록';
    btn.classList.toggle('on', c);
    $('#dHeroCatch').hidden = !c;
    var hasPhoto = !!state.photos[it.id];
    $('#dPhotoTabs').hidden = !hasPhoto;
    $('#dPhotoBtn').textContent = hasPhoto ? '📷 인증샷 다시 찍기' : '📷 실물 인증샷으로 잡기';
    applyDetailView();
  }

  function saveMemo(silent) {
    if (!currentDetailId) return;
    var id = currentDetailId;
    var note = ($('#dNote').value || '').trim();
    var rating = currentRating || 0;
    var ok;
    if (note || rating) {
      state.memos[id] = { note: note, rating: rating };
      ok = saveMemoKey(id, state.memos[id]);
    } else {
      delete state.memos[id];
      ok = saveMemoKey(id, null);
    }
    if (!silent) $('#dNoteState').textContent = ok ? '저장됨 ✓' : '저장 공간이 부족해요';
  }

  /* detail events */
  $('#dCatchBtn').addEventListener('click', function () {
    if (currentDetailId) toggleCatch(currentDetailId);
  });
  $('#dPhotoTabs').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-view]');
    if (!b) return;
    detailView = b.dataset.view;
    applyDetailView();
  });
  $('#dStars').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-v]');
    if (!b) return;
    var v = Number(b.dataset.v);
    currentRating = (currentRating === v) ? 0 : v;
    setStars(currentRating);
    saveMemo();
  });
  $('#dNote').addEventListener('input', function () {
    $('#dNoteState').textContent = '저장 중…';
    clearTimeout(noteTimer);
    noteTimer = setTimeout(function () { noteTimer = null; saveMemo(); }, 350);
  });

  function onDetailPhotoInput(e) {
    var f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (f) handleDetailPhoto(f);
  }
  $('#detailPhotoInput').addEventListener('change', onDetailPhotoInput);
  $('#detailPhotoGalleryInput').addEventListener('change', onDetailPhotoInput);

  /* ============================================================
     Image compression
     ============================================================ */
  function compressImageEl(img, maxSide, quality) {
    var w0 = img.naturalWidth || img.width;
    var h0 = img.naturalHeight || img.height;
    var scale = Math.min(1, maxSide / Math.max(w0, h0));
    var w = Math.max(1, Math.round(w0 * scale));
    var h = Math.max(1, Math.round(h0 * scale));
    var cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return cv.toDataURL('image/jpeg', quality);
  }

  function compressFile(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        try { var out = compressImageEl(img, 480, 0.72); URL.revokeObjectURL(url); resolve(out); }
        catch (err) { URL.revokeObjectURL(url); reject(err); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('image load failed')); };
      img.src = url;
    });
  }

  function handleDetailPhoto(file) {
    if (!currentDetailId) return;
    var id = currentDetailId;
    var it = BY_ID[id];
    compressFile(file).then(function (dataUrl) {
      var saved = savePhoto(id, dataUrl);
      state.caught[id] = { at: Date.now() };
      saveCaught(id, true);
      detailView = 'mine';
      renderAll();
      refreshDetailState();
      var hero = $('#dHero');
      hero.classList.remove('pop');
      void hero.offsetWidth;
      hero.classList.add('pop');
      if (saved) toast('찾았다! No.' + pad3(it.no) + ' 도감 등록 · 인증샷 저장 완료');
      else toast('찾았다! No.' + pad3(it.no) + ' 도감 등록! (사진 저장 공간 부족)');
    }).catch(function () {
      toast('사진을 처리하지 못했어요. 다른 사진으로 다시 시도해 주세요.');
    });
  }

  /* ============================================================
     Scanner (Scan-to-Catch) — photo comes in through <input type=file>
     (mini-app WebViews refuse getUserMedia; file input works everywhere)
     ============================================================ */
  var scanSheet = $('#scanSheet');
  var scanPendingPhoto = null;
  var scanAnalyzeTimer = null;

  function resetScanner() {
    clearTimeout(scanAnalyzeTimer);
    scanAnalyzeTimer = null;
    scanPendingPhoto = null;

    scanSheet.classList.remove('pick-mode', 'scanning');
    $('#scanPick').hidden = true;
    $('#scanAnalyzing').hidden = true;
    $('#scanActions').hidden = false;
    var pv = $('#scanPreview');
    pv.hidden = true;
    pv.removeAttribute('src');
    $('#scanPlaceholder').hidden = false;
    $('#finderTag').hidden = true;
    $('#scanCameraInput').value = '';
    $('#scanGalleryInput').value = '';
    scanSheet.scrollTop = 0;
  }

  function cleanupScan() {
    clearTimeout(scanAnalyzeTimer);
    scanAnalyzeTimer = null;
    scanPendingPhoto = null;
    scanSheet.classList.remove('scanning');
  }

  function openScan() {
    resetScanner();
    openModal('scan');
  }

  function onPhotoObtained(compressedDataUrl) {
    scanPendingPhoto = compressedDataUrl;
    $('#scanPlaceholder').hidden = true;
    var pv = $('#scanPreview');
    pv.src = compressedDataUrl;
    pv.hidden = false;
    $('#scanActions').hidden = true;
    $('#finderTag').hidden = false;
    scanSheet.classList.add('scanning');

    var ana = $('#scanAnalyzing');
    ana.hidden = false;
    clearTimeout(scanAnalyzeTimer);
    scanAnalyzeTimer = setTimeout(function () {
      scanAnalyzeTimer = null;
      ana.hidden = true;
      enterPickStep();
    }, 850);
  }

  function enterPickStep() {
    scanSheet.classList.remove('scanning');
    scanSheet.classList.add('pick-mode');
    $('#finderTag').hidden = true;
    $('#scanPick').hidden = false;
    $('#scanSearch').value = '';
    renderPickList('');
    scanSheet.scrollTop = 0;
  }

  function restartScan() {
    resetScanner();
  }

  function renderPickList(query) {
    var q = String(query || '').trim().toLowerCase();
    var order = ITEMS.slice().sort(function (a, b) {
      var ca = !!state.caught[a.id], cb = !!state.caught[b.id];
      if (ca !== cb) return ca ? 1 : -1;
      return a.no - b.no;
    });
    var list = order.filter(function (it) {
      if (!q) return true;
      var hay = (it.nameKo + ' ' + it.nameJa + ' ' + it.store + ' No.' + pad3(it.no)).toLowerCase();
      return hay.indexOf(q) !== -1;
    });
    var box = $('#scanPickList');
    if (!list.length) {
      box.innerHTML = '<div class="pick-empty">검색 결과가 없어요. 다른 이름으로 검색해 보세요.</div>';
      return;
    }
    box.innerHTML = list.map(function (it) {
      var c = !!state.caught[it.id];
      var sm = STORE_META[it.store] || { cls: '' };
      return '<button type="button" class="pick-item" data-id="' + esc(it.id) + '">' +
        '<img src="' + esc(it.image) + '" alt="" loading="lazy">' +
        '<span class="pick-info">' +
          '<span class="pick-name">No.' + pad3(it.no) + ' ' + esc(it.nameKo) + '</span>' +
          '<span class="pick-meta"><span class="store-pill ' + esc(sm.cls) + '">' + esc(it.store) + '</span>' + it.price.toLocaleString() + '엔 · ' + esc(it.type) + '</span>' +
        '</span>' +
        '<span class="pick-status ' + (c ? 'caught' : 'uncaught') + '">' + (c ? '✓ 잡음' : '미발견') + '</span>' +
      '</button>';
    }).join('');
  }

  var celebrateTimer = null;
  function hideCelebrate() {
    $('#celebrate').hidden = true;
    clearTimeout(celebrateTimer);
  }
  function showCelebrate(it, photoDataUrl, sub) {
    $('#celImg').src = photoDataUrl || it.image;
    $('#celImg').style.objectFit = photoDataUrl ? 'cover' : 'contain';
    $('#celImg').alt = it.nameKo;
    $('#celName').textContent = 'No.' + pad3(it.no) + ' · ' + it.nameKo;
    $('#celSub').textContent = sub || '도감에 등록했어요';
    var c = $('#celebrate');
    c.hidden = false;
    var card = c.querySelector('.cel-card');
    card.style.animation = 'none';
    void card.offsetWidth;
    card.style.animation = '';
    clearTimeout(celebrateTimer);
    celebrateTimer = setTimeout(hideCelebrate, 2800);
  }

  function completeScanCatch(id) {
    var it = BY_ID[id];
    if (!it) return;
    var photo = scanPendingPhoto;
    var photoSaved = false;
    if (photo) photoSaved = savePhoto(id, photo);

    state.caught[id] = { at: Date.now() };
    saveCaught(id, true);
    renderAll();

    requestCloseModal();
    setTimeout(function () {
      var sub;
      if (photoSaved) sub = '도감에 등록! 내 인증샷도 함께 저장됐어요';
      else if (photo) sub = '도감에 등록! (사진은 저장 공간 부족으로 못 담았어요)';
      else sub = '도감에 등록했어요';
      showCelebrate(it, photoSaved ? photo : null, sub);
    }, 70);
  }

  function onScanFileInput(e) {
    var f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    compressFile(f).then(function (compressed) {
      onPhotoObtained(compressed);
    }).catch(function () {
      toast('사진을 읽지 못했어요. 다른 사진으로 시도해 주세요.');
    });
  }

  $('#scanCameraInput').addEventListener('change', onScanFileInput);
  $('#scanGalleryInput').addEventListener('change', onScanFileInput);
  $('#scanSearch').addEventListener('input', function (e) { renderPickList(e.target.value); });
  $('#scanPickList').addEventListener('click', function (e) {
    var b = e.target.closest('.pick-item');
    if (b) completeScanCatch(b.dataset.id);
  });
  $('#scanRetakeBtn').addEventListener('click', restartScan);
  $('#celebrate').addEventListener('click', hideCelebrate);

  /* ============================================================
     Settings
     ============================================================ */
  var resetArmed = false;
  var resetTimer = null;

  function updateResetBtn() {
    var b = $('#resetBtn');
    if (!b) return;
    if (resetArmed) {
      b.textContent = '정말 모두 지울까요? 한 번 더 누르기';
      b.classList.add('armed');
    } else {
      b.textContent = '내 도감 기록 모두 지우기';
      b.classList.remove('armed');
    }
  }

  function updateDetailPrice() {
    if (!currentDetailId) return;
    var it = BY_ID[currentDetailId];
    $('#dPrice').textContent = '¥' + it.price.toLocaleString() + ' · ≈' + krwText(it.price);
  }

  $('#rateInput').addEventListener('change', function (e) {
    var v = parseFloat(e.target.value);
    if (isFinite(v) && v >= 1 && v <= 100) {
      state.rate = Math.round(v * 100) / 100;
      e.target.value = state.rate;
      savePref(KEY.rate, String(state.rate));
      renderGrid();
      updateDetailPrice();
    } else {
      e.target.value = state.rate;
    }
  });

  $('#resetBtn').addEventListener('click', function () {
    if (!resetArmed) {
      resetArmed = true;
      updateResetBtn();
      clearTimeout(resetTimer);
      resetTimer = setTimeout(function () { resetArmed = false; updateResetBtn(); }, 4000);
      return;
    }
    clearTimeout(resetTimer);
    resetArmed = false;
    updateResetBtn();

    ITEMS.forEach(function (it) {
      try {
        localStorage.removeItem(KEY.caught + it.id);
        localStorage.removeItem(KEY.memo + it.id);
        localStorage.removeItem(KEY.photo + it.id);
      } catch (e) { /* ignore */ }
    });

    state.caught = {};
    state.memos = {};
    state.photos = {};
    renderAll();
    toast('도감 기록을 모두 지웠어요');
  });

  /* ============================================================
     Global events & init
     ============================================================ */
  $('#scanBtn').addEventListener('click', openScan);
  $('#infoBtn').addEventListener('click', function () {
    $('#rateInput').value = state.rate;
    openModal('settings');
  });

  var panel = $('#panel');
  panel.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.store) state.filters.store = b.dataset.store;
    else if (b.dataset.status) state.filters.status = b.dataset.status;
    else if (b.dataset.type) state.filters.type = b.dataset.type;
    else if (b.dataset.rarity) state.filters.rarity = b.dataset.rarity;
    else return;
    syncControls();
    renderGrid();
  });

  $('#silhouetteToggle').addEventListener('change', function (e) {
    state.silhouette = !!e.target.checked;
    savePref(KEY.silhouette, state.silhouette ? '1' : '0');
    renderGrid();
  });

  $('#sortSel').addEventListener('change', function (e) {
    state.sort = e.target.value;
    renderGrid();
  });

  $('#clearFilters').addEventListener('click', function () {
    state.filters = { store: 'ALL', status: 'ALL', type: 'ALL', rarity: 'ALL' };
    syncControls();
    renderGrid();
  });

  var gridEl = $('#grid');
  gridEl.addEventListener('click', function (e) {
    var catchBtn = e.target.closest('[data-catch]');
    if (catchBtn) {
      e.stopPropagation();
      toggleCatch(catchBtn.getAttribute('data-catch'));
      return;
    }
    var card = e.target.closest('.card');
    if (card) openDetail(card.getAttribute('data-id'));
  });
  gridEl.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.target.classList && e.target.classList.contains('card')) {
      e.preventDefault();
      openDetail(e.target.getAttribute('data-id'));
    }
  });

  modalEls.detail = $('#detailModal');
  modalEls.scan = $('#scanModal');
  modalEls.settings = $('#settingsModal');

  /* init */
  loadState();
  buildChips();
  syncControls();
  renderAll();
  $('#rateInput').value = state.rate;

})();
