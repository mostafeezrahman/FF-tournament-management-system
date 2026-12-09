'use client';

import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Eye, Facebook, Instagram, Link2, LoaderCircle, Plus, Radio, Trash2, X, Youtube } from 'lucide-react';
import type { NewsCategory, NewsPost } from '@/lib/types';
import { translate, type Locale } from '@/lib/i18n';
import styles from './NewsFeed.module.css';

const CATEGORIES: NewsCategory[] = ['Announcement', 'Result', 'Live'];
type Filter = 'All' | NewsCategory;
type FormState = { id: string; url: string; title: string; titleBn: string; description: string; descriptionBn: string; category: NewsCategory; image: string; pinned: boolean; isNew: boolean; publishAt: string; expireAt: string };
const freshForm = (): FormState => ({ id: '', url: '', title: '', titleBn: '', description: '', descriptionBn: '', category: 'Announcement', image: '', pinned: false, isNew: true, publishAt: '', expireAt: '' });

function ordered(posts: NewsPost[]) { return [...posts].sort((a, b) => Number(b.pinned) - Number(a.pinned) || Date.parse(b.createdAt || '') - Date.parse(a.createdAt || '')); }
function publicPosts(posts: NewsPost[], now: number) { return ordered(posts.filter((p) => !p.hidden && (!p.publishAt || Date.parse(p.publishAt) <= now) && (!p.expireAt || Date.parse(p.expireAt) > now))); }
function timeAgo(iso: string, locale: Locale, now: number) {
  const minutes = Math.max(0, Math.floor((now - Date.parse(iso)) / 60000));
  if (!Number.isFinite(minutes) || minutes < 2) return translate(locale, 'Just now');
  if (minutes < 60) return translate(locale, '{n}m ago', { n: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return translate(locale, '{n}h ago', { n: hours });
  return translate(locale, '{n}d ago', { n: Math.floor(hours / 24) });
}
function sourceFor(url: string) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '');
    if (/youtube\.com|youtu\.be$/.test(host)) return { label: 'YouTube', icon: Youtube };
    if (/facebook\.com|fb\.com$|fbcdn\.net$/.test(host)) return { label: 'Facebook', icon: Facebook };
    if (/instagram\.com$/.test(host)) return { label: 'Instagram', icon: Instagram };
    return { label: host || 'Website', icon: Link2 };
  } catch { return { label: 'Website', icon: Link2 }; }
}
function detailImageSource(url: string, sourceUrl = '', postId = '') {
  if (url.startsWith('/images/')) return url;
  try {
    const imageUrl = url ? new URL(url) : null;
    if (imageUrl && imageUrl.protocol !== 'https:') return '';
    if (!imageUrl && !postId) return '';
    return `/api/public/news/image?${imageUrl ? `url=${encodeURIComponent(imageUrl.href)}&` : ''}${sourceUrl ? `source=${encodeURIComponent(sourceUrl)}&` : ''}${postId ? `postId=${encodeURIComponent(postId)}` : ''}`;
  } catch { return postId ? `/api/public/news/image?${sourceUrl ? `source=${encodeURIComponent(sourceUrl)}&` : ''}postId=${encodeURIComponent(postId)}` : ''; }
}
function facebookEmbedSource(url: string, width = 500) {
  try {
    const post = new URL(url);
    if (post.protocol !== 'https:' || !/(^|\.)facebook\.com$|(^|\.)fb\.com$/i.test(post.hostname)) return '';
    const embed = new URL('https://www.facebook.com/plugins/post.php');
    embed.searchParams.set('href', post.href);
    embed.searchParams.set('show_text', 'false');
    embed.searchParams.set('width', String(width));
    return embed.href;
  } catch { return ''; }
}
function FacebookPostEmbed({ url, large = false }: { url: string; large?: boolean }) {
  const src = facebookEmbedSource(url, large ? 700 : 500);
  if (!src) return null;
  return <iframe
    src={src}
    title="Facebook post image"
    loading="lazy"
    referrerPolicy="strict-origin-when-cross-origin"
    allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
    allowFullScreen
    className={large ? styles.detailEmbed : styles.coverEmbed}
  />;
}
function localizedPostText(post: NewsPost, locale: Locale) {
  return {
    title: locale === 'bn' ? post.titleBn?.trim() || post.title : post.title,
    description: locale === 'bn' ? post.descriptionBn?.trim() || post.description : post.description,
  };
}
function fallbackHeadline(url: string) {
  try {
    const parsed = new URL(url);
    if (/facebook\.com|fb\.com|fbcdn\.net$/i.test(parsed.hostname)) return 'Facebook update';
    return `${parsed.hostname.replace(/^www\./, '')} update`;
  } catch { return 'Tournament update'; }
}
function localDate(value: string) {
  if (!value) return '';
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(value));
  const get = (name: string) => parts.find((part) => part.type === name)?.value || '00';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
}
function isoDate(value: string) { return value ? new Date(`${value}:00+06:00`).toISOString() : ''; }

