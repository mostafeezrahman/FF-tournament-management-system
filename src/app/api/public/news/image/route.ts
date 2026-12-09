import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { NextRequest, NextResponse } from 'next/server';
import { callAppsScript } from '@/lib/appsScript';

export const runtime = 'nodejs';
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_PAGE_BYTES = 1_500_000;

function isPrivateAddress(ip: string): boolean {
  if (ip.includes(':')) return !/^2[0-9a-f]{3}:|^3[0-9a-f]{3}:/i.test(ip) || /^2001:db8:/i.test(ip);
  const [a, b] = ip.split('.').map(Number);
  const c = Number(ip.split('.')[2]);
  return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && ((c === 0 && (Number(ip.split('.')[3]) === 0 || Number(ip.split('.')[3]) === 2)) || b === 168)) || (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) || (a === 203 && b === 0 && c === 113) || a >= 224;
}

async function assertPublicHttpsUrl(url: URL) {
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (url.protocol !== 'https:' || (url.port && url.port !== '443') || url.username || url.password || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) {
    throw new Error('Only public HTTPS image URLs are allowed.');
  }
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  if (!addresses.length || addresses.some(({ address }) => isPrivateAddress(address))) throw new Error('Private image hosts are not allowed.');
}

async function readLimited(response: Response, limit: number): Promise<Uint8Array> {
  if (!response.body) throw new Error('Image response was empty.');
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel();
      throw new Error('Image or preview page is too large.');
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { merged.set(chunk, offset); offset += chunk.byteLength; }
  return merged;
}

function decodeMeta(value: string) {
  return value.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
}

