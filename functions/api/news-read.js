// [v328] Doc bai trong app: trich doan chinh kem nguon, dem 6 gio, khong luu toan van lau dai.
const ALLOWED_HOSTS = [
  'baogiaothong.vn', 'baoxaydung.vn', 'nhandan.vn', 'cand.com.vn', 'cand.vn',
  'tuoitre.vn', 'thanhnien.vn', 'vnexpress.net', 'dantri.com.vn'
];

function decodeEntities(s) {
  return String(s || '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (m, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (m, n) => String.fromCharCode(parseInt(n, 16)));
}
function stripTags(s) {
  return decodeEntities(s).replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
function meta(html, prop) {
  const re = new RegExp('<meta[^>]+(?:property|name)=["\']' + prop + '["\'][^>]+content=["\']([^"\']+)["\']', 'i');
  const re2 = new RegExp('<meta[^>]+content=["\']([^"\']+)["\'][^>]+(?:property|name)=["\']' + prop + '["\']', 'i');
  const m = html.match(re) || html.match(re2);
  return m ? decodeEntities(m[1]) : '';
}
function extractParagraphs(html) {
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<header[\s\S]*?<\/header>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<aside[\s\S]*?<\/aside>/gi, ' ');
  const paras = [];
  const re = /<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/gi;
  let m;
  while ((m = re.exec(cleaned)) && paras.length < 14) {
    const text = stripTags(m[1]);
    if (text.length < 60) continue;
    if (/^(đọc thêm|xem thêm|theo dõi|chia sẻ|bình luận)/i.test(text)) continue;
    if (paras.includes(text)) continue;
    paras.push(text.slice(0, 1200));
  }
  return paras;
}

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const target = url.searchParams.get('url') || '';
  let parsed;
  try { parsed = new URL(target); } catch (e) {
    return Response.json({ ok: false, error: 'bad_url' }, { status: 400 });
  }
  const host = parsed.hostname.replace(/^www\./, '');
  if (parsed.protocol !== 'https:' || !ALLOWED_HOSTS.includes(host)) {
    return Response.json({ ok: false, error: 'host_not_allowed' }, { status: 403 });
  }
  const cache = caches.default;
  const cacheKey = new Request(url.toString());
  const hit = await cache.match(cacheKey);
  if (hit) return hit;

  let html = '';
  try {
    const res = await fetch(parsed.toString(), {
      headers: { 'User-Agent': 'DriveKitNews/1.0 (+https://drive-kit.pages.dev/News/)' },
      cf: { cacheTtl: 21600, cacheEverything: true }
    });
    if (!res.ok) throw new Error(String(res.status));
    html = await res.text();
  } catch (e) {
    return Response.json({ ok: false, error: 'fetch_failed' }, { status: 502 });
  }
  const title = meta(html, 'og:title') || stripTags((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
  const image = meta(html, 'og:image');
  const description = meta(html, 'og:description') || meta(html, 'description');
  const paragraphs = extractParagraphs(html);
  if (!paragraphs.length && !description) {
    return Response.json({ ok: false, error: 'extract_failed' }, { status: 422 });
  }
  const response = Response.json({
    ok: true,
    title,
    image,
    description,
    paragraphs,
    sourceHost: host,
    originalUrl: parsed.toString()
  }, {
    headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=21600' }
  });
  context.waitUntil(cache.put(cacheKey, response.clone()));
  return response;
}
