/* prompt.js — Tang lenh cuc bo cho Tro ly AI Duong Viet (v256).
   Phan loai cau ngan (go hoac noi) thanh lenh ban do chay ngay tren may,
   khong goi may chu AI: khong ton credit/TC, mat mang van chay.
   Tra null neu khong phai lenh cuc bo -> luong LLM xu ly nhu cu.
   File nay thuan logic, khong dung DOM/ban do: app.js nhan ket qua roi thuc thi.
   User sua danh sach lenh o day (them bot mau cau) ma khong phai dung app.js. */
(function () {
  'use strict';

  /* Bo dau tieng Viet + chuan hoa: "Phóng to!" -> "phong to" */
  function dkNorm(s) {
    return String(s == null ? '' : s)
      .toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/[^a-z0-9 ]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* Bo tu dem dau cau: "ai oi phong to" -> "phong to" */
  var FILLER_PREFIX = ['ai oi', 'ban oi', 'tro ly oi', 'lam on', 'hay', 'giup toi', 'giup minh', 'cho toi', 'cho minh', 'minh muon', 'toi muon', 'muon'];
  function stripFiller(t) {
    var changed = true;
    while (changed) {
      changed = false;
      for (var i = 0; i < FILLER_PREFIX.length; i++) {
        var f = FILLER_PREFIX[i];
        if (t === f) return '';
        if (t.indexOf(f + ' ') === 0) { t = t.slice(f.length + 1); changed = true; }
      }
    }
    return t;
  }

  function has(t, phrases) {
    for (var i = 0; i < phrases.length; i++) {
      if (t.indexOf(phrases[i]) !== -1) return true;
    }
    return false;
  }
  function hasWord(t, words) {
    var p = ' ' + t + ' ';
    for (var i = 0; i < words.length; i++) {
      if (p.indexOf(' ' + words[i] + ' ') !== -1) return true;
    }
    return false;
  }

  /* Loai dia diem cho lenh "tim ... gan nhat" — cat khop value cua #nearbyCategory */
  var NEARBY_CATS = [
    { cat: 'gas_station', label: 'cây xăn', keys: ['cay xang', 'cay xan', 'tram xang', 'cua hang xang', 'xang dau'] },
    { cat: 'ev_charging_station', label: 'trạm sạc xe điện', keys: ['tram sac xe dien', 'tram sac', 'sac xe dien', 'sac dien'] },
    { cat: 'cafe', label: 'quán cà phê', keys: ['quan ca phe', 'ca phe', 'cafe', 'coffee'] },
    { cat: 'restaurant', label: 'nhà hàng', keys: ['nha hang', 'quan an', 'cho an'] },
    { cat: 'fast_food_restaurant', label: 'đồ ăn nhanh', keys: ['do an nhanh', 'fast food', 'ga ran'] },
    { cat: 'convenience_store', label: 'cửa hàng tiện lợi', keys: ['cua hang tien loi', 'tien loi', 'circle k', 'family mart', 'gs25', 'ministop'] },
    { cat: 'superstore', label: 'siêu thị', keys: ['sieu thi'] },
    { cat: 'atm', label: 'ATM', keys: ['cay atm', 'atm', 'rut tien'] },
    { cat: 'parking', label: 'bãi đỗ xe', keys: ['cho dau xe', 'cho do xe', 'bai dau xe', 'bai do xe', 'bai xe', 'giu xe'] },
    { cat: 'hotel', label: 'khách sạn', keys: ['khach san', 'nha nghi'] },
    { cat: 'hospital', label: 'bệnh viện', keys: ['benh vien'] },
    { cat: 'pharmacy_and_drug_store', label: 'nhà thuốc', keys: ['nha thuoc', 'tiem thuoc', 'hieu thuoc'] },
    { cat: 'public_restroom', label: 'nhà vệ sinh', keys: ['nha ve sinh', 've sinh', 'toilet', 'wc'] },
    { cat: 'police_station', label: 'đồn cảnh sát', keys: ['don canh sat', 'cong an', 'canh sat'] },
    { cat: 'medical', label: 'cơ sở y tế', keys: ['tram y te', 'phong kham', 'y te'] }
  ];

  /* Tu duoc phep con lai sau khi bo khoa dia diem trong lenh tim gan nhat */
  var NEARBY_FILLER = {
    co: 1, nao: 1, khong: 1, tim: 1, cho: 1, toi: 1, minh: 1, giup: 1, hay: 1,
    duoc: 1, o: 1, dau: 1, xung: 1, quanh: 1, gan: 1, nhat: 1, day: 1, a: 1,
    nhe: 1, nha: 1, di: 1, voi: 1, the: 1, vay: 1, gan: 1, quanh: 1
  };

  function matchNearby(t) {
    /* Tim khoa dai nhat khop de "tram sac xe dien" thang "tram sac" */
    var best = null;
    for (var i = 0; i < NEARBY_CATS.length; i++) {
      var c = NEARBY_CATS[i];
      for (var j = 0; j < c.keys.length; j++) {
        var k = c.keys[j];
        if (t.indexOf(k) !== -1 && (!best || k.length > best.key.length)) {
          best = { cat: c.cat, label: c.label, key: k };
        }
      }
    }
    if (!best) return null;
    /* Bo khoa + tu dem: con tu nao khac (ten cho, ten thanh pho...) thi
       day la tim dia diem cu the -> de LLM xu ly, khong phai tim quanh toi.
       Tu chi duong (chi/duong/dan) chi duoc bo khi co y "gan": "chi duong
       toi cay xang gan nhat" -> tim quanh toi; "tim duong toi cay xang"
       (khong co "gan") -> luong chi duong cu. */
    var hasProx = hasWord(t, ['gan', 'quanh', 'xung']);
    var keyTokens = {};
    best.key.split(' ').forEach(function (w) { keyTokens[w] = 1; });
    var rest = t.split(' ').filter(function (w) {
      if (!w || keyTokens[w] || NEARBY_FILLER[w]) return false;
      if (hasProx && (w === 'chi' || w === 'duong' || w === 'dan')) return false;
      return true;
    });
    if (rest.length) return null;
    /* Can co y "gan" hoac cau dang "tim X" / chi go ten loai dia diem */
    var nearIntent = hasProx || t.indexOf('tim ') === 0 || t === best.key;
    if (!nearIntent) return null;
    return { action: 'nearby', cat: best.cat, label: best.label };
  }

  /* Cau hoi kien thuc / goi y / lap ke hoach -> luon de LLM tra loi */
  var EXCLUDE = [
    'goi y', 'nen di', 'nen an', 'nen o', 'nen chon', 're nhat', 'tot nhat',
    'gia bao nhieu', 'bao nhieu tien', 'bao nhieu km', 'phat bao nhieu',
    'luat', 'quy dinh', 'lich trinh', 'ke hoach', 'du lich', 'ngay mai',
    'cuoi tuan', 'may gio',
    'the nao', 'ra sao', 'cua xe nay', 'xe chay duoc', 'o dau dep', 'o dau ngon'
  ];

  function classify(rawText) {
    var t = stripFiller(dkNorm(rawText));
    if (!t) return null;
    if (t.length > 60) return null; /* lenh cuc bo la cau ngan */
    /* So du TC / tai nguyen noi chuyen: tra loi tren may bang so that, 0 TC.
       (LLM tung bia "khong gioi han cau hoi" — cau nay phai di tang cuc bo.) */
    /* Hoi gia mua / uu dai TC: tinh gia tren may theo bang gia PAYG da chot. */
    if (has(t, ['tc', 'tai nguyen', 'diem ai']) &&
        has(t, ['mua', 'nap', 'gia', 'uu dai', 'khuyen mai', 'giam gia', 'tang them', 'mua them', 'nap them'])) {
      var _m = t.replace(/\./g, '').match(/(\d[\d,]*)/);
      var _amt = _m ? parseInt(_m[1].replace(/,/g, ''), 10) : null;
      return { action: 'tc_price', amount: (_amt && _amt > 0) ? _amt : null };
    }
    if (has(t, ['tc', 'tai nguyen', 'so du', 'han muc', 'quota', 'luot hoi', 'gioi han cau hoi', 'hoi duoc bao nhieu', 'con may luot', 'diem ai']) &&
        has(t, ['bao nhieu', 'con', 'may', 'the nao', 'la gi', 'xem', 'kiem tra', 'gioi han'])) {
      return { action: 'tc_balance' };
    }
    /* Con bao xa / bao lau nua toi */
    if (has(t, ['con bao xa', 'con may km', 'bao xa nua', 'bao lau nua toi', 'bao lau nua den', 'may phut nua toi', 'may phut nua den', 'con xa khong', 'sap toi chua', 'sap den chua', 'gan toi chua', 'con bao nhieu km', 'con bao nhieu phut'])) {
      return { action: 'remaining' };
    }

    /* Tram thu phi phia truoc (hoi phi di noi khac -> LLM co du lieu tuyen) */
    if (has(t, ['tram thu phi phia truoc', 'tram thu phi sap toi', 'sap toi tram thu phi', 'tram thu phi gan nhat', 'co tram thu phi khong', 'phi cau duong bao nhieu', 'phi bao nhieu', 'het bao nhieu phi', 'tong phi'])) {
      if (!(has(t, ['di ']) && !has(t, ['phia truoc', 'sap toi', 'gan nhat']))) return { action: 'toll_ahead' };
    }

    /* Thoi tiet hien tai tai cho (hoi noi khac/ngay khac -> LLM) */
    if (t.length <= 25 && !has(t, ['ngay mai', 'tuan', 'o dau']) && has(t, ['thoi tiet', 'co mua khong', 'troi mua', 'mua khong', 'nang khong', 'bao nhieu do', 'nhiet do'])) {
      return { action: 'weather_now' };
    }

    /* Doi loai xe: chi khi co y doi/chuyen/chon ro rang (tranh cau hoi ve xe) */
    var vehIntent = has(t, ['doi sang', 'doi thanh', 'chuyen sang', 'chuyen thanh', 'di bang', 'chon', 'doi xe', 'doi loai xe', 'che do']) || t.length <= 12;
    if (vehIntent && has(t, ['xe may'])) return { action: 'set_vehicle', mode: 'motorcycle' };
    if (vehIntent && has(t, ['xe tai'])) return { action: 'set_vehicle', mode: 'truck' };
    if (vehIntent && has(t, ['xe buyt', 'xe bus', 'xe khach'])) return { action: 'set_vehicle', mode: 'bus' };
    if (vehIntent && has(t, ['o to', 'xe hoi'])) return { action: 'set_vehicle', mode: 'driving' };
    if (vehIntent && has(t, ['xe dap'])) return { action: 'set_vehicle', mode: 'bicycle' };
    if (t === 'di bo' || has(t, ['che do di bo', 'doi sang di bo', 'chuyen sang di bo'])) return { action: 'set_vehicle', mode: 'walking' };

    if (has(t, ['tat uu tien kado', 'bo uu tien kado'])) return { action: 'kado_prefer_off' };
    if (has(t, ['bat uu tien kado', 'uu tien kado'])) return { action: 'kado_prefer_on' };
    if (has(t, EXCLUDE)) return null;
    if (hasWord(t, ['dep', 'ngon'])) return null; /* hoi goi y -> LLM */

    /* Tro giup / danh sach lenh */
    if (t === 'help' || has(t, ['ban lam duoc gi', 'lam duoc gi', 'lenh gi', 'co lenh nao', 'cac lenh', 'huong dan lenh', 'tro giup', 'giup duoc gi', 'ban biet lam gi', 'lenh nao'])) {
      return { action: 'help' };
    }

    /* Ve nha / ve cong ty (dia diem da luu) — kiem truoc loai tru chi duong */
    if (t.length <= 40 && (hasWord(t, ['ve nha']) || has(t, ['nha cua toi', 'nha cua minh']))) {
      return { action: 'go_home' };
    }
    if (t.length <= 40 && (has(t, ['ve cong ty', 'den cong ty', 'toi cong ty', 'cong ty cua toi', 'cong ty cua minh', 've co quan', 'den co quan']))) {
      return { action: 'go_company' };
    }

    /* Dung dan duong */
    if (t === 'dung lai' || t === 'thoat' || t === 'dung' ||
        has(t, ['dung dan duong', 'huy dan duong', 'thoat dan duong', 'tat dan duong', 'ket thuc dan duong', 'ngung dan duong', 'dung chi duong', 'huy chi duong', 'thoat chi duong', 'tat chi duong', 'dung dan', 'huy dan'])) {
      return { action: 'stop_nav' };
    }

    /* Phong to / thu nho ban do */
    if (t.length <= 30 && (has(t, ['phong to', 'zoom in', 'to len', 'phong len']) || t === 'gan hon' || t === 'to hon')) {
      return { action: 'zoom_in' };
    }
    if (t.length <= 30 && (has(t, ['thu nho', 'zoom out', 'nho lai', 'nho hon', 'thu lai']) || t === 'xa hon')) {
      return { action: 'zoom_out' };
    }

    /* Ve giua / vi tri cua toi (cau ngan: cau hoi dai hon de LLM tra loi) */
    if (t.length <= 24 && (has(t, ['ve giua', 've vi tri', 'vi tri cua toi', 'vi tri cua minh', 'toi dang o dau', 'minh dang o dau', 'dinh vi lai', 'can giua', 'dua ve giua']) || t === 'o dau')) {
      return { action: 'recenter' };
    }

    /* Nhac / radio (bong bong noi + app) */
    if (t.length <= 30 && has(t, ['bai tiep theo', 'bai tiep', 'chuyen bai', 'bai khac', 'next'])) {
      return { action: 'music_next' };
    }
    if (t.length <= 30 && has(t, ['bai truoc', 'quay lai bai', 'bai truoc do'])) {
      return { action: 'music_prev' };
    }
    if (t.length <= 30 && has(t, ['tam dung nhac', 'dung nhac', 'tat nhac', 'pause'])) {
      return { action: 'music_pause' };
    }
    if (t.length <= 30 && has(t, ['bat radio', 'mo radio', 'nghe radio', 'vov giao thong', 'dai giao thong'])) {
      return { action: 'radio_play' };
    }
    if (t.length <= 30 && has(t, ['phat nhac', 'bat nhac', 'mo nhac', 'nghe nhac', 'choi nhac', 'phat tiep'])) {
      return { action: 'music_play' };
    }

    /* Lop giao thong */
    if (has(t, ['tat giao thong', 'an giao thong', 'tat ket xe', 'bo giao thong', 'tat lop giao thong'])) {
      return { action: 'traffic_off' };
    }
    if (has(t, ['bat giao thong', 'xem giao thong', 'hien giao thong', 'xem ket xe', 'bat ket xe', 'lop giao thong'])) {
      return { action: 'traffic_on' };
    }

    /* Ban do ve tinh / thuong */
    if (has(t, ['tat ve tinh', 'ban do thuong', 'ban do duong', 've ban do thuong', 'tat ban do ve tinh'])) {
      return { action: 'satellite_off' };
    }
    if (has(t, ['bat ve tinh', 'ban do ve tinh', 'xem ve tinh', 'che do ve tinh']) || t === 've tinh') {
      return { action: 'satellite_on' };
    }

    /* Che do 360 */
    if (has(t, ['tat 360', 'bo 360', 'an 360', 'tat che do 360'])) {
      return { action: 'mode360_off' };
    }
    if (has(t, ['bat 360', 'che do 360', 'xem 360', 'hien 360'])) {
      return { action: 'mode360_on' };
    }
    if (t === '360') return { action: 'mode360_toggle' };

    /* Giong doc cua tro ly */
    if (has(t, ['tat tieng', 'im lang', 'dung doc', 'tat giong', 'tat am thanh', 'tat loa'])) {
      return { action: 'mute' };
    }
    if (has(t, ['bat tieng', 'doc len', 'bat giong', 'noi len', 'bat loa', 'bat am thanh'])) {
      return { action: 'unmute' };
    }

    /* Toc do hien tai / gioi han */
    if (has(t, ['toc do hien tai', 'toc do cua toi', 'toc do cua minh', 'dang chay bao nhieu', 'chay bao nhieu', 'toc do bao nhieu', 'toc do luc nay', 'toc do bay gio', 'gioi han toc do', 'toc do toi da', 'chay nhanh khong', 'toc do the nao'])) {
      return { action: 'speed_info', limitAsked: has(t, ['gioi han', 'toi da']) };
    }

    /* Tim dia diem quanh toi (truoc loai tru chi duong: "chi duong toi cay xang gan nhat"
       -> hien danh sach gan nhat cho user chon; "chi duong toi Cho Ben Thanh" -> LLM) */
    var nb = matchNearby(t);
    if (nb) return nb;

    return null;
  }

  var HELP_TEXT =
    'Bạn có thể ra lệnh nhanh (gõ hoặc bấm nút micro để nói), tôi làm ngay trên máy, không cần chờ máy chủ:\n' +
    '• "Phóng to" / "Thu nhỏ" — chỉnh bản đồ\n' +
    '• "Về giữa" — đưa bản đồ về vị trí của bạn\n' +
    '• "Về nhà" / "Về công ty" — chỉ đường tới nơi đã lưu\n' +
    '• "Tìm cây xăn gần nhất" — tìm quanh bạn (cà phê, ATM, nhà thuốc, siêu thị, bãi đỗ xe...)\n' +
    '• "Bật giao thông" / "Tắt giao thông"\n' +
    '• "Bản đồ vệ tinh" / "Bản đồ thường"\n' +
    '• "Bật 360" / "Tắt 360"\n' +
    '• "Tốc độ hiện tại" / "Còn bao xa" / "Trạm thu phí phía trước" / "Thời tiết"\n' +
    '• "Còn bao nhiêu TC" — xem số dư TC, miễn phí\n' +
    '• "Đổi sang xe máy" (hoặc ô tô, xe tải, xe buýt, đi bộ)\n' +
    '• "Dừng dẫn đường"\n' +
    '• "Tắt tiếng" / "Bật tiếng" — giọng đọc của trợ lý\n' +
    'Còn hỏi đáp, lập kế hoạch chuyến đi, tìm địa điểm theo tên thì cứ hỏi như thường, tôi trả lời bằng AI.';

  window.dkLocalCmd = {
    classify: classify,
    norm: dkNorm,
    HELP_TEXT: HELP_TEXT,
    version: 'v262'
  };
})();
