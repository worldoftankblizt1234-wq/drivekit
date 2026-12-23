// [v354] AI search doc RSS nha truoc, ngoai chi bo sung khi thieu hoac chuyen sau de tranh ket qua tap chung.
const FEEDS = [
  { source: 'Báo Giao thông', topic: 'traffic', url: 'https://www.baogiaothong.vn/rss/home.rss' },
  { source: 'VnExpress', topic: 'traffic', url: 'https://vnexpress.net/rss/giao-thong.rss' },
  { source: 'Tuổi Trẻ', topic: 'traffic', url: 'https://tuoitre.vn/rss/xe.rss' },
  { source: 'Thanh Niên', topic: 'traffic', url: 'https://thanhnien.vn/rss/xe.rss' },
  { source: 'VnEconomy', topic: 'finance', url: 'https://vneconomy.vn/chung-khoan.rss' },
  { source: 'Vietstock', topic: 'finance', url: 'https://vietstock.vn/144/chung-khoan.rss' },
  { source: 'CafeF', topic: 'finance', url: 'https://cafef.vn/thi-truong-chung-khoan.rss' },
  { source: 'CafeF', topic: 'finance', url: 'https://cafef.vn/tai-chinh-ngan-hang.rss' },
  { source: 'CafeF', topic: 'finance', url: 'https://cafef.vn/vi-mo-dau-tu.rss' },
  { source: 'Tinh tế', topic: 'tech', url: 'https://tinhte.vn/rss' },
  { source: 'Tuổi Trẻ', topic: 'tech', url: 'https://tuoitre.vn/rss/nhip-song-so.rss' },
  { source: 'Thanh Niên', topic: 'tech', url: 'https://thanhnien.vn/rss/cong-nghe.rss' },
  { source: 'Dân trí', topic: 'tech', url: 'https://dantri.com.vn/rss/cong-nghe.rss' },
  { source: 'VietNamNet', topic: 'tech', url: 'https://vietnamnet.vn/rss/cong-nghe.rss' },
  { source: 'VnExpress', topic: 'general', url: 'https://vnexpress.net/rss/tin-moi-nhat.rss' },
  { source: 'Dân trí', topic: 'general', url: 'https://dantri.com.vn/rss/home.rss' },
  { source: 'Tuổi Trẻ', topic: 'general', url: 'https://tuoitre.vn/rss/tin-moi-nhat.rss' },
  { source: 'Thanh Niên', topic: 'general', url: 'https://thanhnien.vn/rss/home.rss' },
  { source: 'VnExpress', topic: 'current', url: 'https://vnexpress.net/rss/thoi-su.rss' },
  { source: 'Tuổi Trẻ', topic: 'current', url: 'https://tuoitre.vn/rss/thoi-su.rss' },
  { source: 'Thanh Niên', topic: 'current', url: 'https://thanhnien.vn/rss/thoi-su.rss' },
  { source: 'Dân trí', topic: 'current', url: 'https://dantri.com.vn/rss/thoi-su.rss' },
  { source: 'VnExpress', topic: 'world', url: 'https://vnexpress.net/rss/the-gioi.rss' },
  { source: 'Tuổi Trẻ', topic: 'world', url: 'https://tuoitre.vn/rss/the-gioi.rss' },
  { source: 'Thanh Niên', topic: 'world', url: 'https://thanhnien.vn/rss/the-gioi.rss' },
  { source: 'Dân trí', topic: 'world', url: 'https://dantri.com.vn/rss/the-gioi.rss' },
  { source: 'VnExpress', topic: 'economy', url: 'https://vnexpress.net/rss/kinh-doanh.rss' },
  { source: 'Tuổi Trẻ', topic: 'economy', url: 'https://tuoitre.vn/rss/kinh-doanh.rss' },
  { source: 'Thanh Niên', topic: 'economy', url: 'https://thanhnien.vn/rss/kinh-te.rss' },
  { source: 'Dân trí', topic: 'economy', url: 'https://dantri.com.vn/rss/kinh-doanh.rss' },
  { source: 'VnExpress', topic: 'car', url: 'https://vnexpress.net/rss/oto-xe-may.rss' },
  { source: 'Tuổi Trẻ', topic: 'car', url: 'https://tuoitre.vn/rss/xe.rss' },
  { source: 'Thanh Niên', topic: 'car', url: 'https://thanhnien.vn/rss/xe.rss' },
  { source: 'Dân trí', topic: 'car', url: 'https://dantri.com.vn/rss/o-to-xe-may.rss' },
  { source: 'VnExpress', topic: 'sports', url: 'https://vnexpress.net/rss/the-thao.rss' },
  { source: 'Tuổi Trẻ', topic: 'sports', url: 'https://tuoitre.vn/rss/the-thao.rss' },
  { source: 'Thanh Niên', topic: 'sports', url: 'https://thanhnien.vn/rss/the-thao.rss' },
  { source: 'Dân trí', topic: 'sports', url: 'https://dantri.com.vn/rss/the-thao.rss' },
  { source: 'VnExpress', topic: 'health', url: 'https://vnexpress.net/rss/suc-khoe.rss' },
  { source: 'Tuổi Trẻ', topic: 'health', url: 'https://tuoitre.vn/rss/suc-khoe.rss' },
  { source: 'Thanh Niên', topic: 'health', url: 'https://thanhnien.vn/rss/suc-khoe.rss' },
  { source: 'Dân trí', topic: 'health', url: 'https://dantri.com.vn/rss/suc-khoe.rss' },
  { source: 'VnExpress', topic: 'law', url: 'https://vnexpress.net/rss/phap-luat.rss' },
  { source: 'Tuổi Trẻ', topic: 'law', url: 'https://tuoitre.vn/rss/phap-luat.rss' },
  { source: 'Dân trí', topic: 'law', url: 'https://dantri.com.vn/rss/phap-luat.rss' },
  { source: 'VnExpress', topic: 'education', url: 'https://vnexpress.net/rss/giao-duc.rss' },
  { source: 'Tuổi Trẻ', topic: 'education', url: 'https://tuoitre.vn/rss/giao-duc.rss' },
  { source: 'Thanh Niên', topic: 'education', url: 'https://thanhnien.vn/rss/giao-duc.rss' },
  { source: 'Dân trí', topic: 'education', url: 'https://dantri.com.vn/rss/giao-duc.rss' },
  { source: 'VnExpress', topic: 'life', url: 'https://vnexpress.net/rss/doi-song.rss' },
  { source: 'Tuổi Trẻ', topic: 'life', url: 'https://tuoitre.vn/rss/nhip-song-tre.rss' },
  { source: 'Thanh Niên', topic: 'life', url: 'https://thanhnien.vn/rss/doi-song.rss' },
  { source: 'Dân trí', topic: 'life', url: 'https://dantri.com.vn/rss/doi-song.rss' }
];
const TRUSTED = [
  'baogiaothong.vn', 'nhandan.vn', 'cand.com.vn', 'tuoitre.vn', 'thanhnien.vn',
  'vnexpress.net', 'dantri.com.vn', 'vneconomy.vn', 'vietstock.vn', 'cafef.vn',
  'tinhte.vn', 'genk.vn', 'ictnews.vietnamnet.vn', 'vietnamnet.vn', 'znews.vn',
  'hose.vn', 'hnx.vn', 'ssi.com.vn', 'vndirect.com.vn', 'reuters.com', 'apnews.com',
  'bbc.com', 'apple.com', 'samsung.com', 'google.com', 'microsoft.com',
  'thegioididong.com', 'fptshop.com.vn', 'cellphones.com.vn', 'hoanghamobile.com', 'viettelstore.vn'
];
const BLOCK = [
  'mo tai khoan', 'khoa hoc dau tu', 'hoc chung khoan', 'nhom zalo', 'tin hieu giao dich',
  'cam ket loi nhuan', 'bao lo', 'keo tai khoan', 'nap tien', 'khuyen mai', 'giam gia soc',
  'mua ngay', 'dat hang', 'tra gop 0', 'casino', 'ca cuoc', 'nha cai'
];
const STOP = new Set(('hom nay the nao ra sao la gi cua va cho toi minh ban hay ve voi trong tren duoi khi nao bao nhieu co khong duoc bi da dang se tu den theo nhu mot cac nhung nay do ay oi a').split(' '));
const SYNONYMS = {
  iphone: ['iphone', 'apple', 'ios'],
  apple: ['apple', 'iphone', 'ios'],
  chung: ['chung khoan', 'vnindex', 'vn-index', 'co phieu'],
  khoan: ['chung khoan', 'vnindex', 'vn-index', 'co phieu'],
  vang: ['vang', 'sjc', 'gold'],
  gia: ['gia'],
  giao: ['giao thong'],
  thong: ['giao thong']
};
const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; DriveKitAISearch/1.0)' };

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}
function decodeEntities(s) {
  return String(s || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (m, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (m, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&([A-Za-z]+);/g, (m, n) => ({ aacute:'á',agrave:'à',acirc:'â',atilde:'ã',eacute:'é',egrave:'è',ecirc:'ê',iacute:'í',igrave:'ì',oacute:'ó',ograve:'ò',ocirc:'ô',otilde:'õ',uacute:'ú',ugrave:'ù',yacute:'ý',dstrok:'đ',Aacute:'Á',Agrave:'À',Acirc:'Â',Eacute:'É',Ecirc:'Ê',Iacute:'Í',Oacute:'Ó',Ocirc:'Ô',Uacute:'Ú',Yacute:'Ý',Dstrok:'Đ',rsquo:'’',lsquo:'‘',rdquo:'”',ldquo:'“',hellip:'…',ndash:'–',mdash:'—' }[n] || m));
}
function stripTags(s) {
  return decodeEntities(s).replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
function pick(block, tag) {
  const m = block.match(new RegExp('<' + tag + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + tag + '>', 'i'));
  return m ? m[1] : '';
}
function topicOf(q) {
  const t = norm(q);
  if (/(chung khoan|vnindex|vn index|co phieu|gia vang|vang sjc|ty gia|ngan hang|lai suat)/.test(t)) return 'finance';
  if (/(iphone|apple|ios|android|samsung|dien thoai|may tinh|cong nghe|tri tue nhan tao|chip|phan mem|ung dung)/.test(t)) return 'tech';
  if (/(bong da|the thao|tran dau|lich thi dau|ket qua tran|world cup|ngoai hang)/.test(t)) return 'sports';
  if (/(suc khoe|benh|dich benh|vac xin|tiem chung|thuoc|benh vien)/.test(t)) return 'health';
  if (/(phap luat|luat moi|nghi dinh|muc phat|toa an|lua dao|bat giu)/.test(t)) return 'law';
  if (/(giao duc|thi tot nghiep|tuyen sinh|hoc phi|truong hoc|diem chuan)/.test(t)) return 'education';
  if (/(the gioi|chien su|nuoc ngoai|quoc te|my |trung quoc|nga|ukraine)/.test(t)) return 'world';
  if (/(kinh te|doanh nghiep|xuat khau|nhap khau|bat dong san|viec lam|lam phat)/.test(t)) return 'economy';
  if (/(gia xe|xe dien|tram sac|dang kiem|mau xe|o to moi|xe may moi)/.test(t)) return 'car';
  if (/(doi song|gia ca sinh hoat|thien tai|bao lu|nang nong)/.test(t)) return 'life';
  if (/(giao thong|ket xe|tai nan|cao toc|duong cam|phat nguoi|csgt)/.test(t)) return 'traffic';
  if (/(thoi su|tin trong nuoc|chinh sach|quoc hoi|chinh phu)/.test(t)) return 'current';
  return 'general';
}
function exactModel(q) {
  const t = norm(q);
  const m = t.match(/\b(iphone|samsung galaxy|galaxy|pixel|xiaomi|redmi|oppo|vivo)\s*(\d{1,2})(\s*(pro max|pro|plus|ultra|mini|fe))?\b/);
  return m ? m[0].replace(/\s+/g, ' ') : '';
}
function termsOf(q) {
  const raw = norm(q).split(' ').filter((w) => w.length > 1 && !STOP.has(w));
  const out = new Set(raw);
  for (const w of raw) for (const s of SYNONYMS[w] || []) out.add(norm(s));
  if (norm(q).includes('chung khoan')) ['chung khoan', 'vnindex', 'vn index', 'co phieu'].forEach((x) => out.add(x));
  if (norm(q).includes('iphone')) ['iphone', 'apple', 'ios'].forEach((x) => out.add(x));
  return [...out].slice(0, 24);
}
function scoreItem(item, terms, topic, q) {
  const title = norm(item.title);
  const body = norm(item.title + ' ' + item.summary);
  if (BLOCK.some((b) => body.includes(b))) return -999;
  const model = exactModel(q || '');
  if (model && !body.includes(model)) return -999;
  const wantsPrice = /(gia|bao nhieu tien|bao nhieu dong)/.test(norm(q || ''));
  let score = item.internal ? 18 : 0;
  if (item.topic === topic) score += 14;
  if (item.topic === 'general') score += 3;
  let hits = 0;
  for (const term of terms) {
    if (!term) continue;
    if (title.includes(term)) { score += term.includes(' ') ? 18 : 10; hits++; }
    else if (body.includes(term)) { score += term.includes(' ') ? 10 : 5; hits++; }
  }
  if (!hits) return -999;
  const ageH = item.published ? (Date.now() - Date.parse(item.published)) / 3600000 : 999;
  if (ageH <= 6) score += 16;
  else if (ageH <= 24) score += 12;
  else if (ageH <= 72) score += 7;
  else if (ageH <= 24 * 7) score += 2;
  else score -= 12;
  if (item.summary && item.summary.length > 60) score += 3;
  if (wantsPrice && /(\d+[.,]?\d*\s*(trieu|ty|nghin|dong|vnd)|gia ban|gia tu|niem yet)/.test(body)) score += 22;
  if (wantsPrice && model && title.includes(model)) score += 18;
  return score;
}
async function fetchText(url, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms || 7000);
  try {
    const r = await fetch(url, { headers: UA, signal: ctrl.signal, cf: { cacheTtl: 900, cacheEverything: true } });
    if (!r.ok) return null;
    return await r.text();
  } catch { return null; } finally { clearTimeout(timer); }
}
function parseFeed(xml, feed) {
  const items = [];
  const blocks = String(xml || '').match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  for (const block of blocks.slice(0, 60)) {
    const title = stripTags(pick(block, 'title'));
    const link = stripTags(pick(block, 'link')).replace(/^http:\/\//i, 'https://');
    if (!title || !link.startsWith('https://')) continue;
    const pub = Date.parse(stripTags(pick(block, 'pubDate')));
    items.push({
      title, link, source: feed.source, topic: feed.topic, internal: true,
      summary: stripTags(pick(block, 'description')).slice(0, 420),
      published: Number.isFinite(pub) ? new Date(pub).toISOString() : null
    });
  }
  return items;
}
async function loadRss(topic) {
  const feeds = FEEDS.filter((f) => f.topic === topic || (topic === 'general' && f.topic === 'current'));
  const settled = await Promise.allSettled(feeds.map(async (feed) => {
    const xml = await fetchText(feed.url);
    return xml ? parseFeed(xml, feed) : [];
  }));
  return settled.flatMap((r) => r.status === 'fulfilled' ? r.value : []);
}
function trustedHost(link) {
  try {
    const host = new URL(link).hostname.replace(/^www\./, '');
    return TRUSTED.some((d) => host === d || host.endsWith('.' + d));
  } catch { return false; }
}
async function loadExternal(env, q, deep) {
  const key = env && env.LANGSEARCH_API_KEY;
  if (!key) return [];
  try {
    const r = await fetch('https://api.langsearch.com/v1/web-search', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: /(gia|bao nhieu)/.test(norm(q)) && exactModel(q) ? q + ' giá Việt Nam Apple Thế Giới Di Động FPT Shop CellphoneS Hoàng Hà Mobile' : q,
        count: deep ? 20 : 10,
        freshness: 'oneWeek',
        contents: deep ? { text: true, highlights: true } : { highlights: true }
      })
    });
    if (!r.ok) return [];
    const data = await r.json();
    const rows = (((data || {}).data || {}).webPages || {}).value || [];
    return rows.map((row) => ({
      title: stripTags(row.name || row.title || ''),
      link: String(row.url || '').replace(/^http:\/\//i, 'https://'),
      source: row.siteName || (() => { try { return new URL(row.url).hostname; } catch { return 'Web'; } })(),
      topic: topicOf(q), internal: false,
      summary: stripTags(row.snippet || row.summary || (row.highlights || []).join(' ')).slice(0, 520),
      text: stripTags(row.text || '').slice(0, 3500),
      published: row.datePublished || row.dateLastCrawled || null
    })).filter((x) => x.title && x.link.startsWith('https://') && trustedHost(x.link));
  } catch { return []; }
}
function dedupe(items) {
  const seenLink = new Set();
  const seenTitle = [];
  const out = [];
  for (const item of items) {
    const linkKey = item.link.split('?')[0];
    const titleKey = norm(item.title);
    if (seenLink.has(linkKey)) continue;
    const dup = seenTitle.some((old) => {
      const a = new Set(titleKey.split(' '));
      const b = new Set(old.split(' '));
      const common = [...a].filter((w) => b.has(w)).length;
      return common / Math.max(1, Math.min(a.size, b.size)) > 0.82;
    });
    if (dup) continue;
    seenLink.add(linkKey);
    seenTitle.push(titleKey);
    out.push(item);
  }
  return out;
}
async function openArticle(item) {
  if (item.text && item.text.length > 500) return item.text.slice(0, 3500);
  if (!trustedHost(item.link)) return '';
  const html = await fetchText(item.link, 8000);
  if (!html) return '';
  const clean = html.replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<header[\s\S]*?<\/header>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<aside[\s\S]*?<\/aside>/gi, ' ');
  const paras = [...clean.matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/gi)]
    .map((m) => stripTags(m[1]))
    .filter((p) => p.length >= 60 && !BLOCK.some((b) => norm(p).includes(b)));
  return [...new Set(paras)].join('\n').slice(0, 3500);
}
async function financeContext(origin, q) {
  const t = norm(q);
  if (!/(chung khoan|vnindex|vn index|gia vang|vang sjc|thi truong)/.test(t)) return '';
  try {
    const r = await fetch(new URL('/api/finance', origin).toString(), { headers: UA });
    if (!r.ok) return '';
    const d = await r.json();
    const lines = [];
    for (const s of d.stocks || []) {
      lines.push(s.symbol + ': ' + s.price + ' điểm, thay đổi ' + Number(s.change || 0).toFixed(2)
        + ' (' + Number(s.changePct || 0).toFixed(2) + '%), cập nhật ' + (s.updatedAt || d.updated || ''));
    }
    for (const g of d.gold || []) lines.push(g.name + ': mua ' + g.buy + ', bán ' + g.sell + ' (nguồn ' + (d.gold.source || 'vang.today') + ')');
    return lines.join('\n');
  } catch { return ''; }
}

