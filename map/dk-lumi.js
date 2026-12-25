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
    state.speaking = true; state.lastSpoken = norm(text); state.speakUntil = Date.now() + 60000; setWave('speaking');
    var u = new SpeechSynthesisUtterance(cleanText(text).replace(/\s*\n\s*/g, ' '));
    u.lang = 'vi-VN';
    var vs = speechSynthesis.getVoices().filter(function (v) { return /^vi/i.test(v.lang || ''); });
    if (vs.length) u.voice = vs[0];
    u.onend = u.onerror = function () { state.speaking = false; state.speakUntil = Date.now() + 1200; clearCmd(); setWave('listening'); armIdle(); if (done) done(); };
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
      + '<div class="dk-lumi-heard"></div>'
      + '<div class="dk-lumi-title">Lumi đang nghe…</div><div class="dk-lumi-text"></div>'
      + '<div class="dk-lumi-wave"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>'
      + '<div class="dk-lumi-list"></div>'
      + '<div class="dk-lumi-confirm" hidden><button type="button" data-a="confirm">Xác nhận</button>'
      + '<button type="button" data-a="alt" hidden></button>'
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
  function askContacts(who) {
    askConfirm('contacts', 'Bạn có muốn tôi mở danh bạ để bạn chọn số' + (who ? ' của ' + who : ' người thân') + ' không? Trình duyệt sẽ hỏi cấp quyền, tôi không đọc ngầm danh bạ.', { who: who || '' }, { confirm: 'Mở danh bạ' });
  }
  function openContacts(data) {
    if (!navigator.contacts || !navigator.contacts.select) {
      replySpeak('Trình duyệt này không cho ứng dụng mở danh bạ. Bạn mở ứng dụng danh bạ của máy để gọi người thân, hoặc nói mở tính năng cuộc gọi để gọi tài xế gần đây.');
      return;
    }
    setTitle('Lumi'); setText('Đang mở danh bạ, bạn chọn người muốn gọi…');
    navigator.contacts.select(['name', 'tel'], { multiple: false }).then(function (list) {
      var c = list && list[0];
      var tel = c && c.tel && c.tel[0] ? String(c.tel[0]).replace(/[^0-9+]/g, '') : '';
      var name = c && c.name && c.name[0] ? String(c.name[0]) : (data && data.who) || 'người thân';
      if (!tel) { replySpeak('Chưa chọn được số nào trong danh bạ.'); return; }
      askConfirm('call', 'Bạn có muốn tôi gọi ' + name + ' số ' + tel + ' không?', { phone: tel });
    }).catch(function () {
      if (data && data.tried) { replySpeak('Chưa mở được danh bạ. Bạn thử bấm nút Mở danh bạ trên màn hình nhé.'); return; }
      askConfirm('contacts', 'Trình duyệt cần bạn chạm để cấp quyền danh bạ. Bấm nút Mở danh bạ trên màn hình nhé.', { who: (data && data.who) || '', tried: true }, { confirm: 'Mở danh bạ' });
    });
  }
  function altPending() {
    var kind = state.pending; var data = state.pendingData;
    state.pending = null; state.pendingData = null;
    if (ui) ui.box.querySelector('.dk-lumi-confirm').hidden = true;
    if (kind === 'incident') askContacts('');
    else if (kind === 'mcp_actions' && data && data.actions && data.actions[1]) mcpOpenAction(data.actions[1]);
  }
  function incidentGuide(t) {
    var safe = 'Bạn tấp xe vào lề an toàn, bật đèn cảnh báo, ra khỏi xe ở phía xa dòng xe chạy nếu an toàn. ';
    if (/(tai nan|va cham|bi thuong|chay mau|ngat|dau nguc|kho tho)/.test(t))
      return safe + 'Nếu có người bị thương, gọi ngay 115 cấp cứu và 113 công an, không tự di chuyển người bị thương nặng. Bạn muốn tôi bật SOS hay mở danh bạ gọi người thân?';
    if (/(chay xe|xe chay|boc khoi|mui chay)/.test(t))
      return 'Bạn dừng xe ngay nơi an toàn, tắt máy, mọi người ra khỏi xe và tránh xa xe. Gọi 114 cứu hỏa nếu cháy thật. Bạn muốn tôi bật SOS hay mở danh bạ gọi người thân?';
    if (/(thung lop|no lop|xep lop|vo lop)/.test(t))
      return safe + 'Đặt biển cảnh báo sau xe rồi mới thay lốp dự phòng, hoặc gọi cứu hộ nếu không thay được. Bạn muốn tôi bật SOS hay mở danh bạ gọi người thân?';
    if (/(het xang|het dien|het pin xe)/.test(t))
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
      if (kind === 'mcp_calendar_connect_create' || kind === 'mcp_calendar_create') {
        try { localStorage.removeItem('dk_gcal_pending_create'); } catch (e) {}
      }
      if (kind === 'read_news' && state.items.length) { showPage(false); setText('Chọn tin muốn nghe, hoặc nói xem thêm.'); listenCommand(); return; }
      setText('Đã hủy.'); speak('Đã hủy.', listenCommand); return;
    }
    if (kind === 'read_news') { playItem(data && data.item); return; }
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
      replySpeak('Tôi mở Google để xin quyền Calendar. Cấp quyền xong, lịch "' + data.args.summary + '" sẽ được tạo ngay.');
      setTimeout(function () {
        if (window.dkConnectGoogleCalendar() === false) {
          try { localStorage.removeItem('dk_gcal_pending_create'); } catch (e) {}
        }
      }, 1400);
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
    state.busy = true; setWave('thinking');
    setTitle('Lumi đang trả lời…'); setText(text);
    var ask = window.dkAiAskText;
    if (!ask) { state.busy = false; setText('AI chưa sẵn sàng, thử lại sau.'); return; }
    var deep = /chuyên sâu|chuyen sau|phân tích sâu|phan tich sau/i.test(text);
    var searchPromise = (window.dkAiNeedsSearch && window.dkAiNeedsSearch(text) && window.dkAiSearchContext)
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
        reply = 'Việc đó tôi chưa làm được bằng giọng nói. Tôi làm được: dẫn đường, tìm gần đây, còn bao xa, đổi tuyến, dừng dẫn đường, thời tiết, tin tức, tài chính, vé máy bay, khách sạn, Metro, lịch, tóm tắt bài, camera biển báo, cuộc gọi, Live Room, danh bạ, SOS, lưu nhà và về nhà.';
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
      if (window.dkLumiNavigate) window.dkLumiNavigate('dẫn đường tới ' + (action.label || 'điểm đã chọn'));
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
  function renderMcpResult(data, title) {
    var u = buildUI();
    u.box.hidden = false;
    u.box.classList.toggle('dk-lumi-full', !navigating());
    u.box.classList.toggle('dk-lumi-mini', navigating());
    setBubble(false); setTitle(title || 'Lumi');
    setText(data.spoken || 'Đã có kết quả.');
    var list = u.box.querySelector('.dk-lumi-list');
    var items = data.items || [];
    list.innerHTML = items.map(function (it, i) {
      return '<button type="button" class="dk-lumi-item dk-mcp-item" data-i="' + i + '">' + (it.image ? '<img class="dk-mcp-thumb" src="' + esc(it.image) + '" alt="" loading="lazy">' : '') + '<b>' + esc(it.title) + '</b>'
        + (it.detail ? '<small>' + esc(it.detail) + '</small>' : '')
        + (it.actionLabel ? '<small class="dk-mcp-action-label">' + esc(it.actionLabel) + '</small>' : '') + '</button>';
    }).join('')
      + (data.actions && data.actions.length ? '<div class="dk-mcp-actions">' + data.actions.map(function (a, i) {
          return '<button type="button" data-action="' + i + '">' + esc(a.label) + '</button>';
        }).join('') + '</div>' : '')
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
    list.querySelectorAll('[data-action]').forEach(function (b) {
      b.onclick = function () {
        var a = data.actions[Number(b.dataset.action)];
        askConfirm('mcp_action', 'Bạn có muốn ' + a.label.toLowerCase() + ' không?' + (a.hint ? ' ' + a.hint : ''), { action: a }, { confirm: 'Mở' });
      };
    });
    speak(data.spoken || 'Đã có kết quả.', function () {
      if (data.actions && data.actions.length) {
        askConfirm('mcp_actions', data.askOpen || 'Bạn có muốn chuyển sang ứng dụng mua vé không?', { actions: data.actions },
          { confirm: data.actions[0].label.replace(/^Mở /, ''), alt: data.actions[1] ? data.actions[1].label.replace(/^Mở /, '') : '', cancel: 'Không' });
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
    state.busy = true; setWave('thinking'); setTitle(title || 'Lumi đang tra cứu…'); setText(query);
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
    var triggers = [['tao', 'lich'], ['them', 'lich'], ['dat', 'lich'], ['nhac', 'lich'], ['nhac', 'toi']];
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
    var dropSeq = [['toi', 'nay'], ['hom', 'nay'], ['sang', 'nay'], ['chieu', 'nay'], ['ngay', 'mai'], ['ngay', 'mot'], ['tuan', 'sau'], ['vao', 'luc']];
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
  function handleMcpIntent(raw, t) {
    if (/(tim tren web|tim kiem tren web|tim tren mang|tra cuu tren web|tra tren mang|^tra cuu |dung mcp search|mcp search|^search )/.test(t)) {
      var sq = t.replace(/^(hay |vui long )?(tim tren web|tim kiem tren web|tim tren mang|tra cuu tren web|tra tren mang|tra cuu|dung mcp search|mcp search|search)( cho toi| giup toi| ve| thong tin ve)?\s*/, '').trim();
      if (!sq) { replySpeak('Bạn nói rõ nội dung muốn tra cứu trên web nhé. Ví dụ: tìm trên web giá vàng hôm nay.'); return true; }
      runMcp('search.web', { query: sq }, raw, 'Search');
      return true;
    }
    if (/(metro|tau dien)/.test(t) && /(mua ve|gia ve|ve metro|ga metro|di metro|tu .+ den|gan nhat)/.test(t)) {
      mcpPosition().then(function (pos) {
        runMcp('metro.plan', pos || {}, raw, 'Metro TP.HCM');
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
      var hm = t.match(/(?:o|tai) (.+)$/) || t.match(/khach san (.+)$/);
      var place = hm ? cleanPlace(hm[1].replace(/\btu\b.*$/, '')) : '';
      if (!place) { replySpeak('Bạn nói rõ nơi muốn ở nhé. Ví dụ: tìm khách sạn ở Đà Lạt ngày mai, hai người.'); return true; }
      var arrival = mcpDateAt(raw, t, 0);
      var departure = mcpDateAt(raw, t, 1);
      if (departure <= arrival) departure = new Date(arrival.getFullYear(), arrival.getMonth(), arrival.getDate() + 1);
      var guests = t.match(/(\d+) nguoi/);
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
  var MCP_CONNECT_SECTIONS = [
    { title: 'Bản đồ & di chuyển', items: [
      { id: 'map', label: 'Map', sub: 'Tìm địa điểm, địa chỉ và giao thông', bg: '#dff3e4', fg: '#159947', icon: '<path d="M12 21s7-5.1 7-11a7 7 0 1 0-14 0c0 5.9 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/>' },
      { id: 'directions', label: 'Chỉ đường', sub: 'Tính tuyến và thời gian tới nơi', bg: '#e1ecff', fg: '#2563eb', icon: '<circle cx="6" cy="19" r="2.4"/><circle cx="18" cy="5" r="2.4"/><path d="M8.4 19H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h.6"/>' },
      { id: 'metro', label: 'Metro TP.HCM', sub: 'Ước tính ga, giá vé; mua ở app nơi bán', bg: '#eee7ff', fg: '#7c3aed', icon: '<rect x="6" y="3" width="12" height="14" rx="3"/><path d="M6 11h12M9 21l1.5-4M15 21l-1.5-4"/><circle cx="9.5" cy="14" r=".8" fill="currentColor"/><circle cx="14.5" cy="14" r=".8" fill="currentColor"/>' }
    ] },
    { title: 'Thông tin', items: [
      { id: 'weather', label: 'Thời tiết', sub: 'Hiện tại và dự báo tại một nơi', bg: '#fff1d6', fg: '#d97706', icon: '<path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 12 3.5 3.5 0 0 0 7 18Z"/>' },
      { id: 'search', label: 'Search', sub: 'Tìm thông tin trên web có nguồn', bg: '#e0e7ff', fg: '#4f46e5', icon: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>' }
    ] },
    { title: 'Năng suất', items: [
      { id: 'calendar', label: 'Google Calendar', sub: 'FREE đọc lịch; gói trả phí tạo/xóa', bg: '#ffffff', fg: '#2563eb', icon: '' }
    ] },
    { title: 'Du lịch', items: [
      { id: 'flights', label: 'Vé máy bay', sub: 'Chỉ tìm/so sánh vé; đặt ở nơi bán', bg: '#e0f2fe', fg: '#0284c7', icon: '<path d="M2.5 12 21 3l-6.5 18-3-7.5L2.5 12Z"/><path d="m11.5 13.5 4-4"/>' },
      { id: 'hotels', label: 'Khách sạn', sub: 'Chỉ tìm/so sánh giá; đặt ở nơi bán', bg: '#ffe4e6', fg: '#e11d48', icon: '<path d="M5 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16M3 21h18M16 10h3a2 2 0 0 1 2 2v9"/><path d="M8 7h2M8 11h2M8 15h2M12 7h1M12 11h1M12 15h1"/>' }
    ] }
  ];
  function mcpConnectGroup(id) {
    var groups = (mcpStatusData && mcpStatusData.groups) || [];
    for (var i = 0; i < groups.length; i++) if (groups[i].id === id) return groups[i];
    return null;
  }
  function mcpConnectState(item, group) {
    /* [v375] Trang thai Calendar lay tu token that phia may chu, khong suy tu nhom oauth co dinh. */
    /* [v378] Nut Calendar chi theo trang thai may chu dung chung voi Lumi, co tren may khong du de hien Ngat ket noi. */
    if (item.id === 'calendar') {
      var gs = window.dkGcalCurrentState ? window.dkGcalCurrentState() : 'checking';
      if (gs === 'checking') return { label: 'Đang kiểm tra kết nối Google Calendar', action: 'Đang kiểm tra…', disabled: true };
      if (gs === 'connected') return { label: 'Đã kết nối Google Calendar', action: 'Ngắt kết nối', disabled: false, danger: true };
      if (gs === 'unknown') return { label: 'Không kiểm tra được trạng thái Calendar', action: 'Kiểm tra lại', disabled: false };
      return { label: window.dkGcalReason === 'reauth_required' ? 'Quyền Google Calendar đã hết hiệu lực, cần kết nối lại' : 'Chưa kết nối Google Calendar', action: 'Kết nối', disabled: false };
    }
    if (!group) return { label: 'Chưa kiểm tra được trạng thái', action: item.id === 'calendar' ? 'Kết nối' : 'Xem', disabled: false };
    if (group.state === 'ready') return { label: 'Đã sẵn sàng', action: 'Xem', disabled: false };
    if (group.state === 'ready-fallback') return { label: 'Đang dùng nguồn dự phòng', action: 'Xem', disabled: false };
    if (group.state === 'oauth') return { label: 'Cần kết nối tài khoản Google', action: 'Kết nối', disabled: false };
    return { label: 'Cần gắn key phía máy chủ', action: 'Xem', disabled: false };
  }
  function paintMcpStatus() {
    var el = document.getElementById('dkMcpStatus');
    if (!el) return;
    el.innerHTML = '<div class="dk-connect-note">' + esc(mcpStatusNote) + '</div>' + MCP_CONNECT_SECTIONS.map(function (section) {
      return '<div class="dk-connect-section"><h4>' + esc(section.title) + '</h4><div class="dk-connect-card">'
        + section.items.map(function (item) {
          var group = mcpConnectGroup(item.id);
          var st = mcpConnectState(item, group);
          var detail = item.id === 'calendar'
            ? (window.dkGcalCurrentState && window.dkGcalCurrentState() === 'connected' ? 'Máy chủ đang giữ token Calendar của tài khoản này, Lumi tạo lịch không hỏi kết nối lại.'
              : window.dkGcalCurrentState && window.dkGcalCurrentState() === 'checking' ? 'Đang hỏi máy chủ xem tài khoản này đã có token Calendar chưa.'
              : window.dkGcalCurrentState && window.dkGcalCurrentState() === 'unknown' ? 'Chưa hỏi được máy chủ, chưa kết luận đã nối hay chưa.'
              : 'Máy chủ chưa có token Calendar của tài khoản này.')
            : (group && group.note ? group.note : 'Đăng nhập để kiểm tra trạng thái thật từ máy chủ.');
          var icon = item.id === 'calendar'
            ? '<span class="dk-connect-cal" aria-hidden="true">31</span>'
            : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + item.icon + '</svg>';
          return '<div class="dk-connect-row" data-connect-id="' + esc(item.id) + '">'
            + '<span class="dk-connect-icon" style="background:' + item.bg + ';color:' + item.fg + '">' + icon + '</span>'
            + '<span class="dk-connect-main"><b>' + esc(item.label) + '</b><small>' + esc(item.sub) + '</small>'
            + '<span class="dk-connect-detail" hidden><strong>' + esc(st.label) + '.</strong> ' + esc(detail) + '</span></span>'
            + '<button type="button" class="dk-connect-action' + (st.danger ? ' dk-connect-danger' : '') + '" data-connect-action="' + esc(item.id) + '"' + (st.disabled ? ' disabled' : '') + '>' + esc(st.action) + '</button></div>';
        }).join('') + '</div></div>';
    }).join('');
    el.querySelectorAll('[data-connect-action]').forEach(function (btn) {
      btn.onclick = function () {
        var id = btn.getAttribute('data-connect-action');
        if (id === 'calendar' && btn.textContent.trim() === 'Ngắt kết nối') {
          btn.textContent = 'Chắc chắn ngắt?';
          var row0 = btn.closest('.dk-connect-row');
          var detail0 = row0 && row0.querySelector('.dk-connect-detail');
          if (detail0) { detail0.hidden = false; detail0.innerHTML = '<strong>Ngắt kết nối Google Calendar?</strong> DriveKit sẽ thu hồi quyền và xóa token đã lưu. Sự kiện đã tạo vẫn còn trên lịch của bạn.'; }
          return;
        }
        if (id === 'calendar' && btn.textContent.trim() === 'Chắc chắn ngắt?') {
          btn.disabled = true; btn.textContent = 'Đang ngắt…';
          var done = function () { paintMcpStatus(); };
          if (window.dkDisconnectGoogleCalendar) window.dkDisconnectGoogleCalendar().then(done).catch(done);
          else done();
          return;
        }
        if (id === 'calendar' && btn.textContent.trim() === 'Kiểm tra lại') {
          btn.disabled = true; btn.textContent = 'Đang kiểm tra…';
          var repaint = function () { paintMcpStatus(); };
          if (window.dkGcalCheckConnected) window.dkGcalCheckConnected(true).then(repaint).catch(repaint);
          else repaint();
          return;
        }
        if (id === 'calendar' && btn.textContent.trim() === 'Kết nối') {
          if (window.dkConnectGoogleCalendar) window.dkConnectGoogleCalendar();
          else { mcpStatusNote = 'Google Calendar chưa sẵn sàng trong bản này.'; paintMcpStatus(); }
          return;
        }
        var row = btn.closest('.dk-connect-row');
        var detail = row && row.querySelector('.dk-connect-detail');
        if (!detail) return;
        detail.hidden = !detail.hidden;
        btn.textContent = detail.hidden ? 'Xem' : 'Thu gọn';
      };
    });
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
      if (state.pending === 'mcp_actions' && /(momo|mo mo)/.test(t)) { var acts = state.pendingData && state.pendingData.actions; state.pending = null; state.pendingData = null; if (ui) ui.box.querySelector('.dk-lumi-confirm').hidden = true; mcpOpenAction(acts && acts[2]); return; }
      if (state.pending === 'mcp_actions' && /(hurc|metro|hcmc)/.test(t)) { confirmPending(true); return; }
      if (/^(co|dung|ok|oke)$/.test(t) || /(xac nhan|dong y|dung roi|phat di|gui di|mo di|mo danh ba|doc di)/.test(t)) { confirmPending(true); return; }
      if (/(huy|khong can|khong|thoi|dung)/.test(t)) { confirmPending(false); return; }
      speak('Bạn nói Có để tiếp tục, hoặc Không để bỏ.', listenCommand); return;
    }
    if (/(^| )(sos|cap cuu|cuu ho|phat sos)( |$)/.test(t) || t.indexOf('phat sos') >= 0) {
      askConfirm('sos', 'Bạn có muốn tôi phát SOS kèm vị trí của bạn không?');
      return;
    }
    var guide = incidentGuide(t);
    if (guide) {
      askConfirm('incident', guide, null, { confirm: 'Bật SOS', alt: 'Mở danh bạ', cancel: 'Không cần' });
      return;
    }
    if (/(live room|list room|phong live|phong truc tiep|tinh nang live|mo phong|vao phong|bat phong)/.test(t)) { openLiveRoom(); return; }
    if (/(tinh nang cuoc goi|mo cuoc goi|bat cuoc goi|mo goi|bat goi|cuoc goi len)/.test(t)) { openCallFeature(); return; }
    if (/(danh ba|so nguoi than|lien he nguoi than)/.test(t)) { askContacts(''); return; }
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
        askConfirm('call', 'Bạn có muốn tôi gọi số ' + digits + ' không?', { phone: digits });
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
    if (/(chi duong|dan duong|tim duong|di den|di toi|dua toi|cho toi den|cho toi toi)/.test(t) && window.dkLumiNavigate) {
      setTitle('Lumi'); setText('Đang tìm nơi bạn muốn tới…'); setWave('thinking');
      window.dkLumiNavigate(raw).then(function (r) {
        if (!r) { aiAsk(raw); return; }
        if (!r.found) { replySpeak('Tôi chưa tìm thấy ' + r.dest + ' trên bản đồ. Bạn nói tên cụ thể hơn nhé.'); return; }
        setTitle('Lumi'); setText('Đã tìm thấy ' + r.name + ', tuyến đang hiện trên bản đồ. Bấm Bắt đầu để dẫn đường.');
        speak('Đã tìm thấy ' + r.name + ', tuyến đang hiện trên bản đồ. Bấm Bắt đầu để dẫn đường.', closeLumi);
      }).catch(function () { replySpeak('Chưa tìm được đường lúc này, bạn thử lại sau nhé.'); });
      return;
    }
    if (/(^| )(mo|bat|kich hoat|vao|chuyen sang|su dung)( |$)/.test(t) && (t.indexOf('tinh nang') >= 0 || t.indexOf('che do') >= 0 || /(^| )(mo|bat) .+ len$/.test(t))) {
      replySpeak('Tính năng đó tôi chưa làm được bằng giọng nói. Tôi chỉ bật được những tính năng đã nối thật: dẫn đường, tìm gần đây, còn bao xa, đổi tuyến, dừng dẫn đường, thời tiết, tin tức, tài chính, vé máy bay, khách sạn, Metro, lịch, tóm tắt bài, camera biển báo, cuộc gọi, Live Room, danh bạ, SOS, lưu nhà và về nhà.');
      return;
    }
    aiAsk(raw);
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
    state.mode = 'command';
    state.blocked = false;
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
