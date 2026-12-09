import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { NextRequest, NextResponse } from 'next/server';
import { getManagerTokenFromCookies } from '@/lib/appsScript';

export const runtime = 'nodejs';

function isPrivateAddress(ip: string): boolean {
  if (ip.includes(':')) return !/^2[0-9a-f]{3}:|^3[0-9a-f]{3}:/i.test(ip) || /^2001:db8:/i.test(ip);
  const [a, b] = ip.split('.').map(Number);
  const c = Number(ip.split('.')[2]);
  return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && ((b === 0 && (c === 0 || c === 2)) || b === 168)) || (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) || (a === 203 && b === 0 && c === 113) || a >= 224;
}

async function assertPublicHttpUrl(url: URL) {
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('Only public HTTP/HTTPS URLs are allowed.');
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) throw new Error('Private addresses are not allowed.');
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  if (!addresses.length || addresses.some(({ address }) => isPrivateAddress(address))) throw new Error('Private addresses are not allowed.');
}

function getMeta(html: string, name: string): string {
  const safe = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${safe}["'][^>]+content=["']([^"']*)["'][^>]*>`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${safe}["'][^>]*>`, 'i'),
  ];
  return (patterns.map((pattern) => html.match(pattern)?.[1]).find(Boolean) || '')
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
}

function getPreviewImage(html: string, baseUrl: URL): string {
  const candidates: string[] = [];
  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
    const key = tag.match(/\b(?:property|name)=["']([^"']+)["']/i)?.[1]?.toLowerCase();
    if (!['og:image', 'og:image:secure_url', 'twitter:image'].includes(key || '')) continue;
    const value = tag.match(/\bcontent=["']([^"']+)["']/i)?.[1];
    if (!value) continue;
    try {
      const image = new URL(value.replace(/&amp;/g, '&'), baseUrl);
      if (image.protocol === 'https:') candidates.push(image.href);
    } catch { /* Skip malformed image metadata. */ }
  }
  // Prefer Facebook's actual CDN image over its crawler lookaside URL, which
  // can redirect to an HTML photo page instead of returning image bytes.
  return candidates.sort((a, b) => {
    const priority = (value: string) => {
      const host = new URL(value).hostname.toLowerCase();
      return /(^|\.)fbcdn\.net$/.test(host) ? 0 : /(^|\.)fbsbx\.com$/.test(host) ? 2 : 1;
    };
    return priority(a) - priority(b);
  })[0] || '';
}

async function readLimited(response: Response, limit: number): Promise<string> {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < limit) {
    const { done, value } = await reader.read();
    if (done) break;
    const chunk = value.subarray(0, limit - total);
    chunks.push(chunk);
    total += chunk.byteLength;
    if (chunk.byteLength !== value.byteLength) { await reader.cancel(); break; }
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

export async function POST(request: NextRequest) {
  if (!(await getManagerTokenFromCookies())) return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  let body: { url?: unknown } | null;
  try { body = await request.json(); } catch { return NextResponse.json({ ok: false, error: 'Invalid JSON.' }, { status: 400 }); }
  if (!body || typeof body !== 'object') return NextResponse.json({ ok: false, error: 'Invalid request body.' }, { status: 400 });
  const rawUrl = typeof body.url === 'string' ? body.url.trim() : '';
  if (rawUrl.length > 2048) return NextResponse.json({ ok: false, error: 'URL is too long.' }, { status: 400 });

  try {
    let current = new URL(rawUrl);
    const startsOnFacebook = /(^|\.)facebook\.com$|(^|\.)fb\.com$/i.test(current.hostname);
    // Facebook's mobile-app tracking parameter can send server-side preview
    // requests through a different response path that omits Open Graph tags.
    current.searchParams.delete('app');
    let response: Response | null = null;
    // Facebook share shortlinks often pass through several redirects before
    // reaching the canonical post URL.
    for (let redirects = 0; redirects <= 8; redirects++) {
      await assertPublicHttpUrl(current);
      const isFacebook = /(^|\.)facebook\.com$|(^|\.)fb\.com$/i.test(current.hostname);
      if (startsOnFacebook && !isFacebook) throw new Error('Facebook share link redirected to an unsupported site.');
      response = await fetch(current, { redirect: 'manual', signal: AbortSignal.timeout(6000), headers: { 'User-Agent': isFacebook ? 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)' : 'BBC-NewsPreview/1.0', Accept: 'text/html' } });
      if (![301, 302, 303, 307, 308].includes(response.status)) break;
      const location = response.headers.get('location');
      if (!location || redirects === 8) throw new Error('Too many redirects.');
      current = new URL(location, current);
    }
    const contentType = response?.headers.get('content-type')?.split(';')[0].trim().toLowerCase() || '';
    if (response?.ok && /^image\/(avif|gif|jpeg|png|webp)$/.test(contentType)) {
      await response.body?.cancel();
      const isFacebookImage = /(^|\.)fbcdn\.net$/i.test(current.hostname);
      return NextResponse.json({ ok: true, title: isFacebookImage ? 'Facebook update' : `${current.hostname.replace(/^www\./, '')} update`, description: '', image: current.href });
    }
    if (!response?.ok || !contentType.includes('text/html')) throw new Error('This link does not provide a readable page preview.');
    const html = await readLimited(response, 1_500_000);
    const title = getMeta(html, 'og:title') || html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<[^>]+>/g, '').trim() || '';
    const description = getMeta(html, 'og:description') || getMeta(html, 'description');
    const imageUrl = getPreviewImage(html, current);
    const canonicalUrl = startsOnFacebook && /(^|\.)facebook\.com$|(^|\.)fb\.com$/i.test(current.hostname) ? current.href : rawUrl;
    return NextResponse.json({ ok: true, title: title.slice(0, 120), description: description.slice(0, 140), image: imageUrl, canonicalUrl });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : 'Could not read a preview. Enter the details manually.' }, { status: 400 });
  }
}
