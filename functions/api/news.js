// [v328] Tin giao thong tu RSS cong khai, dem 15 phut de khong ton luot goi theo nguoi xem.
const FEEDS = [
  { source: 'Báo Giao thông', url: 'https://www.baogiaothong.vn/rss/home.rss' },
  { source: 'Báo Nhân Dân', url: 'https://nhandan.vn/rss/xa-hoi.rss' },
  { source: 'Báo Nhân Dân', url: 'https://nhandan.vn/rss/home.rss' },
  { source: 'Báo Công an nhân dân', url: 'https://cand.com.vn/rss/giao-thong.rss' },
  { source: 'Báo Công an nhân dân', url: 'https://cand.com.vn/rss/xa-hoi.rss' },
  { source: 'Tuổi Trẻ', url: 'https://tuoitre.vn/rss/thoi-su.rss' },
  { source: 'Tuổi Trẻ', url: 'https://tuoitre.vn/rss/xe.rss' },
  { source: 'Thanh Niên', url: 'https://thanhnien.vn/rss/thoi-su.rss' },
  { source: 'Thanh Niên', url: 'https://thanhnien.vn/rss/xe.rss' },
  { source: 'VnExpress', url: 'https://vnexpress.net/rss/giao-thong.rss' },
  { source: 'Dân trí', url: 'https://dantri.com.vn/rss/thoi-su.rss' },
  { source: 'Dân trí', url: 'https://dantri.com.vn/rss/o-to-xe-may.rss' }
];
const KEYWORDS = [
  'giao thông', 'tai nạn', 'ùn tắc', 'kẹt xe', 'cao tốc', 'phạt nguội',
  'csgt', 'cảnh sát giao thông', 'xe buýt', 'đường sắt', 'nút giao',
  'vành đai', 'quốc lộ', 'đèn đỏ', 'nồng độ cồn', 'đăng kiểm',
  'giấy phép lái xe', 'gplx', 'xe tải', 'container', 'thu phí bot',
  'trạm thu phí', 'đường bộ', 'lái xe', 'ô tô', 'xe máy', 'xe khách',
  'tuyến đường', 'mở rộng đường', 'làm đường', 'cầu vượt', 'hầm chui'
];

function decodeEntities(s) {
  return String(s || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (m, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (m, n) => String.fromCharCode(parseInt(n, 16)));
}
function stripTags(s) {
  return decodeEntities(s).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
function pick(block, tag) {
  const m = block.match(new RegExp('<' + tag + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + tag + '>', 'i'));
  return m ? m[1] : '';
}
function parseFeed(xml, source) {
  const items = [];
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  for (const block of blocks) {
    const title = stripTags(pick(block, 'title'));
    const link = stripTags(pick(block, 'link'));
    if (!title || !/^https?:\/\//.test(link)) continue;
    const descRaw = pick(block, 'description');
    const img = (descRaw.match(/<img[^>]+src=["']([^"']+)["']/i) || [])[1]
      || (block.match(/<media:content[^>]+url=["']([^"']+)["']/i) || [])[1]
      || (block.match(/<enclosure[^>]+url=["']([^"']+)["']/i) || [])[1] || '';
    const summary = stripTags(descRaw).slice(0, 220);
    const dateRaw = stripTags(pick(block, 'pubDate'));
    const ts = Date.parse(dateRaw);
    const hay = (title + ' ' + summary).toLowerCase();
    if (!KEYWORDS.some((k) => hay.includes(k))) continue;
    items.push({
      title, link, source,
      image: decodeEntities(img),
      summary,
      published: Number.isFinite(ts) ? new Date(ts).toISOString() : null
    });
  }
  return items;
}

export async function onRequestGet(context) {
  const cache = caches.default;
  const cacheKey = new Request(new URL('/api/news', context.request.url).toString());
  const hit = await cache.match(cacheKey);
  if (hit) return hit;

  const settled = await Promise.allSettled(FEEDS.map(async (feed) => {
    const res = await fetch(feed.url, {
      headers: { 'User-Agent': 'DriveKitNews/1.0 (+https://drive-kit.pages.dev/News/)' },
      cf: { cacheTtl: 900, cacheEverything: true }
    });
    if (!res.ok) throw new Error(feed.source + ' ' + res.status);
    return parseFeed(await res.text(), feed.source);
  }));
  const seen = new Set();
  const items = [];
  const sourcesOk = [];
  settled.forEach((r, i) => {
    if (r.status !== 'fulfilled') return;
    if (!sourcesOk.includes(FEEDS[i].source)) sourcesOk.push(FEEDS[i].source);
    for (const item of r.value) {
      const key = item.link.split('?')[0];
      if (seen.has(key)) continue;
      seen.add(key);
      items.push(item);
    }
  });
  items.sort((a, b) => String(b.published || '').localeCompare(String(a.published || '')));
  const body = JSON.stringify({
    updated: new Date().toISOString(),
    sources: sourcesOk,
    items: items.filter((item) => {
      const n = items.filter((x) => x.source === item.source && items.indexOf(x) <= items.indexOf(item)).length;
      return n <= 15;
    }).slice(0, 80)
  });
  const response = new Response(body, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=300, s-maxage=900'
    }
  });
  context.waitUntil(cache.put(cacheKey, response.clone()));
  return response;
}
