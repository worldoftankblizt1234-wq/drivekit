// Mục Tài chính: tin báo tài chính + giá vàng + giá cổ phiếu.
// Mọi nguồn đều 0đ, không key; cache ở edge để 1 request upstream phục vụ mọi user.
const FEEDS = [
  { source: 'VnEconomy', url: 'https://vneconomy.vn/chung-khoan.rss' },
  { source: 'Vietstock', url: 'https://vietstock.vn/144/chung-khoan.rss' },
  { source: 'Vietstock', url: 'https://vietstock.vn/2/hang-hoa.rss' },
  { source: 'CafeF', url: 'https://cafef.vn/home.rss', filter: true },
];
const FINANCE_KEYWORDS = [
  'chứng khoán', 'cổ phiếu', 'vn-index', 'vnindex', 'giá vàng', 'vàng sjc',
  'ngân hàng', 'lãi suất', 'tỷ giá', 'doanh nghiệp', 'lợi nhuận', 'cổ tức',
  'bất động sản', 'xăng dầu', 'giá xăng', 'kinh tế', 'đầu tư', 'thị trường',
];
// Chỉ chỉ số các sàn, không hiện mã cổ phiếu riêng lẻ.
const STOCKS = ['VNINDEX', 'VN30', 'HNXINDEX', 'UPCOMINDEX'];
const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; DriveKit/1.0)' };

function decodeEntities(s) {
  return String(s || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&');
}
function stripTags(s) {
  return decodeEntities(s).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
function pick(block, tag) {
  const m = block.match(new RegExp('<' + tag + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + tag + '>', 'i'));
  return m ? m[1] : '';
}
function parseFeed(xml, feed) {
  const items = [];
  const blocks = String(xml).match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  for (const block of blocks) {
    const title = stripTags(pick(block, 'title'));
    const link = stripTags(pick(block, 'link'));
    if (!title || !link.startsWith('https://')) continue;
    const summary = stripTags(pick(block, 'description')).slice(0, 220);
    if (feed.filter) {
      const hay = (title + ' ' + summary).toLowerCase();
      if (!FINANCE_KEYWORDS.some((k) => hay.includes(k))) continue;
    }
    const imgMatch = block.match(/<img[^>]+src=["']([^"']+)["']/i)
      || block.match(/<media:content[^>]+url=["']([^"']+)["']/i)
      || block.match(/<enclosure[^>]+url=["']([^"']+)["']/i);
    const pub = Date.parse(stripTags(pick(block, 'pubDate')));
    items.push({
      title, link, source: feed.source,
      image: imgMatch ? decodeEntities(imgMatch[1]) : '',
      summary,
      published: Number.isFinite(pub) ? new Date(pub).toISOString() : null,
    });
    if (items.length >= 20) break;
  }
  return items;
}
async function fetchText(url, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms || 8000);
  try {
    const r = await fetch(url, { headers: UA, signal: ctrl.signal });
    if (!r.ok) return null;
    return await r.text();
  } catch { return null; } finally { clearTimeout(timer); }
}
async function loadNews() {
  const results = await Promise.all(FEEDS.map(async (feed) => {
    const xml = await fetchText(feed.url);
    return xml ? parseFeed(xml, feed) : [];
  }));
  const seen = new Set();
  const items = [];
  for (const item of results.flat()) {
    const key = item.link.split('?')[0];
    if (seen.has(key)) continue;
    seen.add(key);
    items.push(item);
  }
  items.sort((a, b) => String(b.published || '').localeCompare(String(a.published || '')));
  return items.slice(0, 80);
}
async function loadGold() {
  const text = await fetchText('https://vang.today/api/prices.php');
  if (!text) return null;
  try {
    const data = JSON.parse(text);
    const rows = Array.isArray(data) ? data : (data.prices || data.data || []);
    const want = { SJL1L10: 'Vàng SJC 9999', SJ9999: 'Nhẫn SJC 9999', DOHNL: 'DOJI Hà Nội', PQHNVM: 'PNJ Hà Nội', XAUUSD: 'Vàng thế giới' };
    const out = [];
    for (const row of rows) {
      const code = row.type || row.code || row.id;
      if (!want[code]) continue;
      out.push({
        code, name: want[code],
        buy: Number(row.buy ?? row.bid) || null,
        sell: Number(row.sell ?? row.ask) || null,
        change: Number(row.change) || 0,
      });
    }
    return out.length ? { source: 'vang.today', items: out } : null;
  } catch { return null; }
}
async function loadStock(symbol) {
  const to = Math.floor(Date.now() / 1000);
  const from = to - 10 * 86400;
  const url = 'https://iboard-api.ssi.com.vn/statistics/charts/history'
    + `?resolution=1D&symbol=${encodeURIComponent(symbol)}&from=${from}&to=${to}`;
  const text = await fetchText(url);
  if (!text) return null;
  try {
    const d = JSON.parse(text);
    const closes = d.c || d.close || [];
    const times = d.t || d.time || [];
    if (!closes.length) return null;
    const last = Number(closes[closes.length - 1]);
    const prev = closes.length > 1 ? Number(closes[closes.length - 2]) : last;
    return {
      symbol, price: last,
      change: last - prev,
      changePct: prev ? ((last - prev) / prev) * 100 : 0,
      updatedAt: times.length ? new Date(Number(times[times.length - 1]) * 1000).toISOString() : null,
    };
  } catch { return null; }
}
export async function onRequestGet(context) {
  const cache = caches.default;
  const cacheKey = new Request(new URL('/api/finance', context.request.url).toString());
  const hit = await cache.match(cacheKey);
  if (hit) return hit;
  const [items, gold, stocks] = await Promise.all([
    loadNews(),
    loadGold(),
    Promise.all(STOCKS.map(loadStock)),
  ]);
  const body = JSON.stringify({
    updated: new Date().toISOString(),
    sources: [...new Set(items.map((i) => i.source))],
    items,
    gold,
    stocks: stocks.filter(Boolean),
    stockSource: 'SSI iBoard',
  });
  const res = new Response(body, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
  context.waitUntil(cache.put(cacheKey, res.clone()));
  return res;
}
