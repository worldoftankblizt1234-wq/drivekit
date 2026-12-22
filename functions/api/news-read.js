// [v332] Doc bai trong app: trich doan, tieu de phu, anh trong bai kem chu thich; dem 6 gio, khong luu toan van lau dai.
const ALLOWED_HOSTS = [
  'baogiaothong.vn', 'baoxaydung.vn', 'nhandan.vn', 'cand.com.vn', 'cand.vn',
  'tuoitre.vn', 'thanhnien.vn', 'vnexpress.net', 'dantri.com.vn',
  'vneconomy.vn', 'vietstock.vn', 'cafef.vn'
];

const NAMED_ENTITIES = { agrave:'à',aacute:'á',acirc:'â',atilde:'ã',auml:'ä',aring:'å',aelig:'æ',ccedil:'ç',egrave:'è',eacute:'é',ecirc:'ê',euml:'ë',igrave:'ì',iacute:'í',icirc:'î',iuml:'ï',ntilde:'ñ',ograve:'ò',oacute:'ó',ocirc:'ô',otilde:'õ',ouml:'ö',ugrave:'ù',uacute:'ú',ucirc:'û',uuml:'ü',yacute:'ý',yuml:'ÿ',Agrave:'À',Aacute:'Á',Acirc:'Â',Atilde:'Ã',Ccedil:'Ç',Egrave:'È',Eacute:'É',Ecirc:'Ê',Igrave:'Ì',Iacute:'Í',Ntilde:'Ñ',Ograve:'Ò',Oacute:'Ó',Ocirc:'Ô',Otilde:'Õ',Ugrave:'Ù',Uacute:'Ú',Yacute:'Ý',dstrok:'đ',Dstrok:'Đ',rsquo:'’',lsquo:'‘',rdquo:'”',ldquo:'“',hellip:'…',ndash:'–',mdash:'—',laquo:'«',raquo:'»',middot:'·',bull:'•' };
function decodeEntities(s) {
  return String(s || '')
    .replace(/&([A-Za-z]+);/g, (m, n) => NAMED_ENTITIES[n] || m)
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
function attr(tag, name) {
  const m = String(tag || '').match(new RegExp('\\b' + name + '\\s*=\\s*["\']([^"\']*)["\']', 'i'))
    || String(tag || '').match(new RegExp('\\b' + name + '\\s*=\\s*([^\\s>]+)', 'i'));
  return m ? decodeEntities(m[1]) : '';
}
function cleanHtml(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<header[\s\S]*?<\/header>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<aside[\s\S]*?<\/aside>/gi, ' ')
    .replace(/<form[\s\S]*?<\/form>/gi, ' ');
}
// [v332] Cat vung bai chinh de anh tin lien quan khong lot vao than bai.
function articleRegion(html) {
  const marks = [
    'fck_detail', 'detail-content', 'detail__content', 'article-content',
    'article-body', 'article__body', 'content-detail', 'singular-content',
    'post-content', 'entry-content', 'detail_text', 'content-news',
    'main-content', 'article_detail', 'detail-body', 'noidung',
    'desktop-in-article', 'in-article'
  ];
  let start = -1;
  for (const mark of marks) {
    const re = new RegExp('<(?:div|article|section)[^>]+(?:class|id)=["\'][^"\']*' + mark + '[^"\']*["\'][^>]*>', 'i');
    const m = html.match(re);
    if (m && (start < 0 || m.index < start)) start = m.index;
  }
  let region = start >= 0 ? html.slice(start) : html;
  const cut = region.search(/<(?:div|section|aside)[^>]+(?:class|id)=["'][^"']*(?:box-related|related-news|tin-lien-quan|other-news|recommend|most-read|doc-nhieu|box-tin|news-other|article-related|relate)[^"']*["']/i);
  if (cut > 2000) region = region.slice(0, cut);
  return region;
}
function imgSrc(tag, base) {
  // [v332] Uu tien ban anh vua man hinh, ban goc day du chi dung khi khong co ban nho.
  const candidates = [attr(tag, 'data-src'), attr(tag, 'src'),
    attr(tag, 'data-original'), attr(tag, 'data-lazy-src'), attr(tag, 'data-url')];
  let src = candidates.find(c => c && !/^data:/i.test(c)) || '';
  if (!src) {
    const srcset = attr(tag, 'srcset') || attr(tag, 'data-srcset');
    if (srcset) {
      const parts = srcset.split(',').map(s => s.trim().split(/\s+/)[0]).filter(Boolean);
      src = parts[parts.length - 1] || '';
    }
  }
  src = decodeEntities(src).trim();
  if (!src || /^data:/i.test(src)) return '';
  try { return new URL(src, base).toString(); } catch (e) { return ''; }
}
function badImage(tag, src) {
  if (!src) return true;
  const low = src.toLowerCase();
  if (/\.svg(\?|$)/.test(low)) return true;
  if (/(logo|avatar|icon|banner|sprite|placeholder|no-image|default|userdeffault|ads?[-_/]|tracking|pixel|favicon|author|profile)/.test(low)) return true;
  const wRaw = attr(tag, 'width'); const hRaw = attr(tag, 'height');
  const w = /^\d+$/.test(wRaw) ? parseInt(wRaw, 10) : 0;
  const h = /^\d+$/.test(hRaw) ? parseInt(hRaw, 10) : 0;
  if ((w && w < 200) || (h && h < 120)) return true;
  const styleW = attr(tag, 'style').match(/width:\s*(\d+)px/i);
  if (styleW && Number(styleW[1]) < 300) return true;
  const dim = low.match(/(\d{2,4})x(\d{2,4})/);
  if (dim && Number(dim[1]) < 200 && Number(dim[2]) < 200) return true;
  return false;
}
function sameImage(a, b) {
  if (!a || !b) return false;
  const norm = u => { try { const x = new URL(u); return x.hostname + x.pathname; } catch (e) { return u.split('?')[0]; } };
  return norm(a) === norm(b);
}
function extractBlocks(html, base, cover) {
  const region = articleRegion(cleanHtml(html));
  const blocks = [];
  const seenText = new Set();
  const seenImg = new Set();
  let pCount = 0;
  let imgCount = 0;
  let rawP = 0;
  const pushImg = (tag, caption) => {
    if (imgCount >= 10 || rawP === 0) return;
    const src = imgSrc(tag, base);
    if (badImage(tag, src) || sameImage(src, cover) || seenImg.has(src)) return;
    seenImg.add(src);
    imgCount++;
    let cap = stripTags(caption || '').slice(0, 300);
    if (!cap) {
      const alt = stripTags(attr(tag, 'alt'));
      if (alt.length >= 15 && !/\.(jpe?g|png|webp)$/i.test(alt)) cap = alt.slice(0, 300);
    }
    blocks.push({ type: 'img', src, caption: cap });
  };
  const re = /<figure\b[^>]*>([\s\S]*?)<\/figure>|<img\b[^>]*>|<h([23])\b[^>]*>([\s\S]*?)<\/h\2>|<p\b([^>]*)>([\s\S]*?)<\/p>/gi;
  let m;
  while ((m = re.exec(region))) {
    if (pCount >= 30 && imgCount >= 10) break;
    const whole = m[0];
    if (/^<figure/i.test(whole)) {
      const inner = m[1] || '';
      const imgTag = (inner.match(/<img\b[^>]*>/i) || [])[0] || '';
      const capMatch = inner.match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i);
      if (imgTag) pushImg(imgTag, capMatch ? capMatch[1] : '');
      continue;
    }
    if (/^<img/i.test(whole)) { pushImg(whole, ''); continue; }
    if (/^<h[23]/i.test(whole)) {
      const text = stripTags(m[3] || '');
      if (/^(tin liên quan|bài liên quan|đọc thêm|xem thêm|cùng chuyên mục|tin khác|tin đọc nhiều|đọc nhiều|tin mới nhất|tin nổi bật|bài viết liên quan|chuyên mục|sự kiện|multimedia|video|ảnh|bình luận)/i.test(text)) break;
      if (/(nguồn ưu tiên|google search)/i.test(text)) continue;
      if (text.length < 3 || text.length > 180 || seenText.has(text)) continue;
      if (pCount === 0) continue;
      seenText.add(text);
      blocks.push({ type: 'h', text });
      continue;
    }
    rawP++;
    const pAttrs = m[4] || '';
    const inner = m[5] || '';
    const imgTags = inner.match(/<img\b[^>]*>/gi) || [];
    const text = stripTags(inner);
    const last = blocks[blocks.length - 1];
    if (pCount >= 1 && text.length >= 15 && text.length <= 180 && !/(đăng nhập|đăng ký)/i.test(text)
      && /^<(?:strong|b)\b[^>]*>[\s\S]*<\/(?:strong|b)>\s*$/i.test(inner.trim())
      && !seenText.has(text)) {
      seenText.add(text);
      blocks.push({ type: 'h', text });
      continue;
    }
    const captionClass = /(caption|chuthich|chu-thich|image-note|fig-note)/i.test(pAttrs);
    if (last && last.type === 'img' && !last.caption && text
      && (captionClass || /^-?\s*ảnh\s*:/i.test(text) || /-\s*ảnh\s*:/i.test(text))
      && text.length <= 300) {
      last.caption = text;
      continue;
    }
    if (text.length >= 60 && pCount < 30
      && !/^(đọc thêm|xem thêm|theo dõi|chia sẻ|bình luận|đã có lỗi xảy ra)/i.test(text)
      && !seenText.has(text)) {
      seenText.add(text);
      pCount++;
      blocks.push({ type: 'p', text: text.slice(0, 1200) });
    }
    imgTags.forEach(tag => pushImg(tag, ''));
    if (pCount >= 30) break;
  }
  while (blocks.length && blocks[blocks.length - 1].type === 'h') blocks.pop();
  return blocks;
}
function extractParagraphs(html) {
  const cleaned = cleanHtml(html);
  const paras = [];
  const re = /<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/gi;
  let m;
  while ((m = re.exec(cleaned)) && paras.length < 30) {
    const text = stripTags(m[1]);
    if (text.length < 60) continue;
    if (/^(đọc thêm|xem thêm|theo dõi|chia sẻ|bình luận|đã có lỗi xảy ra)/i.test(text)) continue;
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
  // [v333] Khoa dem rieng de ban trich bi cat ngan khong che ban day du.
  const cacheKey = new Request(url.toString() + '&dkv=333');
  const hit = await cache.match(cacheKey);
  // [v333] Trinh duyet khong duoc giu ban trich cu; dem 6 gio chi o may chu.
  if (hit) return new Response(await hit.text(), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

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
  const blocks = extractBlocks(html, parsed.toString(), image);
  const blockParas = blocks.filter(b => b.type === 'p').map(b => b.text);
  const paragraphs = blockParas.length ? blockParas : extractParagraphs(html);
  if (!paragraphs.length && !description) {
    return Response.json({ ok: false, error: 'extract_failed' }, { status: 422 });
  }
  const body = JSON.stringify({
    ok: true,
    title,
    image,
    description,
    paragraphs,
    blocks,
    sourceHost: host,
    originalUrl: parsed.toString()
  });
  const serverCopy = new Response(body, {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, s-maxage=21600' }
  });
  context.waitUntil(cache.put(cacheKey, serverCopy));
  return new Response(body, {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  });
}