function facebookImageFromHtml(html: string, baseUrl: URL) {
  const candidates: string[] = [];
  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
    const key = tag.match(/\b(?:property|name)\s*=\s*(["'])(.*?)\1/i)?.[2]?.toLowerCase();
    if (!['og:image', 'og:image:secure_url', 'twitter:image'].includes(key || '')) continue;
    const value = tag.match(/\bcontent\s*=\s*(["'])(.*?)\1/i)?.[2];
    if (!value) continue;
    try {
      const image = new URL(decodeMeta(value), baseUrl);
      if (image.protocol === 'https:') candidates.push(image.href);
    } catch { /* move to the next image metadata tag */ }
  }
  return candidates.sort((a, b) => {
    const priority = (value: string) => {
      const host = new URL(value).hostname.toLowerCase();
      return /(^|\.)fbcdn\.net$/.test(host) ? 0 : /(^|\.)fbsbx\.com$/.test(host) ? 2 : 1;
    };
    return priority(a) - priority(b);
  })[0] || '';
}

async function downloadImage(rawUrl: string, previewDepth = 0) {
  let current = new URL(rawUrl);
  const isFacebookLookaside = current.hostname === 'lookaside.fbsbx.com' && current.pathname.startsWith('/lookaside/crawler/media');
  if (isFacebookLookaside && current.searchParams.has('media_id')) current.searchParams.set('get_thumbnail', '1');
  let response: Response | null = null;
  for (let redirects = 0; redirects <= 4; redirects += 1) {
    await assertPublicHttpsUrl(current);
    response = await fetch(current, {
      redirect: 'manual',
      signal: AbortSignal.timeout(7000),
      headers: {
        'User-Agent': isFacebookLookaside ? 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)' : 'Mozilla/5.0 (compatible; BBCNewsImage/1.0)',
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        ...(isFacebookLookaside ? { Referer: 'https://www.facebook.com/' } : {}),
      },
    });
    if (![301, 302, 303, 307, 308].includes(response.status)) break;
    const location = response.headers.get('location');
    if (!location || redirects === 4) throw new Error('Image redirected too many times.');
    current = new URL(location, current);
  }
  const contentType = response?.headers.get('content-type')?.split(';')[0].trim().toLowerCase() || '';
  if (response?.ok && contentType.includes('text/html') && previewDepth < 1) {
    const html = new TextDecoder().decode(await readLimited(response, MAX_PAGE_BYTES));
    const redirectedImage = facebookImageFromHtml(html, current);
    if (redirectedImage && new URL(redirectedImage).hostname !== current.hostname) return downloadImage(redirectedImage, previewDepth + 1);
  }
  if (!response?.ok || !/^image\/(avif|gif|jpeg|png|webp)$/.test(contentType)) throw new Error('Source did not return a supported image.');
  const length = Number(response.headers.get('content-length') || 0);
  if (length > MAX_IMAGE_BYTES) throw new Error('Image is too large.');
  return { bytes: await readLimited(response, MAX_IMAGE_BYTES), contentType };
}

async function refreshFacebookImage(rawSource: string) {
  let current = new URL(rawSource);
  const isFacebook = (host: string) => /(^|\.)facebook\.com$|(^|\.)fb\.com$/i.test(host);
  if (current.protocol !== 'https:' || !isFacebook(current.hostname)) throw new Error('Facebook post URL is not valid.');
  current.searchParams.delete('app');
  let response: Response | null = null;
  for (let redirects = 0; redirects <= 8; redirects += 1) {
    await assertPublicHttpsUrl(current);
    if (!isFacebook(current.hostname)) throw new Error('Facebook post redirected to an unsupported host.');
    response = await fetch(current, { redirect: 'manual', signal: AbortSignal.timeout(7000), headers: { 'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)', Accept: 'text/html' } });
    if (![301, 302, 303, 307, 308].includes(response.status)) break;
    const location = response.headers.get('location');
    if (!location || redirects === 8) throw new Error('Facebook post redirected too many times.');
    current = new URL(location, current);
  }
  if (!response?.ok || !response.headers.get('content-type')?.includes('text/html')) throw new Error('Facebook post preview is unavailable.');
  const html = new TextDecoder().decode(await readLimited(response, MAX_PAGE_BYTES));
  const imageUrl = facebookImageFromHtml(html, current);
  if (!imageUrl) throw new Error('Facebook did not provide a preview image.');
  return downloadImage(imageUrl);
}

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get('url') || '';
  const rawSource = request.nextUrl.searchParams.get('source') || '';
  const postId = request.nextUrl.searchParams.get('postId') || '';
  if (rawUrl.length > 4096 || rawSource.length > 2048 || postId.length > 64) return NextResponse.json({ error: 'Image request is too long.' }, { status: 400 });

  let image: { bytes: Uint8Array; contentType: string } | null = null;
  try {
    try { image = await downloadImage(rawUrl || rawSource); }
    catch (error) {
      if (!rawSource) throw error;
      image = await refreshFacebookImage(rawSource);
    }
  } catch { /* Try the Sheet-backed Apps Script image fetch next. */ }

  if (!image) {
    const clientIp = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    const result = postId
      ? await callAppsScript<{ mimeType?: string; base64?: string }>('public.getNewsImage', { postId }, { clientIp })
      : await callAppsScript<{ mimeType?: string; base64?: string }>('public.getNewsPreviewImage', { imageUrl: rawUrl, sourceUrl: rawSource }, { clientIp });
    const mimeType = result.data?.mimeType || '';
    const base64 = result.data?.base64 || '';
    if (result.ok && /^image\/(avif|gif|jpeg|png|webp)$/.test(mimeType) && base64.length <= 6_000_000) {
      const bytes = Buffer.from(base64, 'base64');
      if (bytes.length > 0 && bytes.length <= MAX_IMAGE_BYTES) image = { bytes, contentType: mimeType };
    }
  }

  if (!image) return NextResponse.json({ error: 'Could not load the source image.' }, { status: 502 });
  try {
    return new NextResponse(Buffer.from(image.bytes), {
      headers: {
        'Content-Type': image.contentType,
        'Content-Length': String(image.bytes.byteLength),
        'Cache-Control': 'public, max-age=900, s-maxage=3600',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch { return NextResponse.json({ error: 'Could not return the source image.' }, { status: 502 }); }
}