export async function onRequestPost(context) {
  let body = {};
  try { body = await context.request.json(); } catch {}
  const q = String(body.q || body.query || '').trim().slice(0, 500);
  const deep = body.mode === 'deep' || body.deep === true;
  if (!q) return Response.json({ ok: false, error: 'missing_query' }, { status: 400 });

  const topic = topicOf(q);
  const terms = termsOf(q);
  const rss = await loadRss(topic);
  let ranked = dedupe(rss.map((item) => ({ ...item, score: scoreItem(item, terms, topic, q) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score));

  const internalEnough = ranked.length >= 3 && ranked[0].score >= 42;
  let external = [];
  if (deep || !internalEnough) external = await loadExternal(context.env, q, deep);
  if (external.length) {
    ranked = dedupe(ranked.concat(external.map((item) => ({ ...item, score: scoreItem(item, terms, topic, q) }))
      .filter((item) => item.score > 0))
      .sort((a, b) => b.score - a.score));
  }

  const picked = [];
  const perSource = {};
  for (const item of ranked) {
    if ((perSource[item.source] || 0) >= 2) continue;
    perSource[item.source] = (perSource[item.source] || 0) + 1;
    picked.push(item);
    if (picked.length >= 5) break;
  }
  if (picked.length < 5) for (const item of ranked) {
    if (!picked.includes(item)) picked.push(item);
    if (picked.length >= 5) break;
  }
  let opened = 0;
  if (deep) {
    for (const item of picked.slice(0, 3)) {
      item.text = await openArticle(item);
      if (item.text) opened++;
    }
  } else if (picked.length && (!internalEnough || picked[0].summary.length < 60)) {
    picked[0].text = await openArticle(picked[0]);
    if (picked[0].text) opened = 1;
  }

  const finance = await financeContext(context.request.url, q);
  const contextText = [
    finance ? 'SỐ LIỆU DRIVEKIT:\n' + finance : '',
    ...picked.map((item, i) => {
      const head = '[' + (i + 1) + '] ' + item.title + '\nNguồn: ' + item.source
        + (item.internal ? ' (RSS DriveKit)' : ' (web ngoài)')
        + '\nNgày: ' + (item.published || 'không rõ') + '\nLink: ' + item.link;
      const bodyText = item.text ? '\nNội dung chính:\n' + item.text : '\nTóm tắt: ' + item.summary;
      return head + bodyText;
    })
  ].filter(Boolean).join('\n\n').slice(0, deep ? 14000 : 6000);

  return Response.json({
    ok: true,
    mode: deep ? 'deep' : 'normal',
    topic,
    openedLinks: opened,
    internalCount: picked.filter((x) => x.internal).length,
    externalCount: picked.filter((x) => !x.internal).length,
    sources: picked.map((x) => ({ title: x.title, source: x.source, link: x.link, published: x.published, internal: !!x.internal })),
    context: contextText
  }, { headers: { 'Cache-Control': 'no-store' } });
}