function MatchClock({ matchDate, locale }: { matchDate: string; locale: Locale }) {
  const [left, setLeft] = useState('00:00:00');
  useEffect(() => {
    const target = Date.parse(matchDate);
    if (!Number.isFinite(target)) return;
    const update = () => { const seconds = Math.max(0, Math.floor((target - Date.now()) / 1000)); setLeft([Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map((n) => String(n).padStart(2, '0')).join(':')); };
    update(); const timer = window.setInterval(update, 1000); return () => window.clearInterval(timer);
  }, [matchDate]);
  if (!Number.isFinite(Date.parse(matchDate))) return <div className={styles.clock}><span>{translate(locale, 'Next match starts in')}</span><strong>{translate(locale, 'Match schedule TBA')}</strong></div>;
  return <div className={styles.clock}><span>{translate(locale, 'Next match starts in')}</span><strong>{left}</strong></div>;
}

function PostCoverImage({ post, large }: { post: NewsPost; large: boolean }) {
  const [useDirectSource, setUseDirectSource] = useState(false);
  const [failed, setFailed] = useState(false);
  const proxiedSource = detailImageSource(post.image, post.url, post.id);
  if (failed) return <FacebookPostEmbed url={post.url} large={large} />;
  return <Image
    src={useDirectSource ? post.image : proxiedSource}
    alt=""
    fill
    sizes={large ? '(max-width: 800px) 100vw, 55vw' : '(max-width: 700px) 100vw, 25vw'}
    unoptimized
    loading="lazy"
    className={styles.coverImage}
    onError={() => {
      if (!useDirectSource && post.image && proxiedSource !== post.image) setUseDirectSource(true);
      else setFailed(true);
    }}
  />;
}

function PostCover({ post, large = false }: { post: NewsPost; large?: boolean }) {
  return <div className={`${styles.cover} ${large ? styles.coverLarge : ''}`} data-category={post.category.toLowerCase()}>
    {post.image || post.url ? <PostCoverImage key={`${post.image}-${post.url}`} post={post} large={large} /> : null}
    <span className={styles.coverWord}>{post.category}</span>
    {post.isNew && <span className={styles.newBadge}>NEW</span>}
    <span className={styles.sourceBadge}>{(() => { const source = sourceFor(post.url); const Icon = source.icon; return <><Icon size={12} aria-hidden="true" />{source.label}</>; })()}</span>
  </div>;
}

export function NewsFeed({ posts: initialPosts, managerPosts: initialManagerPosts, matchDate, locale, tickerText: initialTickerText = '', tickerTextBn: initialTickerTextBn = '', managerTools = false }: { posts: NewsPost[]; managerPosts?: NewsPost[]; matchDate: string; locale: Locale; tickerText?: string; tickerTextBn?: string; managerTools?: boolean }) {
  const pathname = usePathname();
  const canManage = managerTools && pathname === '/manager';
  const [currentTime, setCurrentTime] = useState(0);
  const [posts, setPosts] = useState(initialPosts);
  const [tickerText, setTickerText] = useState(initialTickerText);
  const [tickerTextBn, setTickerTextBn] = useState(initialTickerTextBn);
  const [filter, setFilter] = useState<Filter>('All');
  const [selectedPost, setSelectedPost] = useState<NewsPost | null>(null);
  const [detailImageFailed, setDetailImageFailed] = useState(false);
  const [detailImageDirect, setDetailImageDirect] = useState(false);
  const detailsDialogRef = useRef<HTMLDialogElement>(null);
  const [visibleCount, setVisibleCount] = useState(4);
  const [managerPosts, setManagerPosts] = useState<NewsPost[]>(initialManagerPosts || []);
  const [panelOpen, setPanelOpen] = useState(false);
  const [form, setForm] = useState<FormState>(freshForm);
  const [busy, setBusy] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const previewRequest = useRef(false);
  const postUrl = useRef('');
  const [message, setMessage] = useState('');
  const active = useMemo(() => publicPosts(posts, currentTime || 0), [posts, currentTime]);
  const currentFiltered = useMemo(() => active.filter((p) => filter === 'All' || p.category === filter), [active, filter]);
  const featured = active.find((p) => p.pinned) || active[0];
  const cards = currentFiltered.filter((p) => p.id !== featured?.id).slice(0, visibleCount);
  const availableCardCount = filter === 'All' ? currentFiltered.length - (featured ? 1 : 0) : currentFiltered.length;
  const ticker = [...active].sort((a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || '')).slice(0, 4);
  const tickerMessage = (locale === 'bn' ? tickerTextBn.trim() || tickerText.trim() : tickerText.trim());
  const openDetails = (post: NewsPost) => { setDetailImageFailed(false); setDetailImageDirect(false); setSelectedPost(post); };

  useEffect(() => {
    const first = window.setTimeout(() => setCurrentTime(Date.now()), 0);
    const timer = window.setInterval(() => setCurrentTime(Date.now()), 60_000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, []);

  useEffect(() => {
    const dialog = detailsDialogRef.current;
    if (!dialog) return;
    if (selectedPost && !dialog.open) dialog.showModal();
    if (!selectedPost && dialog.open) dialog.close();
  }, [selectedPost]);

  const saveTickerText = async () => {
    setBusy(true); setMessage('');
    try {
      const res = await fetch('/api/manager/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ updates: { news_ticker_text: tickerText.trim().slice(0, 280), news_ticker_text_bn: tickerTextBn.trim().slice(0, 280) } }) });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || 'Could not save ticker text.');
      setTickerText(tickerText.trim().slice(0, 280)); setTickerTextBn(tickerTextBn.trim().slice(0, 280)); setMessage('Ticker message saved.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not save ticker text.'); }
    finally { setBusy(false); }
  };

  const persist = useCallback(async (next: NewsPost[]) => {
    setBusy(true); setMessage('');
    try {
      const res = await fetch('/api/manager/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ updates: { news_posts: JSON.stringify(next) } }) });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || 'Could not save posts.');
      setManagerPosts(next); setPosts(publicPosts(next, Date.now())); setMessage('News feed saved.');
      return true;
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not save posts.'); return false; }
    finally { setBusy(false); }
  }, []);

  const submitPost = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (previewLoading) { setMessage('Wait for the Facebook link preview to finish first.'); return; }
    if (!/^https?:\/\//i.test(form.url.trim())) { setMessage('Use a valid http:// or https:// post URL.'); return; }
    const old = managerPosts.find((p) => p.id === form.id);
    const post: NewsPost = { id: form.id || crypto.randomUUID(), title: (form.title.trim() || fallbackHeadline(form.url)).slice(0, 120), titleBn: form.titleBn.trim().slice(0, 120), description: form.description.trim().slice(0, 140), descriptionBn: form.descriptionBn.trim().slice(0, 140), url: form.url.trim(), image: form.image.trim(), category: form.category, pinned: form.pinned, isNew: form.isNew, hidden: old?.hidden || false, publishAt: isoDate(form.publishAt), expireAt: isoDate(form.expireAt), createdAt: old?.createdAt || new Date().toISOString() };
    const next = ordered([post, ...managerPosts.filter((p) => p.id !== post.id).map((p) => post.pinned ? { ...p, pinned: false } : p)]);
    if (await persist(next)) { postUrl.current = ''; setForm(freshForm()); setPanelOpen(false); }
  };

  const loadPreview = async () => {
    const url = postUrl.current.trim();
    if (!/^https?:\/\//i.test(url) || previewRequest.current) return;
    previewRequest.current = true;
    setPreviewLoading(true);
    setMessage('Fetching link preview…');
    try {
      const res = await fetch('/api/manager/news/preview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }) });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || 'Preview unavailable.');
      if (postUrl.current.trim() !== url) return;
      const resolvedUrl = typeof json.canonicalUrl === 'string' && json.canonicalUrl.startsWith('https://') ? json.canonicalUrl : url;
      postUrl.current = resolvedUrl;
      const title = json.title || fallbackHeadline(url);
      setForm((value) => ({ ...value, url: resolvedUrl, title: value.title || title, description: value.description || json.description || '', image: json.image || '' }));
      setMessage(json.image ? 'Link title and image preview loaded.' : 'Link title loaded; the page did not provide a preview image.');
    } catch (error) {
      if (postUrl.current.trim() !== url) return;
      const title = fallbackHeadline(url);
      setForm((value) => ({ ...value, url, title: value.title || title }));
      setMessage(`${error instanceof Error ? error.message : 'Preview unavailable.'} A fallback headline is ready.`);
    } finally {
      previewRequest.current = false;
      setPreviewLoading(false);
    }
  };

  const editPost = (post: NewsPost) => { postUrl.current = post.url; setForm({ ...post, titleBn: post.titleBn || '', descriptionBn: post.descriptionBn || '', publishAt: localDate(post.publishAt), expireAt: localDate(post.expireAt) }); setPanelOpen(true); window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }); };
  const togglePost = (post: NewsPost, key: 'hidden' | 'pinned') => persist(ordered(managerPosts.map((item) => item.id === post.id ? { ...item, [key]: !item[key] } : key === 'pinned' ? { ...item, pinned: false } : item)));
  const deletePost = (post: NewsPost) => { if (window.confirm(`Delete “${post.title}”?`)) persist(managerPosts.filter((item) => item.id !== post.id)); };

  return <section className={styles.news}>
    <header className={styles.header}>
      <div><span className={styles.eyebrow}>BBC // MATCH INTELLIGENCE</span><h1>{translate(locale, 'News & Updates')}</h1></div>
      <MatchClock matchDate={matchDate} locale={locale} />
    </header>

    <div className={styles.ticker} aria-label={translate(locale, 'Latest headlines')}>
      <div className={styles.tickerTrack}>
        {tickerMessage
          ? Array.from({ length: 8 }, (_, i) => <span key={`custom-${i}`} aria-hidden={i > 0} className={`${styles.tickerItem} ${styles.tickerEmpty}`}>{tickerMessage}</span>)
          : ticker.length
          ? [...ticker, ...ticker].map((post, i) => <span key={`${post.id}-${i}`} className={styles.tickerItem}>{post.category === 'Live' ? <i className={styles.liveDot} aria-hidden="true" /> : <span className={styles.tickerStar} aria-hidden="true">✦</span>}{localizedPostText(post, locale).title}</span>)
          : Array.from({ length: 16 }, (_, i) => <span key={`empty-${i}`} aria-hidden={i > 0} className={`${styles.tickerItem} ${styles.tickerEmpty}`}>{translate(locale, 'No news published yet')}</span>)}
      </div>
    </div>

    <div className={styles.filters} role="group" aria-label={translate(locale, 'Filter news by category')}>
      {(['All', ...CATEGORIES] as Filter[]).map((category) => <button type="button" key={category} aria-pressed={filter === category} onClick={() => { setFilter(category); setVisibleCount(4); }} className={filter === category ? styles.filterActive : styles.filter}>{translate(locale, category)}</button>)}
    </div>

    {featured && filter === 'All' && <article className={styles.featured} key={featured.id}>
      <PostCover post={featured} large />
      <div className={styles.featureBody}>
        <div className={styles.meta}><span className={`${styles.category} ${styles[`cat${featured.category}`]}`}>{featured.pinned ? `PINNED · ${translate(locale, featured.category)}` : translate(locale, featured.category)}</span><time dateTime={featured.publishAt || featured.createdAt}>{timeAgo(featured.publishAt || featured.createdAt, locale, currentTime)}</time></div>
        <h2>{localizedPostText(featured, locale).title}</h2><p>{localizedPostText(featured, locale).description}</p>
        <button className={styles.readButton} type="button" onClick={() => openDetails(featured)}>{translate(locale, 'View details')}<Eye size={16} aria-hidden="true" /></button>
      </div>
    </article>}

    {currentFiltered.length === 0 ? <p className={styles.empty}>{translate(locale, 'No posts in this category yet')}</p> : <div className={styles.grid} aria-live="polite">
      {(filter === 'All' ? cards : currentFiltered.slice(0, visibleCount)).map((post, index) => <article key={`${filter}-${post.id}`} className={styles.card} style={{ animationDelay: `${Math.min(index, 7) * 60}ms` }}>
        <PostCover post={post} />
        <div className={styles.cardBody}><div className={styles.meta}><span className={`${styles.category} ${styles[`cat${post.category}`]}`}>{post.category === 'Live' && <Radio size={11} aria-hidden="true" />}{translate(locale, post.category)}</span><time dateTime={post.publishAt || post.createdAt}>{timeAgo(post.publishAt || post.createdAt, locale, currentTime)}</time></div><h3>{localizedPostText(post, locale).title}</h3><p>{localizedPostText(post, locale).description}</p><button className={styles.cardLink} type="button" onClick={() => openDetails(post)}>{translate(locale, 'View details')}<Eye size={14} aria-hidden="true" /></button></div>
      </article>)}
    </div>}
    {availableCardCount > visibleCount && <button className={styles.loadMore} type="button" onClick={() => setVisibleCount((count) => count + 4)}>{translate(locale, 'Load more')}<ChevronDown size={15} /></button>}

    <dialog ref={detailsDialogRef} className={styles.detailDialog} aria-labelledby="news-detail-title" onClose={() => setSelectedPost(null)} onClick={(event) => { if (event.target === event.currentTarget) setSelectedPost(null); }}>
      {selectedPost && <>
        <button className={styles.detailClose} type="button" aria-label={translate(locale, 'Close details')} onClick={() => setSelectedPost(null)}><X size={20} /></button>
        <div className={styles.detailLayout}>
          <div className={styles.detailMedia}>
          {(selectedPost.image || selectedPost.url) && !detailImageFailed ? <Image src={detailImageDirect ? selectedPost.image : detailImageSource(selectedPost.image, selectedPost.url, selectedPost.id)} alt={localizedPostText(selectedPost, locale).title} fill sizes="(max-width: 760px) 100vw, 55vw" unoptimized className={styles.detailImage} onError={() => { if (!detailImageDirect && selectedPost.image && detailImageSource(selectedPost.image, selectedPost.url, selectedPost.id) !== selectedPost.image) setDetailImageDirect(true); else setDetailImageFailed(true); }} /> : detailImageFailed && selectedPost ? <FacebookPostEmbed url={selectedPost.url} large /> : <span>{translate(locale, selectedPost.image || selectedPost.url ? 'Preview image could not be loaded' : 'No preview image available')}</span>}
          </div>
          <div className={styles.detailBody}>
            <div className={styles.meta}><span className={`${styles.category} ${styles[`cat${selectedPost.category}`]}`}>{translate(locale, selectedPost.category)}</span>{selectedPost.isNew && <span className={styles.newBadgeInline}>NEW</span>}</div>
            <h2 id="news-detail-title">{localizedPostText(selectedPost, locale).title}</h2>
            {localizedPostText(selectedPost, locale).description && <p>{localizedPostText(selectedPost, locale).description}</p>}
            <time dateTime={selectedPost.publishAt || selectedPost.createdAt}>{new Date(selectedPost.publishAt || selectedPost.createdAt).toLocaleString(locale === 'bn' ? 'bn-BD' : 'en-US', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Asia/Dhaka' })}</time>
            <span className={styles.detailSource}>{(() => { const source = sourceFor(selectedPost.url); const Icon = source.icon; return <><Icon size={15} aria-hidden="true" />{source.label}</>; })()}</span>
          </div>
        </div>
      </>}
    </dialog>

    {canManage && <section className={styles.manager} aria-label={translate(locale, 'Manager panel')}>
      <button type="button" className={styles.managerBar} aria-expanded={panelOpen} onClick={() => setPanelOpen((open) => !open)}><span><strong>{translate(locale, 'Manager panel')}</strong><small>{translate(locale, panelOpen ? 'Click to close' : 'Click to open')}</small></span><Plus className={panelOpen ? styles.minus : ''} size={20} /></button>
      <div className={`${styles.managerContent} ${panelOpen ? styles.managerOpen : ''}`}>
        <div className={styles.form}>
          <label>{translate(locale, 'Scrolling ticker message (English)')}<textarea maxLength={280} value={tickerText} placeholder={translate(locale, 'Enter the message to scroll across News & Updates')} onChange={(event) => setTickerText(event.target.value)} /></label>
          <label>{translate(locale, 'Scrolling ticker message (Bangla)')}<textarea maxLength={280} value={tickerTextBn} placeholder={translate(locale, 'Enter the Bangla ticker message')} onChange={(event) => setTickerTextBn(event.target.value)} /></label>
          <div className={styles.submitRow}><button disabled={busy} className={styles.publish} type="button" onClick={saveTickerText}>{busy ? <LoaderCircle size={15} className={styles.spin} /> : <Check size={15} />}{translate(locale, 'Save ticker message')}</button><small className={styles.counter}>EN {tickerText.length}/280 · BN {tickerTextBn.length}/280</small></div>
        </div>
        <form className={styles.form} onSubmit={submitPost}>
          <p>{translate(locale, 'Paste a Facebook link; the title, description, and preview image are fetched automatically. Publish when ready.')}</p>
          <label>{translate(locale, 'Post URL')} *<input required type="url" value={form.url} placeholder="Paste a Facebook page or post link" onChange={(e) => { const url = e.target.value; postUrl.current = url; setForm((f) => ({ ...f, url, title: '', titleBn: '', description: '', descriptionBn: '', image: '' })); }} onPaste={() => window.setTimeout(() => loadPreview(), 150)} onBlur={() => loadPreview()} /></label>
          <label>{translate(locale, 'Headline (English)')}<input maxLength={120} value={form.title} placeholder={translate(locale, 'Auto-filled from the link, you can edit it')} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} /></label>
          <label>{translate(locale, 'Headline (Bangla)')}<input maxLength={120} value={form.titleBn} onChange={(e) => setForm((f) => ({ ...f, titleBn: e.target.value }))} /></label>
          <label>{translate(locale, 'Short description (English)')}<textarea maxLength={140} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} /><small className={styles.counter}>{form.description.length}/140</small></label>
          <label>{translate(locale, 'Short description (Bangla)')}<textarea maxLength={140} value={form.descriptionBn} onChange={(e) => setForm((f) => ({ ...f, descriptionBn: e.target.value }))} /><small className={styles.counter}>{form.descriptionBn.length}/140</small></label>
          <label>{translate(locale, 'Category')}<select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as NewsCategory }))}>{CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select></label>
          {form.image && <div className={styles.preview}><Image src={detailImageSource(form.image, form.url)} alt="Automatically fetched link preview" width={160} height={90} unoptimized className={styles.previewImage} /><span>Facebook link preview image</span></div>}
          <div className={styles.formGrid}><label>{translate(locale, 'Publish now or schedule')}<input type="datetime-local" value={form.publishAt} onChange={(e) => setForm((f) => ({ ...f, publishAt: e.target.value }))} /></label><label>{translate(locale, 'Optional expiry date')}<input type="datetime-local" value={form.expireAt} onChange={(e) => setForm((f) => ({ ...f, expireAt: e.target.value }))} /></label></div>
          <div className={styles.checkRow}><label><input type="checkbox" checked={form.pinned} onChange={(e) => setForm((f) => ({ ...f, pinned: e.target.checked }))} />{translate(locale, 'Pin to top')}</label><label><input type="checkbox" checked={form.isNew} onChange={(e) => setForm((f) => ({ ...f, isNew: e.target.checked }))} />{translate(locale, 'Mark NEW')}</label></div>
          <div className={styles.submitRow}><button disabled={busy || previewLoading} className={styles.publish} type="submit">{busy || previewLoading ? <LoaderCircle size={15} className={styles.spin} /> : <Check size={15} />}{form.id ? translate(locale, 'Save changes') : translate(locale, 'Publish post')}</button><button type="button" className={styles.reset} onClick={() => { postUrl.current = ''; setForm(freshForm()); setMessage(''); }}>{translate(locale, 'Clear form')}</button>{message && <span className={styles.message} role="status">{message}</span>}</div>
        </form>
        <div className={styles.postList}><h2>{translate(locale, 'Manage posts')} <span>{managerPosts.length}</span></h2>{ordered(managerPosts).map((post) => <div className={styles.postRow} key={post.id}><div><strong>{post.title}</strong><small>{post.category} · {post.hidden ? translate(locale, 'Hidden') : post.publishAt && Date.parse(post.publishAt) > currentTime ? translate(locale, 'Scheduled') : translate(locale, 'Published')}</small></div><div className={styles.postActions}><button type="button" aria-label={`${post.pinned ? 'Unpin' : 'Pin'} ${post.title}`} onClick={() => togglePost(post, 'pinned')}>{post.pinned ? '★' : '☆'}</button><button type="button" onClick={() => editPost(post)}>{translate(locale, 'Edit')}</button><button type="button" onClick={() => togglePost(post, 'hidden')}>{post.hidden ? translate(locale, 'Show') : translate(locale, 'Hide')}</button><button type="button" aria-label={`Delete ${post.title}`} onClick={() => deletePost(post)}><Trash2 size={14} /></button></div></div>)}</div>
      </div>
    </section>}
  </section>;
}
