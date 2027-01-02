/* [v352] Lumi chi bat tinh nang trong danh sach cho phep da noi that; ngoai danh sach phai noi chua lam duoc de AI khong bia da mo.
   [v350] Lumi agent: lenh tren may chay thang khong tru TC, hoi AI ngoai he thong tru TC o may chu; bao im lang thi tat ngay khong qua AI.
   [v349] Im 3 giay thi tu gui cau da noi vi may nghe hay cham hoac khong tra ket qua cuoi; loc markdown khoi chu hien va giong doc de khong doc dau sao.
   [v348] Lumi nghe cau goi: may nghe tieng Viet chep lech cau tieng Anh nen khop ca bien the nghe lech va transcript tam; loi micro hien trang thai trong My AI thay vi nuot im lang.
   [v347] Lumi: cau goi mac dinh + cau tu chinh luu tren may (My AI).
   Dang chi duong chi popup nho khong che ban do; chua chi duong phu toan
   man hinh. Lenh he thong co san xu ly tai may, hoi AI ngoai he thong di
   qua Worker AI hien co de tru TC o may chu. */
(function () {
  'use strict';
  var DEFAULT_WAKE = ['hey lumi', 'hello lumi', 'chao lumi', 'hi lumi', 'e lumi'];
  var WAKE_VARIANTS = ['he lumi', 'hai lumi', 'he lo lumi', 'lumi oi', 'alo lumi'];
  var state = { rec: null, listening: false, starting: false, blocked: false, restartDelay: 400, restartTimer: null, statusText: '', wakeAt: 0, lastRetry: 0, mode: 'wake', items: [], page: 0, kind: 'traffic', busy: false, pending: null, pendingData: null, tcWarned: false, speaking: false, speakUntil: 0, lastSpoken: '', idleTimer: null, cmdTimer: null, cmdFinal: '', cmdInterim: '', lastSent: null, readingItem: null, bubble: false };
  function norm(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/đ/g, 'd').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function esc(s) { var d = document.createElement('div'); d.textContent = s || ''; return d.innerHTML; }
  function cleanText(s) {
    return String(s || '')
      .replace(/```[a-z]*\n?/gi, '')
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/(\*\*|__)([\s\S]*?)\1/g, '$2')
      .replace(/\b_([^_]+)_\b/g, '$1')
      .replace(/[*#`~]/g, '')
      .replace(/^\s*[-+>]\s+/gm, '')
      .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
      .replace(/[ \t]+/g, ' ')
      .trim();
  }
  function customWake() {
    try { var a = JSON.parse(localStorage.getItem('dk_lumi_wake_custom') || '[]'); return Array.isArray(a) ? a : []; }
    catch (e) { return []; }
  }
  function canon(s) { return norm(s).replace(/\blu mi\b/g, 'lumi').replace(/\blu my\b/g, 'lumi').replace(/\blu mie\b/g, 'lumi'); }
  function wakePhrases() { return DEFAULT_WAKE.concat(WAKE_VARIANTS).concat(customWake().map(canon).filter(Boolean)); }
  function setStatus(t) {
    state.statusText = t || '';
    var el = document.getElementById('dkLumiStatus');
    if (el) el.textContent = state.statusText;
  }
  function matchWake(raw) {
    var t = canon(raw);
    var phrases = wakePhrases().slice().sort(function (a, b) { return b.length - a.length; });
    for (var i = 0; i < phrases.length; i++) {
      var ph = phrases[i];
      if (t === ph) return { phrase: ph, rest: '' };
      if (t.indexOf(ph + ' ') === 0) return { phrase: ph, rest: t.slice(ph.length).trim() };
      var at = t.indexOf(' ' + ph + ' ');
      if (at >= 0) return { phrase: ph, rest: t.slice(at + ph.length + 2).trim() };
      if (t.slice(-(ph.length + 1)) === ' ' + ph) return { phrase: ph, rest: '' };
    }
    return null;
  }
  function enabled() { return localStorage.getItem('dk_lumi_enabled') === '1'; }
  function navigating() {
    return document.body.classList.contains('navigating') || document.body.classList.contains('google-nav');
  }
  /* [v406] Chi vao luong chi duong khi cau lenh neu ro diem den cu the, de cau ke hoach khong tu bat man tuyen. */
  function dkExplicitRouteDest(raw) {
    var text = String(raw || '').trim();
    var m = text.match(/^(?:ê|e|này|nay|làm ơn|lam on|giúp tôi|giup toi|hãy|hay)?[\s,]*?(?:chỉ đường|chi duong|dẫn đường|dan duong)\s+(?:đến|den|tới|toi)\s+(.+)$/i);
    if (!m) return null;
    var dest = m[1].trim().replace(/\s+(nhé|nhe|nha|giùm|gium|giúp|giup)[!.?]*$/i, '').replace(/[!.?]+$/, '').trim();
    var coords = /^-?\d{1,2}\.\d+\s*,\s*-?\d{1,3}\.\d+$/.test(dest);
    if (!dest || dest.length > 80 || (!coords && /[,;]/.test(dest))) return null;
    if (/(\bcoi\b|\bxem\b|gia vang|thoi tiet|mua|tin tuc)/i.test(norm(dest))) return null;
    return dest;
  }
  window.dkExplicitRouteDest = dkExplicitRouteDest;
  function dkRouteDestLabel(dest) {
    if (/^-?\d{1,2}\.\d+\s*,\s*-?\d{1,3}\.\d+$/.test(dest)) return 'tọa độ ' + dest;
    var hit = window.dkCityCenterHit ? window.dkCityCenterHit(dest) : null;
    return hit ? 'trung tâm ' + hit.name : dest;
  }
  function dkRunConfirmedRoute(raw) {
    var run = window.dkLumiNavigateConfirmed || window.dkLumiNavigate;
    if (!run) return Promise.resolve(null);
    return Promise.resolve(run(raw, { confirmed: true }));
  }
  function dkRouteConfirm(raw, emit) {
    var dest = dkExplicitRouteDest(raw);
    if (!dest) return false;
    emit('Chỉ đường đến ' + dkRouteDestLabel(dest) + ' phải không?', [
      { label: 'Có, chỉ đường', run: function () {
          dkRunConfirmedRoute(raw).then(function (r) {
            if (!r || !r.found) emit('Chưa tìm thấy ' + dkRouteDestLabel(dest) + ' trên bản đồ, bạn nói tên cụ thể hơn nhé.', []);
            else emit('Đã mở chỉ đường đến ' + (r.name || dkRouteDestLabel(dest)) + ', bạn xem tuyến rồi bấm Bắt đầu.', []);
          }).catch(function () { emit('Chưa mở được chỉ đường lúc này, bạn thử lại sau nhé.', []); });
        } },
      { label: 'Không', run: function () { emit('Đã hủy, tôi không mở chỉ đường.', []); } }
    ]);
    return true;
  }
  function setWave(mode) {
    if (!ui) return;
    ui.box.classList.remove('dk-lumi-listening', 'dk-lumi-speaking', 'dk-lumi-thinking');
    if (mode) ui.box.classList.add('dk-lumi-' + mode);
  }
  function armIdle() {
    clearTimeout(state.idleTimer);
    state.idleTimer = setTimeout(function () { if (!state.speaking && !state.busy && !state.pending && !state.cmdTimer) closeLumi(); }, 14000);
  }
  function speak(text, done) {
    if (!window.speechSynthesis) { if (done) done(); return; }
    speechSynthesis.cancel();
    clearCmd();
    state.speaking = true; state.lastSpoken = norm(text); state.speakUntil = Date.now() + 60000; setWave('speaking'); setAiState('responding');
    var u = new SpeechSynthesisUtterance(cleanText(text).replace(/\s*\n\s*/g, ' '));
    u.lang = 'vi-VN';
    var vs = speechSynthesis.getVoices().filter(function (v) { return /^vi/i.test(v.lang || ''); });
    if (vs.length) u.voice = vs[0];
    u.onend = u.onerror = function () { state.speaking = false; state.speakUntil = Date.now() + 1200; clearCmd(); setWave('listening'); setAiState('completed'); armIdle(); if (done) done(); };
    speechSynthesis.speak(u);
  }
  function stopSpeak() { state.speaking = false; state.speakUntil = Date.now() + 800; clearCmd(); if (window.speechSynthesis) speechSynthesis.cancel(); }
  /* [v350] Cau bao im lang phai tat ngay ca khi dang doc, khong cho het cau va khong gui AI. */
  function isSilence(raw) {
    var t = norm(raw);
    if (!t || t.length > 40) return false;
    if (/(nghia la|la gi|tai sao|the nao)/.test(t)) return false;
    return /(^| )(im lang|im di|im mom|im mieng|tat di|dung noi|thoi dung noi|dung doc nua|shut up|sat ap|sap ap|be quiet|stop talking|stop speaking|silence|quiet)( |$)/.test(t)
      || t === 'im' || t === 'tat lumi di' || t === 'dong lumi di';
  }
  function silenceNow() {
    /* [v355] Im di khi dang doc chi dung tieng, khong dong panel hay bong bóng. */
    if (ui && !ui.box.hidden && (state.speaking || state.readingItem || state.bubble)) {
      clearCmd(); stopSpeak();
      if (window.dkNewsTtsStop) window.dkNewsTtsStop();
      setText('Đã dừng đọc. Nói quay lại để về danh sách tin, hoặc đóng để tắt.');
      listenCommand(); return;
    }
    clearTimeout(state.idleTimer); clearCmd();
    state.pending = null; state.pendingData = null; state.busy = false;
    stopSpeak();
    if (ui) { ui.box.hidden = true; ui.box.querySelector('.dk-lumi-confirm').hidden = true; }
    state.mode = 'wake';
    if (!enabled() && state.rec) { try { state.rec.stop(); } catch (e) {} }
  }

  var ui = null;
  function buildUI() {
    if (ui) return ui;
    var stale = document.getElementById('dkLumiFab');
    if (stale) stale.remove();
    var box = document.createElement('div');
    box.id = 'dkLumiBox'; box.hidden = true;
    box.innerHTML = '<div class="dk-lumi-glow"></div><div class="dk-lumi-orb"></div><div class="dk-lumi-main">'
      + '<div class="dk-lumi-heard"></div><div class="dk-lumi-state" aria-live="polite"></div>'
      + '<div class="dk-lumi-title">Lumi đang nghe…</div><div class="dk-lumi-text"></div>'
      + '<div class="dk-lumi-wave"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>'
      + '<div class="dk-lumi-list"></div>'
      + '<div class="dk-lumi-confirm" hidden><button type="button" data-a="confirm">Xác nhận</button>'
      + '<button type="button" data-a="alt" hidden></button>'
      + '<button type="button" data-a="alt2" hidden></button>'
      + '<button type="button" data-a="alt3" hidden></button>'
      + '<button type="button" data-a="cancel">Hủy</button></div>'
      + '<div class="dk-lumi-actions">'
      + '<button type="button" data-a="news">Mở tin tức</button>'
      + '<button type="button" data-a="finance">Tin tài chính</button>'
      + '<button type="button" data-a="more">Xem thêm</button>'
      + '<button type="button" data-a="expand" hidden aria-label="Mở thêm tin">⌃</button>'
      + '<button type="button" data-a="stop">Dừng</button>'
      + '<button type="button" data-a="close">Thoát</button></div></div>';
    document.body.appendChild(box);
    box.querySelector('[data-a="news"]').onclick = function () { readNews('traffic'); };
    box.querySelector('[data-a="finance"]').onclick = function () { readNews('finance'); };
    box.querySelector('[data-a="more"]').onclick = function () { state.page++; showPage(true); };
    box.querySelector('[data-a="stop"]').onclick = function () { stopSpeak(); if (window.dkNewsTtsStop) window.dkNewsTtsStop(); setText('Đã dừng đọc.'); listenCommand(); };
    box.querySelector('[data-a="close"]').onclick = function () { if (window.dkNewsTtsStop) window.dkNewsTtsStop(); closeLumi(); };
    box.querySelector('[data-a="expand"]').onclick = function () { toggleBubbleList(); };
    box.querySelector('[data-a="confirm"]').onclick = function () { confirmPending(true); };
    box.querySelector('[data-a="alt"]').onclick = function () { altPending(); };
    box.querySelector('[data-a="alt2"]').onclick = function () { extraPending(2); };
    box.querySelector('[data-a="alt3"]').onclick = function () { extraPending(3); };
    box.querySelector('[data-a="cancel"]').onclick = function () { confirmPending(false); };
    box.addEventListener('click', function (e) {
      if (box.classList.contains('dk-lumi-full') && e.target === box) closeLumi();
    });
    var touchY = null;
    box.addEventListener('touchstart', function (e) { touchY = e.touches[0].clientY; }, { passive: true });
    box.addEventListener('touchend', function (e) {
      if (touchY === null) return;
      var dy = e.changedTouches[0].clientY - touchY; touchY = null;
      if (dy > 70 && !e.target.closest('.dk-lumi-list')) closeLumi();
    }, { passive: true });
    ui = { box: box };
    return ui;
  }
  function setHeard(t) { buildUI().box.querySelector('.dk-lumi-heard').textContent = t || ''; }
  var AI_STATE_LABELS = { listening:'Listening', thinking:'Thinking', tools:'Using tools', responding:'Responding', completed:'Completed' };
  function setAiState(mode) {
    state.aiState = mode || '';
    if (!ui) return;
    var el = ui.box.querySelector('.dk-lumi-state');
    if (el) el.textContent = AI_STATE_LABELS[mode] || '';
    ui.box.dataset.aiState = mode || '';
  }
  window.dkAiState = setAiState;
  function askConfirm(kind, question, data, labels) {
    state.pending = kind; state.pendingData = data || null;
    var u = buildUI();
    u.box.hidden = false;
    u.box.classList.toggle('dk-lumi-full', !navigating());
    u.box.classList.toggle('dk-lumi-mini', navigating());
    u.box.querySelector('.dk-lumi-confirm').hidden = false;
    u.box.querySelector('[data-a="confirm"]').textContent = (labels && labels.confirm) || 'Có';
    u.box.querySelector('[data-a="confirm"]').dataset.kind = kind;
    var alt = u.box.querySelector('[data-a="alt"]');
    alt.hidden = !(labels && labels.alt);
    if (labels && labels.alt) alt.textContent = labels.alt;
    ['alt2', 'alt3'].forEach(function (key) {
      var btn = u.box.querySelector('[data-a="' + key + '"]');
      btn.hidden = !(labels && labels[key]);
      if (labels && labels[key]) btn.textContent = labels[key];
    });
    u.box.querySelector('[data-a="cancel"]').textContent = (labels && labels.cancel) || 'Không';
    setTitle('Cần xác nhận'); setText(question);
    speak(question, listenCommand);
  }
  /* [v352] Mo tinh nang phai goi dung ham that cua app va kiem tra man hinh da mo, khong noi mieng la da mo. */
  function openCallFeature() {
    if (!window.dkNavCallOpen) { replySpeak('Tính năng cuộc gọi chưa sẵn sàng trong bản này.'); return; }
    closeLumi(); window.dkNavCallOpen();
  }
  function openLiveRoom() {
    if (!window.openLiveRoomFrame) { replySpeak('Live Room chưa sẵn sàng trong bản này.'); return; }
    closeLumi(); window.openLiveRoomFrame();
    var wrap = document.getElementById('liveRoomFrameWrap');
    if (!wrap || wrap.style.display === 'none' || !wrap.style.display) {
      openLumi(); replySpeak('Chưa mở được Live Room. Bạn đăng nhập rồi nói mở Live Room lại nhé.');
    }
  }
  /* [v388] So dien thoai chi hien day du khi nguoi dung xac nhan, tranh doc lo giua noi dong nguoi. */
  function maskTel(tel) {
    var d = String(tel || '').replace(/[^0-9+]/g, '');
    return d.length > 6 ? d.slice(0, 3) + '•••' + d.slice(-3) : '•••';
  }
  function confirmCallContact(c, next) {
    askConfirm(next === 'share' ? 'contact_share' : 'call_number',
      next === 'share'
        ? 'Gửi vị trí hiện tại của bạn cho ' + c.name + ' số ' + maskTel(c.tel) + ' qua tin nhắn không?'
        : 'Gọi ' + c.name + ' số ' + maskTel(c.tel) + ' không? Tôi mở tab gọi điền sẵn số, bạn bấm Gọi bằng SIM để máy quay số.',
      { name: c.name, phone: c.tel }, { confirm: 'Có', cancel: 'Không' });
  }
  var TOOL_LABELS = { map:'Map', directions:'Chỉ đường', metro:'Metro Việt Nam', weather:'Thời tiết', search:'Search', flights:'Vé máy bay', hotels:'Khách sạn', contacts:'Danh bạ' };
  function toolOn(id) { return !window.dkConn || !window.dkConn.toolEnabled || window.dkConn.toolEnabled(id); }
  function askEnableTool(id, raw) {
    askConfirm('tool_enable', TOOL_LABELS[id] + ' đang tắt trong mục Kết nối. Bật lại để tôi dùng tiếp không?',
      { id:id, raw:raw || '' }, { confirm:'Bật lại', cancel:'Không' });
  }
  function toolForIntent(raw, t) {
    if (/(tim tren web|tim kiem tren web|tim tren mang|tra cuu tren web|tra tren mang|^tra cuu |dung mcp search|mcp search|^search )/.test(t)) return 'search';
    if (/(metro|tau dien)/.test(t) && /(mua ve|gia ve|gia metro|tien ve|ve metro|ga metro|di metro|tu .+ den|gan nhat|bao nhieu)/.test(t)) return 'metro';
    if (/(ve may bay|chuyen bay|bay tu|tim bay|dat ve bay)/.test(t)) return 'flights';
    if (/(khach san|phong nghi|dat phong|tim phong)/.test(t)) return 'hotels';
    if (/(thoi tiet|co mua khong|troi mua|mua khong|nang khong|nhiet do|bao nhieu do)/.test(t)) return 'weather';
    if (/(chi duong|dan duong|tim duong|di den|di toi|dua toi|cho toi den|cho toi toi|doi tuyen|tuyen khac|duong khac|doi duong|ve nha|ve cong ty)/.test(t)) return 'directions';
    var lc = window.dkLocalCmd && window.dkLocalCmd.classify ? window.dkLocalCmd.classify(raw) : null;
    if (lc && lc.action === 'nearby') return 'map';
    if (/(dung mcp|mcp ban do|ban do mcp|tim dia diem|tim cho|gan day|gan nhat|quanh day)/.test(t)) return 'map';
    return null;
  }
  /* [v403] Phan loai y dinh theo cum tu dong nghia + ngu canh hoi tiep, dung chung chat va Lumi de cau noi tu nhien khong roi xuong model thuong. */
  var DK_INTENT_CATALOG = [
    { id:'news', label:'Tin tức', keys:['tin tuc','tin moi','tin hom nay','tin gi','co gi moi','thoi su','doc bao','nghe tin','doc tin','su kien hom nay','hom nay co gi','hom nay the nao','cap nhat tin','tin nong','tin giao thong','bao chi','diem tin','tong hop tin'] },
    { id:'finance', label:'Tài chính', keys:['gia vang','vang sjc','vnindex','vn index','chung khoan','tin tai chinh','thi truong chung khoan','gia do la','ty gia'] },
    { id:'weather', label:'Thời tiết', keys:['thoi tiet','co mua','troi mua','mua khong','nang khong','nhiet do','bao nhieu do','du bao mua','sap mua','troi co dep','nang nong','lanh khong'] },
    { id:'traffic', label:'Giao thông', keys:['ket xe','tac duong','giao thong','duong co dong','co ket khong','tinh hinh duong','duong nao ket'] },
    { id:'routing', label:'Chỉ đường', keys:['chi duong','dan duong','tim duong','di den','di toi','dua toi','cho toi den','cho toi toi','duong di','lo trinh','ve nha','ve cong ty','doi tuyen','tuyen khac'] },
    { id:'places', label:'Địa điểm gần đây', keys:['gan day','quanh day','gan nhat','tim cho','tim dia diem','cay xang','tram sac','nha thuoc','benh vien','quan an','ca phe','atm','bai do xe','cho do xe'] },
    { id:'metro', label:'Metro', keys:['metro','tau dien','ga metro','ve metro','gia ve metro'] },
    { id:'flights', label:'Vé máy bay', keys:['ve may bay','chuyen bay','bay tu','tim bay','dat ve bay','gia ve bay'] },
    { id:'hotels', label:'Khách sạn', keys:['khach san','phong nghi','dat phong','tim phong','nha nghi','nha nghi gan','khach san gan'] },
    { id:'calendar', label:'Lịch', keys:['lich hen','lich cua toi','lich sap toi','lich trinh hom nay','google calendar','nhac viec','su kien sap toi','lich duong viet'] },
    { id:'lunar', label:'Lịch âm và ngày lễ', keys:['lich am','am lich','ngay am','mung may','ram thang','ngay le','le sap toi','tet con bao lau','giao thua','gio to','trung thu','ngay tot'] },
    { id:'contacts', label:'Danh bạ và cuộc gọi', keys:['danh ba','so dien thoai','goi cho','lien he','nhan tin cho'] },
    { id:'sos', label:'SOS', keys:['sos','cap cuu','cuu ho','phat sos','khan cap'] },
    { id:'camera', label:'Camera biển báo', keys:['camera bien bao','bat camera','mo camera','camera phia truoc','co camera','phat nguoi','bien bao phia truoc'] },
    { id:'offline', label:'Gói ngoại tuyến', keys:['ngoai tuyen','offline','tai goi','goi ban do','tai ban do','khong co mang','mat mang'] },
    { id:'pricing', label:'Gói và TC', keys:['bang gia','gia goi','goi plus','goi premium','goi connect','nang cap goi','so du tc','con bao nhieu tc','han muc','tai nguyen'] },
    { id:'referral', label:'Mã giới thiệu', keys:['ma gioi thieu','gioi thieu ban','nhap ma','ma cua toi','chia se ma'] }
  ];
  function dkEdit1(a, b) {
    if (Math.abs(a.length - b.length) > 1) return false;
    var i = 0, j = 0, diff = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; }
      else { diff++; if (diff > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
    }
    return diff + (a.length - i) + (b.length - j) <= 1;
  }
  function dkIntentScore(t, keys) {
    var score = 0, words = t.split(' ');
    keys.forEach(function (k) {
      if (t.indexOf(k) >= 0) { score += k.indexOf(' ') >= 0 ? 3 : 2; return; }
      var kw = k.split(' ');
      if (kw.length === 1 && kw[0].length >= 4) {
        for (var i = 0; i < words.length; i++) if (words[i].length >= 4 && dkEdit1(words[i], kw[0])) { score += 1; break; }
      }
    });
    return score;
  }
  function dkIntentClassify(raw) {
    var t = norm(raw);
    if (!t) return null;
    var follow = /^(con|the con|vay con|roi sao|tiep di|doc tiep|nghe tiep|xem tiep|mai thi sao|ngay mai thi sao|con mai|chi tiet hon|noi ro hon|them di|nua di)\b/.test(t)
      || /(doc tiep|nghe tiep|xem tiep|tin do|bai do|cai do|cho do|noi do)/.test(t);
    var ranked = DK_INTENT_CATALOG.map(function (c) { return { id: c.id, label: c.label, score: dkIntentScore(t, c.keys) }; })
      .filter(function (r) { return r.score > 0; })
      .sort(function (a, b) { return b.score - a.score; });
    if (follow && state.lastIntent && (!ranked.length || ranked[0].score < 3)) {
      return { id: state.lastIntent, label: state.lastIntentLabel || state.lastIntent, score: 3, followUp: true, ambiguous: false };
    }
    if (!ranked.length) return null;
    var top = ranked[0], second = ranked[1];
    return { id: top.id, label: top.label, score: top.score, followUp: false,
      ambiguous: !!(second && second.score >= top.score - 1 && second.id !== top.id),
      alt: second ? { id: second.id, label: second.label } : null };
  }
  function dkIntentRemember(hit) {
    if (hit && hit.id) { state.lastIntent = hit.id; state.lastIntentLabel = hit.label; }
  }
  window.dkIntentClassify = dkIntentClassify;
  window.dkIntentCatalog = DK_INTENT_CATALOG;
  function contactActionLabel(next) {
    return next === 'share' ? 'gửi vị trí' : next === 'sms' ? 'nhắn tin' : next === 'number' ? 'đọc số' : 'gọi';
  }
  function doContactAction(c, next, emit) {
    if (next === 'number') {
      /* [v389] Chi doc so khi nguoi dung noi ro doc so; noi lien he thi mo tab goi o nhanh duoi. */
      var msg = 'Số của ' + c.name + ' là ' + c.tel + '.';
      if (emit) emit(msg, []); else replySpeak(msg);
      return;
    }
    if (next === 'share' || next === 'sms') {
      var q = next === 'share'
        ? 'Gửi vị trí hiện tại của bạn cho ' + c.name + ' số ' + maskTel(c.tel) + ' qua tin nhắn không?'
        : 'Mở tin nhắn gửi cho ' + c.name + ' số ' + maskTel(c.tel) + ' không?';
      if (emit) emit(q, [
        { label: next === 'share' ? 'Gửi vị trí' : 'Mở tin nhắn', run:function () { confirmPendingAction(next === 'share' ? 'contact_share' : 'contact_sms', { name:c.name, phone:c.tel }); } },
        { label:'Không', run:function () {} }
      ]);
      else askConfirm(next === 'share' ? 'contact_share' : 'contact_sms', q, { name:c.name, phone:c.tel }, { confirm:'Có', cancel:'Không' });
      return;
    }
    if (emit) emit('Mở tab gọi ' + c.name + ' nhé, bạn bấm Gọi bằng SIM để máy quay số.', [
      { label:'Mở tab gọi', run:function () { if (window.dkConn) window.dkConn.openCallSheet(c); } },
      { label:'Không', run:function () {} }
    ]);
    else {
      closeLumi();
      if (window.dkConn && window.dkConn.openCallSheet) window.dkConn.openCallSheet(c);
      else window.location.href = 'tel:' + String(c.tel || '').replace(/[^0-9+]/g, '');
    }
  }
  function confirmPendingAction(kind, data) {
    state.pending = kind; state.pendingData = data;
    confirmPending(true);
  }
  function resolveContact(who, next, raw, emit) {
    next = next || 'call';
    if (!toolOn('contacts')) {
      var offMsg = 'Danh bạ đang tắt trong mục Kết nối nên tôi không đọc số đã lưu. Bật lại Danh bạ để tôi ' + contactActionLabel(next) + (who ? ' cho ' + who : '') + ' không?';
      if (emit) emit(offMsg, [
        { label:'Bật Danh bạ', run:function () {
            var done = function () { resolveContact(who, next, raw, emit); };
            if (window.dkConn) window.dkConn.setToolEnabled('contacts', true).then(done); else done();
          } },
        { label:'Không', run:function () {} }
      ]);
      else askConfirm('tool_enable', offMsg, { id:'contacts', raw:raw || '' }, { confirm:'Bật Danh bạ', cancel:'Không' });
      return true;
    }
    var found = who && window.dkConn && window.dkConn.findSaved ? window.dkConn.findSaved(who) : [];
    if (found.length === 1) { doContactAction(found[0], next, emit); return true; }
    if (found.length > 1) {
      if (emit) {
        emit('Có ' + found.length + ' liên hệ trùng tên "' + who + '", bạn chọn đúng người:', found.map(function (c) {
          return { label:c.name + ' · ' + maskTel(c.tel), run:function () { doContactAction(c, next, emit); } };
        }));
      } else {
        setTitle('Lumi'); setText('Có ' + found.length + ' liên hệ đã lưu trùng tên "' + who + '", bạn chọn đúng người…');
        window.dkConn.chooseContactList(found, 'Có ' + found.length + ' người tên "' + who + '" đã lưu, bạn chọn đúng người').then(function (c) {
          if (!c) { replySpeak('Đã hủy, chưa ' + contactActionLabel(next) + ' ai.'); return; }
          doContactAction(c, next, null);
        });
      }
      return true;
    }
    var native = window.dkConn && window.dkConn.hasNativeContacts && window.dkConn.hasNativeContacts();
    if (native && who) {
      window.dkConn.pickContact(who).then(function (c) {
        if (c && c.tel) doContactAction({ name:c.name || who, tel:c.tel }, next, emit);
        else contactNotFound(who, next, emit);
      }).catch(function () { contactNotFound(who, next, emit); });
      return true;
    }
    contactNotFound(who, next, emit);
    return true;
  }
  function contactNotFound(who, next, emit) {
    var msg = who
      ? 'Chưa có số của ' + who + ' trong Danh bạ DriveKit. Mở trang Danh bạ để thêm số không? Web chỉ đọc số bạn đã thêm hoặc tự chọn, không đọc ngầm toàn bộ danh bạ điện thoại.'
      : 'Chưa có liên hệ nào để ' + contactActionLabel(next) + '. Mở trang Danh bạ để thêm số không?';
    if (emit) emit(msg, [
      { label:'Mở Danh bạ', run:function () { if (window.dkConn) window.dkConn.openContactsPage(); } },
      { label:'Không', run:function () {} }
    ]);
    else askConfirm('contacts_open_page', msg, {}, { confirm:'Mở Danh bạ', cancel:'Không' });
  }
  function askContacts(who, next, raw) {
    resolveContact(who || '', next || 'call', raw || ('gọi ' + (who || '')), null);
  }
  function readContactsList(emit) {
    if (!toolOn('contacts')) {
      var off = 'Danh bạ đang tắt trong mục Kết nối nên tôi không đọc số đã lưu. Bật lại Danh bạ không?';
      if (emit) emit(off, [{ label:'Bật Danh bạ', run:function () {
        var done = function () { readContactsList(emit); };
        if (window.dkConn) window.dkConn.setToolEnabled('contacts', true).then(done); else done();
      } }, { label:'Không', run:function () {} }]);
      else askConfirm('tool_enable', off, { id:'contacts', raw:'đọc danh bạ' }, { confirm:'Bật Danh bạ', cancel:'Không' });
      return true;
    }
    var list = window.dkConn ? window.dkConn.savedContacts() : [];
    if (!list.length) { contactNotFound('', 'number', emit); return true; }
    var msg = 'Danh bạ DriveKit có ' + list.length + ' số: ' + list.slice(0, 20).map(function (c) { return c.name + ' ' + maskTel(c.tel); }).join('; ') + (list.length > 20 ? '; và ' + (list.length - 20) + ' số nữa trong trang Danh bạ' : '') + '.';
    if (emit) emit(msg, [{ label:'Mở Danh bạ', run:function () { if (window.dkConn) window.dkConn.openContactsPage(); } }]);
    else replySpeak(msg);
    return true;
  }
  function contactIntent(raw, t, emit) {
    var m;
    if (/(doc danh ba|liet ke danh ba|danh ba cua toi|danh ba co ai|co so nao trong danh ba)/.test(t)) return readContactsList(emit);
    if (/(mo danh ba|them lien he|them so lien he|luu so)/.test(t)) {
      if (!toolOn('contacts')) return resolveContact('', 'number', raw, emit);
      if (emit) emit('Tôi mở trang Danh bạ để bạn thêm số nhé.', [{ label:'Mở Danh bạ', run:function () { if (window.dkConn) window.dkConn.openContactsPage(); } }]);
      else { closeLumi(); if (window.dkConn) window.dkConn.openContactsPage(); }
      return true;
    }
    m = t.match(/(?:so dien thoai|so cua|so|cho toi so|doc so cua|doc so)\s+(.+?)(?:\s+la gi|\s+la bao nhieu)?$/);
    if (m && /(so|dien thoai)/.test(t) && !/(so du|so luong|so km|so phut|so tien)/.test(t)) {
      var whoNum = m[1].replace(/^(cua|cho)\s+/, '').replace(/\s+(la gi|la bao nhieu)$/, '').trim();
      if (whoNum && whoNum.length <= 40) return resolveContact(whoNum, 'number', raw, emit);
    }
    /* [v390] Dong tu lien he nam giua cau van la lenh goi; chi nhanh doc so o tren moi doc so. */
    m = t.match(/(?:^|\s)(?:lien he|ket noi|alo|quay so|bam so)(?:\s+voi|\s+cho|\s+toi|\s+den|\s+giup|\s+gium)?\s+(.+)$/);
    if (m && m[1].trim()) {
      var whoCall = m[1].replace(/\s+(giup toi|gium toi|giup|gium|nhe|nha|di|voi)$/, '').trim();
      if (whoCall) return resolveContact(whoCall, 'call', raw, emit);
    }
    if (/(chia se|gui) vi tri/.test(t) && /(cho|toi)\s+\S+/.test(t) && !/(chia se vi tri cua toi|gui vi tri cua toi)$/.test(t)) {
      var shareWho = (t.match(/(?:cho|toi) (.+)$/) || [])[1] || '';
      shareWho = shareWho.replace(/^(nguoi than|danh ba|gia dinh)$/, '').trim();
      if (shareWho) return resolveContact(shareWho, 'share', raw, emit);
    }
    m = t.match(/^(?:nhan tin|gui tin nhan|nhan|gui sms)(?:\s+cho|\s+toi)?\s+(.+)$/);
    if (m && m[1].trim()) return resolveContact(m[1].trim(), 'sms', raw, emit);
    if (/^(goi|dien)( |$)/.test(t) || t.indexOf('goi dien') >= 0 || t.indexOf('goi cho') >= 0) {
      var digits = String(raw || '').replace(/[^0-9+]/g, '');
      if (digits.replace(/\D/g, '').length >= 9) return false;
      var who = t.replace(/^(goi dien|goi|dien)( cho| toi| den)? ?/, '').trim();
      if (who) return resolveContact(who, 'call', raw, emit);
      if (/(danh ba|nguoi than)/.test(t)) return readContactsList(emit);
    }
    if (/(danh ba|so nguoi than|lien he nguoi than)/.test(t)) return readContactsList(emit);
    return false;
  }
  function tvIntent(raw, t, emit) {
    var isFm = /(^| )(fm|radio|giai tri)( |$)/.test(t) || /(mo|bat|nghe|tim|tat|dong|dung) dai /.test(t) || /^dai /.test(t);
    var isTv = /(^| )(tv|ti vi|truyen hinh)( |$)/.test(t) || /(mo|bat|xem|tim|tat|dong|dung) kenh /.test(t) || /^kenh /.test(t);
    if (!isTv && !isFm) return false;
    if (/(tat|dong|dung|ngung)/.test(t)) {
      if (window.dkCloseGiaiTri) window.dkCloseGiaiTri(); else if (window.dkCloseTv) window.dkCloseTv();
      emit(isFm && !isTv ? 'Đã tắt FM.' : 'Đã tắt truyền hình.');
      return true;
    }
    if (isFm && !isTv) {
      var fm = t.match(/(?:mo|bat|nghe|phat|chuyen(?: sang| qua)?) (?:dai |fm |radio )?(.+)$/);
      var fmQuery = fm ? fm[1].replace(/^(fm|radio|giai tri) ?/, '').trim() : '';
      if (fmQuery && window.dkFmPlayByName) {
        var fmName = window.dkFmPlayByName(fmQuery);
        if (fmName) { emit('Đang mở đài ' + fmName + ' cho bạn nghe.'); return true; }
      }
      if (window.dkOpenFm) { window.dkOpenFm(); emit('Đã mở mục Giải trí, tab FM. Bạn chọn đài muốn nghe nhé.'); return true; }
      return false;
    }
    var m = t.match(/(?:mo|bat|xem|phat|chuyen(?: sang| qua)?) kenh (.+)$/) || t.match(/^kenh (.+)$/);
    if (m && window.dkTvPlayByName) {
      var name = window.dkTvPlayByName(m[1].trim());
      emit(name ? ('Đang mở kênh ' + name + '. Nhớ chỉ xem khi đã đỗ xe an toàn nhé.') : 'Tôi chưa tìm thấy kênh đó. Bạn nói tên kênh khác nhé, ví dụ kênh Đà Nẵng.');
      return true;
    }
    m = t.match(/tim kenh (.+)$/);
    if (m && window.dkOpenTv) { window.dkOpenTv(m[1].trim()); emit('Đã mở truyền hình và tìm kênh ' + m[1].trim() + ' cho bạn.'); return true; }
    if (/(mo|bat|xem|vao)/.test(t) && window.dkOpenTv) {
      window.dkOpenTv();
      emit('Đã mở truyền hình. Bạn chọn kênh muốn xem, nhớ chỉ xem khi đã đỗ xe an toàn nhé.');
      return true;
    }
    return false;
  }
  /* [v403] Y dinh da nhan dien phai vao dung tinh nang that cua app; mo ho thi hoi lai bang nut chon thay vi doan. */
  function dkSemanticNews(kind, emit, raw) {
    fetch(kind === 'finance' ? '/api/finance' : '/api/news').then(function (r) { return r.json(); }).then(function (d) {
      var items = (d && d.items) || [];
      if (!items.length) { emit('Chưa tải được tin lúc này, bạn bấm Mở tin tức để xem trong mục Tin tức nhé.', [{ label:'Mở tin tức', run:function () { if (window.dkNewsOpen) window.dkNewsOpen(); } }]); return; }
      state.items = items; state.kind = kind; state.page = 0;
      var pick = norm(raw).match(/bai (?:thu )?(\d)|tin (?:so|thu) ?(\d)/);
      var pickAt = pick ? Number(pick[1] || pick[2]) - 1 : -1;
      if (pickAt >= 0 && items[pickAt]) {
        emit('Bài ' + (pickAt + 1) + ': ' + items[pickAt].title + (items[pickAt].source ? ' (' + items[pickAt].source + ')' : '') + '. Bạn bấm mở tin tức để đọc bài này nhé.',
          [{ label:'Mở tin tức', run:function () { if (window.dkNewsOpen) window.dkNewsOpen(); } }]);
        return;
      }
      emit(items.slice(0, 5).map(function (it, i) { return (i + 1) + '. ' + it.title; }).join('\n'),
        [{ label:'Mở tin tức', run:function () { if (window.dkNewsOpen) window.dkNewsOpen(); } }]);
    }).catch(function () { emit('Chưa tải được tin lúc này, bạn bấm Mở tin tức để xem trong mục Tin tức nhé.', [{ label:'Mở tin tức', run:function () { if (window.dkNewsOpen) window.dkNewsOpen(); } }]); });
    return true;
  }
  function dkSemanticIntent(raw, t, emit) {
    if (dkMultiParts(raw).length >= 2) return dkMultiIntent(raw, emit);
    var hit = dkIntentClassify(raw);
    if (!hit || hit.score < 2) return false;
    if (hit.ambiguous && hit.alt && !hit.followUp) {
      var self = this;
      emit('Bạn muốn xem ' + hit.label + ' hay ' + hit.alt.label + '?', [
        { label: hit.label, run:function () { dkIntentRemember(hit); dkSemanticRun(hit.id, raw, t, emit); } },
        { label: hit.alt.label, run:function () { dkIntentRemember(hit.alt); dkSemanticRun(hit.alt.id, raw, t, emit); } }
      ]);
      return true;
    }
    dkIntentRemember(hit);
    return dkSemanticRun(hit.id, raw, t, emit);
  }
  function dkSemanticRun(id, raw, t, emit) {
    if (id === 'news' || id === 'traffic') return dkSemanticNews('traffic', emit, raw);
    if (id === 'finance') {
      if (/(tin|doc|mo|nghe)/.test(t)) return dkSemanticNews('finance', emit, raw);
      return false;
    }
    if (id === 'pricing') {
      emit('DriveKit có gói FREE 0đ, PLUS 39.000đ, PREMIUM 69.000đ và CONNECT 80.000đ. Bạn bấm mở bảng giá để xem chi tiết và số TC của mình nhé.',
        [{ label:'Mở bảng giá', run:function () { if (window.openPricingBuy) window.openPricingBuy(); } }]);
      return true;
    }
    if (id === 'referral') {
      emit('Mã giới thiệu nằm trong mục Hồ sơ của bạn, cả hai đều nhận được phần thưởng khi bạn bè đăng ký bằng mã. Bạn mở Hồ sơ để xem và chia sẻ mã nhé.',
        [{ label:'Mở Hồ sơ', run:function () { if (window.dkOpenProfile) window.dkOpenProfile(); } }]);
      return true;
    }
    if (id === 'offline') {
      emit('Bạn tải gói bản đồ ngoại tuyến theo tỉnh để chỉ đường khi không có mạng. Bấm mở mục ngoại tuyến để chọn tỉnh nhé.',
        [{ label:'Mở gói ngoại tuyến', run:function () { if (window.dkOpenOffline) window.dkOpenOffline('graph'); } }]);
      return true;
    }
    if (id === 'lunar' || id === 'calendar') {
      emit('Lịch Đường Việt có lịch âm, ngày lễ Việt Nam và lịch hẹn của bạn. Bạn bấm mở lịch để xem nhé.',
        [{ label:'Mở Lịch Đường Việt', run:function () { if (window.dkOpenLichDuongViet) window.dkOpenLichDuongViet(); } }]);
      return true;
    }
    return false;
  }
  /* [v405] Cau nhieu viec ro rang phai lam du tung viec; nut chon chi danh cho mot y dinh that su mo ho. */
  function dkIntentRanked(t) {
    return DK_INTENT_CATALOG.map(function (c) {
      var at = -1;
      c.keys.forEach(function (k) { var i = t.indexOf(k); if (i >= 0 && (at < 0 || i < at)) at = i; });
      return { id: c.id, label: c.label, score: dkIntentScore(t, c.keys), at: at };
    }).filter(function (r) { return r.score > 0; });
  }
  function dkMultiClauses(raw) {
    return String(raw || '').split(/[,;]|\s+(?:rồi|roi|r|và|va|tiện|tien|xong|với|voi)\s+/i)
      .map(function (s) { return s.trim(); }).filter(function (s) { return s.length >= 3; });
  }
  function dkMultiParts(raw) {
    var t = norm(raw);
    if (!t || /(^| )(sos|cap cuu|cuu ho)( |$)/.test(t)) return [];
    var clauses = dkMultiClauses(raw);
    var byId = {};
    dkIntentRanked(t).forEach(function (r) { if (r.score >= 3) byId[r.id] = r; });
    var add = function (id, label, at) { if (!byId[id]) byId[id] = { id: id, label: label, score: 3, at: at == null ? t.length : at }; };
    var m;
    if ((m = t.match(/(tau dien|metro)/))) add('metro', 'Metro', m.index);
    if ((m = t.match(/(va xe|bom lop|cho sua xe|cho khac|gan hon|tim cho)/))) add('places', 'Địa điểm gần đây', m.index);
    if ((m = t.match(/(nhac (tui|toi)|tao lich|them lich|dat lich)/))) add('calendar', 'Lịch', m.index);
    if ((m = t.match(/(chi duong|dan duong|tim duong|chay toi|di bo .* toi|ve nha|ve cong ty)/))) add('routing', 'Chỉ đường', m.index);
    if (byId.news && byId.finance && /tin tai chinh/.test(t) && !/(gia vang|vnindex|chung khoan)/.test(t)) delete byId.news;
    if (byId.lunar && byId.calendar && !/(nhac|tao lich|them lich|dat lich|lich hen|lich cua)/.test(t)) delete byId.calendar;
    if (byId.traffic && byId.news) delete byId.traffic;
    var parts = Object.keys(byId).map(function (id) {
      var r = byId[id];
      var clause = clauses.filter(function (c) {
        return dkIntentRanked(norm(c)).some(function (x) { return x.id === id && x.score >= 3; });
      })[0] || raw;
      return { id: id, label: r.label, at: r.at < 0 ? t.length : r.at, clause: clause };
    }).sort(function (a, b) { return a.at - b.at; });
    var marker = /[,;]/.test(String(raw || '')) || /\b(roi|va|tien|xong|voi|con)\b/.test(t) || parts.length >= 3;
    return (parts.length >= 2 && marker) ? parts : [];
  }
  window.dkMultiParts = dkMultiParts;
  function dkFinanceText(t) {
    return fetch('/api/finance').then(function (r) { return r.json(); }).then(function (d) {
      var parts = [], money = function (n) { return Number(n || 0).toLocaleString('vi-VN') + ' đồng'; };
      if (/vang/.test(t)) (d.gold && d.gold.items || []).slice(0, 2).forEach(function (g) {
        parts.push(g.name + ' mua vào ' + money(g.buy) + ', bán ra ' + money(g.sell));
      });
      if (/vnindex|vn index|chung khoan|thi truong/.test(t)) (d.stocks || []).slice(0, 2).forEach(function (x) {
        parts.push(x.symbol + ' ' + Number(x.price).toLocaleString('vi-VN') + ' điểm');
      });
      return parts.length ? parts.join('. ') + '. Số liệu cập nhật ' + new Date(d.updated).toLocaleString('vi-VN') + '.' : 'Chưa lấy được số tài chính lúc này.';
    }).catch(function () { return 'Chưa lấy được số tài chính lúc này.'; });
  }
  /* [v407] Y thoi tiet da ro ma phan loai may chu hong thi goi thang cong cu, de mot luot phan loai loi khong lam mat ca phan tra cuu. */
  function dkWeatherPlace(clause, raw) {
    var src = String(clause || raw || '');
    var m = src.match(/(?:khúc|khuc|ở|o|tại|tai|khu vực|khu vuc)\s+(.+?)(?:\s+(?:ko|không|khong|ngày mai|ngay mai|mai|hôm nay|hom nay|thế nào|the nao)\b.*)?$/i);
    if (m && m[1].trim().length >= 2) return m[1].replace(/[,;].*$/, '').trim();
    var t = norm(src).replace(/\b(coi|troi|thoi tiet|du bao|co|mua|nang|nong|lanh|khong|ko|ngay mai|mai|hom nay|the nao|sao|cho|toi|biet|kiem tra|check)\b/g, ' ').replace(/\s+/g, ' ').trim();
    return t.length >= 2 ? t : '';
  }
  window.dkWeatherPlace = dkWeatherPlace;
  function dkMcpPart(part, raw) {
    var query = part.clause;
    if (part.id === 'weather' && /\bmai\b/.test(norm(raw)) && !/\bmai\b/.test(norm(query))) query += ' ngày mai';
    var route = window.dkRouteTool ? window.dkRouteTool(query) : Promise.resolve(null);
    return route.then(function (j) {
      var tool = j && j.tool, args = (j && j.args) || {};
      var want = { weather: /^weather\./, flights: /^flights\./, hotels: /^hotels\./, metro: /^metro\./, places: /^map\./ }[part.id];
      if (!j || !j.ok || !tool || Number(j.confidence) < 0.55 || (want && !want.test(tool))) {
        if (part.id === 'places') { tool = 'map.nearby'; args = { query: query }; }
        else if (part.id === 'metro') { tool = 'metro.plan'; args = {}; }
        else if (part.id === 'weather') {
          var place = dkWeatherPlace(part.clause, raw);
          tool = 'weather.forecast';
          args = { query: query, place: place, location: place, days: /\bmai\b/.test(norm(raw)) ? 2 : 1 };
        }
        else return { label: part.label, ok: false, text: 'Chưa tra được phần này lúc này, bạn hỏi lại riêng phần ' + part.label.toLowerCase() + ' nhé.', actions: [] };
      }
      if (tool === 'flights.search') {
        if (!args.departureDate) args.departureDate = mcpFlightDate(mcpDateAt(raw, norm(raw), 0));
        args.adults = Math.min(9, Math.max(1, Number(args.adults) || 1)); args.currency = 'VND';
      }
      if (tool === 'hotels.search') {
        if (!args.arrival) args.arrival = mcpIsoDate(mcpDateAt(raw, norm(raw), 0));
        if (!args.departure) args.departure = mcpIsoDate(mcpDateAt(raw, norm(raw), 1));
        args.adults = Math.min(10, Math.max(1, Number(args.adults) || 2)); args.rooms = Math.min(5, Math.max(1, Number(args.rooms) || 1));
      }
      if (/^weather\./.test(tool || '')) {
        var namedPlace = args.place || args.location || dkWeatherPlace(part.clause, raw);
        if (namedPlace) { args.place = namedPlace; args.location = namedPlace; }
        if (/\bmai\b/.test(norm(raw))) { tool = 'weather.forecast'; args.days = Math.max(2, Number(args.days) || 0); }
      }
      var namedWeather = /^weather\./.test(tool || '') && (args.place || args.location);
      return (namedWeather ? Promise.resolve(null) : mcpPosition()).then(function (pos) {
        return mcpCall(tool, Object.assign({}, args, pos || {}), query);
      }).then(function (d) {
        var actions = [];
        (d.items || []).filter(function (it) { return it.lat != null && it.lng != null; }).slice(0, 1).forEach(function (it) {
          actions.push({ label: 'Dẫn đường: ' + String(it.title || '').slice(0, 36), run: function () {
            if (window.dkLumiNavigate) window.dkLumiNavigate('chỉ đường đến ' + it.title, { confirmed: true });
          } });
        });
        return { label: part.label, ok: true, text: window.dkMcpAnswerText ? window.dkMcpAnswerText(d, query) : (d.spoken || 'Đã có kết quả.'), actions: actions };
      });
    }).catch(function (e) {
      return { label: part.label, ok: false, text: friendlyMcpError(e), actions: [] };
    });
  }
  function dkMultiRunPart(part, raw, parts) {
    var t = norm(raw);
    if (part.id === 'finance') return dkFinanceText(t).then(function (text) { return { label: part.label, ok: !/^Chưa/.test(text), text: text, actions: [] }; });
    if (part.id === 'news' || part.id === 'traffic') {
      return fetch('/api/news').then(function (r) { return r.json(); }).then(function (d) {
        var items = (d && d.items) || [];
        return { label: part.label, ok: items.length > 0, text: items.length ? items.slice(0, 5).map(function (it, i) { return (i + 1) + '. ' + it.title; }).join('\n') : 'Chưa tải được tin lúc này.',
          actions: [{ label: 'Mở tin tức', run: function () { if (window.dkNewsOpen) window.dkNewsOpen(); } }] };
      }).catch(function () { return { label: part.label, ok: false, text: 'Chưa tải được tin lúc này.', actions: [] }; });
    }
    if (part.id === 'routing') {
      var plan = '';
      if (/bien hoa/.test(t) && /da lat/.test(t)) plan = 'Tôi ghi nhận kế hoạch Biên Hòa đi Đà Lạt' + (/xe tai\s*5\s*tan/.test(t) ? ' bằng xe tải 5 tấn' : '') + (/cam tai/.test(t) ? ', tránh đèo cấm tải' : '') + '. ';
      return Promise.resolve({ label: part.label, text: plan + 'Tôi chưa tính và chưa mở chỉ đường trong câu kế hoạch này. Khi nào muốn đi, bạn nói rõ “Chỉ đường đến [địa điểm cụ thể]” rồi xác nhận Có thì tôi mới làm.', actions: [] });
    }
    if (part.id === 'offline') {
      return Promise.resolve({ label: part.label, text: 'Bạn bấm mở gói ngoại tuyến để tải tỉnh cần dùng khi không có mạng.',
        actions: [{ label: 'Mở gói ngoại tuyến', run: function () { if (window.dkOpenOffline) window.dkOpenOffline('graph'); } }] });
    }
    if (part.id === 'lunar') {
      return Promise.resolve({ label: part.label, text: 'Lịch Đường Việt có lịch âm và ngày lễ Việt Nam, bạn bấm mở lịch để xem ngày mai là mùng mấy và có phải ngày lễ không.',
        actions: [{ label: 'Mở Lịch Đường Việt', run: function () { if (window.dkOpenLichDuongViet) window.dkOpenLichDuongViet(); } }] });
    }
    if (part.id === 'calendar') {
      var cal = parseCalendarCreate(raw);
      if (!cal) return Promise.resolve({ label: part.label, text: 'Bạn nói rõ tên việc và giờ nhắc nhé.', actions: [] });
      return Promise.resolve({ label: part.label, text: 'Tạo lịch "' + cal.title + '" lúc ' + cal.start.toLocaleString('vi-VN') + ' không?',
        actions: [{ label: 'Có, tạo lịch', run: function () { askCalendarCreate(cal, raw); } }, { label: 'Không', run: function () {} }] });
    }
    if (part.id === 'pricing' || part.id === 'referral') {
      var out = [];
      dkSemanticRun(part.id, raw, t, function (msg, acts) { out.push({ label: part.label, text: msg, actions: acts || [] }); });
      return Promise.resolve(out[0] || { label: part.label, text: 'Chưa mở được phần này lúc này.', actions: [] });
    }
    return dkMcpPart(part, raw);
  }
  function dkMultiIntent(raw, emit) {
    var parts = dkMultiParts(raw);
    if (parts.length < 2) return false;
    parts.forEach(function (p) { dkIntentRemember(p); });
    var chain = Promise.resolve([]);
    parts.forEach(function (part) {
      chain = chain.then(function (sections) {
        return dkMultiRunPart(part, raw, parts).then(function (section) { sections.push(section); return sections; });
      });
    });
    chain.then(function (sections) {
      var actions = [];
      sections.forEach(function (s) { (s.actions || []).forEach(function (a) { if (actions.length < 6) actions.push(a); }); });
      emit(sections.map(function (s, i) { return (i + 1) + '. ' + s.label + ': ' + s.text; }).join('\n'), actions);
    }).catch(function () {
      emit('Chưa xử lý được câu này lúc này, bạn gửi lại từng việc giúp tôi nhé.', []);
    });
    return true;
  }
  /* [v404] Cau kho moi len mo hinh lon phan y dinh; cau ro y dung router nhe de khong bao quota. */
  function dkIntentNeedsBig(raw) {
    var t = norm(raw);
    if (!t || t.length < 4) return false;
    if (dkMultiParts(raw).length >= 2) return false;
    var hit = dkIntentClassify(raw);
    if (hit && hit.score >= 3 && !hit.ambiguous) return false;
    if (hit && (hit.ambiguous || hit.score <= 2)) return true;
    return /(hom nay|bay gio|hien tai|moi nhat|the nao|sao roi|co gi|ung dung|app nay|tinh nang|lam duoc gi|giup toi|cho toi biet)/.test(t);
  }
  window.dkIntentNeedsBig = dkIntentNeedsBig;
  window.dkSemanticDispatch = function (id, raw, emit) {
    var cat = DK_INTENT_CATALOG.filter(function (c) { return c.id === id; })[0];
    if (!cat) return false;
    dkIntentRemember({ id: id, label: cat.label });
    return dkSemanticRun(id, raw, norm(raw), emit);
  };
  /* [v379] Chat va voice dung chung intent de trang thai tat cong cu khong lech giua hai duong. */
  window.dkLumiTextIntent = function (raw, emit) {
    var t = norm(raw);
    if (!t || !emit) return false;
    var confirm = function (kind, q, data, label) {
      emit(q, [
        { label: label || 'Có', run:function () { confirmPendingAction(kind, data || {}); } },
        { label:'Không', run:function () { emit('Đã hủy.', []); } }
      ]);
      return true;
    };
    if (/(^| )(sos|cap cuu|cuu ho|phat sos)( |$)/.test(t) || t.indexOf('phat sos') >= 0)
      return confirm('sos', 'Bạn có muốn tôi phát SOS kèm vị trí của bạn không?', {}, 'Phát SOS');
    if (/(tet|giao thua)/.test(t) && /(bao lau|con may|dem nguoc|khi nao|ngay nao)/.test(t)) {
      emit(window.dkTetCountdownText ? window.dkTetCountdownText() : 'Giao thừa Tết Đinh Mùi là 00:00 ngày 06/02/2027.', []);
      return true;
    }
    if (window.dkGuestIs && window.dkGuestIs()) {
      emit('Khách dùng thử chưa dùng được Lumi. Bạn đăng nhập để mở toàn bộ tính năng nhé.', []);
      if (window.dkGuestRequireLogin) window.dkGuestRequireLogin('Trợ lý AI và Lumi');
      return true;
    }
    if (/(doc so|so cua)/.test(t) && /(goi|dien)/.test(t)) {
      var whoBoth = (t.match(/(?:doc so|so)(?: cua)? (.+?)(?:,| roi| va| xong|$)/) || [])[1] || '';
      whoBoth = whoBoth.replace(/^(cua|cho) /, '').replace(/ (tui|toi)$/, '').trim();
      var foundBoth = whoBoth && window.dkConn && window.dkConn.findSaved ? window.dkConn.findSaved(whoBoth) : [];
      if (foundBoth.length === 1) {
        var cBoth = foundBoth[0];
        emit('Số của ' + cBoth.name + ' là ' + cBoth.tel + '. Gọi ' + cBoth.name + ' luôn không?', [
          { label:'Có, mở tab gọi', run:function () { if (window.dkConn) window.dkConn.openCallSheet(cBoth); } },
          { label:'Không', run:function () { emit('Đã hủy gọi.', []); } }
        ]);
        return true;
      }
    }
    if (!navigating() && dkRouteConfirm(raw, emit)) return true;
    if (dkMultiIntent(raw, emit)) return true;
    if (!navigating() && /(chi duong|dan duong)/.test(t)) {
      emit('Tôi chưa mở chỉ đường. Khi nào muốn đi, bạn nói rõ “Chỉ đường đến [địa điểm cụ thể]” hoặc “Chỉ đường đến [tọa độ cụ thể]”, tôi sẽ hỏi xác nhận trước khi làm.', []);
      return true;
    }
    var guide = incidentGuide(t);
    if (guide) {
      emit(guide, [
        { label:'Bật SOS', run:function () { confirmPendingAction('sos', {}); } },
        { label:'Mở danh bạ', run:function () { readContactsList(emit); } },
        { label:'Không cần', run:function () {} }
      ]);
      return true;
    }
    if (tvIntent(raw, t, function (msg) { emit(msg, []); })) return true;
    if (/(live room|list room|phong live|phong truc tiep|tinh nang live|mo phong|vao phong|bat phong)/.test(t)) {
      emit('Mở Live Room nhé?', [{ label:'Mở Live Room', run:function () { openLiveRoom(); } }, { label:'Không', run:function () {} }]);
      return true;
    }
    if (/(tinh nang cuoc goi|mo cuoc goi|bat cuoc goi|mo goi|bat goi|cuoc goi len)/.test(t)) {
      emit('Mở tính năng cuộc gọi nhé?', [{ label:'Mở cuộc gọi', run:function () { openCallFeature(); } }, { label:'Không', run:function () {} }]);
      return true;
    }
    if (contactIntent(raw, t, emit)) return true;
    var tool = toolForIntent(raw, t);
    if (tool && !toolOn(tool)) {
      emit(TOOL_LABELS[tool] + ' đang tắt trong mục Kết nối nên tôi không dùng công cụ này. Bật lại ' + TOOL_LABELS[tool] + ' không?', [
        { label:'Bật lại', run:function () {
            var done = function () { emit('Đã bật lại ' + TOOL_LABELS[tool] + '. Bạn gửi lại yêu cầu nhé.', []); };
            if (window.dkConn) window.dkConn.setToolEnabled(tool, true).then(done); else done();
          } },
        { label:'Không', run:function () {} }
      ]);
      return true;
    }
    if (handleConnectionIntent(raw, t, emit)) return true;
    if (/(bat|mo) camera( bien bao)?/.test(t)) {
      var sw = document.getElementById('dkMenuCamSwitch');
      if (window.dkMenuCameraToggle && !(sw && sw.checked)) {
        window.dkMenuCameraToggle(true);
        if (sw) sw.checked = true;
        emit('Đã bật camera biển báo.', []);
      } else if (sw && sw.checked) emit('Camera biển báo đang bật rồi.', []);
      else emit('Camera biển báo chưa sẵn sàng trong bản này.', []);
      return true;
    }
    if (t.indexOf('camera phia truoc') >= 0 || t.indexOf('co camera') >= 0 || t.indexOf('camera gan') >= 0) {
      var cam = window.dkLumiCameraAhead ? window.dkLumiCameraAhead() : null;
      if (!cam) emit('Chưa có vị trí GPS hoặc dữ liệu camera nên tôi chưa kiểm tra được.', []);
      else if (!cam.found) emit('Phía trước trong 3 km không thấy camera nào trong dữ liệu của ứng dụng.', []);
      else emit('Phía trước khoảng ' + (cam.distM >= 1000 ? (cam.distM / 1000).toFixed(1) + ' km' : cam.distM + ' mét') + ' có camera' + (cam.maxspeed ? ', giới hạn ' + cam.maxspeed + ' km trên giờ' : '') + '.', []);
      return true;
    }
    if (dkSemanticIntent(raw, t, emit)) return true;
    if (/(gia vang|vang sjc|vnindex|vn index|thi truong chung khoan|chung khoan hom nay)/.test(t) && !/(tin|doc|mo|nghe).{0,12}(tai chinh|chung khoan)/.test(t)) {
      fetch('/api/finance').then(function (r) { return r.json(); }).then(function (d) {
        var parts = [];
        var money = function (n) { return Number(n || 0).toLocaleString('vi-VN') + ' đồng'; };
        if (/vang/.test(t)) (d.gold && d.gold.items || []).slice(0, 2).forEach(function (g) { parts.push(g.name + ' mua vào ' + money(g.buy) + ', bán ra ' + money(g.sell)); });
        if (/vnindex|vn index|chung khoan|thi truong/.test(t)) (d.stocks || []).slice(0, 2).forEach(function (x) { parts.push(x.symbol + ' ' + Number(x.price).toLocaleString('vi-VN') + ' điểm, ' + (x.change >= 0 ? 'tăng ' : 'giảm ') + Math.abs(Number(x.changePct || 0)).toFixed(2) + ' phần trăm'); });
        emit(parts.length ? parts.join('. ') + '. Số liệu cập nhật ' + new Date(d.updated).toLocaleString('vi-VN') + '.' : 'Chưa lấy được số tài chính lúc này.', []);
      }).catch(function () { emit('Chưa lấy được số tài chính lúc này.', []); });
      return true;
    }
    if (/(tin tai chinh|doc tai chinh|mo tai chinh|nghe tai chinh)/.test(t) || /(^| )(tin|tinh) tuc( |$)/.test(t) || t.indexOf('doc tin') >= 0 || t.indexOf('nghe tin') >= 0 || t.indexOf('co tin gi') >= 0 || t.indexOf('tin gi hom nay') >= 0 || t.indexOf('tin hom nay') >= 0 || t.indexOf('tin moi nhat') >= 0 || t.indexOf('doc bao') >= 0) {
      var kind = /(tai chinh)/.test(t) ? 'finance' : 'traffic';
      fetch(kind === 'finance' ? '/api/finance' : '/api/news').then(function (r) { return r.json(); }).then(function (d) {
        var items = (d && d.items) || [];
        if (!items.length) { emit('Chưa tải được tin lúc này.', []); return; }
        emit(items.slice(0, 5).map(function (it, i) { return (i + 1) + '. ' + it.title; }).join('\n'),
          [{ label:'Mở tin tức', run:function () { if (window.dkNewsOpen) window.dkNewsOpen(); } }]);
      }).catch(function () { emit('Chưa tải được tin lúc này.', []); });
      return true;
    }
    if (t.indexOf('tom tat') >= 0 && window.dkNewsArticleTextGet && window.dkNewsArticleTextGet()) {
      window.dkLumiSummarizeArticle();
      emit('Đang tóm tắt bài đang mở, kết quả hiện trong bài viết.', []);
      return true;
    }
    if (/(gui|chia se) vi tri/.test(t))
      return confirm('share_location', 'Bạn có muốn tôi chia sẻ vị trí hiện tại của bạn không?', {}, 'Chia sẻ');
    if (/^(goi|dien)( |$)/.test(t) || t.indexOf('goi dien') >= 0 || t.indexOf('goi cho') >= 0) {
      var digits = String(raw || '').replace(/[^0-9+]/g, '');
      if (digits.replace(/\D/g, '').length >= 9)
        return confirm('call_number', 'Gọi số ' + digits + ' không? Tôi mở tab gọi điền sẵn số, bạn bấm Gọi bằng SIM để máy quay số.', { name: digits, phone: digits }, 'Có');
      return false;
    }
    if (/(doi tuyen|tuyen khac|duong khac|doi duong)/.test(t)) {
      if (window.dkLumiChangeRoute && window.dkLumiChangeRoute()) emit('Đã mở các tuyến khác, bạn chọn tuyến muốn đi.', []);
      else emit('Chưa có điểm đến nên chưa đổi tuyến được. Bạn nói dẫn đường tới nơi muốn đi trước nhé.', []);
      return true;
    }
    if (/(luu cho|luu vi tri|danh dau cho|ghi nho cho)/.test(t)) {
      var saveType = t.indexOf('nha') >= 0 ? 'home' : t.indexOf('cong ty') >= 0 ? 'company' : 'other';
      var saveLabel = saveType === 'home' ? 'nhà riêng' : saveType === 'company' ? 'công ty' : 'chỗ đã lưu';
      if (!window.dkLumiSaveHere) { emit('Chưa lưu được lúc này, bạn thử lại sau nhé.', []); return true; }
      window.dkLumiSaveHere(saveType).then(function (r) {
        emit(r === 'ok' ? 'Đã lưu chỗ này làm ' + saveLabel + '.' : r === 'login' ? 'Bạn đăng nhập để lưu chỗ này nhé.' : r === 'nogps' ? 'Chưa có vị trí GPS nên chưa lưu được.' : 'Chưa lưu được lúc này, bạn thử lại sau nhé.', []);
      });
      return true;
    }
    return false;
  };
  function altPending() {
    var kind = state.pending; var data = state.pendingData;
    state.pending = null; state.pendingData = null;
    if (ui) ui.box.querySelector('.dk-lumi-confirm').hidden = true;
    if (kind === 'incident') askContacts('');
    else if (kind === 'mcp_actions' && data && data.actions && data.actions[1]) mcpOpenAction(data.actions[1]);
  }
  function extraPending(index) {
    var kind = state.pending; var data = state.pendingData;
    state.pending = null; state.pendingData = null;
    if (ui) ui.box.querySelector('.dk-lumi-confirm').hidden = true;
    if (kind === 'mcp_actions' && data && data.actions && data.actions[index]) mcpOpenAction(data.actions[index]);
  }
  function incidentGuide(t) {
    var safe = 'Bạn tấp xe vào lề an toàn, bật đèn cảnh báo, ra khỏi xe ở phía xa dòng xe chạy nếu an toàn. ';
    if (/(tai nan|va cham|bi thuong|chay mau|ngat|dau nguc|kho tho)/.test(t))
      return safe + 'Nếu có người bị thương, gọi ngay 115 cấp cứu và 113 công an, không tự di chuyển người bị thương nặng. Bạn muốn tôi bật SOS hay mở danh bạ gọi người thân?';
    if (/(chay xe|xe chay|boc khoi|mui chay)/.test(t))
      return 'Bạn dừng xe ngay nơi an toàn, tắt máy, mọi người ra khỏi xe và tránh xa xe. Gọi 114 cứu hỏa nếu cháy thật. Bạn muốn tôi bật SOS hay mở danh bạ gọi người thân?';
    if (/(thung lop|no lop|xep lop|vo lop)/.test(t))
      return safe + 'Đặt biển cảnh báo sau xe rồi mới thay lốp dự phòng, hoặc gọi cứu hộ nếu không thay được. Bạn muốn tôi bật SOS hay mở danh bạ gọi người thân?';
    if (/(^het xang|het xang roi|het sach xang|het dien|het pin xe)/.test(t))
      return safe + 'Bạn tìm cây xăng hoặc trạm sạc gần nhất, hoặc gọi cứu hộ kéo xe nếu không đi tiếp được. Bạn muốn tôi bật SOS hay mở danh bạ gọi người thân?';
    if (/(xe hong|hong xe|chet may|khong no may|de khong no|xe khong chay|ngap nuoc|sa lay|mac ket tren duong|su co tren duong|gap su co|bi .+ tren duong|tren duong bi)/.test(t))
      return safe + 'Đặt biển cảnh báo sau xe và gọi cứu hộ nếu xe không chạy tiếp được. Bạn muốn tôi bật SOS hay mở danh bạ gọi người thân?';
    return null;
  }
  function confirmPending(ok) {
    var kind = state.pending; var data = state.pendingData;
    state.pending = null; state.pendingData = null;
    if (ui) ui.box.querySelector('.dk-lumi-confirm').hidden = true;
    if (!ok) {
      if (kind === 'contact_save' && data && data.contact) { confirmCallContact(data.contact, data.next || 'call'); return; }
      if (kind === 'mcp_calendar_connect_create' || kind === 'mcp_calendar_create') {
        try { localStorage.removeItem('dk_gcal_pending_create'); } catch (e) {}
      }
      if (kind === 'read_news' && state.items.length) { showPage(false); setText('Chọn tin muốn nghe, hoặc nói xem thêm.'); listenCommand(); return; }
      setText('Đã hủy.'); speak('Đã hủy.', listenCommand); return;
    }
    if (kind === 'multi_action') { if (data && data.run) data.run(); return; }
    if (kind === 'read_news') { playItem(data && data.item); return; }
    if (kind === 'contact_number_reveal') { replySpeak('Số của ' + data.name + ' là ' + data.phone + '.'); return; }
    if (kind === 'tool_enable') {
      var enableDone = function () { if (data && data.raw) handleCommand(data.raw); else replySpeak('Đã bật lại.'); };
      if (window.dkConn) window.dkConn.setToolEnabled(data.id, true).then(enableDone); else enableDone();
      return;
    }
    if (kind === 'contacts_open_page') {
      closeLumi();
      if (window.dkConn) window.dkConn.openContactsPage();
      return;
    }
    if (kind === 'contact_sms') {
      closeLumi();
      window.location.href = 'sms:' + data.phone;
      return;
    }
    if (kind === 'mcp_calendar_status_retry') {
      askCalendarCreate({ title: data.args.summary, start: new Date(data.args.start), end: new Date(data.args.end) }, data.query);
      return;
    }
    if (kind === 'sos') {
      closeLumi();
      if (window.dkSosStart) window.dkSosStart('other');
      else if (window.dkSosOpenAsk) window.dkSosOpenAsk();
    } else if (kind === 'call') {
      closeLumi();
      if (data && data.phone) window.location.href = 'tel:' + data.phone;
      else if (window.dkNavCallOpen) window.dkNavCallOpen();
    } else if (kind === 'contacts') {
      openContacts(data);
    } else if (kind === 'incident') {
      askConfirm('sos', 'Bạn có muốn tôi phát SOS kèm vị trí của bạn không?');
    } else if (kind === 'mcp_open' || kind === 'mcp_route' || kind === 'mcp_action') {
      mcpOpenAction(data && data.action);
    } else if (kind === 'mcp_actions') {
      mcpOpenAction(data && data.actions && data.actions[0]);
    } else if (kind === 'mcp_calendar_connect_create') {
      /* [v376] Giu su kien cho kem moc thoi gian de cap quyen xong tao dung viec, qua han thi bo. */
      try { localStorage.setItem('dk_gcal_pending_create', JSON.stringify(Object.assign({ savedAt: Date.now() }, data.args))); } catch (e) {}
      if (!window.dkConnectGoogleCalendar) { replySpeak('Chưa mở được trang kết nối Google Calendar. Bạn vào My AI, mục Kết nối rồi bấm kết nối nhé.'); return; }
      replySpeak('Tôi hiện thông báo trước khi mở Google để xin quyền Calendar. Bạn bấm Kết nối trong thông báo, cấp quyền xong, lịch "' + data.args.summary + '" sẽ được tạo ngay.');
      showGcalNoticePopup({ onLater: function () {
        try { localStorage.removeItem('dk_gcal_pending_create'); } catch (e) {}
      } });
    } else if (kind === 'mcp_calendar_create') {
      /* [v376] Kiem tra lai trang thai that ngay truoc khi tao; token chet giua chung thi quay ve panel ket noi. */
      var askReconnect = function () {
        if (window.dkGcalMarkDisconnected) window.dkGcalMarkDisconnected('reauth_required');
        askConfirm('mcp_calendar_connect_create',
          'Quyền Google Calendar đã hết hiệu lực. Kết nối lại để tạo ' + data.args.summary + ' ' + (data.when || '') + '?',
          data, { confirm: 'Có', cancel: 'Không' });
      };
      var goCreate = function () {
        runMcp('calendar.create', data.args, data.query, 'Lịch của bạn', { onCalendarNotConnected: askReconnect });
      };
      if (window.dkGcalCheckConnected) {
        window.dkGcalCheckConnected().then(function (connected) {
          if (connected === true) goCreate();
          else if (connected === false) {
            askConfirm('mcp_calendar_connect_create',
              'Chưa kết nối Google Calendar. Kết nối để tạo ' + data.args.summary + ' ' + (data.when || '') + '?',
              data, { confirm: 'Có', cancel: 'Không' });
          } else askConfirm('mcp_calendar_status_retry', 'Chưa kiểm tra được kết nối Google Calendar lúc này. Thử kiểm tra lại để tạo ' + data.args.summary + ' ' + (data.when || '') + '?', data, { confirm: 'Thử lại', cancel: 'Để sau' });
        }).catch(function () {
          askConfirm('mcp_calendar_status_retry', 'Chưa kiểm tra được kết nối Google Calendar lúc này. Thử kiểm tra lại để tạo ' + data.args.summary + ' ' + (data.when || '') + '?', data, { confirm: 'Thử lại', cancel: 'Để sau' });
        });
      } else goCreate();
    } else if (kind === 'mcp_calendar_delete') {
      runMcp('calendar.delete', { eventId: data.eventId, summary: data.summary }, 'Xóa lịch ' + data.summary, 'Lịch của bạn');
    } else if (kind === 'drive_connect') {
      if (window.dkConn) window.dkConn.connectDrive();
    } else if (kind === 'notion_connect') {
      if (window.dkConn) window.dkConn.connectNotion();
    } else if (kind === 'dropbox_connect') {
      if (window.dkConn) window.dkConn.connectDropbox();
    } else if (kind === 'dropbox_create') {
      setTitle('Dropbox'); setText('Đang tạo "' + data.name + '" trong thư mục DriveKit…');
      window.dkConn.dropboxCreate(data.name, data.content || '').then(function (out) {
        replySpeak(out.ok ? 'Đã tạo file "' + ((out.j.file && out.j.file.name) || data.name) + '" trong thư mục DriveKit trên Dropbox.' : ((out.j && out.j.message) || 'Chưa tạo được file trên Dropbox.'));
      }).catch(function () { replySpeak('Chưa tạo được file Dropbox do lỗi mạng.'); });
    } else if (kind === 'drive_pick') {
      closeLumi();
      if (window.dkConn) window.dkConn.pickDriveFiles();
    } else if (kind === 'drive_create') {
      setTitle('Google Drive'); setText('Đang tạo "' + data.name + '"…');
      window.dkConn.driveCreate(data.kind, data.name, '').then(function (out) {
        replySpeak(out.ok ? 'Đã tạo ' + (data.kind === 'sheet' ? 'bảng tính' : 'tài liệu') + ' "' + data.name + '" trên Google Drive và đưa vào danh sách file đã cấp.' : ((out.j && out.j.message) || 'Chưa tạo được file trên Google Drive.'));
      }).catch(function () { replySpeak('Chưa tạo được file do lỗi mạng.'); });
    } else if (kind === 'drive_append') {
      setTitle('Google Drive'); setText('Đang đọc file đã cấp để ghi thêm…');
      window.dkConn.driveList().then(function (out) {
        var files = (out.j && out.j.selected) || [];
        if (!files.length) { say('Bạn chưa cấp file nào nên tôi chưa ghi được. Bấm Chọn file trong mục Google Drive trước nhé.'); return null; }
        var file = files[0];
        return window.dkConn.driveRead(file.id).then(function (r) {
          if (!r.ok) { replySpeak((r.j && r.j.message) || 'Chưa đọc được file để ghi thêm.'); return null; }
          var next = (r.j.text || '') + '\n' + data.content + '\n';
          return window.dkConn.driveUpdate(file.id, next).then(function (u) {
            replySpeak(u.ok ? 'Đã ghi thêm vào file "' + file.name + '".' : ((u.j && u.j.message) || 'Chưa ghi được vào file.'));
          });
        });
      }).catch(function () { replySpeak('Chưa ghi được vào file do lỗi mạng.'); });
    } else if (kind === 'notion_create') {
      setTitle('Notion'); setText('Đang tạo trang "' + data.title + '"…');
      window.dkConn.notionCreate(data.title, '', '').then(function (out) {
        replySpeak(out.ok ? 'Đã tạo trang Notion "' + data.title + '".' : ((out.j && out.j.message) || 'Chưa tạo được trang Notion.'));
      }).catch(function () { replySpeak('Chưa tạo được trang Notion do lỗi mạng.'); });
    } else if (kind === 'contact_save') {
      if (window.dkConn) window.dkConn.saveContact(data.contact, data.alias);
      confirmCallContact(data.contact, data.next || 'call');
    } else if (kind === 'call_number') {
      closeLumi();
      if (window.dkConn && window.dkConn.openCallSheet) window.dkConn.openCallSheet({ name: data.name, tel: data.phone });
      else window.location.href = 'tel:' + data.phone;
    } else if (kind === 'contact_share_pick') {
      askContacts(data && data.who ? data.who : '', 'share');
    } else if (kind === 'contact_share') {
      closeLumi();
      if (!navigator.geolocation) return;
      navigator.geolocation.getCurrentPosition(function (pos) {
        var link = 'https://www.google.com/maps?q=' + pos.coords.latitude + ',' + pos.coords.longitude;
        window.location.href = 'sms:' + data.phone + '?&body=' + encodeURIComponent('Vị trí của tôi: ' + link);
      }, function () {}, { timeout: 8000 });
    } else if (kind === 'share_location') {
      closeLumi();
      if (!navigator.geolocation) return;
      navigator.geolocation.getCurrentPosition(function (pos) {
        var lat = pos.coords.latitude, lng = pos.coords.longitude;
        if (window.shareLocation) window.shareLocation(lat, lng, 'Vị trí của tôi');
        else if (navigator.share) navigator.share({ title: 'Vị trí của tôi', url: 'https://www.google.com/maps?q=' + lat + ',' + lng }).catch(function () {});
      }, function () {}, { timeout: 8000 });
    }
  }
  function setTitle(t) { buildUI().box.querySelector('.dk-lumi-title').textContent = t; }
  function setText(t) { buildUI().box.querySelector('.dk-lumi-text').textContent = cleanText(t); }
  function openLumi() {
    clearCmd(); setBubble(false); state.readingItem = null;
    var u = buildUI();
    u.box.hidden = false;
    u.box.classList.toggle('dk-lumi-full', !navigating());
    u.box.classList.toggle('dk-lumi-mini', navigating());
    setHeard(''); setWave('listening'); armIdle();
    setTitle('Lumi đang nghe…');
    setText('Nói: dẫn đường tới nơi, tìm vé máy bay, khách sạn, mua vé Metro, lịch sắp tới, thời tiết, mở tin tức, hoặc hỏi Lumi.');
    u.box.querySelector('.dk-lumi-list').innerHTML = '';
    listenCommand();
  }
  function closeLumi() {
    clearTimeout(state.idleTimer); clearCmd(); state.pending = null; state.pendingData = null; state.readingItem = null; setBubble(false);
    stopSpeak();
    if (ui) ui.box.hidden = true;
    state.mode = 'wake';
    if (!enabled() && state.rec) { try { state.rec.stop(); } catch (e) {} }
  }
  window.dkLumiOpen = openLumi;
  window.dkLumiHandleCommand = handleCommand;
  window.dkLumiIsSilence = isSilence;
  window.dkLumiClose = closeLumi;

  function showPage(readAloud) {
    var u = buildUI();
    u.box.hidden = false;
    u.box.classList.toggle('dk-lumi-full', !navigating());
    u.box.classList.toggle('dk-lumi-mini', navigating());
    var slice = state.items.slice(state.page * 5, state.page * 5 + 5);
    if (!slice.length) { state.page = 0; slice = state.items.slice(0, 5); }
    var list = u.box.querySelector('.dk-lumi-list');
    if (navigating()) {
      list.innerHTML = '';
      setTitle('Đang đọc tin ' + (state.page * 5 + 1) + '–' + (state.page * 5 + slice.length));
      setText(slice.length ? slice[0].title : 'Chưa có tin.');
    } else {
      setTitle(state.kind === 'finance' ? 'Tin tài chính' : 'Tin giao thông');
      setText('Chọn tin muốn nghe, hoặc nói xem thêm.');
      list.innerHTML = slice.map(function (it, i) {
        return '<button type="button" class="dk-lumi-item" data-i="' + i + '"><b>' + (i + 1) + '.</b> '
          + esc(it.title) + '<small>' + esc(it.source || '') + '</small></button>';
      }).join('');
      list.querySelectorAll('.dk-lumi-item').forEach(function (b) {
        b.onclick = function () { chooseItem(slice[Number(b.dataset.i)]); };
      });
    }
    if (readAloud && slice.length) {
      var text = slice.map(function (it, i) { return 'Tin số ' + (i + 1) + ': ' + it.title; }).join('. ')
        + '. Bạn muốn nghe tin số mấy, hay xem thêm?';
      speak(text, listenCommand);
    } else listenCommand();
  }
  function setBubble(on) {
    state.bubble = !!on;
    var u = buildUI();
    u.box.classList.toggle('dk-lumi-bubble', !!on);
    u.box.classList.toggle('dk-lumi-expanded', false);
    var ex = u.box.querySelector('[data-a="expand"]');
    if (ex) { ex.hidden = !on; ex.textContent = '⌃'; }
  }
  function renderBubbleList() {
    var list = buildUI().box.querySelector('.dk-lumi-list');
    var items = state.items.slice(0, 10);
    list.innerHTML = items.map(function (it, i) {
      return '<button type="button" class="dk-lumi-item" data-i="' + i + '"><b>' + (i + 1) + '.</b> ' + esc(it.title) + '<small>' + esc(it.source || '') + '</small></button>';
    }).join('') || '<div class="dk-lumi-text">Chưa có tin khác.</div>';
    list.querySelectorAll('.dk-lumi-item').forEach(function (b) {
      b.onclick = function () { playItem(items[Number(b.dataset.i)]); };
    });
  }
  function toggleBubbleList() {
    var u = buildUI();
    var open = !u.box.classList.contains('dk-lumi-expanded');
    u.box.classList.toggle('dk-lumi-expanded', open);
    u.box.querySelector('[data-a="expand"]').textContent = open ? '⌄' : '⌃';
    if (open) renderBubbleList();
  }
  function speakChunks(text) {
    var clean = cleanText(text).replace(/\s+/g, ' ').trim();
    if (!clean) return;
    var parts = [];
    while (clean.length > 700) {
      var cut = clean.lastIndexOf('. ', 700);
      if (cut < 200) cut = 700;
      parts.push(clean.slice(0, cut + 1)); clean = clean.slice(cut + 1).trim();
    }
    if (clean) parts.push(clean);
    var i = 0;
    var next = function () { if (i < parts.length) speak(parts[i++], next); else listenCommand(); };
    next();
  }
  function playItem(it) {
    if (!it) return;
    state.readingItem = it;
    if (navigating()) setBubble(true);
    var u = buildUI(); u.box.hidden = false;
    u.box.classList.toggle('dk-lumi-full', !navigating() && !state.bubble);
    u.box.classList.toggle('dk-lumi-mini', navigating() || state.bubble);
    setTitle('Đang đọc tin'); setText(it.title);
    u.box.querySelector('.dk-lumi-list').innerHTML = '';
    fetch('/api/news-read?url=' + encodeURIComponent(it.link), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var parts = [d.title || it.title, d.description || it.summary || ''];
        if (d.blocks && d.blocks.length) d.blocks.forEach(function (b) { if (b.type !== 'img') parts.push(b.text); });
        else (d.paragraphs || []).forEach(function (x) { parts.push(x); });
        speakChunks(parts.filter(Boolean).join('. '));
      })
      .catch(function () { speakChunks(it.title + '. ' + (it.summary || '')); });
  }
  function answerFinance(q) {
    setTitle('Tài chính'); setText('Đang lấy số mới nhất…');
    fetch('/api/finance').then(function (r) { return r.json(); }).then(function (d) {
      var parts = [];
      var money = function (n) { return Number(n || 0).toLocaleString('vi-VN') + ' đồng'; };
      if (/vang/.test(q)) {
        (d.gold && d.gold.items || []).slice(0, 2).forEach(function (g) {
          parts.push(g.name + ' mua vào ' + money(g.buy) + ', bán ra ' + money(g.sell));
        });
      }
      if (/vnindex|vn index|chung khoan|thi truong/.test(q)) {
        (d.stocks || []).slice(0, 2).forEach(function (x) {
          parts.push(x.symbol + ' ' + Number(x.price).toLocaleString('vi-VN') + ' điểm, ' + (x.change >= 0 ? 'tăng ' : 'giảm ') + Math.abs(Number(x.change || 0)).toFixed(2) + ' điểm, ' + Math.abs(Number(x.changePct || 0)).toFixed(2) + ' phần trăm');
        });
      }
      var msg = parts.length ? parts.join('. ') + '. Số liệu cập nhật ' + new Date(d.updated).toLocaleString('vi-VN') + '.' : 'Chưa lấy được số tài chính lúc này.';
      setTitle('Tài chính'); setText(msg); speak(msg, listenCommand);
    }).catch(function () { replySpeak('Chưa lấy được số tài chính lúc này.'); });
  }
  function readNews(kind) {
    state.kind = kind; state.page = 0;
    setTitle('Đang tải tin…'); setText('');
    var url = kind === 'finance' ? '/api/finance' : '/api/news';
    fetch(url).then(function (r) { return r.json(); }).then(function (d) {
      state.items = (d && d.items) || [];
      if (!state.items.length) { setText('Chưa tải được tin lúc này.'); speak('Chưa tải được tin lúc này.'); return; }
      showPage(true);
    }).catch(function () { setText('Chưa tải được tin lúc này.'); });
  }
  function chooseItem(it, byVoice, index) {
    if (!it) return;
    if (byVoice) {
      askConfirm('read_news', 'Bạn có muốn tôi đọc tin số ' + index + ': ' + it.title + ' không?', { item: it });
      return;
    }
    playItem(it);
  }
  function aiAsk(text) {
    if (state.busy) return;
    state.busy = true; setWave('thinking'); setAiState('thinking');
    setTitle('Lumi đang trả lời…'); setText(text);
    var ask = window.dkAiAskText;
    if (!ask) { state.busy = false; setText('AI chưa sẵn sàng, thử lại sau.'); return; }
    var deep = /chuyên sâu|chuyen sau|phân tích sâu|phan tich sau/i.test(text);
    var searchPromise = (toolOn('search') && window.dkAiNeedsSearch && window.dkAiNeedsSearch(text) && window.dkAiSearchContext)
      ? window.dkAiSearchContext(text, deep) : Promise.resolve(null);
    searchPromise.then(function (found) {
      var prompt = 'Bạn là Lumi, trợ lý giọng nói của DriveKit. Chỉ trả lời câu hỏi sau bằng tiếng Việt, ngắn gọn tối đa ' + (deep ? '6' : '3') + ' câu, đúng trọng tâm. '
        + 'Không nhập vai nhân vật nào, không tự giới thiệu, không dùng markdown, dấu sao hay emoji. '
        + 'Bạn không tự bật, mở hay gọi được tính năng nào; tuyệt đối không nói đã bật, đã mở, đã gọi hay đã kích hoạt. Nếu người dùng yêu cầu làm một việc trong ứng dụng, trả lời việc đó chưa làm được bằng giọng nói.'
        + (found && found.context ? '\nChỉ dùng dữ liệu đã lọc sau cho tin tức/số liệu hiện tại, nêu tên nguồn. Nguồn lệch nhau thì nói rõ, không bịa:\n' + found.context : '')
        + '\nCâu hỏi: ' + text;
      return ask(prompt);
    }).then(function (reply) {
      state.busy = false;
      reply = cleanText(reply);
      if (/(^|\s)(tôi|mình)?\s*(đã|vừa)\s+(bật|mở|kích hoạt|gọi|phát|chuyển)/i.test(reply)) {
        reply = 'Việc đó tôi chưa làm được bằng giọng nói. Tôi làm được: dẫn đường, tìm gần đây, còn bao xa, đổi tuyến, dừng dẫn đường, thời tiết, tin tức, tài chính, vé máy bay, khách sạn, Metro, lịch, tóm tắt bài, camera biển báo, cuộc gọi, Live Room, danh bạ đã lưu hoặc chọn một lần, SOS, lưu nhà và về nhà.';
      }
      setTitle('Lumi'); setText(reply);
      speak(reply, listenCommand);
    }).catch(function (e) {
      state.busy = false;
      var msg = e && e.message === 'TC_INSUFFICIENT' ? 'Tài khoản chưa đủ TC để hỏi AI, lệnh trên máy vẫn dùng được.'
        : e && e.message === 'TC_LOGIN_REQUIRED' ? 'Bạn đăng nhập để hỏi AI nhé, lệnh trên máy vẫn dùng được.'
        : 'AI chưa trả lời được, thử lại sau.';
      setText(msg);
      if (e && e.message === 'TC_INSUFFICIENT' && state.tcWarned) { listenCommand(); return; }
      if (e && e.message === 'TC_INSUFFICIENT') state.tcWarned = true;
      speak(msg, listenCommand);
    });
  }
  function clearCmd() {
    clearTimeout(state.cmdTimer); state.cmdTimer = null;
    state.cmdFinal = ''; state.cmdInterim = '';
  }
  function submitCommand() {
    state.cmdTimer = null;
    var text = (state.cmdFinal + ' ' + state.cmdInterim).replace(/\s+/g, ' ').trim();
    state.cmdFinal = ''; state.cmdInterim = '';
    if (!text) return;
    state.lastSent = { t: norm(text), at: Date.now() };
    handleCommand(text);
  }
  function queueCommand(raw, isFinal) {
    var text = String(raw || '').trim();
    if (!text) return;
    var hit = matchWake(text);
    if (hit) { if (!hit.rest) return; text = hit.rest; }
    var nt = norm(text);
    if (isSilence(text)) { silenceNow(); return; }
    /* [v354] Mic nghe lai tieng Lumi va transcript den cham sau khi doc xong nen phai chan ca cua so sau TTS va cau trung loi vua doc. */
    if ((state.speaking || Date.now() < state.speakUntil) && !/^(dung|dong|tat)( |$)/.test(nt)) return;
    if (state.lastSpoken && nt.length >= 4 && (state.lastSpoken.indexOf(nt) >= 0 || nt.indexOf(state.lastSpoken.slice(0, 80)) >= 0)) return;
    if (state.lastSent && Date.now() - state.lastSent.at < 6000 && nt === state.lastSent.t) return;
    /* [v386] Nhan giong noi Android gui transcript cong don ca cau cu; cat tien to cau da gui de cau sau khong noi vao cau truoc. */
    if (state.lastSent && nt.length > state.lastSent.t.length && nt.indexOf(state.lastSent.t) === 0) {
      var cutWords = state.lastSent.t.split(' ').length;
      text = text.split(/\s+/).slice(cutWords).join(' ').trim();
      if (!text) return;
      nt = norm(text);
    }
    if (isFinal) {
      if (!(state.cmdFinal && norm(state.cmdFinal).slice(-nt.length) === nt)) {
        state.cmdFinal = (state.cmdFinal + ' ' + text).trim();
      }
      state.cmdInterim = '';
    } else {
      state.cmdInterim = text;
    }
    setHeard((state.cmdFinal + ' ' + state.cmdInterim).replace(/\s+/g, ' ').trim());
    armIdle();
    clearTimeout(state.cmdTimer);
    state.cmdTimer = setTimeout(submitCommand, 3000);
  }
  function replySpeak(msg) { setTitle('Lumi'); setText(msg); speak(msg, listenCommand); }
  /* [v362] Lumi chi goi Gateway DriveKit de key, quota va du lieu tho khong xuong may nguoi dung. */
  var mcpStatusAt = 0, mcpStatusBusy = false, mcpStatusData = null, mcpStatusRetry = 0, mcpStatusTimer = null;
  var mcpStatusNote = 'Đang kiểm tra trạng thái…';
  function mcpCall(tool, args, query) {
    var tokenPromise = window.dkIdToken ? window.dkIdToken() : Promise.resolve('');
    return tokenPromise.then(function (idToken) {
      if (!idToken) throw new Error('login_required');
      return fetch('https://dk-mcp.minhadof1.workers.dev/api/mcp', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: idToken, tool: tool, args: args || {}, query: query || tool })
      });
    }).then(function (r) {
      return r.json().catch(function () { return { ok: false, message: 'MCP chưa trả dữ liệu.' }; }).then(function (d) {
        if (!r.ok || !d.ok) { var e = new Error(d.message || 'MCP chưa chạy được lúc này.'); e.code = d.error; throw e; }
        return d;
      });
    });
  }
  window.dkMcpCall = mcpCall;
  function mcpPosition() {
    return new Promise(function (resolve) {
      if (!navigator.geolocation) { resolve(null); return; }
      navigator.geolocation.getCurrentPosition(function (p) {
        resolve({ lat: p.coords.latitude, lng: p.coords.longitude });
      }, function () { resolve(null); }, { timeout: 2500, maximumAge: 60000 });
    });
  }
  function mcpOpenAction(action) {
    if (!action) return;
    if (action.lat != null && action.lng != null && !action.url) {
      closeLumi();
      if (window.dkLumiNavigate) window.dkLumiNavigate('chỉ đường đến ' + (action.routeLabel || action.label || 'điểm đã chọn'), { confirmed: true });
      return;
    }
    var url = action.url || action.fallbackUrl || '';
    if (!url) return;
    if (url.indexOf('intent://') === 0) {
      var leftAt = Date.now();
      window.location.href = url;
      setTimeout(function () {
        if (!document.hidden && Date.now() - leftAt < 2600 && action.fallbackUrl) window.open(action.fallbackUrl, '_blank');
      }, 1800);
      return;
    }
    window.open(url, '_blank');
  }

  /* [v387] Chat va Lumi dung chung router va cach tom tat ket qua MCP de hai noi tra loi cung mot kieu. */
  window.dkRouteTool = function (raw) {
    if (!window.dkIdToken) return Promise.resolve(null);
    var attempt = function (idToken) {
      return fetch('https://map-birthday.anhminhadof123.workers.dev/api/lumi/route', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: idToken, query: raw }),
        signal: AbortSignal.timeout(15000)
      }).then(function (r) {
        return r.json().catch(function () { return null; }).then(function (j) {
          if (r.status >= 500) { var e = new Error('route_http_' + r.status); e.code = r.status; throw e; }
          return j;
        });
      });
    };
    return Promise.resolve(window.dkIdToken()).then(function (idToken) {
      if (!idToken) return null;
      return attempt(idToken).catch(function (e1) {
        window.dkRouteToolLastError = (e1 && (e1.code || e1.name || e1.message)) || 'route_error';
        return attempt(idToken);
      });
    }).catch(function (e) {
      window.dkRouteToolLastError = (e && (e.code || e.name || e.message)) || 'route_error';
      return null;
    });
  };
  function dkExtractPrices(items) {
    var found = [];
    (items || []).forEach(function (it) {
      var text = String((it && it.title) || '') + ' ' + String((it && it.detail) || '');
      var re = /(\d{1,3}(?:[.,]\d{3}){2,})\s*(?:đ|vnd|vnđ)?/gi, m;
      while ((m = re.exec(text))) {
        var v = Number(m[1].replace(/[.,]/g, ''));
        if (v >= 500000 && v <= 300000000) found.push({ value: v, source: it.title || '' });
      }
      var re2 = /(\d{1,3}(?:[.,]\d+)?)\s*triệu/gi;
      while ((m = re2.exec(text))) {
        var v2 = Math.round(Number(m[1].replace(',', '.')) * 1000000);
        if (v2 >= 500000 && v2 <= 300000000) found.push({ value: v2, source: it.title || '' });
      }
    });
    var seen = {}, out = [];
    found.sort(function (a, b) { return a.value - b.value; }).forEach(function (f) {
      if (!seen[f.value]) { seen[f.value] = 1; out.push(f); }
    });
    return out;
  }
  window.dkMcpAnswerText = function (data, query) {
    var items = (data && data.items) || [];
    if (data && data.tool === 'search.web') {
      var prices = dkExtractPrices(items);
      var fmt = function (v) { return v.toLocaleString('vi-VN') + 'đ'; };
      if (prices.length) {
        var lo = prices[0], hi = prices[prices.length - 1];
        var txt = 'Giá tham khảo từ ' + items.length + ' nguồn đã lọc: thấp nhất ' + fmt(lo.value)
          + (hi.value !== lo.value ? ', cao nhất ' + fmt(hi.value) : '')
          + '. Nguồn nêu giá thấp nhất: ' + lo.source + '.';
        if (/pro max/i.test(lo.source) && !/pro max/i.test(String(query || '')))
          txt += ' Lưu ý nguồn này đang nói bản Pro Max, có thể khác bản thường bạn hỏi.';
        txt += ' Giá cuối theo từng cửa hàng và tình trạng máy, bạn chạm nguồn bên dưới để mở kiểm tra.';
        return txt;
      }
      var names = items.slice(0, 3).map(function (it) { return it.title; }).join('; ');
      return 'Tôi tìm thấy ' + items.length + ' nguồn đã lọc nhưng đoạn trích của chúng chưa hiện con số giá rõ ràng nên tôi không đoán giá. Nguồn liên quan nhất: ' + names + '. Bạn chạm một nguồn để mở xem giá trực tiếp.';
    }
    var lines = items.slice(0, 5).map(function (it) {
      return '- ' + it.title + (it.detail ? ': ' + it.detail : '');
    });
    return ((data && data.spoken) || 'Đã có kết quả.') + (lines.length ? '\n' + lines.join('\n') : '');
  };
  function renderMcpResult(data, title) {
    var u = buildUI();
    u.box.hidden = false;
    u.box.classList.toggle('dk-lumi-full', !navigating());
    u.box.classList.toggle('dk-lumi-mini', navigating());
    setBubble(false); setTitle(title || 'Lumi');
    setText(data.tool === 'search.web' ? window.dkMcpAnswerText(data, state.lastSent && state.lastSent.t) : (data.spoken || 'Đã có kết quả.'));
    var list = u.box.querySelector('.dk-lumi-list');
    var items = data.items || [];
    list.innerHTML = items.map(function (it, i) {
      return '<button type="button" class="dk-lumi-item dk-mcp-item" data-i="' + i + '">' + (it.image ? '<img class="dk-mcp-thumb" src="' + esc(it.image) + '" alt="" loading="lazy">' : '') + '<b>' + esc(it.title) + '</b>'
        + (it.detail ? '<small>' + esc(it.detail) + '</small>' : '')
        + (it.actionLabel ? '<small class="dk-mcp-action-label">' + esc(it.actionLabel) + '</small>' : '') + '</button>';
    }).join('')
      + (data.receipt ? '<div class="dk-mcp-receipt">' + esc(data.receipt) + '</div>' : '');
    list.querySelectorAll('.dk-mcp-item').forEach(function (b) {
      b.onclick = function () {
        var it = items[Number(b.dataset.i)];
        if (!it) return;
        if (data.tool === 'calendar.list' && it.id) {
          askConfirm('mcp_calendar_delete', 'Bạn có muốn xóa sự kiện ' + it.title + ' khỏi Google Calendar không? Việc này tốn một lượt MCP.', { eventId: it.id, summary: it.title }, { confirm: 'Xóa lịch' });
        } else if (it.url) {
          if (data.tool === 'search.web') {
            askConfirm('mcp_open', 'Bạn có muốn mở nguồn ' + it.title + ' không?', { action: { label: it.actionLabel || 'Mở nguồn', url: it.url } }, { confirm: 'Mở nguồn' });
          } else {
            askConfirm('mcp_open', 'Bạn có muốn chuyển sang nơi bán để tự đặt và thanh toán không? Giá cuối và điều kiện hủy do nơi bán quyết định.', { action: { label: it.actionLabel || 'Mở nơi bán', url: it.url } }, { confirm: 'Chuyển sang' });
          }
        } else if (it.lat != null && it.lng != null) {
          askConfirm('mcp_route', 'Bạn có muốn dẫn đường tới ' + it.title + ' không?', { action: { label: it.title, lat: it.lat, lng: it.lng } }, { confirm: 'Dẫn đường' });
        }
      };
    });
    speak(data.tool === 'search.web' ? window.dkMcpAnswerText(data, state.lastSent && state.lastSent.t) : (data.spoken || 'Đã có kết quả.'), function () {
      if (data.actions && data.actions.length) {
        /* [v380] Chi panel xac nhan chua noi ban ve de the ket qua khong lap cung lua chon. */
        askConfirm('mcp_actions', data.askOpen || 'Bạn có muốn chuyển sang ứng dụng mua vé không?', { actions: data.actions },
          { confirm: data.actions[0].label.replace(/^Mở /, ''), alt: data.actions[1] ? data.actions[1].label.replace(/^Mở /, '') : '', alt2: data.actions[2] ? data.actions[2].label.replace(/^Mở /, '') : '', alt3: data.actions[3] ? data.actions[3].label.replace(/^Mở /, '') : '', cancel: 'Không' });
      } else if (data.askOpen && items.length && items[0].url) {
        askConfirm('mcp_open', data.askOpen, { action: { label: items[0].actionLabel || 'Mở nơi bán', url: items[0].url } }, { confirm: 'Chuyển sang' });
      } else listenCommand();
    });
  }
  /* [v376] Loi backend phai dich sang tieng Viet, khong de ma loi tho len man hinh hay doc thanh tieng. */
  function friendlyMcpError(e) {
    var code = (e && e.code) || '';
    var msg = (e && e.message) || '';
    if (msg === 'login_required' || code === 'login_required') return 'Bạn đăng nhập để dùng tính năng này nhé. Lệnh dẫn đường và tìm gần đây trên máy vẫn dùng được.';
    if (code === 'calendar_not_connected' || /not_connected|calendar_reauth_required/.test(msg))
      return 'Quyền Google Calendar đã hết hiệu lực hoặc chưa được lưu. Bạn vào My AI, mục Kết nối để kết nối lại Google Calendar nhé.';
    if (/HTTP \d+|provider_error|invalid_token|missing_|token_|Failed to fetch|NetworkError/.test(msg) || code === 'provider_error')
      return 'Dịch vụ chưa trả dữ liệu lúc này, bạn thử lại sau nhé. Lượt lỗi không trừ TC hay turn.';
    return msg || 'Tính năng này chưa chạy được lúc này, bạn thử lại sau nhé. Lượt lỗi không trừ TC hay turn.';
  }
  window.dkFriendlyMcpError = friendlyMcpError;
  function isCalendarNotConnected(e) {
    return !!e && (e.code === 'calendar_not_connected' || /not_connected|calendar_reauth_required/.test(e.message || ''));
  }
  function runMcp(tool, args, query, title, opts) {
    if (state.busy) return;
    state.busy = true; setWave('thinking'); setAiState('tools'); setTitle(title || 'Lumi đang tra cứu…'); setText(query);
    mcpCall(tool, args, query).then(function (data) {
      state.busy = false; renderMcpResult(data, title); renderMcpStatus(true);
    }).catch(function (e) {
      state.busy = false;
      if (opts && opts.onCalendarNotConnected && isCalendarNotConnected(e)) { opts.onCalendarNotConnected(); return; }
      replySpeak(friendlyMcpError(e));
    });
  }
  function mcpDateAt(raw, t, index) {
    var now = new Date();
    var found = [];
    var re = /(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?/g, m;
    while ((m = re.exec(String(raw || '')))) {
      var y = m[3] ? Number(m[3]) : now.getFullYear();
      if (y < 100) y += 2000;
      var d = new Date(y, Number(m[2]) - 1, Number(m[1]));
      if (!m[3] && d < new Date(now.getFullYear(), now.getMonth(), now.getDate())) d.setFullYear(y + 1);
      found.push(d);
    }
    if (found.length) return found[Math.min(index || 0, found.length - 1)];
    var add = /(ngay mai|mai)/.test(t) ? 1 : /(ngay mot|mot)/.test(t) ? 2 : /(tuan sau)/.test(t) ? 7 : 0;
    var base = new Date(now.getFullYear(), now.getMonth(), now.getDate() + add);
    if (index) base.setDate(base.getDate() + index);
    return base;
  }
  function mcpIsoDate(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function mcpFlightDate(d) {
    return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
  }
  function cleanPlace(s) {
    return String(s || '').replace(/\b(ngay|vao|luc|di|ve|khu hoi|mot chieu|gia re|re nhat)\b.*$/, '').replace(/\s+/g, ' ').trim();
  }
  /* [v375] Ten viec lay tu cau goc de giu dau; cum lenh lap o dau cau phai bo de khong thanh ten viec. */
  function parseCalendarCreate(raw, nowIn) {
    var words = String(raw || '').trim().split(/\s+/).filter(Boolean);
    var nw = words.map(function (w) { return norm(w); });
    var triggers = [['tao', 'lich'], ['them', 'lich'], ['dat', 'lich'], ['nhac', 'lich'], ['nhac', 'toi'], ['nhac', 'tui']];
    var at = -1;
    for (var i = 0; i + 1 < nw.length; i++) {
      for (var j = 0; j < triggers.length; j++) {
        if (nw[i] === triggers[j][0] && nw[i + 1] === triggers[j][1]) at = i + 2;
      }
    }
    if (at < 0) return null;
    var tm = String(raw).match(/(\d{1,2})\s*[:h]\s*(\d{2})\b/i)
      || String(raw).match(/(\d{1,2})\s*(?:giờ|gio)\s*(\d{1,2})?\s*(?:phút|phut)?/i)
      || String(raw).match(/(\d{1,2})\s*h\b/i);
    if (!tm) return null;
    var hour = Number(tm[1]), minute = Number(tm[2] || 0);
    if (hour > 23 || minute > 59) return null;
    var flat = ' ' + nw.join(' ') + ' ';
    var afterTime = norm(String(raw).slice(tm.index + tm[0].length));
    var meridiem = (afterTime.match(/\b(sang|chieu|toi|dem)\b/) || flat.match(/\b(sang|chieu|toi|dem)\b/) || [])[1] || '';
    if ((meridiem === 'chieu' || meridiem === 'toi') && hour < 12) hour += 12;
    if (meridiem === 'dem' && hour === 12) hour = 0;
    if (meridiem === 'sang' && hour === 12) hour = 0;
    var now = nowIn ? new Date(nowIn) : new Date();
    var day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var dm = String(raw).match(/\b(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?\b/);
    if (dm && Number(dm[1]) <= 31 && Number(dm[2]) <= 12) {
      var y = dm[3] ? Number(dm[3]) : now.getFullYear();
      if (y < 100) y += 2000;
      day = new Date(y, Number(dm[2]) - 1, Number(dm[1]));
      if (!dm[3] && day < new Date(now.getFullYear(), now.getMonth(), now.getDate())) day.setFullYear(y + 1);
    } else if (/ ngay mot /.test(flat)) day.setDate(day.getDate() + 2);
    else if (/ ngay mai /.test(flat) || / mai /.test(' ' + afterTime + ' ')) day.setDate(day.getDate() + 1);
    else if (/ tuan sau /.test(flat)) day.setDate(day.getDate() + 7);
    var dropSeq = [['toi', 'nay'], ['hom', 'nay'], ['sang', 'nay'], ['chieu', 'nay'], ['ngay', 'mai'], ['sang', 'mai'], ['chieu', 'mai'], ['toi', 'mai'], ['ngay', 'mot'], ['tuan', 'sau'], ['vao', 'luc']];
    var kept = [];
    for (var k = at; k < words.length; k++) {
      var seq = false;
      for (var s = 0; s < dropSeq.length; s++) {
        if (nw[k] === dropSeq[s][0] && nw[k + 1] === dropSeq[s][1]) { k++; seq = true; break; }
      }
      if (seq) continue;
      var w = nw[k];
      if (/^\d{1,2} \d{2}$/.test(w) || /^\d{1,2}h\d{0,2}$/.test(w) || /^\d{1,2}[\/\-]\d{1,2}([\/\-]\d{2,4})?$/.test(words[k])) continue;
      if (/^\d{1,2}$/.test(w) && (nw[k + 1] === 'gio' || nw[k + 1] === 'h')) { k++; if (/^\d{1,2}$/.test(nw[k + 1] || '')) k++; if (nw[k + 1] === 'phut') k++; continue; }
      if (w === 'luc' || w === 'gio' || w === 'phut' || w === 'sang' || w === 'chieu' || w === 'dem') continue;
      if (!kept.length && (w === 'cho' || w === 'toi' || w === 'giup' || w === 'vao' || w === 'ngay' || w === 'dung')) continue;
      kept.push(words[k].replace(/[,.!?]+$/, ''));
    }
    var title = kept.join(' ').replace(/\s+/g, ' ').trim();
    if (!title) return null;
    title = title.charAt(0).toUpperCase() + title.slice(1);
    var start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute);
    return { title: title, start: start, end: new Date(start.getTime() + 3600000) };
  }
  window.dkParseCalendarCreate = parseCalendarCreate;
  function calendarWhenLabel(start) {
    var hh = String(start.getHours()).padStart(2, '0') + ':' + String(start.getMinutes()).padStart(2, '0');
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var day = new Date(start); day.setHours(0, 0, 0, 0);
    var diff = Math.round((day - today) / 86400000);
    if (diff === 0) return hh + (start.getHours() >= 18 ? ' tối nay' : start.getHours() >= 12 ? ' chiều nay' : ' sáng nay');
    if (diff === 1) return hh + ' ngày mai';
    if (diff === 2) return hh + ' ngày mốt';
    return hh + ' ngày ' + start.toLocaleDateString('vi-VN');
  }
  /* [v376] Chi hoi ket noi khi trang thai that bao chua noi; da noi thi xac nhan tao nhu cu. */
  function askCalendarCreate(cal, raw) {
    var args = { summary: cal.title, start: cal.start.toISOString(), end: cal.end.toISOString() };
    var when = calendarWhenLabel(cal.start);
    var data = { args: args, query: raw, when: when };
    var check = window.dkGcalCheckConnected ? window.dkGcalCheckConnected() : Promise.resolve(null);
    setTitle('Lịch của bạn'); setText('Đang kiểm tra kết nối Google Calendar…');
    check.then(function (connected) {
      if (connected === true) {
        askConfirm('mcp_calendar_create', 'Tạo lịch "' + cal.title + '" lúc ' + when + ' trên Google Calendar không?', data, { confirm: 'Có', cancel: 'Không' });
      } else if (connected === false) {
        askConfirm('mcp_calendar_connect_create', 'Chưa kết nối Google Calendar. Kết nối để tạo ' + cal.title + ' ' + when + '?', data, { confirm: 'Có', cancel: 'Không' });
      } else {
        /* [v377] Loi kiem tra trang thai khong phai loi cap quyen; bat cap quyen lai chi tao vong lap. */
        askConfirm('mcp_calendar_status_retry', 'Chưa kiểm tra được kết nối Google Calendar lúc này. Thử kiểm tra lại để tạo ' + cal.title + ' ' + when + '?', data, { confirm: 'Thử lại', cancel: 'Để sau' });
      }
    }).catch(function () {
      askConfirm('mcp_calendar_status_retry', 'Chưa kiểm tra được kết nối Google Calendar lúc này. Thử kiểm tra lại để tạo ' + cal.title + ' ' + when + '?', data, { confirm: 'Thử lại', cancel: 'Để sau' });
    });
  }
  window.dkAskCalendarCreate = askCalendarCreate;
  /* [v379] Tom tat tren may tu noi dung da duoc cap; khong gui file rieng tu len AI ngoai he thong. */
  function extractSummary(text, title) {
    var clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (!clean) return 'File không có chữ để tóm tắt.';
    var parts = clean.split(/(?<=[.!?…])\s+|\n+/).map(function (x) { return x.trim(); }).filter(function (x) { return x.length > 25; });
    if (!parts.length) return clean.slice(0, 600);
    var scored = parts.map(function (p, i) {
      var words = norm(p).split(' ');
      var score = Math.min(words.length, 40) / 40 + (i < 3 ? 0.6 : 0);
      return { p: p, score: score, i: i };
    }).sort(function (a, b) { return b.score - a.score; }).slice(0, 5)
      .sort(function (a, b) { return a.i - b.i; }).map(function (x) { return x.p; });
    return 'Tóm tắt nhanh ' + (title ? '"' + title + '": ' : '') + scored.join(' ').slice(0, 1100);
  }
  function connNotReady(id, emit) {
    var name = id === 'drive' ? 'Google Drive' : id === 'dropbox' ? 'Dropbox' : 'Notion';
    var say = emit ? function (msg, actions) { emit(msg, actions || []); } : function (msg) { replySpeak(msg); };
    if (!window.dkConn) { say(name + ' chưa sẵn sàng trong bản này.'); return true; }
    var st = window.dkConn.state(id);
    if (st === 'connected') return false;
    if (st === 'unconfigured') {
      say(id === 'dropbox'
        ? 'Dropbox chưa cấu hình phía DriveKit nên chưa kết nối được. Còn thiếu DROPBOX_APP_KEY và DROPBOX_APP_SECRET gắn vào máy chủ.'
        : 'Notion chưa cấu hình phía DriveKit nên chưa kết nối được. Cần tạo Notion public connection và gắn khóa vào máy chủ trước.');
      return true;
    }
    if (st === 'unknown' || st === 'checking') {
      window.dkConn.check(id, true).then(function () { say('Tôi vừa kiểm tra lại ' + name + '. Bạn gửi lại yêu cầu nhé.'); });
      if (!emit) { setTitle('Lumi'); setText('Đang kiểm tra kết nối ' + name + '…'); }
      return true;
    }
    var scopeText = id === 'drive' ? 'file bạn tự chọn' : id === 'dropbox' ? 'thư mục ứng dụng DriveKit trong Dropbox của bạn, không thấy file ngoài thư mục đó' : 'trang bạn chia sẻ';
    if (emit) {
      emit('Bạn chưa kết nối ' + name + '. Kết nối để tôi chỉ đọc ' + scopeText + ' không?', [
        { label:'Kết nối', run:function () { if (window.dkConn) window.dkConn.connect(id); } },
        { label:'Không', run:function () {} }
      ]);
      return true;
    }
    askConfirm(id === 'drive' ? 'drive_connect' : id === 'dropbox' ? 'dropbox_connect' : 'notion_connect',
      'Bạn chưa kết nối ' + name + '. Kết nối để tôi chỉ đọc ' + scopeText + ' không?',
      {}, { confirm: 'Kết nối' });
    return true;
  }
  /* [v380] Chat va voice dung chung intent Dropbox de gioi han App Folder noi giong nhau o hai duong. */
  function dropboxIntent(raw, t, emit) {
    var say = emit ? function (msg, actions) { emit(msg, actions || []); } : function (msg) { replySpeak(msg); };
    if (/(ket noi|mo) dropbox/.test(t) && !/(liet ke|danh sach|tom tat|doc|tao|ghi|luu)/.test(t)) {
      if (connNotReady('dropbox', emit)) return true;
      if (emit) { emit('Dropbox đã kết nối. Tôi chỉ thấy thư mục ứng dụng DriveKit.', [{ label:'Mở thư mục DriveKit', run:function () { if (window.dkConn) window.dkConn.openDropboxPage(); } }]); }
      else { closeLumi(); if (window.dkConn) window.dkConn.openDropboxPage(); }
      return true;
    }
    if (connNotReady('dropbox', emit)) return true;
    if (/(liet ke|danh sach|co file|nhung file|file nao)/.test(t)) {
      if (!emit) { setTitle('Dropbox'); setText('Đang xem thư mục DriveKit trên Dropbox…'); }
      window.dkConn.dropboxList().then(function (out) {
        if (!out.ok) { say((out.j && out.j.message) || 'Chưa lấy được danh sách file Dropbox.'); return; }
        var files = (out.j && out.j.files) || [];
        if (!files.length) { say('Thư mục DriveKit trên Dropbox chưa có file nào. File ngoài thư mục này tôi không thấy.'); return; }
        say('Thư mục DriveKit trên Dropbox có ' + files.length + ' mục: ' + files.slice(0, 10).map(function (f) { return f.name; }).join(', ') + (files.length > 10 ? ', và ' + (files.length - 10) + ' mục nữa' : '') + '.');
      }).catch(function () { say('Chưa lấy được danh sách file Dropbox do lỗi mạng.'); });
      return true;
    }
    if (/(tao|lap|luu|ghi).{0,40}(ghi chu|file|van ban|note)/.test(t) || /(tao|luu) .{0,40}dropbox/.test(t)) {
      var nameM = raw.match(/(?:tên|ten)\s+(.+?)(?:\s+nội dung|\s+noi dung|\s+trên dropbox|\s+tren dropbox|$)/i);
      var contentM = raw.match(/(?:nội dung|noi dung|:)\s*(.+)$/i);
      var name = nameM ? nameM[1].trim() : 'Ghi chú DriveKit.txt';
      var content = contentM ? contentM[1].trim() : '';
      if (!content) { say('Bạn nói rõ nội dung muốn lưu, ví dụ: tạo ghi chú tên Kế hoạch nội dung mai đi Đà Lạt trên Dropbox.'); return true; }
      if (emit) {
        emit('Tạo file "' + name + '" trong thư mục DriveKit trên Dropbox, nội dung: ' + content + ' — đúng không?', [
          { label:'Có', run:function () {
              window.dkConn.dropboxCreate(name, content).then(function (out) {
                emit(out.ok ? 'Đã tạo file "' + ((out.j.file && out.j.file.name) || name) + '" trong thư mục DriveKit trên Dropbox.' : ((out.j && out.j.message) || 'Chưa tạo được file trên Dropbox.'), []);
              }).catch(function () { emit('Chưa tạo được file Dropbox do lỗi mạng.', []); });
            } },
          { label:'Không', run:function () { emit('Đã hủy, chưa tạo file nào.', []); } }
        ]);
        return true;
      }
      askConfirm('dropbox_create', 'Tạo file "' + name + '" trong thư mục DriveKit trên Dropbox, nội dung: ' + content + ' — đúng không?',
        { name:name, content:content }, { confirm: 'Có', cancel: 'Không' });
      return true;
    }
    if (/(tom tat|doc|mo|noi dung)/.test(t)) {
      if (!emit) { setTitle('Dropbox'); setText('Đang xem thư mục DriveKit trên Dropbox…'); }
      window.dkConn.dropboxList().then(function (out) {
        if (!out.ok) { say((out.j && out.j.message) || 'Chưa lấy được danh sách file Dropbox.'); return; }
        var files = ((out.j && out.j.files) || []).filter(function (f) { return !f.isFolder; });
        if (!files.length) { say('Thư mục DriveKit trên Dropbox chưa có file nào để đọc. File ngoài thư mục này tôi không thấy.'); return; }
        var want = t.replace(/.*(tom tat|doc|mo) /, '').replace(/(file|tai lieu|tren dropbox|dropbox|trong thu muc drivekit|cho toi|giup toi)/g, '').trim();
        var file = null;
        if (want.length > 2) {
          for (var i = 0; i < files.length; i++) if (norm(files[i].name).indexOf(want) >= 0) { file = files[i]; break; }
        }
        if (!file && want.length > 2 && files.length > 1) {
          say('Tôi không thấy file khớp tên đó trong thư mục DriveKit. File đang có: ' + files.slice(0, 5).map(function (f) { return f.name; }).join(', ') + '. File ngoài thư mục DriveKit tôi không đọc được.');
          return;
        }
        file = file || files[0];
        if (!emit) setText('Đang đọc "' + file.name + '"…');
        window.dkConn.dropboxRead(file.path).then(function (r) {
          if (!r.ok) { say((r.j && r.j.message) || 'Chưa đọc được file này.'); return; }
          say(extractSummary(r.j.text, file.name));
        }).catch(function () { say('Chưa đọc được file Dropbox do lỗi mạng.'); });
      }).catch(function () { say('Chưa lấy được danh sách file Dropbox do lỗi mạng.'); });
      return true;
    }
    return false;
  }
  function driveSummarize(raw, t, emit) {
    var say = emit ? function (msg, actions) { emit(msg, actions || []); } : function (msg) { replySpeak(msg); };
    if (connNotReady('drive', emit)) return;
    if (!emit) { setTitle('Google Drive'); setText('Đang xem danh sách file bạn đã cấp…'); }
    window.dkConn.driveList().then(function (out) {
      var files = (out.j && out.j.selected) || [];
      if (!out.ok) { say((out.j && out.j.message) || 'Chưa lấy được danh sách file đã cấp.'); return; }
      if (!files.length) { say('Bạn chưa cấp file nào cho DriveKit. Vào My AI, mục Kết nối, Google Drive rồi bấm Chọn file, chọn đúng file muốn tôi đọc nhé. File chưa chọn tôi không thấy.'); return; }
      var want = t.replace(/.*(tom tat|doc|mo) /, '').replace(/(file|tai lieu|tren drive|google drive|da chon|cho toi|giup toi)/g, '').trim();
      var file = null;
      if (want.length > 2) {
        for (var i = 0; i < files.length; i++) if (norm(files[i].name).indexOf(want) >= 0) { file = files[i]; break; }
      }
      if (!file && want.length > 2 && files.length > 1) {
        say('Tôi chưa được cấp file khớp tên đó. File đã cấp gồm: ' + files.slice(0, 5).map(function (f) { return f.name; }).join(', ') + '. Bạn nói đúng tên một file trong số này, hoặc bấm Chọn file để cấp thêm.');
        return;
      }
      file = file || files[0];
      if (!emit) setText('Đang đọc "' + file.name + '"…');
      window.dkConn.driveRead(file.id).then(function (r) {
        if (!r.ok) { say((r.j && r.j.message) || 'Chưa đọc được file này.'); return; }
        say(extractSummary(r.j.text, file.name));
      }).catch(function () { say('Chưa đọc được file do lỗi mạng.'); });
    }).catch(function () { say('Chưa lấy được danh sách file đã cấp do lỗi mạng.'); });
  }
  function notionSummarize(raw, t, emit) {
    var say = emit ? function (msg, actions) { emit(msg, actions || []); } : function (msg) { replySpeak(msg); };
    if (connNotReady('notion', emit)) return;
    if (!emit) { setTitle('Notion'); setText('Đang xem trang bạn đã chia sẻ cho DriveKit…'); }
    window.dkConn.notionList().then(function (out) {
      var pages = (out.j && out.j.pages) || [];
      if (!out.ok) { say((out.j && out.j.message) || 'Chưa lấy được danh sách trang Notion đã chia sẻ.'); return; }
      if (!pages.length) { say('Chưa có trang Notion nào được chia sẻ cho DriveKit. Trong Notion, bạn mở trang muốn tôi đọc và chia sẻ cho kết nối DriveKit trước nhé.'); return; }
      var want = t.replace(/.*(tom tat|doc|tim|mo) /, '').replace(/(trang|notion|cho toi|giup toi)/g, '').trim();
      var page = null;
      if (want.length > 2) {
        for (var i = 0; i < pages.length; i++) if (norm(pages[i].title).indexOf(want) >= 0) { page = pages[i]; break; }
      }
      if (!page && want.length > 2 && pages.length > 1) {
        say('Trang đó chưa được chia sẻ cho DriveKit. Trang đã chia sẻ gồm: ' + pages.slice(0, 5).map(function (p) { return p.title; }).join(', ') + '.');
        return;
      }
      page = page || pages[0];
      if (!emit) setText('Đang đọc trang "' + page.title + '"…');
      window.dkConn.notionRead(page.id).then(function (r) {
        if (!r.ok) { say((r.j && r.j.message) || 'Chưa đọc được trang Notion này.'); return; }
        say(extractSummary(r.j.text, page.title));
      }).catch(function () { say('Chưa đọc được trang Notion do lỗi mạng.'); });
    }).catch(function () { say('Chưa lấy được danh sách trang Notion do lỗi mạng.'); });
  }
  function handleConnectionIntent(raw, t, emit) {
    var say = emit ? function (msg, actions) { emit(msg, actions || []); } : function (msg) { replySpeak(msg); };
    var confirm = function (kind, q, data, label) {
      if (emit) emit(q, [
        { label: label || 'Có', run:function () { confirmPendingAction(kind, data || {}); } },
        { label:'Không', run:function () { emit('Đã hủy.', []); } }
      ]);
      else askConfirm(kind, q, data || {}, { confirm: label || 'Có', cancel:'Không' });
    };
    if (/dropbox/.test(t) && dropboxIntent(raw, t, emit || null)) return true;
    if (/(chia se|gui) vi tri/.test(t) && /(nguoi than|danh ba|gia dinh|me|bo|anh|chi|em|vo|chong)/.test(t)) {
      var shareWhoM = t.match(/(?:cho|toi) (.+)$/);
      var shareWho = shareWhoM ? shareWhoM[1].replace(/^(nguoi than|danh ba|gia dinh)$/, '').trim() : '';
      if (emit) { if (shareWho) resolveContact(shareWho, 'share', raw, emit); else readContactsList(emit); }
      else askContacts(shareWho, 'share');
      return true;
    }
    if (/(chon file|cap file|mo google drive|ket noi google drive|ket noi drive)/.test(t)) {
      if (connNotReady('drive', emit)) return true;
      confirm('drive_pick', 'Tôi mở khung chọn file của Google để bạn chọn file cấp cho DriveKit đọc nhé? File không chọn tôi không thấy.', {}, 'Chọn file trên Drive');
      return true;
    }
    if (/(tao|lap).{0,20}(bang tinh|sheet|trang tinh)/.test(t) || /(tao|lap).{0,20}(tai lieu|file docs|docs|van ban)/.test(t)) {
      if (connNotReady('drive', emit)) return true;
      var isSheet = /(bang tinh|sheet|trang tinh)/.test(t);
      var nameM = raw.match(/(?:tên|ten)\s+(.+)$/i);
      var name = nameM ? nameM[1].trim() : (isSheet ? 'Bảng tính DriveKit' : 'Tài liệu DriveKit');
      confirm('drive_create', 'Tạo ' + (isSheet ? 'bảng tính' : 'tài liệu') + ' "' + name + '" trên Google Drive của bạn không?',
        { kind: isSheet ? 'sheet' : 'doc', name: name }, 'Có');
      return true;
    }
    if (/(ghi|them|viet).{0,30}(vao file|file da chon|tai lieu da chon)/.test(t)) {
      if (connNotReady('drive', emit)) return true;
      var contentM = raw.match(/(?:nội dung|noi dung|:)\s*(.+)$/i);
      var content = contentM ? contentM[1].trim() : '';
      if (!content) { say('Bạn nói rõ nội dung muốn ghi, ví dụ: ghi vào file đã chọn nội dung mai họp lúc 9 giờ.'); return true; }
      confirm('drive_append', 'Ghi thêm "' + content + '" vào cuối file bạn đã cấp gần nhất không? Tôi đọc file cũ rồi ghi lại kèm nội dung mới.',
        { content: content }, 'Có');
      return true;
    }
    if (/(drive|file da chon|tai lieu da chon)/.test(t) && /(tom tat|doc|mo|noi dung)/.test(t)) { driveSummarize(raw, t, emit); return true; }
    if (/notion/.test(t) && /(tao|lap).{0,20}trang/.test(t)) {
      if (connNotReady('notion', emit)) return true;
      var titleM = raw.match(/(?:tên|ten)\s+(.+)$/i);
      var title = titleM ? titleM[1].trim() : 'Trang DriveKit';
      confirm('notion_create', 'Tạo trang Notion "' + title + '" dưới trang bạn đã chia sẻ cho DriveKit không?',
        { title: title }, 'Có');
      return true;
    }
    if (/notion/.test(t)) { notionSummarize(raw, t, emit); return true; }
    return false;
  }
  function handleMcpIntent(raw, t) {
    if (/(tim tren web|tim kiem tren web|tim tren mang|tra cuu tren web|tra tren mang|^tra cuu |dung mcp search|mcp search|^search )/.test(t)) {
      var sq = t.replace(/^(hay |vui long )?(tim tren web|tim kiem tren web|tim tren mang|tra cuu tren web|tra tren mang|tra cuu|dung mcp search|mcp search|search)( cho toi| giup toi| ve| thong tin ve)?\s*/, '').trim();
      if (!sq) { replySpeak('Bạn nói rõ nội dung muốn tra cứu trên web nhé. Ví dụ: tìm trên web giá vàng hôm nay.'); return true; }
      runMcp('search.web', { query: sq }, raw, 'Search');
      return true;
    }
    if (/(metro|tau dien|cat linh|yen nghia|nhon|cau giay|kim ma|van mieu|ga ha noi)/.test(t) && /(mua ve|gia ve|gia metro|tien ve|ve metro|ve ngay|ve tuan|ve thang|ga metro|di metro|tu .+ den|gan nhat|bao nhieu|chi duong.*ga|dan duong.*ga)/.test(t)) {
      mcpPosition().then(function (pos) {
        runMcp('metro.plan', pos || {}, raw, 'Metro Việt Nam');
      });
      return true;
    }
    if (/(ve may bay|chuyen bay|bay tu|tim bay|dat ve bay)/.test(t)) {
      var fm = t.match(/tu (.+?) (?:den|toi) (.+)$/);
      if (!fm) { replySpeak('Bạn nói rõ điểm đi và điểm đến nhé. Ví dụ: tìm vé máy bay từ Sài Gòn đến Hà Nội ngày mai.'); return true; }
      var dep = mcpDateAt(raw, t, 0);
      var args = { flyFrom: cleanPlace(fm[1]), flyTo: cleanPlace(fm[2]), departureDate: mcpFlightDate(dep), adults: 1, currency: 'VND' };
      if (/(khu hoi|ve ve|tro ve)/.test(t)) args.returnDate = mcpFlightDate(mcpDateAt(raw, t, 1));
      var adults = t.match(/(\d+) nguoi/);
      if (adults) args.adults = Math.min(9, Math.max(1, Number(adults[1])));
      runMcp('flights.search', args, raw, 'Vé máy bay');
      return true;
    }
    if (/(khach san|phong nghi|dat phong|tim phong)/.test(t)) {
      var oi = t.lastIndexOf(' o ');
      var hm = oi >= 0 ? [null, t.slice(oi + 3)] : t.match(/khach san (.+)$/);
      var place = hm ? cleanPlace(hm[1].replace(/\btu\b.*$/, '').replace(/\b(la bao nhieu|bao nhieu|re nhat|hien tai|nam nguoi|hai nguoi|ba nguoi|bon nguoi|sau nguoi|bay nguoi|tam nguoi|chin nguoi|muoi nguoi)\b.*$/, '')) : '';
      if (!place) { replySpeak('Bạn nói rõ nơi muốn ở nhé. Ví dụ: tìm khách sạn ở Đà Lạt ngày mai, hai người.'); return true; }
      var arrival = mcpDateAt(raw, t, 0);
      var departure = mcpDateAt(raw, t, 1);
      if (departure <= arrival) departure = new Date(arrival.getFullYear(), arrival.getMonth(), arrival.getDate() + 1);
      var guests = t.match(/(\d+) nguoi/) || (function () { var wm = t.match(/\b(hai|ba|bon|nam|sau|bay|tam|chin|muoi) nguoi\b/); return wm ? [wm[0], { hai:2, ba:3, bon:4, nam:5, sau:6, bay:7, tam:8, chin:9, muoi:10 }[wm[1]]] : null; })();
      mcpPosition().then(function (pos) {
        var a = { query: place, arrival: mcpIsoDate(arrival), departure: mcpIsoDate(departure), adults: guests ? Math.min(10, Number(guests[1])) : 2, rooms: 1 };
        runMcp('hotels.search', a, raw, 'Khách sạn');
      });
      return true;
    }
    if (/(tao lich|them lich|dat lich|nhac lich|nhac toi)/.test(t)) {
      var cal = parseCalendarCreate(raw);
      if (!cal) { replySpeak('Bạn nói rõ tên việc và giờ nhé. Ví dụ: tạo lịch họp lúc 9 giờ ngày mai.'); return true; }
      askCalendarCreate(cal, raw);
      return true;
    }
    if (/(lich hom nay|lich ngay mai|lich sap toi|co lich gi|lich cua toi|su kien sap toi)/.test(t)) {
      var now = new Date();
      var until = new Date(now.getTime() + (/(ngay mai)/.test(t) ? 2 : 7) * 86400000);
      runMcp('calendar.list', { timeMin: now.toISOString(), timeMax: until.toISOString(), maxResults: 10 }, raw, 'Lịch của bạn');
      return true;
    }
    if (/(dung mcp|mcp ban do|ban do mcp)/.test(t)) {
      var q = t.replace(/.*(?:tim|kiem tra) /, '').trim();
      if (!q || q === t) { replySpeak('Bạn nói rõ địa điểm muốn tìm bằng MCP nhé.'); return true; }
      mcpPosition().then(function (pos) {
        runMcp('map.search_place', Object.assign({ query: q }, pos || {}), raw, 'Bản đồ & giao thông');
      });
      return true;
    }
    return false;
  }
  /* [v372] Khung ket noi phai hien truoc khi auth xong de nguoi dung khong tuong tinh nang bi mat. */
  /* [v379] Logo chi de nhan dien dich vu ket noi, khong ham y chung thuc DriveKit. */
  var DK_CONNECT_LOGOS = {
    calendar: '<svg viewBox="0 0 200 200" aria-hidden="true" focusable="false"><g><g transform="translate(3.75 3.75)"><path fill="#FFFFFF" d="M148.882,43.618l-47.368-5.263l-57.895,5.263L38.355,96.25l5.263,52.632l52.632,6.579l52.632-6.579l5.263-53.947L148.882,43.618z"/><path fill="#1A73E8" d="M65.211,125.276c-3.934-2.658-6.658-6.539-8.145-11.671l9.132-3.763c0.829,3.158,2.276,5.605,4.342,7.342c2.053,1.737,4.553,2.592,7.474,2.592c2.987,0,5.553-0.908,7.697-2.724s3.224-4.132,3.224-6.934c0-2.868-1.132-5.211-3.395-7.026s-5.105-2.724-8.5-2.724h-5.276v-9.039H76.5c2.921,0,5.382-0.789,7.382-2.368c2-1.579,3-3.737,3-6.487c0-2.447-0.895-4.395-2.684-5.855s-4.053-2.197-6.803-2.197c-2.684,0-4.816,0.711-6.395,2.145s-2.724,3.197-3.447,5.276l-9.039-3.763c1.197-3.395,3.395-6.395,6.618-8.987c3.224-2.592,7.342-3.895,12.342-3.895c3.697,0,7.026,0.711,9.974,2.145c2.947,1.434,5.263,3.421,6.934,5.947c1.671,2.539,2.5,5.382,2.5,8.539c0,3.224-0.776,5.947-2.329,8.184c-1.553,2.237-3.461,3.947-5.724,5.145v0.539c2.987,1.25,5.421,3.158,7.342,5.724c1.908,2.566,2.868,5.632,2.868,9.211s-0.908,6.776-2.724,9.579c-1.816,2.803-4.329,5.013-7.513,6.618c-3.197,1.605-6.789,2.421-10.776,2.421C73.408,129.263,69.145,127.934,65.211,125.276z"/><path fill="#1A73E8" d="M121.25,79.961l-9.974,7.25l-5.013-7.605l17.987-12.974h6.895v61.197h-9.895L121.25,79.961z"/><path fill="#EA4335" d="M148.882,196.25l47.368-47.368l-23.684-10.526l-23.684,10.526l-10.526,23.684L148.882,196.25z"/><path fill="#34A853" d="M33.092,172.566l10.526,23.684h105.263v-47.368H43.618L33.092,172.566z"/><path fill="#4285F4" d="M12.039-3.75C3.316-3.75-3.75,3.316-3.75,12.039v136.842l23.684,10.526l23.684-10.526V43.618h105.263l10.526-23.684L148.882-3.75H12.039z"/><path fill="#188038" d="M-3.75,148.882v31.579c0,8.724,7.066,15.789,15.789,15.789h31.579v-47.368H-3.75z"/><path fill="#FBBC04" d="M148.882,43.618v105.263h47.368V43.618l-23.684-10.526L148.882,43.618z"/><path fill="#1967D2" d="M196.25,43.618V12.039c0-8.724-7.066-15.789-15.789-15.789h-31.579v47.368H196.25z"/></g></g></svg>',
    drive: '<svg viewBox="0 0 87.3 78" aria-hidden="true" focusable="false"><path d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z" fill="#0066da"/><path d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0 -1.2 4.5h27.5z" fill="#00ac47"/><path d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z" fill="#ea4335"/><path d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z" fill="#00832d"/><path d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z" fill="#2684fc"/><path d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z" fill="#ffba00"/></svg>',
    dropbox: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="#0061ff" d="M12 1.8 4.8 6.3 12 10.8l7.2-4.5L12 1.8ZM1.2 8.6l7.2 4.5L12 10.8 4.8 6.3 1.2 8.6Zm21.6 0-3.6-2.3L12 10.8l3.6 2.3 7.2-4.5ZM8.4 15.4 1.2 10.9v5.4l7.2 4.5 3.6-2.3-3.6-3.1Zm7.2 0-3.6 3.1 3.6 2.3 7.2-4.5v-5.4l-7.2 4.5ZM12 19.6l-3.6 2.7h7.2L12 19.6Z"/></svg>',
    notion: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z"/></svg>'
  };
  var MCP_CONNECT_SECTIONS = [
    { title: 'Bản đồ & di chuyển', items: [
      { id: 'map', label: 'Map', bg: '#dff3e4', fg: '#159947', icon: '<path fill="#16a34a" stroke="none" d="M12 22s7.5-5.6 7.5-11.5a7.5 7.5 0 1 0-15 0C4.5 16.4 12 22 12 22Z"/><circle cx="12" cy="10.3" r="2.8" fill="#fff" stroke="none"/>' },
      { id: 'directions', label: 'Chỉ đường', bg: '#e1ecff', fg: '#2563eb', icon: '<circle cx="6" cy="19" r="2.4"/><circle cx="18" cy="5" r="2.4"/><path d="M8.4 19H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h.6"/>' },
      { id: 'metro', label: 'Metro Việt Nam', sub: 'TP.HCM 1 · Hà Nội 2A, 3.1; giá dự kiến, mua ở nơi bán', bg: '#eee7ff', fg: '#7c3aed', icon: '<rect x="6" y="3" width="12" height="14" rx="3"/><path d="M6 11h12M9 21l1.5-4M15 21l-1.5-4"/><circle cx="9.5" cy="14" r=".8" fill="currentColor"/><circle cx="14.5" cy="14" r=".8" fill="currentColor"/>' }
    ] },
    { title: 'Thông tin', items: [
      { id: 'weather', label: 'Thời tiết', bg: '#fff1d6', fg: '#d97706', icon: '<circle cx="8" cy="8" r="3.4" fill="#f59e0b" stroke="none"/><path fill="#38bdf8" stroke="none" d="M7 19h10.2a4.3 4.3 0 0 0 .7-8.5A6.2 6.2 0 0 0 6 13.2 3.8 3.8 0 0 0 7 19Z"/>' },
      { id: 'search', label: 'Search', bg: '#e0e7ff', fg: '#4f46e5', icon: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>' }
    ] },
    { title: 'Năng suất', items: [
      { id: 'lichduongviet', label: 'Lịch Đường Việt', bg: '#e8f0fe', fg: '#1a73e8', icon: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>' },
      { id: 'calendar', label: 'Google Calendar', bg: '#ffffff', fg: '#2563eb', icon: '' },
      { id: 'drive', label: 'Google Drive', bg: '#ffffff', fg: '#a16207', icon: '<path d="M8.5 4h7L21 14l-3 6H6l-3-6L8.5 4Z"/><path d="M3 14h18M8.5 4 12 14l3.5-10M12 14l-3 6"/>' },
      { id: 'notion', label: 'Notion', bg: '#ffffff', fg: '#000000', icon: '<path d="M6 3h9l4 4v14H6Z"/><path d="M15 3v4h4M9.5 17V8l6 9V8"/>' },
      { id: 'dropbox', label: 'Dropbox', bg: '#ffffff', fg: '#0061ff', icon: '' },
      { id: 'contacts', label: 'Danh bạ', bg: '#fff3e4', fg: '#ea580c', icon: '<path fill="#ea580c" stroke="none" d="M7 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path fill="#fff7ed" stroke="none" d="M5 7h15v3H5zM5 14h15v3H5z" opacity=".55"/><circle cx="12.5" cy="10.2" r="2.1" fill="#fff" stroke="none"/><path fill="#fff" stroke="none" d="M8.6 16.4c.7-1.7 2.1-2.5 3.9-2.5s3.2.8 3.9 2.5c-1.2.7-2.5 1-3.9 1s-2.7-.3-3.9-1Z"/><path d="M3.5 7h3M3.5 12h3M3.5 17h3" stroke="#c2410c" stroke-width="2.2"/>' }
    ] },
    { title: 'Du lịch', items: [
      { id: 'flights', label: 'Vé máy bay', bg: '#e0f2fe', fg: '#0284c7', icon: '<path fill="#0284c7" stroke="none" d="M21.5 15.5v-2l-8-4.5V4.2a1.7 1.7 0 0 0-3.4 0V9l-8 4.5v2l8-2.3v5l-2.3 1.6v1.7l4-1 4 1v-1.7l-2.3-1.6v-5l8 2.3Z"/>' },
      { id: 'hotels', label: 'Khách sạn', bg: '#ffe4e6', fg: '#e11d48', icon: '<path d="M5 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16M3 21h18M16 10h3a2 2 0 0 1 2 2v9"/><path d="M8 7h2M8 11h2M8 15h2M12 7h1M12 11h1M12 15h1"/>' }
    ] }
  ];
  function mcpConnectGroup(id) {
    var groups = (mcpStatusData && mcpStatusData.groups) || [];
    for (var i = 0; i < groups.length; i++) if (groups[i].id === id) return groups[i];
    return null;
  }
  function mcpConnectState(item) {
    if (item.id === 'lichduongviet') return { on:false, label:'Mở lịch' };
    if (item.id === 'calendar') {
      var cal = window.dkCalendarState ? window.dkCalendarState() : 'unknown';
      if (cal === 'connected') return { on:true, label:'Hủy kết nối' };
      if (cal === 'checking') return { on:false, label:'Kết nối', busy:true };
      return { on:false, label:'Kết nối', unknown:cal === 'unknown' };
    }
    if (item.id === 'drive' || item.id === 'notion' || item.id === 'dropbox') {
      var st = window.dkConn ? window.dkConn.state(item.id) : 'unknown';
      if (st === 'connected') return { on:true, label:'Hủy kết nối' };
      if (st === 'checking') return { on:false, label:'Kết nối', busy:true };
      return { on:false, label:'Kết nối', unknown:st === 'unknown', unconfigured:st === 'unconfigured' };
    }
    var on = toolOn(item.id);
    return { on:on, label:on ? 'Hủy kết nối' : 'Kết nối' };
  }

  /* Thong bao canh bao xac minh Google Calendar + khuyen khich Lich Duong Viet. */
  var GCAL_NOTICE_TEXT = 'Google có thể hiện cảnh báo ứng dụng chưa được xác minh khi kết nối. Lịch vẫn hoạt động bình thường, tôi đang tiến hành xác minh với Google để khắc phục cảnh báo này.';
  var GCAL_NOTICE_LICH = 'Bạn cũng có thể dùng Lịch Đường Việt ngay trong app, không cần kết nối, vẫn nhắc hẹn được cả khi đóng tab hoặc đóng app.';
  function gcalDoConnect(btn) {
    var cal = window.dkCalendarState ? window.dkCalendarState() : 'unknown';
    var go = function () {
      if (window.dkCalendarConnect) window.dkCalendarConnect();
      else if (window.dkConnectGoogleCalendar) window.dkConnectGoogleCalendar();
    };
    if (cal === 'unknown' && window.dkCalendarCheck) {
      if (btn) btn.disabled = true;
      window.dkCalendarCheck(true).then(function (next) {
        paintMcpStatus();
        if (next !== 'connected') go();
      });
      return;
    }
    go();
  }
  function showGcalNoticePopup(opts) {
    var old = document.getElementById('dkGcalNoticePopup');
    if (old) old.remove();
    var wrap = document.createElement('div');
    wrap.id = 'dkGcalNoticePopup';
    wrap.className = 'dk-gcal-popup-wrap';
    wrap.innerHTML = '<div class="dk-gcal-popup" role="dialog" aria-modal="true" aria-label="Kết nối Google Calendar">'
      + '<button type="button" class="dk-gcal-popup-x" data-gcal-popup="later" aria-label="Đóng"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>'
      + '<span class="dk-gcal-popup-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r=".6" fill="currentColor"/></svg></span>'
      + '<b>Kết nối Google Calendar</b>'
      + '<p>' + GCAL_NOTICE_TEXT + '</p><p>' + GCAL_NOTICE_LICH + '</p>'
      + '<button type="button" class="dk-gcal-popup-connect" data-gcal-popup="connect">Kết nối</button>'
      + '<button type="button" class="dk-gcal-popup-lich" data-gcal-popup="lich">Mở Lịch Đường Việt</button>'
      + '<button type="button" class="dk-gcal-popup-later" data-gcal-popup="later">Để sau</button>'
      + '</div>';
    document.body.appendChild(wrap);
    wrap.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('[data-gcal-popup]') : null;
      var act = t ? t.getAttribute('data-gcal-popup') : null;
      if (!act && e.target !== wrap) return;
      wrap.remove();
      if (act === 'connect') gcalDoConnect(null);
      else if (act === 'lich') { if (window.dkOpenLichDuongViet) window.dkOpenLichDuongViet(); }
      else if (opts && opts.onLater) opts.onLater();
    });
  }
  function paintMcpStatus() {
    var box = document.getElementById('dkMcpStatus');
    if (!box) return;
    var html = MCP_CONNECT_SECTIONS.map(function (group) {
      var rows = group.items.map(function (item) {
        var st = mcpConnectState(item);
        var sub = '';
        if (item.id === 'drive' && st.on) sub = '<button type="button" class="dk-connect-subbtn" data-connect-sub="drive">Chọn file trên Drive</button>';
        if (item.id === 'contacts' && st.on) sub = '<button type="button" class="dk-connect-subbtn" data-connect-sub="contacts">Thêm liên hệ</button>';
        if (item.id === 'dropbox' && st.on) sub = '<button type="button" class="dk-connect-subbtn" data-connect-sub="dropbox">Mở thư mục DriveKit</button>';
        var logo = DK_CONNECT_LOGOS[item.id];
        var iconHtml = logo
          ? '<span class="dk-connect-logo">' + logo + '</span>'
          : '<svg viewBox="0 0 24 24" fill="none" stroke="' + item.fg + '" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + item.icon + '</svg>';
        return '<div class="dk-connect-row" data-connect-row="' + item.id + '" data-connect-id="' + item.id + '">'
          + '<span class="dk-connect-icon" style="background:' + item.bg + '">' + iconHtml + '</span>'
          + '<span class="dk-connect-main"><b>' + item.label + '</b></span>'
          + '<button type="button" class="dk-connect-action' + (st.on ? ' dk-connect-danger' : '') + '" data-connect-action="' + item.id + '"'
          + (st.busy ? ' disabled aria-busy="true"' : '') + '>' + st.label + '</button>'
          + sub + '</div>';
      }).join('');
      return '<div class="dk-connect-section"><h4>' + group.title + '</h4><div class="dk-connect-card">' + rows + '</div></div>';
    }).join('');
    box.innerHTML = html;
    box.querySelectorAll('[data-connect-action]').forEach(function (btn) {
      btn.onclick = function (e) { e.stopPropagation(); mcpConnectAction(btn.getAttribute('data-connect-action'), btn); };
    });
    box.querySelectorAll('[data-connect-sub]').forEach(function (btn) {
      btn.onclick = function (e) {
        e.stopPropagation();
        var id = btn.getAttribute('data-connect-sub');
        if (!window.dkConn) return;
        if (id === 'drive') window.dkConn.openDrivePage();
        if (id === 'lichduongviet') { if (window.dkOpenLichDuongViet) window.dkOpenLichDuongViet(); return; }
        if (id === 'contacts') window.dkConn.openContactsPage();
        if (id === 'dropbox') window.dkConn.openDropboxPage();
      };
    });
    box.querySelectorAll('[data-connect-row]').forEach(function (row) {
      row.onclick = function () {
        var id = row.getAttribute('data-connect-row');
        if (id === 'lichduongviet') { if (window.dkOpenLichDuongViet) window.dkOpenLichDuongViet(); return; }
        if (!window.dkConn) return;
        if (id === 'contacts') window.dkConn.openContactsPage();
        if (id === 'drive' && mcpConnectState({ id:'drive' }).on) window.dkConn.openDrivePage();
        if (id === 'dropbox' && mcpConnectState({ id:'dropbox' }).on) window.dkConn.openDropboxPage();
      };
    });
  }
  function twoStepCancel(btn, run) {
    if (btn.textContent.trim() !== 'Chắc chắn hủy?') {
      btn.textContent = 'Chắc chắn hủy?';
      setTimeout(function () { if (btn.isConnected) paintMcpStatus(); }, 5000);
      return;
    }
    btn.disabled = true;
    run();
  }
  function mcpConnectAction(id, btn) {
    if (id === 'lichduongviet') {
      if (window.dkOpenLichDuongViet) window.dkOpenLichDuongViet();
      return;
    }
    if (id === 'calendar') {
      var cal = window.dkCalendarState ? window.dkCalendarState() : 'unknown';
      if (cal === 'connected') {
        twoStepCancel(btn, function () {
          var done = function () { paintMcpStatus(); };
          if (window.dkCalendarDisconnect) window.dkCalendarDisconnect().then(done, done); else done();
        });
        return;
      }
      showGcalNoticePopup();
      return;
    }
    if (id === 'drive' || id === 'notion' || id === 'dropbox') {
      if (!window.dkConn) return;
      var st = window.dkConn.state(id);
      if (st === 'connected') {
        twoStepCancel(btn, function () { window.dkConn.disconnect(id).then(paintMcpStatus, paintMcpStatus); });
        return;
      }
      if (st === 'unknown') {
        btn.disabled = true;
        window.dkConn.check(id, true).then(function (next) {
          paintMcpStatus();
          if (next !== 'connected' && next !== 'checking') window.dkConn.connect(id);
        });
        return;
      }
      window.dkConn.connect(id);
      return;
    }
    if (id === 'contacts') {
      if (!window.dkConn) return;
      if (toolOn('contacts')) window.dkConn.disableContactsFlow().then(paintMcpStatus);
      else window.dkConn.openContactsPage().then(paintMcpStatus);
      return;
    }
    if (!window.dkConn) return;
    btn.disabled = true;
    window.dkConn.setToolEnabled(id, !toolOn(id)).then(function () { paintMcpStatus(); });
  }
  function scheduleMcpStatusRetry() {
    if (mcpStatusTimer || mcpStatusRetry >= 20) return;
    mcpStatusRetry++;
    mcpStatusTimer = setTimeout(function () {
      mcpStatusTimer = null;
      renderMcpStatus(true);
    }, Math.min(1000, 350 + mcpStatusRetry * 60));
  }
  function renderMcpStatus(force) {
    var el = document.getElementById('dkMcpStatus');
    if (!el) return;
    paintMcpStatus();
    if (window.dkGcalCheckConnected) window.dkGcalCheckConnected().then(function () { paintMcpStatus(); }).catch(function () {});
    if (window.dkConn) { window.dkConn.check('drive', false); window.dkConn.check('notion', false); window.dkConn.check('dropbox', false); }
    if (mcpStatusBusy || (!force && mcpStatusData && Date.now() - mcpStatusAt < 60000)) return;
    if (!window.dkIdToken) {
      mcpStatusNote = mcpStatusRetry >= 20 ? 'Đăng nhập để xem trạng thái và quota MCP.' : 'Đang chờ đăng nhập…';
      paintMcpStatus(); scheduleMcpStatusRetry(); return;
    }
    mcpStatusBusy = true;
    Promise.resolve().then(function () { return window.dkIdToken(); }).then(function (idToken) {
      if (!idToken) {
        mcpStatusBusy = false;
        mcpStatusNote = mcpStatusRetry >= 20 ? 'Đăng nhập để xem trạng thái và quota MCP. FREE vẫn có 45 turn/tháng sau khi đăng nhập.' : 'Đang chờ đăng nhập…';
        paintMcpStatus(); scheduleMcpStatusRetry(); return null;
      }
      mcpStatusRetry = 0;
      return fetch('https://dk-mcp.minhadof1.workers.dev/api/mcp/status', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: idToken })
      }).then(function (r) { return r.json(); });
    }).then(function (d) {
      if (!d) return;
      mcpStatusBusy = false;
      if (!d.ok) throw new Error(d.error || 'status_error');
      mcpStatusData = d; mcpStatusAt = Date.now();
      mcpStatusNote = d.turnsLeft == null ? 'Admin không giới hạn turn, trừ 0 TC.' : 'Còn ' + d.turnsLeft + '/' + d.turnQuota + ' turn MCP kỳ này.';
      paintMcpStatus();
    }).catch(function () {
      mcpStatusBusy = false;
      mcpStatusNote = 'Chưa lấy được trạng thái MCP. Bấm Kiểm tra để thử lại.';
      paintMcpStatus();
    });
  }
  window.dkPaintMcpStatus = paintMcpStatus;
  window.dkMcpRefreshStatus = function () {
    mcpStatusAt = 0; mcpStatusRetry = 0;
    if (mcpStatusTimer) { clearTimeout(mcpStatusTimer); mcpStatusTimer = null; }
    renderMcpStatus(true);
  };
  /* [v373] Ket noi la trang rieng de My AI khong bi danh sach 8 muc chiem cho. */
  var connectReturnScroll = 0;
  window.dkOpenConnect = function () {
    var page = document.getElementById('dkConnectPage');
    var modal = document.getElementById('profileModal');
    if (!page) return;
    var body = modal && modal.querySelector('.profile-body');
    connectReturnScroll = body ? body.scrollTop : 0;
    if (modal) modal.style.visibility = 'hidden';
    page.hidden = false;
    requestAnimationFrame(function () { page.classList.add('open'); });
    renderMcpStatus(false);
    var back = document.getElementById('dkConnectBack');
    if (back) back.focus({ preventScroll: true });
  };
  window.dkCloseConnect = function () {
    var page = document.getElementById('dkConnectPage');
    var modal = document.getElementById('profileModal');
    if (!page) return;
    page.classList.remove('open');
    setTimeout(function () { page.hidden = true; }, 300);
    if (modal) {
      modal.style.visibility = '';
      var body = modal.querySelector('.profile-body');
      if (body) body.scrollTop = connectReturnScroll;
    }
    var entry = document.getElementById('dkConnectEntry');
    if (entry) entry.focus({ preventScroll: true });
  };

  /* [v385] Router AI o Worker map-birthday chon tool tu catalog; client chi thuc thi tool trong danh sach cho phep. */
  function routeOrAi(raw, t) {
    if (!window.dkIdToken) { aiAsk(raw); return; }
    setTitle('Lumi'); setText(raw); setWave('thinking'); setAiState('thinking');
    Promise.resolve(window.dkIdToken()).then(function (idToken) {
      if (!idToken) throw new Error('no_token');
      return fetch('https://map-birthday.anhminhadof123.workers.dev/api/lumi/route', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: idToken, query: raw }),
        signal: AbortSignal.timeout(15000)
      });
    }).then(function (r) { return r.json().catch(function () { return {}; }); }).then(function (j) {
      var tool = j && j.tool, args = (j && j.args) || {}, conf = Number(j && j.confidence) || 0;
      if (!j || !j.ok || !tool || tool === 'none' || conf < 0.55) { aiAsk(raw); return; }
      if (tool === 'news.traffic') { readNews('traffic'); return; }
      if (tool === 'news.finance') { readNews('finance'); return; }
      if (tool === 'drive.summarize') { driveSummarize(raw, t); return; }
      if (tool === 'notion.summarize') { notionSummarize(raw, t); return; }
      if (tool === 'calendar.create') {
        var start = args.start ? new Date(args.start) : null;
        var end = args.end ? new Date(args.end) : null;
        if (start && !isNaN(start) && args.summary) {
          askCalendarCreate({ title: String(args.summary), start: start, end: (end && !isNaN(end)) ? end : new Date(start.getTime() + 3600000) }, raw);
        } else {
          var cal = parseCalendarCreate(raw);
          if (cal) askCalendarCreate(cal, raw); else aiAsk(raw);
        }
        return;
      }
      if (tool === 'calendar.list') {
        var now = new Date();
        var days = Math.min(30, Math.max(1, Number(args.days) || 7));
        runMcp('calendar.list', { timeMin: now.toISOString(), timeMax: new Date(now.getTime() + days * 86400000).toISOString(), maxResults: 10 }, raw, 'Lịch của bạn');
        return;
      }
      if (tool === 'flights.search') {
        if (!args.flyFrom || !args.flyTo) { replySpeak('Bạn nói rõ điểm đi và điểm đến nhé. Ví dụ: tìm vé máy bay từ Sài Gòn đến Hà Nội ngày mai.'); return; }
        if (!args.departureDate) args.departureDate = mcpFlightDate(mcpDateAt(raw, t, 0));
        args.adults = Math.min(9, Math.max(1, Number(args.adults) || 1));
        args.currency = 'VND';
        runMcp(tool, args, raw, 'Vé máy bay');
        return;
      }
      if (tool === 'hotels.search') {
        if (!args.query) { replySpeak('Bạn nói rõ nơi muốn ở nhé. Ví dụ: tìm khách sạn ở Đà Lạt ngày mai, hai người.'); return; }
        if (!args.arrival) args.arrival = mcpIsoDate(mcpDateAt(raw, t, 0));
        if (!args.departure) args.departure = mcpIsoDate(mcpDateAt(raw, t, 1));
        args.adults = Math.min(10, Math.max(1, Number(args.adults) || 2));
        args.rooms = Math.min(5, Math.max(1, Number(args.rooms) || 1));
        runMcp(tool, args, raw, 'Khách sạn');
        return;
      }
      var titles = { 'metro.plan': 'Metro Việt Nam', 'weather.current': 'Thời tiết', 'weather.forecast': 'Thời tiết', 'map.search_place': 'Bản đồ & giao thông', 'map.nearby': 'Bản đồ & giao thông', 'map.traffic': 'Bản đồ & giao thông', 'search.web': 'Search' };
      if (titles[tool]) {
        if (tool === 'search.web' && !args.query) args.query = raw;
        mcpPosition().then(function (pos) {
          runMcp(tool, Object.assign({}, args, pos || {}), raw, titles[tool]);
        });
        return;
      }
      aiAsk(raw);
    }).catch(function () { aiAsk(raw); });
  }
  function handleCommand(raw) {
    var t = norm(raw);
    if (!t) { listenCommand(); return; }
    if (isSilence(raw)) { silenceNow(); return; }
    setHeard(raw); armIdle();
    if (state.speaking) stopSpeak();
    if (state.pending) {
      if (state.pending === 'incident' && /(danh ba|nguoi than|goi nguoi)/.test(t)) { altPending(); return; }
      if (state.pending === 'incident' && /(^| )sos( |$)|bat sos|phat sos/.test(t)) { confirmPending(true); return; }
      if (state.pending === 'mcp_actions' && /(vneid|vi en i di)/.test(t)) { altPending(); return; }
      if (state.pending === 'mcp_actions' && /(momo|mo mo|ha noi metro|hurc|hcmc|mua tai ga)/.test(t)) {
        var acts = state.pendingData && state.pendingData.actions;
        var want = /(momo|mo mo)/.test(t) ? 'momo' : /ha noi metro/.test(t) ? 'hanoi-metro' : /(hurc|hcmc)/.test(t) ? 'hurc' : 'station';
        var chosen = null;
        (acts || []).forEach(function (a) { if (a.id === want) chosen = a; });
        if (chosen) { state.pending = null; state.pendingData = null; if (ui) ui.box.querySelector('.dk-lumi-confirm').hidden = true; mcpOpenAction(chosen); return; }
      }
      if (state.pending === 'mcp_actions' && /metro/.test(t)) { confirmPending(true); return; }
      if (/^(co|dung|ok|oke)$/.test(t) || /(xac nhan|dong y|dung roi|phat di|gui di|mo di|mo danh ba|doc di)/.test(t)) { confirmPending(true); return; }
      if (/(huy|khong can|khong|thoi|dung)/.test(t)) { confirmPending(false); return; }
      speak('Bạn nói Có để tiếp tục, hoặc Không để bỏ.', listenCommand); return;
    }
    if (/(^| )(sos|cap cuu|cuu ho|phat sos)( |$)/.test(t) || t.indexOf('phat sos') >= 0) {
      askConfirm('sos', 'Bạn có muốn tôi phát SOS kèm vị trí của bạn không?');
      return;
    }
    if (!navigating() && dkExplicitRouteDest(raw)) {
      var routeDest = dkExplicitRouteDest(raw);
      askConfirm('multi_action', 'Chỉ đường đến ' + dkRouteDestLabel(routeDest) + ' phải không?', { run: function () {
        dkRunConfirmedRoute(raw).then(function (r) {
          if (!r || !r.found) replySpeak('Chưa tìm thấy ' + dkRouteDestLabel(routeDest) + ' trên bản đồ, bạn nói tên cụ thể hơn nhé.');
          else { setTitle('Lumi'); setText('Đã mở chỉ đường đến ' + (r.name || dkRouteDestLabel(routeDest)) + '.'); speak('Đã mở chỉ đường đến ' + (r.name || dkRouteDestLabel(routeDest)) + ', bạn xem tuyến rồi bấm Bắt đầu.', closeLumi); }
        }).catch(function () { replySpeak('Chưa mở được chỉ đường lúc này, bạn thử lại sau nhé.'); });
      } }, { confirm: 'Có, chỉ đường', cancel: 'Không' });
      return;
    }
    if (dkMultiIntent(raw, function (msg, actions) {
      var confirmAction = (actions || []).filter(function (a) { return /^Có/.test(a.label); })[0];
      if (confirmAction) {
        setTitle('Lumi'); setText(msg);
        askConfirm('multi_action', msg, { run: confirmAction.run }, { confirm: confirmAction.label, cancel: 'Không' });
      } else replySpeak(msg);
    })) return;
    var guide = incidentGuide(t);
    if (guide) {
      askConfirm('incident', guide, null, { confirm: 'Bật SOS', alt: 'Mở danh bạ', cancel: 'Không cần' });
      return;
    }
    if (tvIntent(raw, t, function (msg) { setTitle('Lumi'); setText(msg); speak(msg, closeLumi); })) return;
    if (/(live room|list room|phong live|phong truc tiep|tinh nang live|mo phong|vao phong|bat phong)/.test(t)) { openLiveRoom(); return; }
    if (/(tinh nang cuoc goi|mo cuoc goi|bat cuoc goi|mo goi|bat goi|cuoc goi len)/.test(t)) { openCallFeature(); return; }
    if (contactIntent(raw, t, null)) return;
    var gatedTool = toolForIntent(raw, t);
    if (gatedTool && !toolOn(gatedTool)) { askEnableTool(gatedTool, raw); return; }
    if (handleConnectionIntent(raw, t)) return;
    if (/(bat|mo) camera( bien bao)?/.test(t)) {
      var sw = document.getElementById('dkMenuCamSwitch');
      if (window.dkMenuCameraToggle && !(sw && sw.checked)) {
        closeLumi(); window.dkMenuCameraToggle(true);
        if (sw) sw.checked = true;
      } else if (sw && sw.checked) replySpeak('Camera biển báo đang bật rồi.');
      else replySpeak('Camera biển báo chưa sẵn sàng trong bản này.');
      return;
    }
    if (/^(dong|tat|thoi)( lai| di| nhe)?$/.test(t) || t.indexOf('dong lumi') >= 0 || t.indexOf('tat lumi') >= 0) { closeLumi(); return; }
    if (t.indexOf('dung doc') >= 0 || t === 'dung') { stopSpeak(); setText('Đã dừng đọc.'); listenCommand(); return; }
    if (/(^| )(quay lai|tro lai|ve danh sach)( |$)/.test(t) && state.items.length) {
      stopSpeak(); if (window.dkNewsTtsStop) window.dkNewsTtsStop();
      setBubble(false); showPage(false); setText('Chọn tin muốn nghe, hoặc nói xem thêm.'); listenCommand(); return;
    }
    if (t.indexOf('xem them') >= 0) { state.page++; showPage(true); return; }
    var m = t.match(/tin so ([1-5])/);
    if (m && state.items.length) {
      chooseItem(state.items[state.page * 5 + Number(m[1]) - 1], true, Number(m[1])); return;
    }
    if (/(gia vang|vang sjc|vnindex|vn index|thi truong chung khoan|chung khoan hom nay)/.test(t) && !/(tin|doc|mo|nghe).{0,12}(tai chinh|chung khoan)/.test(t)) { answerFinance(t); return; }
    if (/(tin tai chinh|doc tai chinh|mo tai chinh|nghe tai chinh)/.test(t)) { readNews('finance'); return; }
    if (/(^| )(tin|tinh) tuc( |$)/.test(t) || t.indexOf('doc tin') >= 0 || t.indexOf('nghe tin') >= 0
      || t.indexOf('co tin gi') >= 0 || t.indexOf('tin gi hom nay') >= 0 || t.indexOf('tin hom nay') >= 0
      || t.indexOf('tin moi nhat') >= 0 || t.indexOf('doc bao') >= 0) {
      if (!navigating() && t.indexOf('mo tin') >= 0 && window.dkNewsOpen) {
        closeLumi(); window.dkNewsOpen(); return;
      }
      readNews('traffic'); return;
    }
    if (t.indexOf('tom tat') >= 0) { window.dkLumiSummarizeArticle(); return; }
    if (/(gui|chia se) vi tri/.test(t)) {
      askConfirm('share_location', 'Bạn có muốn tôi chia sẻ vị trí hiện tại của bạn không?');
      return;
    }
    if (/^(goi|dien)( |$)/.test(t) || t.indexOf('goi dien') >= 0 || t.indexOf('goi cho') >= 0) {
      var digits = String(raw || '').replace(/[^0-9+]/g, '');
      var who = t.replace(/^(goi dien|goi|dien)( cho| toi| den)? ?/, '').trim();
      if (digits.replace(/\D/g, '').length >= 9) {
        askConfirm('call_number', 'Gọi số ' + digits + ' không? Tôi mở tab gọi điền sẵn số, bạn bấm Gọi bằng SIM để máy quay số.', { name: digits, phone: digits }, { confirm: 'Có', cancel: 'Không' });
      } else if (who) {
        askContacts(who);
      } else {
        askConfirm('call', 'Bạn có muốn tôi mở khung gọi không?', {});
      }
      return;
    }
    if (t.indexOf('camera phia truoc') >= 0 || t.indexOf('co camera') >= 0 || t.indexOf('camera gan') >= 0) {
      var cam = window.dkLumiCameraAhead ? window.dkLumiCameraAhead() : null;
      if (!cam) replySpeak('Chưa có vị trí GPS hoặc dữ liệu camera nên tôi chưa kiểm tra được.');
      else if (!cam.found) replySpeak('Phía trước trong 3 km không thấy camera nào trong dữ liệu của ứng dụng.');
      else replySpeak('Phía trước khoảng ' + (cam.distM >= 1000 ? (cam.distM / 1000).toFixed(1) + ' km' : cam.distM + ' mét') + ' có camera' + (cam.maxspeed ? ', giới hạn ' + cam.maxspeed + ' km trên giờ' : '') + '.');
      return;
    }
    if (/(doi tuyen|tuyen khac|duong khac|doi duong)/.test(t)) {
      if (window.dkLumiChangeRoute && window.dkLumiChangeRoute()) {
        setTitle('Lumi'); setText('Đã mở các tuyến khác, bạn chọn tuyến muốn đi.');
        speak('Đã mở các tuyến khác, bạn chọn tuyến muốn đi.', closeLumi);
      } else replySpeak('Chưa có điểm đến nên chưa đổi tuyến được. Bạn nói dẫn đường tới nơi muốn đi trước nhé.');
      return;
    }
    if (/(luu cho|luu vi tri|danh dau cho|ghi nho cho)/.test(t)) {
      var saveType = t.indexOf('nha') >= 0 ? 'home' : t.indexOf('cong ty') >= 0 ? 'company' : 'other';
      var saveLabel = saveType === 'home' ? 'nhà riêng' : saveType === 'company' ? 'công ty' : 'chỗ đã lưu';
      if (!window.dkLumiSaveHere) { replySpeak('Chưa lưu được lúc này, bạn thử lại sau nhé.'); return; }
      setTitle('Lumi'); setText('Đang lưu chỗ này…');
      window.dkLumiSaveHere(saveType).then(function (r) {
        if (r === 'ok') replySpeak('Đã lưu chỗ này làm ' + saveLabel + '.');
        else if (r === 'login') replySpeak('Bạn đăng nhập để lưu chỗ này nhé.');
        else if (r === 'nogps') replySpeak('Chưa có vị trí GPS nên chưa lưu được.');
        else replySpeak('Chưa lưu được lúc này, bạn thử lại sau nhé.');
      });
      return;
    }
    if (handleMcpIntent(raw, t)) return;
    if (!navigating() && /(^| )(ve nha|ve cong ty)( |$)/.test(t) && window.dkLumiLocalCommand) {
      var homeLabel = /ve cong ty/.test(t) ? 'Công ty' : 'Nhà riêng';
      askConfirm('multi_action', 'Chỉ đường đến ' + homeLabel + ' phải không?', { run: function () {
        var repliedHome = false;
        var actHome = window.dkLumiLocalCommand(raw, function (reply) { repliedHome = true; replySpeak(reply); });
        if (actHome && !repliedHome) { setTitle('Lumi'); setText('Đang chỉ đường đến ' + homeLabel + '.'); speak('Đang chỉ đường đến ' + homeLabel + ', bạn xem tuyến rồi bấm Bắt đầu.', closeLumi); }
      } }, { confirm: 'Có, chỉ đường', cancel: 'Không' });
      return;
    }
    /* [v350] Lenh tren may chay truoc de khong tru TC; chi cau ngoai he thong moi qua AI. */
    if (window.dkLumiLocalCommand) {
      var replied = false;
      var act = window.dkLumiLocalCommand(raw, function (reply) { replied = true; replySpeak(reply); });
      if (act) {
        if (!replied && (act === 'go_home' || act === 'go_company')) {
          setTitle('Lumi'); setText('Đang chỉ đường, bạn xem tuyến trên bản đồ rồi bấm Bắt đầu.');
          speak('Đang chỉ đường, bạn xem tuyến trên bản đồ rồi bấm Bắt đầu.', closeLumi);
        }
        return;
      }
    }
    if (!navigating() && /(chi duong|dan duong)/.test(t)) {
      replySpeak('Tôi chưa mở chỉ đường. Khi nào muốn đi, bạn nói rõ Chỉ đường đến một địa điểm cụ thể hoặc tọa độ cụ thể, tôi sẽ hỏi xác nhận trước khi làm.');
      return;
    }
    if (/(^| )(mo|bat|kich hoat|vao|chuyen sang|su dung)( |$)/.test(t) && (t.indexOf('tinh nang') >= 0 || t.indexOf('che do') >= 0 || /(^| )(mo|bat) .+ len$/.test(t))) {
      replySpeak('Tính năng đó tôi chưa làm được bằng giọng nói. Tôi chỉ bật được những tính năng đã nối thật: dẫn đường, tìm gần đây, còn bao xa, đổi tuyến, dừng dẫn đường, thời tiết, tin tức, tài chính, vé máy bay, khách sạn, Metro, lịch, tóm tắt bài, camera biển báo, truyền hình, cuộc gọi, Live Room, danh bạ, SOS, lưu nhà và về nhà.');
      return;
    }
    var semHit = dkIntentClassify(raw);
    if (semHit && semHit.score >= 2 && (semHit.id === 'news' || semHit.id === 'traffic')) { dkIntentRemember(semHit); readNews('traffic'); return; }
    if (semHit && semHit.score >= 2 && semHit.id === 'finance' && /(tin|doc|mo|nghe)/.test(t)) { dkIntentRemember(semHit); readNews('finance'); return; }
    if (semHit && semHit.score >= 2 && (semHit.id === 'lunar' || semHit.id === 'calendar')) {
      dkIntentRemember(semHit);
      if (window.dkOpenLichDuongViet) { closeLumi(); window.dkOpenLichDuongViet(); }
      else replySpeak('Lịch Đường Việt chưa sẵn sàng trong bản này.');
      return;
    }
    if (dkIntentNeedsBig(raw) && window.dkAiClassifyIntent) {
      setTitle('Lumi'); setText(raw); setWave('thinking'); setAiState('thinking');
      window.dkAiClassifyIntent(raw).then(function (intent) {
        if (intent === 'news' || intent === 'traffic') { readNews('traffic'); return; }
        if (intent === 'finance') { readNews('finance'); return; }
        if ((intent === 'lunar' || intent === 'calendar') && window.dkOpenLichDuongViet) { closeLumi(); window.dkOpenLichDuongViet(); return; }
        routeOrAi(raw, t);
      }).catch(function () { routeOrAi(raw, t); });
      return;
    }
    routeOrAi(raw, t);
  }

  function scheduleRestart() {
    clearTimeout(state.restartTimer);
    if (state.blocked || document.hidden) return;
    if (!enabled() && state.mode !== 'command') return;
    state.restartTimer = setTimeout(startListen, state.restartDelay);
    state.restartDelay = Math.min(state.restartDelay * 2, 5000);
  }
  function recognition() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { setStatus('Trình duyệt không hỗ trợ nghe câu gọi.'); return null; }
    if (state.rec) return state.rec;
    var rec = new SR();
    rec.lang = 'vi-VN'; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 5;
    rec.onstart = function () {
      state.listening = true; state.starting = false; state.restartDelay = 400;
      if (state.mode === 'wake') setStatus('Đang nghe câu gọi… nói “Ê Lumi”.');
    };
    rec.onresult = function (e) {
      state.restartDelay = 400;
      for (var i = e.resultIndex; i < e.results.length; i++) {
        var res = e.results[i];
        if (state.mode === 'wake') {
          if (isSilence(res[0].transcript || '')) { silenceNow(); return; }
          for (var a = 0; a < res.length; a++) {
            var hit = matchWake(res[a].transcript || '');
            if (hit) {
              state.wakeAt = Date.now();
              openLumi();
              if (hit.rest) queueCommand(hit.rest, false);
              return;
            }
          }
        } else if (ui && !ui.box.hidden) {
          queueCommand(res[0].transcript || '', res.isFinal);
        }
      }
    };
    rec.onend = function () {
      state.listening = false; state.starting = false;
      scheduleRestart();
    };
    rec.onerror = function (e) {
      state.listening = false; state.starting = false;
      var err = e && e.error;
      if (err === 'not-allowed' || err === 'service-not-allowed') {
        state.blocked = true;
        setStatus('Chưa cấp quyền micro. Chạm màn hình hoặc tắt rồi bật lại “Nghe câu gọi Lumi” và cho phép micro.');
      } else if (err === 'audio-capture') {
        state.blocked = true;
        setStatus('Không tìm thấy micro trên máy này.');
      } else if (err === 'network') {
        setStatus('Mất kết nối nghe, đang thử lại…');
      } else if (err === 'no-speech') {
        if (state.mode === 'wake') setStatus('Đang nghe câu gọi… nói “Ê Lumi”.');
      } else if (err && err !== 'aborted') {
        setStatus('Nghe câu gọi bị gián đoạn, đang thử lại…');
      }
    };
    state.rec = rec;
    return rec;
  }
  function startListen() {
    var rec = recognition();
    if (!rec || state.listening || state.starting || state.blocked) return;
    try { state.starting = true; rec.start(); }
    catch (e) { state.starting = false; scheduleRestart(); }
  }
  function retryListen() {
    if (!enabled() || state.listening || state.starting) return;
    if (state.blocked && Date.now() - state.lastRetry < 10000) return;
    state.lastRetry = Date.now();
    state.blocked = false; state.restartDelay = 400;
    startListen();
  }
  function listenCommand() {
    if (!state.cmdFinal && !state.cmdInterim) setHeard('');
    state.mode = 'command';
    state.blocked = false;
    setAiState('listening');
    startListen();
  }

  /* My AI: bat nghe cau goi + cau goi tu chinh, luu tren may. */
  function renderMyAI() {
    var list = document.getElementById('dkLumiWakeList');
    var sw = document.getElementById('dkLumiEnabled');
    if (sw) sw.checked = enabled();
    var st = document.getElementById('dkLumiStatus');
    if (st) st.textContent = state.statusText || (enabled() ? 'Đang nghe câu gọi… nói “Ê Lumi”.' : 'Đang tắt nghe câu gọi.');
    renderMcpStatus(false);
    if (!list) return;
    var custom = customWake();
    list.innerHTML = DEFAULT_WAKE.map(function (p) {
      return '<span class="dk-lumi-tag">' + esc(p.replace('chao', 'chào').replace('e lumi', 'ê lumi')) + '</span>';
    }).join('') + custom.map(function (p, i) {
      return '<span class="dk-lumi-tag dk-lumi-tag-custom">' + esc(p)
        + ' <button type="button" data-del="' + i + '" aria-label="Xóa câu gọi">✕</button></span>';
    }).join('');
    list.querySelectorAll('[data-del]').forEach(function (b) {
      b.onclick = function () {
        var a = customWake(); a.splice(Number(b.dataset.del), 1);
        localStorage.setItem('dk_lumi_wake_custom', JSON.stringify(a));
        renderMyAI();
      };
    });
  }
  window.dkLumiToggleEnabled = function (on) {
    localStorage.setItem('dk_lumi_enabled', on ? '1' : '0');
    state.blocked = false; state.restartDelay = 400;
    if (on) { state.mode = 'wake'; setStatus('Đang mở micro…'); startListen(); }
    else {
      clearTimeout(state.restartTimer);
      if (state.rec) { try { state.rec.stop(); } catch (e) {} }
      state.listening = false; state.starting = false;
      setStatus('Đang tắt nghe câu gọi.');
    }
    renderMyAI();
  };
  window.dkLumiAddWake = function () {
    var input = document.getElementById('dkLumiWakeInput');
    if (!input) return;
    var v = input.value.trim().slice(0, 40);
    if (!v) return;
    var a = customWake();
    if (a.length >= 10) return;
    if (a.map(norm).indexOf(norm(v)) < 0 && DEFAULT_WAKE.indexOf(norm(v)) < 0) a.push(v);
    localStorage.setItem('dk_lumi_wake_custom', JSON.stringify(a));
    input.value = '';
    renderMyAI();
  };

  /* Trong bai viet: doc khi dang chi duong (he thong doc) + tom tat (AI). */
  window.dkLumiReadArticle = function () {
    var text = window.dkNewsArticleTextGet ? window.dkNewsArticleTextGet() : '';
    if (navigating()) {
      if (window.dkNewsReaderClose) window.dkNewsReaderClose();
      if (window.dkNewsClose) window.dkNewsClose();
      var u = buildUI();
      u.box.hidden = false;
      u.box.classList.remove('dk-lumi-full'); u.box.classList.add('dk-lumi-mini');
      setBubble(true);
      setTitle('Đang đọc khi chỉ đường'); setText(text.slice(0, 120));
      u.box.querySelector('.dk-lumi-list').innerHTML = '';
      listenCommand();
    }
    if (window.dkNewsListenToggle) window.dkNewsListenToggle();
    else if (text) speak(text);
  };
  window.dkLumiSummarizeArticle = function () {
    var text = window.dkNewsArticleTextGet ? window.dkNewsArticleTextGet() : '';
    var box = document.getElementById('dkLumiSummary');
    if (!text) { if (box) { box.hidden = false; box.textContent = 'Bài chưa tải xong, chờ một chút rồi thử lại.'; } return; }
    if (box) { box.hidden = false; box.textContent = 'Lumi đang tóm tắt…'; }
    if (!window.dkAiAskText) { if (box) box.textContent = 'AI chưa sẵn sàng, thử lại sau.'; return; }
    window.dkAiAskText('Tóm tắt bài tin sau bằng tiếng Việt trong tối đa 5 câu, chỉ dùng nội dung bài. Không dùng markdown, dấu sao hay emoji:\n\n' + text.slice(0, 6000))
      .then(function (reply) {
        reply = cleanText(reply);
        if (box) box.textContent = reply;
        if (navigating()) { setTitle('Lumi tóm tắt'); setText(reply); }
        speak(reply);
      }).catch(function (e) {
        var msg = e && e.message === 'TC_INSUFFICIENT' ? 'Tài khoản chưa đủ TC để tóm tắt bằng AI.' : e && e.message === 'TC_LOGIN_REQUIRED' ? 'Bạn đăng nhập để tóm tắt bằng AI nhé.' : 'AI chưa tóm tắt được, thử lại sau.';
        if (box) box.textContent = msg;
      });
  };

  document.addEventListener('visibilitychange', function () { if (!document.hidden) retryListen(); });
  document.addEventListener('pointerdown', retryListen, { passive: true });
  document.addEventListener('DOMContentLoaded', function () {
    buildUI(); renderMyAI();
    if (enabled()) startListen();
  });
  if (document.readyState !== 'loading') { buildUI(); renderMyAI(); if (enabled()) startListen(); }
})();
