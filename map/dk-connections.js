/* [v379] Ket noi Drive/Notion theo uid tu may chu; co tren may khong ket luan da noi de A khong hien sang B cung dien thoai. */
(function () {
  'use strict';
  var WORKER = 'https://map-birthday.anhminhadof123.workers.dev';
  var GOOGLE_CLIENT_ID = '989440698208-g9941a67tjdm9qbr5rkhr89837742cqi.apps.googleusercontent.com';
  var REDIRECT = 'https://drive-kit.pages.dev/map/';
  var services = {
    drive: { state: 'checking', uid: '', at: 0, inflight: null, reason: '', configured: true, pickerConfigured: false, pickerApiKey: '', selectedCount: 0 },
    notion: { state: 'checking', uid: '', at: 0, inflight: null, reason: '', configured: false, clientId: '', redirectUri: REDIRECT, workspace: '' },
    dropbox: { state: 'checking', uid: '', at: 0, inflight: null, reason: '', configured: false, appKey: '' }
  };
  function uid() { return window.dkUid || ''; }
  function toast(msg, type) {
    var old = document.getElementById('dkConnToast');
    if (old) old.remove();
    var el = document.createElement('div');
    el.id = 'dkConnToast';
    el.textContent = msg;
    el.style.cssText = 'position:fixed;left:16px;right:16px;bottom:96px;z-index:4000;padding:13px 16px;border-radius:14px;font:600 15px/1.45 system-ui;color:#fff;background:'
      + (type === 'error' ? '#b42318' : type === 'success' ? '#067647' : '#1d2939') + ';box-shadow:0 10px 30px rgba(0,0,0,.28)';
    document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, 6500);
  }
  function repaint() { if (window.dkPaintMcpStatus) window.dkPaintMcpStatus(); }
  /* [v379] Cong cu may chu mac dinh bat de khong pha luong cu; Danh ba chi bat khi nguoi dung chon. */
  var TOOL_DEFAULTS = { map:true, directions:true, metro:true, weather:true, search:true, flights:true, hotels:true, contacts:false };
  var toolPrefs = { uid:'', values:Object.assign({}, TOOL_DEFAULTS), loaded:false, inflight:null };
  function prefsKey() { return 'dk_tool_prefs_' + (uid() || 'guest'); }
  function readLocalPrefs() {
    var values = Object.assign({}, TOOL_DEFAULTS);
    try {
      var saved = JSON.parse(localStorage.getItem(prefsKey()) || 'null');
      if (saved && typeof saved === 'object') Object.keys(TOOL_DEFAULTS).forEach(function (id) {
        if (typeof saved[id] === 'boolean') values[id] = saved[id];
      });
      else if (savedContactsRaw().length) values.contacts = true;
    } catch (e) {}
    return values;
  }
  function writeLocalPrefs() {
    try { localStorage.setItem(prefsKey(), JSON.stringify(toolPrefs.values)); } catch (e) {}
  }
  function ensurePrefsUid() {
    var me = uid();
    if (toolPrefs.uid !== me) {
      toolPrefs = { uid:me, values:readLocalPrefs(), loaded:false, inflight:null };
    }
    return toolPrefs;
  }
  function toolEnabled(id) {
    ensurePrefsUid();
    return toolPrefs.values[id] !== false;
  }
  function loadToolPrefs(force) {
    ensurePrefsUid();
    if (!uid() || !window.dkIdToken) return Promise.resolve(toolPrefs.values);
    if (!force && toolPrefs.loaded) return Promise.resolve(toolPrefs.values);
    if (toolPrefs.inflight) return toolPrefs.inflight;
    var me = uid();
    toolPrefs.inflight = api('/api/tool-prefs/status', {}).then(function (out) {
      if (me !== uid()) return toolPrefs.values;
      if (out.ok && out.j && out.j.prefs) {
        var local = readLocalPrefs();
        Object.keys(TOOL_DEFAULTS).forEach(function (id) {
          if (typeof out.j.prefs[id] === 'boolean') toolPrefs.values[id] = out.j.prefs[id];
        });
        /* [v379] So da luu tu ban truoc chi bat Danh ba khi may chu chua co lua chon rieng. */
        if (local.contacts && !toolPrefs.values.contacts && savedContactsRaw().length) {
          toolPrefs.values.contacts = true;
          api('/api/tool-prefs/set', { id:'contacts', enabled:true }).catch(function () {});
        }
        toolPrefs.loaded = true;
        writeLocalPrefs();
        repaint();
      }
      return toolPrefs.values;
    }).catch(function () { return toolPrefs.values; }).then(function (v) { toolPrefs.inflight = null; return v; });
    return toolPrefs.inflight;
  }
  function setToolEnabled(id, enabled) {
    ensurePrefsUid();
    if (!Object.prototype.hasOwnProperty.call(TOOL_DEFAULTS, id)) return Promise.resolve(false);
    if (!uid()) { toast('Đăng nhập trước rồi mới kết nối nhé.', 'error'); return Promise.resolve(false); }
    toolPrefs.values[id] = !!enabled;
    writeLocalPrefs();
    repaint();
    return api('/api/tool-prefs/set', { id:id, enabled:!!enabled }).then(function (out) {
      if (out.ok && out.j && out.j.prefs) {
        Object.keys(TOOL_DEFAULTS).forEach(function (key) {
          if (typeof out.j.prefs[key] === 'boolean') toolPrefs.values[key] = out.j.prefs[key];
        });
        toolPrefs.loaded = true;
        writeLocalPrefs();
        repaint();
        return true;
      }
      return false;
    }).catch(function () { return false; });
  }
  function setState(id, state, reason) {
    var s = services[id];
    s.state = state; s.reason = reason || ''; s.uid = uid();
    repaint();
  }
  function api(path, body) {
    var bodyObj = body || {};
    return Promise.resolve(window.dkIdToken ? window.dkIdToken() : '').then(function (idToken) {
      bodyObj.idToken = idToken || '';
      return fetch(WORKER + path, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyObj), signal: AbortSignal.timeout(30000)
      });
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, ok: r.ok, j: j }; });
    });
  }
  function check(id, force) {
    var s = services[id];
    var me = uid();
    if (!me || !window.dkIdToken) { s.uid = ''; s.at = 0; setState(id, 'disconnected', 'not_logged_in'); return Promise.resolve(false); }
    if (s.uid && s.uid !== me) { s.at = 0; s.inflight = null; s.state = 'checking'; s.reason = ''; repaint(); }
    if (!force && s.at && Date.now() - s.at < 60000 && (s.state === 'connected' || s.state === 'disconnected' || s.state === 'unconfigured')) {
      return Promise.resolve(s.state === 'connected');
    }
    if (s.inflight) return s.inflight;
    if (s.state !== 'connected' && s.state !== 'disconnected') setState(id, 'checking', '');
    s.inflight = api('/api/' + id + '/status', {}).then(function (out) {
      if (me !== uid()) return null;
      var j = out.j || {};
      if (id === 'drive') { s.configured = j.configured !== false; s.pickerConfigured = !!j.pickerConfigured; s.pickerApiKey = j.pickerApiKey || ''; s.selectedCount = j.selectedCount || 0; }
      if (id === 'notion') { s.configured = !!j.configured; s.clientId = j.clientId || ''; s.redirectUri = j.redirectUri || REDIRECT; s.workspace = j.workspace || ''; }
      if (id === 'dropbox') { s.configured = !!j.configured; s.appKey = j.appKey || ''; }
      if (!out.ok || typeof j.connected !== 'boolean') { setState(id, 'unknown', j.error || 'status_failed'); return null; }
      s.at = Date.now();
      if ((id === 'notion' || id === 'dropbox') && !s.configured) { setState(id, 'unconfigured', id + '_not_configured'); return false; }
      setState(id, j.connected ? 'connected' : 'disconnected', j.reason || '');
      return j.connected;
    }).catch(function () {
      if (me === uid()) setState(id, 'unknown', 'network');
      return null;
    }).then(function (v) { s.inflight = null; return v; });
    return s.inflight;
  }
  function currentState(id) {
    var s = services[id];
    if (!uid()) return 'disconnected';
    return s.uid === uid() ? s.state : 'checking';
  }
  function connectDrive() {
    if (!uid()) { toast('Đăng nhập trước rồi mới kết nối Google Drive nhé.', 'error'); return false; }
    var url = 'https://accounts.google.com/o/oauth2/v2/auth?client_id=' + encodeURIComponent(GOOGLE_CLIENT_ID)
      + '&redirect_uri=' + encodeURIComponent(REDIRECT)
      + '&response_type=code&scope=' + encodeURIComponent('https://www.googleapis.com/auth/drive.file')
      + '&access_type=offline&prompt=consent&state=' + encodeURIComponent('drive:' + uid());
    toast('Đang mở Google để xin quyền file Drive bạn tự chọn...', 'info');
    window.location.href = url;
    return true;
  }
  function connectNotion() {
    var s = services.notion;
    if (!uid()) { toast('Đăng nhập trước rồi mới kết nối Notion nhé.', 'error'); return false; }
    if (!s.configured || !s.clientId) {
      toast('Chưa cấu hình phía DriveKit: cần tạo Notion public connection rồi gắn khóa vào Worker. Chưa bấm kết nối được.', 'error');
      return false;
    }
    var url = 'https://api.notion.com/v1/oauth/authorize?client_id=' + encodeURIComponent(s.clientId)
      + '&response_type=code&owner=user&redirect_uri=' + encodeURIComponent(s.redirectUri)
      + '&state=' + encodeURIComponent('notion:' + uid());
    toast('Đang mở Notion để bạn chọn trang chia sẻ cho DriveKit...', 'info');
    window.location.href = url;
    return true;
  }
  function disconnect(id) {
    return api('/api/' + id + '/disconnect', {}).then(function (out) {
      if (!out.ok || !out.j.ok) throw new Error((out.j && out.j.message) || 'disconnect_failed');
      services[id].at = Date.now();
      setState(id, (id === 'notion' || id === 'dropbox') && !services[id].configured ? 'unconfigured' : 'disconnected', 'no_token');
      toast(id === 'drive' ? 'Đã ngắt Google Drive. Google Calendar vẫn giữ nguyên.' : id === 'dropbox' ? 'Đã ngắt Dropbox. File trong thư mục DriveKit vẫn còn trên Dropbox của bạn.' : 'Đã ngắt Notion.', 'success');
      return true;
    }).catch(function (e) {
      toast('Chưa ngắt được kết nối, bạn thử lại sau nhé. ' + (e.message || ''), 'error');
      return false;
    });
  }
  function processOAuthReturn() {
    ['drive', 'notion', 'dropbox'].forEach(function (id) {
      var code = null, state = '';
      try {
        code = localStorage.getItem('dk_conn_code_' + id);
        state = localStorage.getItem('dk_conn_state_' + id) || '';
      } catch (e) {}
      if (!code) return;
      if (!uid()) return;
      var pendingUid = state.indexOf(id + ':') === 0 ? state.slice(id.length + 1) : '';
      try { localStorage.removeItem('dk_conn_code_' + id); localStorage.removeItem('dk_conn_state_' + id); } catch (e) {}
      if (pendingUid && pendingUid !== uid()) {
        toast('Tài khoản DriveKit đã đổi trong lúc kết nối ' + (id === 'drive' ? 'Google Drive' : id === 'dropbox' ? 'Dropbox' : 'Notion') + '. Bạn bấm kết nối lại bằng đúng tài khoản nhé.', 'error');
        return;
      }
      api('/api/' + id + '/exchange', { code: code }).then(function (out) {
        if (out.ok && out.j.ok) {
          services[id].at = Date.now();
          setState(id, 'connected', 'token_present');
          toast(id === 'drive' ? 'Đã kết nối Google Drive. Bấm Chọn file để cấp file cho Lumi đọc.' : id === 'dropbox' ? 'Đã kết nối Dropbox. Lumi chỉ thấy thư mục ứng dụng DriveKit.' : 'Đã kết nối Notion.', 'success');
          check(id, true);
        } else {
          toast((out.j && out.j.message) || 'Kết nối chưa xong, bạn thử lại sau nhé.', 'error');
          check(id, true);
        }
      }).catch(function () { toast('Kết nối chưa xong do lỗi mạng, bạn thử lại sau nhé.', 'error'); });
    });
  }
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var found = document.querySelector('script[src="' + src + '"]');
      if (found) {
        if (found.dataset.dkLoaded) { resolve(); return; }
        found.addEventListener('load', function () { resolve(); });
        found.addEventListener('error', function () { reject(new Error('script_load_failed')); });
        setTimeout(function () { resolve(); }, 8000);
        return;
      }
      var el = document.createElement('script');
      el.src = src; el.onload = function () { el.dataset.dkLoaded = '1'; resolve(); }; el.onerror = reject;
      document.head.appendChild(el);
    });
  }
  function pickDriveFiles(btn, retried) {
    var s = services.drive;
    if (currentState('drive') !== 'connected') { toast('Kết nối Google Drive trước, rồi mới chọn file cấp cho Lumi.', 'error'); return Promise.resolve(null); }
    if (!s.pickerConfigured || !s.pickerApiKey) {
      if (!retried) return check('drive', true).then(function () { return pickDriveFiles(btn, true); });
      toast('Chưa chọn file được: phía DriveKit còn thiếu Google Picker API key gắn vào Worker (GOOGLE_PICKER_API_KEY). Cấu hình xong nút này mới mở được khung chọn file của Google.', 'error');
      return Promise.resolve(null);
    }
    var btnText = btn ? btn.textContent : '';
    function btnBusy(on) { if (!btn) return; btn.disabled = !!on; btn.textContent = on ? 'Đang mở khung chọn file…' : btnText; }
    btnBusy(true);
    /* [v381] Token chon file lay tu may chu theo uid da dang nhap, khong mo GIS chon tai khoan lai tren dien thoai. */
    return Promise.all([
      loadScript('https://apis.google.com/js/api.js'),
      api('/api/drive/picker-token', {})
    ]).then(function (parts) {
      var out = parts[1];
      if (!out.ok || !out.j || !out.j.accessToken) {
        if (out.j && (out.j.error === 'reauth_required' || out.j.error === 'not_connected')) { s.at = 0; setState('drive', 'disconnected', out.j.error); }
        btnBusy(false);
        toast((out.j && out.j.message) || 'Google chưa cấp phiên chọn file, bạn thử lại nhé.', 'error');
        return null;
      }
      var accessToken = out.j.accessToken;
      var pickerKey = out.j.pickerApiKey || s.pickerApiKey;
      var clientId = out.j.clientId || GOOGLE_CLIENT_ID;
      return new Promise(function (resolve) {
        var settled = false;
        function fail(msg) { if (settled) return; settled = true; btnBusy(false); toast(msg, 'error'); resolve(null); }
        if (!window.gapi || !window.gapi.load) { fail('Chưa tải được thư viện chọn file của Google (gapi). Bạn kiểm tra mạng rồi bấm lại nhé.'); return; }
        window.gapi.load('picker', {
          timeout: 12000,
          ontimeout: function () { fail('Google Picker tải quá lâu chưa phản hồi. Bạn bấm lại nhé.'); },
          onerror: function () { fail('Google Picker không tải được. Bạn kiểm tra mạng rồi bấm lại nhé.'); },
          callback: function () {
          try {
          var view = new window.google.picker.DocsView(window.google.picker.ViewId.DOCS)
            .setIncludeFolders(false)
            .setMimeTypes('application/vnd.google-apps.document,application/vnd.google-apps.spreadsheet,application/vnd.google-apps.presentation,application/pdf,text/plain,text/csv');
          var picker = new window.google.picker.PickerBuilder()
            .setAppId(clientId.split('-')[0])
            .setDeveloperKey(pickerKey)
            .setOAuthToken(accessToken)
            .setOrigin(window.location.origin)
            .addView(view)
            .enableFeature(window.google.picker.Feature.MULTISELECT_ENABLED)
            .setCallback(function (data) {
              if (data.action === window.google.picker.Action.CANCEL) { settled = true; btnBusy(false); resolve(null); return; }
              if (data.action !== window.google.picker.Action.PICKED) return;
              settled = true; btnBusy(false);
              var files = (data.docs || []).map(function (d) { return { id: d.id, name: d.name, mimeType: d.mimeType }; });
              api('/api/drive/select', { files: files }).then(function (sel) {
                if (sel.j && sel.j.selected) s.selectedCount = sel.j.selected.length;
                toast((sel.j && sel.j.message) || 'Đã ghi nhận file bạn chọn.', sel.ok ? 'success' : 'error');
                repaint();
                resolve(sel.j || null);
              }).catch(function () { toast('Chưa ghi nhận được file đã chọn do lỗi mạng.', 'error'); resolve(null); });
            })
            .build();
          picker.setVisible(true);
          var liftTries = 0;
          var lift = setInterval(function () {
            liftTries++;
            document.querySelectorAll('.picker-dialog-bg').forEach(function (el) { el.style.zIndex = '9998'; });
            document.querySelectorAll('.picker-dialog').forEach(function (el) { el.style.zIndex = '9999'; });
            if (liftTries >= 20 || settled) clearInterval(lift);
          }, 300);
          setTimeout(function () {
            if (settled) return;
            var shown = document.querySelector('.picker-dialog, iframe[src*="docs.google.com/picker"], iframe[src*="drive.google.com/picker"]');
            if (!shown) fail('Khung chọn file của Google chưa hiện được. Có thể Picker API key đang bị giới hạn tên miền khác drive-kit.pages.dev.');
            else btnBusy(false);
          }, 6000);
          } catch (e) { fail('Khung chọn file của Google lỗi: ' + (e && e.message ? e.message : 'không rõ')); }
          }
        });
      });
    }).catch(function (e) { btnBusy(false); toast('Chưa tải được khung chọn file của Google: ' + (e && e.message ? e.message : 'lỗi mạng') + '. Bạn thử lại sau nhé.', 'error'); return null; });
  }
  function manualContact(prefill) {
    return new Promise(function (resolve) {
      var old = document.getElementById('dkManualContact');
      if (old) old.remove();
      var wrap = document.createElement('div');
      wrap.id = 'dkManualContact';
      wrap.style.cssText = 'position:fixed;inset:0;z-index:4100;background:rgba(16,24,40,.55);display:grid;place-items:end center;padding:16px';
      wrap.innerHTML = '<div style="background:#fff;color:#101828;border-radius:20px;padding:18px;width:min(430px,100%);font:500 15px/1.45 system-ui">'
        +  '<b style="font-size:17px">' + (prefill && prefill.edit ? 'Sửa liên hệ' : 'Thêm liên hệ') + '</b>'
        + '<input id="dkManualContactName" placeholder="Tên người thân (không bắt buộc)" style="width:100%;box-sizing:border-box;padding:12px;border:1px solid #d0d5dd;border-radius:12px;margin-bottom:8px;font-size:16px">'
        + '<input id="dkManualContactTel" inputmode="tel" placeholder="Số điện thoại" style="width:100%;box-sizing:border-box;padding:12px;border:1px solid #d0d5dd;border-radius:12px;font-size:16px">'
        + '<div style="display:flex;gap:8px;margin-top:14px"><button id="dkManualContactCancel" style="flex:1;padding:12px;border-radius:12px;border:1px solid #d0d5dd;background:#fff;font-weight:700">Hủy</button>'
        + '<button id="dkManualContactOk" style="flex:1;padding:12px;border-radius:12px;border:0;background:#175cd3;color:#fff;font-weight:700">Tiếp tục</button></div></div>';
      document.body.appendChild(wrap);
      var telInput = wrap.querySelector('#dkManualContactTel');
      if (prefill) { wrap.querySelector('#dkManualContactName').value = prefill.name || ''; telInput.value = prefill.tel || ''; }
      telInput.focus();
      wrap.querySelector('#dkManualContactCancel').onclick = function () { wrap.remove(); resolve(null); };
      wrap.querySelector('#dkManualContactOk').onclick = function () {
        var tel = String(telInput.value || '').replace(/[^0-9+]/g, '');
        var name = String(wrap.querySelector('#dkManualContactName').value || '').trim() || 'người thân';
        if (prefill && prefill.edit && !wrap.querySelector('#dkManualContactName').value.trim()) { wrap.querySelector('#dkManualContactName').style.borderColor = '#b42318'; return; }
        if (tel.replace(/\D/g, '').length < 9) { telInput.style.borderColor = '#b42318'; telInput.focus(); return; }
        wrap.remove();
        resolve({ id: prefill && prefill.id, name: name, tel: tel, manual: true });
      };
    });
  }
  function pickContact(query) {
    var native = nativeContacts();
    if (native && query) {
      return Promise.resolve(native.search(query)).then(function (list) {
        var candidates = (list || []).filter(function (c) { return c && c.tel; });
        if (!candidates.length) return null;
        if (candidates.length === 1) return { name: candidates[0].name || query, tel: String(candidates[0].tel).replace(/[^0-9+]/g, ''), manual: false, native: true };
        return chooseContactList(candidates, 'Có ' + candidates.length + ' người tên gần giống "' + query + '", bạn chọn đúng người');
      }).catch(function () { return manualContact(); });
    }
    if (navigator.contacts && navigator.contacts.select) {
      return navigator.contacts.select(['name', 'tel'], { multiple: false }).then(function (list) {
        var c = list && list[0];
        var tel = c && c.tel && c.tel[0] ? String(c.tel[0]).replace(/[^0-9+]/g, '') : '';
        if (!tel) return null;
        return { name: (c.name && c.name[0]) || 'người thân', tel: tel, manual: false };
      }).catch(function () { return manualContact(); });
    }
    return manualContact();
  }

  /* [v379] Web khong doc ngam duoc danh ba: chi luu lien he nguoi dung tu chon va dong y luu, khoa theo uid. */
  function normName(x) {
    return String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function savedKey() { return 'dk_saved_contacts_' + (uid() || 'guest'); }
  function savedContactsRaw() {
    try { var arr = JSON.parse(localStorage.getItem(savedKey()) || '[]'); return Array.isArray(arr) ? arr : []; } catch (e) { return []; }
  }
  function savedContacts() { return toolEnabled('contacts') ? savedContactsRaw() : []; }
  function findSaved(query) {
    var q = normName(query);
    if (!q) return [];
    return savedContacts().filter(function (c) {
      var name = normName(c.name), alias = normName(c.alias);
      return alias === q || name === q || name.indexOf(q) >= 0 || (alias && q.indexOf(alias) >= 0);
    });
  }
  function saveContact(contact, alias) {
    if (!uid() || !contact || !contact.tel) return false;
    var list = savedContactsRaw().filter(function (c) { return c.tel !== contact.tel; });
    list.unshift({ id: contact.id || ('c' + Date.now().toString(36)), name: contact.name || alias || 'Người thân', tel: contact.tel, alias: alias || contact.name || '', savedAt: Date.now() });
    try { localStorage.setItem(savedKey(), JSON.stringify(list.slice(0, 50))); return true; } catch (e) { return false; }
  }
  function deleteContact(tel) {
    if (!uid() || !tel) return false;
    var list = savedContactsRaw().filter(function (c) { return c.tel !== tel; });
    try { localStorage.setItem(savedKey(), JSON.stringify(list)); } catch (e) { return false; }
    repaint();
    return true;
  }
  /* [v379] Goi tu chi tiet Danh ba van qua xac nhan ten+so truoc khi mo tab goi. */
  function confirmCall(contact) {
    return new Promise(function (resolve) {
      var old = document.getElementById('dkContactConfirm');
      if (old) old.remove();
      var wrap = document.createElement('div');
      wrap.id = 'dkContactConfirm';
      wrap.style.cssText = 'position:fixed;inset:0;z-index:4200;background:rgba(16,24,40,.55);display:grid;place-items:end center;padding:16px';
      var name = String((contact && contact.name) || 'Người thân').replace(/</g, '&lt;');
      var tel = String((contact && contact.tel) || '').replace(/</g, '&lt;');
      wrap.innerHTML = '<div style="background:#fff;color:#101828;border-radius:20px;padding:18px;width:min(430px,100%);font:500 15px/1.45 system-ui">'
        + '<b style="font-size:17px">Gọi ' + name + ' số ' + tel + '?</b>'
        + '<p style="margin:8px 0 4px;color:#475467">Xác nhận xong mới mở tab gọi điền sẵn số. Web không tự bấm gọi mạng di động; bạn bấm Gọi bằng SIM trong tab gọi.</p>'
        + '<div style="display:flex;gap:8px;margin-top:14px"><button type="button" id="dkContactConfirmCancel" style="flex:1;padding:12px;border-radius:12px;border:1px solid #d0d5dd;background:#fff;font-weight:700">Hủy</button>'
        + '<button type="button" id="dkContactConfirmOk" style="flex:1;padding:12px;border-radius:12px;border:0;background:#067647;color:#fff;font-weight:800">Mở tab gọi</button></div></div>';
      document.body.appendChild(wrap);
      wrap.querySelector('#dkContactConfirmCancel').onclick = function () { wrap.remove(); resolve(false); };
      wrap.querySelector('#dkContactConfirmOk').onclick = function () { wrap.remove(); openCallSheet(contact); resolve(true); };
    });
  }
  function addContactFlow(opts) {
    if (!uid()) { toast('Đăng nhập trước rồi mới lưu liên hệ thường dùng nhé.', 'error'); return Promise.resolve(null); }
    return pickContact('').then(function (contact) {
      if (!contact || !contact.tel) return null;
      if (opts && opts.directSave) {
        var savedDirect = saveContact(contact, contact.name);
        toast(savedDirect ? 'Đã lưu ' + contact.name + '.' : 'Chưa lưu được liên hệ.', savedDirect ? 'success' : 'error');
        repaint(); renderContactsPage();
        return savedDirect ? { saved:true, contact:contact } : null;
      }
      return new Promise(function (resolve) {
        var old = document.getElementById('dkContactAddConfirm');
        if (old) old.remove();
        var wrap = document.createElement('div');
        wrap.id = 'dkContactAddConfirm';
        wrap.style.cssText = 'position:fixed;inset:0;z-index:4200;background:rgba(16,24,40,.55);display:grid;place-items:end center;padding:16px';
        var name = String(contact.name || 'Người thân').replace(/</g, '&lt;');
        var tel = String(contact.tel || '').replace(/</g, '&lt;');
        wrap.innerHTML = '<div style="background:#fff;color:#101828;border-radius:20px;padding:18px;width:min(430px,100%);font:500 15px/1.45 system-ui">'
          + '<b style="font-size:17px">' + name + ' · ' + tel + '</b>'
          + '<p style="margin:8px 0 4px;color:#475467">Lưu làm liên hệ thường dùng của tài khoản này trên máy này? Lumi nói \u201cgọi ' + name + '\u201d sẽ tìm thấy ngay, vẫn hỏi xác nhận trước khi mở tab gọi.</p>'
          + '<button type="button" id="dkContactAddSave" style="width:100%;padding:13px;border-radius:12px;border:0;background:#175cd3;color:#fff;font-weight:800;margin-top:12px">Lưu liên hệ</button>'
          + '<button type="button" id="dkContactAddCall" style="width:100%;padding:12px;border-radius:12px;border:1px solid #d0d5dd;background:#fff;font-weight:700;margin-top:8px">Gọi ngay, không lưu</button>'
          + '<button type="button" id="dkContactAddCancel" style="width:100%;padding:12px;border-radius:12px;border:0;background:transparent;color:#475467;font-weight:700;margin-top:4px">Hủy</button></div>';
        document.body.appendChild(wrap);
        wrap.querySelector('#dkContactAddCancel').onclick = function () { wrap.remove(); resolve(null); };
        wrap.querySelector('#dkContactAddSave').onclick = function () {
          wrap.remove();
          var ok = saveContact(contact, contact.name);
          toast(ok ? 'Đã lưu ' + contact.name + ' vào liên hệ thường dùng của tài khoản này.' : 'Chưa lưu được liên hệ trên máy này.', ok ? 'success' : 'error');
          repaint();
          resolve(ok ? { saved: true, contact: contact } : null);
        };
        wrap.querySelector('#dkContactAddCall').onclick = function () { wrap.remove(); openCallSheet(contact); resolve({ saved: false, contact: contact }); };
      });
    });
  }
  function chooseContactList(candidates, title) {
    return new Promise(function (resolve) {
      var old = document.getElementById('dkContactList');
      if (old) old.remove();
      var wrap = document.createElement('div');
      wrap.id = 'dkContactList';
      wrap.style.cssText = 'position:fixed;inset:0;z-index:4100;background:rgba(16,24,40,.55);display:grid;place-items:end center;padding:16px';
      var rows = candidates.map(function (c, i) {
        return '<button type="button" data-dk-contact-idx="' + i + '" style="width:100%;text-align:left;padding:13px 14px;border:1px solid #eaecf0;border-radius:14px;background:#fff;margin-top:8px;font:600 15px system-ui;color:#101828">'
          + String(c.name || 'Người thân').replace(/</g, '&lt;') + '<br><span style="color:#475467;font-weight:500">' + String(c.tel || '').replace(/</g, '&lt;') + '</span></button>';
      }).join('');
      wrap.innerHTML = '<div style="background:#fff;color:#101828;border-radius:20px;padding:18px;width:min(430px,100%);font:500 15px/1.45 system-ui;max-height:80dvh;overflow:auto">'
        + '<b style="font-size:17px">' + String(title || 'Có nhiều người trùng tên, bạn chọn đúng người').replace(/</g, '&lt;') + '</b>' + rows
        + '<button type="button" id="dkContactListCancel" style="width:100%;padding:12px;border-radius:12px;border:1px solid #d0d5dd;background:#fff;font-weight:700;margin-top:12px">Hủy</button></div>';
      document.body.appendChild(wrap);
      wrap.querySelectorAll('[data-dk-contact-idx]').forEach(function (btn) {
        btn.onclick = function () { var c = candidates[Number(btn.getAttribute('data-dk-contact-idx'))]; wrap.remove(); resolve(c || null); };
      });
      wrap.querySelector('#dkContactListCancel').onclick = function () { wrap.remove(); resolve(null); };
    });
  }
  /* [v379] Tab goi so thuong tach khoi goi trong DriveKit; so dien san, chi mo tel: khi nguoi dung bam nut goi. */
  function openCallSheet(contact) {
    var old = document.getElementById('dkCallSheet');
    if (old) old.remove();
    var name = String((contact && contact.name) || 'Người thân').replace(/</g, '&lt;');
    var tel = String((contact && contact.tel) || '').replace(/[^0-9+]/g, '');
    var wrap = document.createElement('div');
    wrap.id = 'dkCallSheet';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:4100;background:rgba(16,24,40,.55);display:grid;place-items:end center;padding:16px';
    wrap.innerHTML = '<div style="background:#fff;color:#101828;border-radius:20px;padding:18px;width:min(430px,100%);font:500 15px/1.45 system-ui">'
      + '<b style="font-size:18px">Gọi ' + name + '</b>'
      + '<p style="margin:8px 0;color:#475467">Số điện thoại thường: web không tự bấm gọi mạng di động được, bạn bấm nút dưới để máy mở quay số. Gọi trong DriveKit chỉ gọi người dùng DriveKit gần đây trên radar, không gọi số này.</p>'
      + '<input id="dkCallSheetTel" value="' + tel + '" inputmode="tel" style="width:100%;box-sizing:border-box;padding:13px;border:1px solid #d0d5dd;border-radius:12px;font-size:18px;font-weight:700;text-align:center">'
      + '<a id="dkCallSheetTelBtn" href="tel:' + tel + '" style="display:block;text-align:center;padding:14px;border-radius:14px;background:#067647;color:#fff;font-weight:800;text-decoration:none;margin-top:12px">Gọi bằng SIM</a>'
      + '<button type="button" id="dkCallSheetInApp" style="width:100%;padding:12px;border-radius:12px;border:1px solid #d0d5dd;background:#fff;font-weight:700;margin-top:8px">Mở radar gọi trong DriveKit</button>'
      + '<button type="button" id="dkCallSheetClose" style="width:100%;padding:12px;border-radius:12px;border:0;background:transparent;color:#475467;font-weight:700;margin-top:4px">Đóng</button></div>';
    document.body.appendChild(wrap);
    var input = wrap.querySelector('#dkCallSheetTel');
    var telBtn = wrap.querySelector('#dkCallSheetTelBtn');
    input.addEventListener('input', function () { telBtn.href = 'tel:' + String(input.value || '').replace(/[^0-9+]/g, ''); });
    wrap.querySelector('#dkCallSheetClose').onclick = function () { wrap.remove(); };
    wrap.querySelector('#dkCallSheetInApp').onclick = function () {
      wrap.remove();
      if (window.dkNavCallOpen) window.dkNavCallOpen();
      else toast('Gọi trong DriveKit chưa sẵn sàng trong bản này.', 'error');
    };
    return true;
  }
  function nativeContacts() {
    /* [v379] APK cap READ_CONTACTS mot lan roi tiem cau noi nay; web khong co cau noi thi khong doc ngam danh ba. */
    return window.dkNativeContacts && typeof window.dkNativeContacts.search === 'function' ? window.dkNativeContacts : null;
  }
  function escHtml(x) { return String(x || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function updateContact(oldTel, contact) {
    if (!uid() || !oldTel || !contact || !contact.tel) return false;
    var list = savedContactsRaw().filter(function (c) { return c.tel !== oldTel && c.tel !== contact.tel; });
    list.unshift({ id:contact.id || ('c' + Date.now().toString(36)), name:contact.name || 'Người thân', tel:contact.tel, alias:contact.name || '', savedAt:Date.now() });
    try { localStorage.setItem(savedKey(), JSON.stringify(list.slice(0, 50))); } catch (e) { return false; }
    repaint(); renderContactsPage();
    return true;
  }
  function clearSavedContacts() {
    try { localStorage.removeItem(savedKey()); } catch (e) {}
    repaint(); renderContactsPage();
  }
  /* [v379] Huy Danh ba chi tat quyen AI doc; xoa so la lua chon rieng de tranh mat du lieu ngoai y muon. */
  function disableContactsFlow() {
    return new Promise(function (resolve) {
      var old = document.getElementById('dkContactsDisable');
      if (old) old.remove();
      var wrap = document.createElement('div');
      wrap.id = 'dkContactsDisable';
      wrap.style.cssText = 'position:fixed;inset:0;z-index:4300;background:rgba(16,24,40,.55);display:grid;place-items:end center;padding:16px';
      wrap.innerHTML = '<div style="background:#fff;color:#101828;border-radius:20px;padding:18px;width:min(430px,100%);font:500 15px/1.45 system-ui">'
        + '<b style="font-size:17px">Hủy kết nối Danh bạ?</b>'
        + '<p style="margin:8px 0 4px;color:#475467">AI sẽ không đọc số đã lưu nữa. Bạn có muốn xóa luôn các số đã lưu trên máy này không?</p>'
        + '<button type="button" id="dkContactsDisableKeep" style="width:100%;padding:13px;border-radius:12px;border:0;background:#175cd3;color:#fff;font-weight:800;margin-top:12px">Hủy kết nối, giữ số đã lưu</button>'
        + '<button type="button" id="dkContactsDisableDelete" style="width:100%;padding:12px;border-radius:12px;border:1px solid #fecdca;background:#fff;color:#b42318;font-weight:800;margin-top:8px">Hủy và xóa số đã lưu</button>'
        + '<button type="button" id="dkContactsDisableCancel" style="width:100%;padding:12px;border-radius:12px;border:0;background:transparent;color:#475467;font-weight:700;margin-top:4px">Không hủy</button></div>';
      document.body.appendChild(wrap);
      wrap.querySelector('#dkContactsDisableCancel').onclick = function () { wrap.remove(); resolve(false); };
      wrap.querySelector('#dkContactsDisableKeep').onclick = function () {
        wrap.remove();
        setToolEnabled('contacts', false).then(function () { toast('Đã hủy kết nối Danh bạ. Số đã lưu vẫn còn trên máy này.', 'success'); resolve(true); });
      };
      wrap.querySelector('#dkContactsDisableDelete').onclick = function () {
        wrap.remove();
        setToolEnabled('contacts', false).then(function () { clearSavedContacts(); toast('Đã hủy kết nối và xóa số đã lưu.', 'success'); resolve(true); });
      };
    });
  }
  function subPage(id, title) {
    var page = document.getElementById(id);
    if (!page) {
      page = document.createElement('div');
      page.id = id;
      page.className = 'dk-connect-subpage';
      page.setAttribute('role', 'dialog');
      page.setAttribute('aria-modal', 'true');
      page.setAttribute('aria-label', title);
      page.innerHTML = '<div class="dk-connect-page-head"><button type="button" class="dk-connect-back" data-subpage-back aria-label="Quay lại Kết nối"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 6 9 12 15 18"/></svg></button><b>' + escHtml(title) + '</b></div><div class="dk-connect-page-body" data-subpage-body></div>';
      document.body.appendChild(page);
      page.querySelector('[data-subpage-back]').onclick = function () { closeSubPage(id); };
    }
    return page;
  }
  function openSubPage(id, title) {
    var page = subPage(id, title);
    page.hidden = false;
    requestAnimationFrame(function () { page.classList.add('open'); });
    var back = page.querySelector('[data-subpage-back]');
    if (back) back.focus({ preventScroll:true });
    return page;
  }
  function closeSubPage(id) {
    var page = document.getElementById(id);
    if (!page) return;
    page.classList.remove('open');
    setTimeout(function () { page.hidden = true; }, 300);
    repaint();
  }
  function renderContactsPage() {
    var page = document.getElementById('dkContactsPage');
    if (!page || page.hidden) return;
    var body = page.querySelector('[data-subpage-body]');
    var list = toolEnabled('contacts') ? savedContactsRaw() : [];
    body.innerHTML = '<div class="dk-subpage-actions">'
      + '<button type="button" class="dk-subpage-primary" data-contacts-pick>Thêm liên hệ</button>'
      + '<button type="button" class="dk-subpage-secondary" data-contacts-manual>Nhập tên và số</button></div>'
      + '<form class="dk-contact-form" data-contacts-form>'
      + '<input name="name" placeholder="Tên" autocomplete="name"><input name="tel" placeholder="Số điện thoại" inputmode="tel" autocomplete="tel">'
      + '<button type="submit">Lưu số</button></form>'
      + '<div class="dk-subpage-list">' + (list.length ? list.map(function (c) {
          return '<div class="dk-subpage-row"><span><b>' + escHtml(c.name || 'Người thân') + '</b><small>' + escHtml(c.tel || '') + '</small></span>'
            + '<button type="button" data-page-contact-call="' + escHtml(c.tel || '') + '">Gọi</button>'
            + '<button type="button" data-page-contact-edit="' + escHtml(c.tel || '') + '">Sửa</button>'
            + '<button type="button" class="dk-subpage-danger" data-page-contact-del="' + escHtml(c.tel || '') + '">Xóa</button></div>';
        }).join('') : '<div class="dk-subpage-empty">Chưa có số nào.</div>') + '</div>';
    body.querySelector('[data-contacts-pick]').onclick = function () { addContactFlow({ directSave:true }); };
    body.querySelector('[data-contacts-manual]').onclick = function () {
      var input = body.querySelector('[data-contacts-form] input[name="name"]');
      if (input) input.focus();
    };
    body.querySelector('[data-contacts-form]').onsubmit = function (e) {
      e.preventDefault();
      var fd = new FormData(e.target);
      var name = String(fd.get('name') || '').trim();
      var tel = String(fd.get('tel') || '').replace(/[^0-9+]/g, '');
      if (!name || tel.replace(/\D/g, '').length < 9) { toast('Nhập đủ tên và số điện thoại nhé.', 'error'); return; }
      if (saveContact({ name:name, tel:tel }, name)) { toast('Đã lưu ' + name + '.', 'success'); renderContactsPage(); repaint(); }
    };
    body.querySelectorAll('[data-page-contact-call]').forEach(function (btn) {
      btn.onclick = function () {
        var c = savedContactsRaw().filter(function (x) { return x.tel === btn.getAttribute('data-page-contact-call'); })[0];
        if (c) confirmCall(c);
      };
    });
    body.querySelectorAll('[data-page-contact-edit]').forEach(function (btn) {
      btn.onclick = function () {
        var oldTel = btn.getAttribute('data-page-contact-edit');
        var c = savedContactsRaw().filter(function (x) { return x.tel === oldTel; })[0];
        if (!c) return;
        manualContact(Object.assign({}, c, { edit:true })).then(function (next) {
          if (next && updateContact(oldTel, next)) toast('Đã sửa ' + next.name + '.', 'success');
        });
      };
    });
    body.querySelectorAll('[data-page-contact-del]').forEach(function (btn) {
      btn.onclick = function () {
        if (btn.textContent.trim() !== 'Chắc chắn xóa?') { btn.textContent = 'Chắc chắn xóa?'; return; }
        deleteContact(btn.getAttribute('data-page-contact-del'));
        renderContactsPage();
      };
    });
  }
  function openContactsPage() {
    if (!uid()) { toast('Đăng nhập trước rồi mới kết nối Danh bạ nhé.', 'error'); return Promise.resolve(false); }
    var enable = toolEnabled('contacts') ? Promise.resolve(true) : setToolEnabled('contacts', true);
    return enable.then(function () {
      openSubPage('dkContactsPage', 'Danh bạ');
      renderContactsPage();
      return true;
    });
  }
  function renderDrivePage(files) {
    var page = document.getElementById('dkDrivePage');
    if (!page || page.hidden) return;
    var body = page.querySelector('[data-subpage-body]');
    var list = Array.isArray(files) ? files : null;
    body.innerHTML = '<button type="button" class="dk-subpage-primary dk-drive-pick-main" data-drive-pick-page>Chọn file trên Drive</button>'
      + '<div class="dk-subpage-list">' + (list === null ? '<div class="dk-subpage-empty">Đang tải…</div>'
        : list.length ? list.map(function (f) {
            return '<div class="dk-subpage-row"><span><b>' + escHtml(f.name || 'File') + '</b></span></div>';
          }).join('') : '<div class="dk-subpage-empty">Chưa có file nào.</div>') + '</div>'
      + (list && list.length ? '<button type="button" class="dk-subpage-secondary dk-drive-pick-more" data-drive-pick-page>Chọn thêm file</button>' : '');
    body.querySelectorAll('[data-drive-pick-page]').forEach(function (btn) {
      btn.onclick = function () {
        pickDriveFiles(btn).then(function () { refreshDrivePage(); repaint(); });
      };
    });
  }
  function refreshDrivePage() {
    renderDrivePage(null);
    return api('/api/drive/list-selected', {}).then(function (out) {
      var files = out.ok && out.j && Array.isArray(out.j.selected) ? out.j.selected : [];
      services.drive.selectedCount = files.length;
      renderDrivePage(files);
      return files;
    }).catch(function () { renderDrivePage([]); return []; });
  }
  function openDrivePage() {
    if (currentState('drive') !== 'connected') { toast('Kết nối Google Drive trước nhé.', 'error'); return Promise.resolve(false); }
    openSubPage('dkDrivePage', 'Google Drive');
    refreshDrivePage();
    return Promise.resolve(true);
  }

  /* [v380] Dropbox App Folder: token o Worker theo uid, app chi thay thu muc ung dung cua chinh no. */
  function connectDropbox() {
    var s = services.dropbox;
    if (!uid()) { toast('Đăng nhập trước rồi mới kết nối Dropbox nhé.', 'error'); return false; }
    if (!s.configured || !s.appKey) {
      toast('Chưa cấu hình phía DriveKit: còn thiếu DROPBOX_APP_KEY/DROPBOX_APP_SECRET gắn vào Worker. Chưa bấm kết nối được.', 'error');
      return false;
    }
    var url = 'https://www.dropbox.com/oauth2/authorize?client_id=' + encodeURIComponent(s.appKey)
      + '&response_type=code&redirect_uri=' + encodeURIComponent(REDIRECT)
      + '&token_access_type=offline'
      + '&scope=' + encodeURIComponent('files.metadata.read files.content.read files.content.write')
      + '&state=' + encodeURIComponent('dropbox:' + uid());
    toast('Đang mở Dropbox để bạn cấp quyền thư mục DriveKit...', 'info');
    window.location.href = url;
    return true;
  }
  function confirmDropboxWrite(title, bodyText, run) {
    return new Promise(function (resolve) {
      var old = document.getElementById('dkDropboxConfirm');
      if (old) old.remove();
      var wrap = document.createElement('div');
      wrap.id = 'dkDropboxConfirm';
      wrap.style.cssText = 'position:fixed;inset:0;z-index:4300;background:rgba(16,24,40,.55);display:grid;place-items:end center;padding:16px';
      wrap.innerHTML = '<div style="background:#fff;color:#101828;border-radius:20px;padding:18px;width:min(430px,100%);font:500 15px/1.45 system-ui">'
        + '<b style="font-size:17px">' + escHtml(title) + '</b>'
        + '<p style="margin:8px 0 4px;color:#475467;white-space:pre-wrap;word-break:break-word">' + escHtml(bodyText) + '</p>'
        + '<div style="display:flex;gap:8px;margin-top:14px"><button type="button" id="dkDropboxConfirmNo" style="flex:1;padding:12px;border-radius:12px;border:1px solid #d0d5dd;background:#fff;font-weight:700">Không</button>'
        + '<button type="button" id="dkDropboxConfirmYes" style="flex:1;padding:12px;border-radius:12px;border:0;background:#0061ff;color:#fff;font-weight:800">Có</button></div></div>';
      document.body.appendChild(wrap);
      wrap.querySelector('#dkDropboxConfirmNo').onclick = function () { wrap.remove(); resolve(false); };
      wrap.querySelector('#dkDropboxConfirmYes').onclick = function () {
        wrap.remove();
        Promise.resolve(run()).then(function () { resolve(true); }, function () { resolve(false); });
      };
    });
  }
  var dropboxAppendTarget = null;
  function renderDropboxPage(files, readText) {
    var page = document.getElementById('dkDropboxPage');
    if (!page || page.hidden) return;
    var body = page.querySelector('[data-subpage-body]');
    var list = Array.isArray(files) ? files : null;
    body.innerHTML = '<div class="dk-subpage-empty">Chỉ file trong thư mục ứng dụng DriveKit. File ngoài thư mục này DriveKit không thấy.</div>'
      + '<div class="dk-subpage-list">' + (list === null ? '<div class="dk-subpage-empty">Đang tải…</div>'
        : list.length ? list.map(function (f) {
            return '<div class="dk-subpage-row"><span><b>' + escHtml(f.name || 'File') + '</b><small>' + escHtml(f.path || '') + '</small></span>'
              + (f.isFolder ? '' : '<button type="button" data-dropbox-read="' + escHtml(f.path || '') + '">Đọc</button>'
              + '<button type="button" data-dropbox-append="' + escHtml(f.path || '') + '">Ghi thêm</button>') + '</div>';
          }).join('') : '<div class="dk-subpage-empty">Thư mục DriveKit chưa có file nào.</div>') + '</div>'
      + (readText ? '<div class="dk-subpage-empty" data-dropbox-readtext style="white-space:pre-wrap;word-break:break-word;text-align:left">' + escHtml(readText) + '</div>' : '')
      + '<form class="dk-contact-form" data-dropbox-form>'
      + '<input name="name" placeholder="' + (dropboxAppendTarget ? 'Ghi thêm vào ' + escHtml(dropboxAppendTarget) : 'Tên file text mới') + '" ' + (dropboxAppendTarget ? 'disabled' : '') + '>'
      + '<input name="content" placeholder="Nội dung">'
      + '<button type="submit">' + (dropboxAppendTarget ? 'Ghi thêm' : 'Tạo file') + '</button></form>'
      + (dropboxAppendTarget ? '<button type="button" class="dk-subpage-secondary" data-dropbox-append-cancel>Bỏ ghi thêm, tạo file mới</button>' : '');
    body.querySelectorAll('[data-dropbox-read]').forEach(function (btn) {
      btn.onclick = function () {
        api('/api/dropbox/read', { path: btn.getAttribute('data-dropbox-read') }).then(function (out) {
          if (out.ok && out.j) renderDropboxPage(list, String(out.j.text || '').slice(0, 4000));
          else toast((out.j && out.j.message) || 'Chưa đọc được file này.', 'error');
        }).catch(function () { toast('Chưa đọc được file do lỗi mạng.', 'error'); });
      };
    });
    body.querySelectorAll('[data-dropbox-append]').forEach(function (btn) {
      btn.onclick = function () {
        dropboxAppendTarget = btn.getAttribute('data-dropbox-append');
        renderDropboxPage(list, readText);
        var input = body.querySelector('[data-dropbox-form] input[name="content"]');
        if (input) input.focus();
      };
    });
    var cancelBtn = body.querySelector('[data-dropbox-append-cancel]');
    if (cancelBtn) cancelBtn.onclick = function () { dropboxAppendTarget = null; renderDropboxPage(list, readText); };
    body.querySelector('[data-dropbox-form]').onsubmit = function (e) {
      e.preventDefault();
      var fd = new FormData(e.target);
      var content = String(fd.get('content') || '');
      if (dropboxAppendTarget) {
        var target = dropboxAppendTarget;
        confirmDropboxWrite('Ghi thêm vào ' + target + '?', content || '(nội dung trống)', function () {
          return api('/api/dropbox/append', { path: target, content: content }).then(function (out) {
            toast(out.ok ? 'Đã ghi thêm vào ' + target + '.' : ((out.j && out.j.message) || 'Chưa ghi được.'), out.ok ? 'success' : 'error');
            if (out.ok) { dropboxAppendTarget = null; refreshDropboxPage(); }
          });
        });
        return;
      }
      var name = String(fd.get('name') || '').trim() || 'Ghi chú DriveKit.txt';
      confirmDropboxWrite('Tạo file "' + name + '" trong thư mục DriveKit trên Dropbox?', content || '(nội dung trống)', function () {
        return api('/api/dropbox/create', { name: name, content: content }).then(function (out) {
          toast(out.ok ? 'Đã tạo ' + ((out.j.file && out.j.file.name) || name) + ' trong thư mục DriveKit.' : ((out.j && out.j.message) || 'Chưa tạo được file.'), out.ok ? 'success' : 'error');
          if (out.ok) refreshDropboxPage();
        });
      });
    };
  }
  function refreshDropboxPage() {
    renderDropboxPage(null);
    return api('/api/dropbox/list', {}).then(function (out) {
      var files = out.ok && out.j && Array.isArray(out.j.files) ? out.j.files : [];
      if (!out.ok) toast((out.j && out.j.message) || 'Chưa lấy được danh sách file Dropbox.', 'error');
      renderDropboxPage(files);
      return files;
    }).catch(function () { renderDropboxPage([]); return []; });
  }
  function openDropboxPage() {
    if (currentState('dropbox') !== 'connected') { toast('Kết nối Dropbox trước nhé.', 'error'); return Promise.resolve(false); }
    openSubPage('dkDropboxPage', 'Dropbox');
    refreshDropboxPage();
    return Promise.resolve(true);
  }
  window.dkConn = {
    check: check,
    state: currentState,
    info: function (id) { return services[id]; },
    connectDrive: connectDrive,
    connectNotion: connectNotion,
    connectDropbox: connectDropbox,
    connect: function (id) { return id === 'drive' ? connectDrive() : id === 'notion' ? connectNotion() : id === 'dropbox' ? connectDropbox() : false; },
    disconnect: disconnect,
    pickDriveFiles: pickDriveFiles,
    pickContact: pickContact,
    savedContacts: savedContacts,
    findSaved: findSaved,
    saveContact: saveContact,
    deleteContact: deleteContact,
    confirmCall: confirmCall,
    addContactFlow: addContactFlow,
    chooseContactList: chooseContactList,
    openCallSheet: openCallSheet,
    hasNativeContacts: function () { return !!nativeContacts(); },
    toolEnabled: toolEnabled,
    setToolEnabled: setToolEnabled,
    loadToolPrefs: loadToolPrefs,
    toolPrefs: function () { ensurePrefsUid(); return Object.assign({}, toolPrefs.values); },
    savedContactsRaw: savedContactsRaw,
    updateContact: updateContact,
    clearSavedContacts: clearSavedContacts,
    disableContactsFlow: disableContactsFlow,
    openContactsPage: openContactsPage,
    openDrivePage: openDrivePage,
    refreshDrivePage: refreshDrivePage,
    openDropboxPage: openDropboxPage,
    refreshDropboxPage: refreshDropboxPage,
    confirmDropboxWrite: confirmDropboxWrite,
    toast: toast,
    driveList: function () { return api('/api/drive/list-selected', {}); },
    driveRead: function (fileId) { return api('/api/drive/read', { fileId: fileId }); },
    driveCreate: function (kind, name, content) { return api('/api/drive/create', { kind: kind, name: name, content: content }); },
    driveUpdate: function (fileId, content) { return api('/api/drive/update', { fileId: fileId, content: content }); },
    notionList: function () { return api('/api/notion/list-selected', {}); },
    notionRead: function (pageId) { return api('/api/notion/read', { pageId: pageId }); },
    notionCreate: function (title, content, parentPageId) { return api('/api/notion/create', { title: title, content: content, parentPageId: parentPageId || '' }); },
    dropboxList: function () { return api('/api/dropbox/list', {}); },
    dropboxRead: function (path) { return api('/api/dropbox/read', { path: path }); },
    dropboxCreate: function (name, content) { return api('/api/dropbox/create', { name: name, content: content }); },
    dropboxAppend: function (path, content) { return api('/api/dropbox/append', { path: path, content: content }); }
  };
  window.dkConnOnAuth = function () {
    ensurePrefsUid();
    processOAuthReturn();
    repaint();
    loadToolPrefs(false);
    check('drive', false);
    check('notion', false);
    check('dropbox', false);
    renderContactsPage();
  };
})();
