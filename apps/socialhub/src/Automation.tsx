import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity, AlertTriangle, Check, CheckCircle2, ChevronDown, Clock, Copy, ExternalLink,
  Globe, KeyRound, Loader2, Play, Plus, RefreshCw, Rocket, Send, Trash2, Webhook, XCircle, Zap,
} from 'lucide-react';
import {apiV1, ApiError, oauthStartV1} from './client';
import type {Platform, Post as Draft } from '../shared/schema.ts';

/* ------------------------------------------------------------------ types */
export interface DeliveryDto {
  id: string;
  platform: Platform;
  status: 'pending' | 'queued' | 'publishing' | 'published' | 'failed' | 'blocked' | 'cancelled' | 'unknown';
  target: Record<string, string>;
  attempts: number;
  max_attempts: number;
  scheduled_at: number | null;
  next_attempt_at: number | null;
  provider_post_id: string | null;
  url: string | null;
  receipt: Record<string, unknown> | null;
  last_error: string | null;
  last_error_code: string | null;
  published_at: number | null;
  updated_at: number;
}

export interface PostDto {
  id: string;
  status: 'draft' | 'queued' | 'publishing' | 'published' | 'partial' | 'failed' | 'cancelled';
  caption: string;
  title: string | null;
  media_id: string | null;
  scheduled_at: number | null;
  created_at: number;
  targets: DeliveryDto[];
}

interface ProviderDto {
  platform: Platform;
  authKind: 'oauth2' | 'token' | 'bot';
  configured: boolean;
  missing: string[];
  scopes: string[];
  docsUrl?: string;
  tokenHint?: string;
  supportsOAuth: boolean;
  supportsRefresh: boolean;
  limits: { maxChars: number; media: string[]; requiresPublicMediaUrl?: boolean; requiresTarget?: string[] };
  connection: { id: string; label: string; paused: boolean; checked_at: number } | null;
}

interface AnalyticsDto {
  posts: Record<string, number>;
  deliveries: { byPlatform: Record<string, Record<string, number>>; attempts: number; succeeded: number; successRate: number | null; latencyMs: { p50: number | null; p95: number | null; samples: number } };
  scheduled: number;
  next_delivery_at: number | null;
}

interface WebhookDto { id: string; url: string; events: string[]; active: boolean; created_at: number; description?: string }
interface DeliveryRecordDto { id: string; event: string; status: string; attempts: number; response_status: number | null; last_error: string | null; created_at: number; delivered_at: number | null }
interface KeyDto { id: string; name: string; prefix: string; scopes: string[]; created_at: number; last_used_at: number | null; revoked_at: number | null }

/* ---------------------------------------------------------------- helpers */
const card = 'rounded-2xl border p-4';
const cardStyle = { borderColor: 'var(--border)', background: 'var(--surface)' } as React.CSSProperties;
const input = 'w-full rounded-xl border px-3 py-2 text-sm outline-none focus:border-pink-500';
const inputStyle = { borderColor: 'var(--border)', background: 'var(--surface2)', color: 'var(--text)' } as React.CSSProperties;
const btn = 'inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed';
const btnGhost = `${btn} border`;
const btnPrimary = `${btn} grad-bg text-white`;

const STATUS_STYLE: Record<string, { label: string; className: string }> = {
  published: { label: 'Published', className: 'text-emerald-400' },
  queued: { label: 'Queued', className: 'text-sky-400' },
  publishing: { label: 'Publishing', className: 'text-sky-300' },
  pending: { label: 'Draft', className: 'text-zinc-400' },
  failed: { label: 'Failed', className: 'text-red-400' },
  blocked: { label: 'Blocked', className: 'text-amber-400' },
  unknown: { label: 'Unconfirmed', className: 'text-amber-300' },
  cancelled: { label: 'Cancelled', className: 'text-zinc-500' },
};

const when = (value: number | null | undefined) => (value ? new Date(value).toLocaleString() : '—');
const ago = (value: number | null | undefined) => {
  if (!value) return '—';
  const diff = Date.now() - value;
  if (diff < 60_000) return 'just now';
  if (diff < 3_600_000) return Math.round(diff / 60_000) + 'm ago';
  if (diff < 86_400_000) return Math.round(diff / 3_600_000) + 'h ago';
  return Math.round(diff / 86_400_000) + 'd ago';
};

function StatusPill({ status }: { status: string }) {
  const meta = STATUS_STYLE[status] ?? { label: status, className: 'text-zinc-400' };
  return <span className={`text-[11px] font-bold uppercase tracking-wide ${meta.className}`}>{meta.label}</span>;
}

function Toast({ text, tone, onDone }: { text: string; tone: 'ok' | 'err'; onDone: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onDone, 4500);
    return () => clearTimeout(timer);
  }, [onDone]);
  return (
    <div className={`fixed bottom-24 lg:bottom-6 left-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-xl text-sm font-semibold shadow-xl ${tone === 'ok' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`} role="status">
      {text}
    </div>
  );
}

/* ------------------------------------------------------------------- main */
type Tab = 'queue' | 'compose' | 'connections' | 'analytics' | 'webhooks' | 'keys';

export function AutomationPanel({ drafts, demo, onToast }: { drafts: Draft[]; demo: boolean; onToast: (msg: string) => void }) {
  const [tab, setTab] = useState<Tab>('queue');
  const [providers, setProviders] = useState<ProviderDto[]>([]);
  const [jobs, setJobs] = useState<DeliveryDto[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsDto | null>(null);
  const [posts, setPosts] = useState<PostDto[]>([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);

  const notify = useCallback((text: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ text, tone });
    onToast(text);
  }, [onToast]);

  const loadAll = useCallback(async () => {
    setError('');
    try {
      const [p, j, a, ps] = await Promise.all([
        apiV1<{ providers: ProviderDto[] }>('/providers'),
        apiV1<{ jobs: DeliveryDto[] }>('/jobs?limit=60'),
        apiV1<AnalyticsDto>('/analytics/overview'),
        apiV1<{ posts: PostDto[] }>('/posts?limit=20'),
      ]);
      setProviders(p.providers);
      setJobs(j.jobs);
      setAnalytics(a);
      setPosts(ps.posts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load automation data');
    }
  }, []);

  useEffect(() => { void loadAll(); }, [loadAll]);

  const connected = useMemo(() => providers.filter((p) => p.connection), [providers]);

  const guard = async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    try {
      await fn();
    } catch (err) {
      const message = err instanceof ApiError ? `${err.message}` : err instanceof Error ? err.message : 'Request failed';
      notify(message, 'err');
    } finally {
      setBusy('');
    }
  };

  const tabs: Array<{ id: Tab; label: string; icon: React.ReactNode }> = [
    { id: 'queue', label: 'Queue', icon: <Activity size={15} /> },
    { id: 'compose', label: 'Publish', icon: <Rocket size={15} /> },
    { id: 'connections', label: 'Accounts', icon: <Globe size={15} /> },
    { id: 'analytics', label: 'Analytics', icon: <Zap size={15} /> },
    { id: 'webhooks', label: 'Webhooks', icon: <Webhook size={15} /> },
    { id: 'keys', label: 'API keys', icon: <KeyRound size={15} /> },
  ];

  return (
    <div className="py-4" data-testid="automation-panel">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="text-xl font-extrabold">Automation</h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>Real delivery queue, provider accounts, signed webhooks and API keys.</p>
        </div>
        <button className={btnGhost} style={inputStyle} onClick={() => guard('reload', loadAll)} disabled={busy === 'reload'}>
          {busy === 'reload' ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />} Refresh
        </button>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-2 mb-3">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold whitespace-nowrap border ${tab === t.id ? 'grad-bg text-white border-transparent' : ''}`}
            style={tab === t.id ? undefined : inputStyle}>
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {demo && (
        <div className={`${card} mb-3 text-xs`} style={cardStyle}>
          Sample preview — publishing is disabled here. Sign in to your own workspace to connect real accounts.
        </div>
      )}
      {error && <div className="rounded-2xl bg-red-950 text-red-200 p-3 text-sm mb-3">{error}</div>}

      {tab === 'queue' && (
        <QueueTab jobs={jobs} posts={posts} busy={busy} onReload={loadAll} guard={guard} notify={notify} demo={demo} />
      )}
      {tab === 'compose' && (
        <ComposeTab drafts={drafts} providers={providers} busy={busy} guard={guard} notify={notify} onReload={loadAll} demo={demo} />
      )}
      {tab === 'connections' && (
        <ConnectionsTab providers={providers} busy={busy} guard={guard} notify={notify} onReload={loadAll} demo={demo} />
      )}
      {tab === 'analytics' && <AnalyticsTab analytics={analytics} providers={providers} connected={connected.length} />}
      {tab === 'webhooks' && <WebhooksTab guard={guard} busy={busy} notify={notify} />}
      {tab === 'keys' && <KeysTab guard={guard} busy={busy} notify={notify} demo={demo} />}

      {toast && <Toast text={toast.text} tone={toast.tone} onDone={() => setToast(null)} />}
    </div>
  );
}

/* ------------------------------------------------------------------ queue */
function QueueTab({ jobs, posts, busy, onReload, guard, notify, demo }: {
  jobs: DeliveryDto[]; posts: PostDto[]; busy: string; onReload: () => Promise<void>;
  guard: (label: string, fn: () => Promise<void>) => Promise<void>; notify: (m: string, t?: 'ok' | 'err') => void; demo: boolean;
}) {
  const grouped = {
    upcoming: jobs.filter((j) => ['pending', 'queued', 'publishing'].includes(j.status)),
    attention: jobs.filter((j) => ['failed', 'blocked', 'unknown'].includes(j.status)),
    done: jobs.filter((j) => ['published', 'cancelled'].includes(j.status)),
  };

  const retry = (job: DeliveryDto, force = false) => guard('retry:' + job.id, async () => {
    await apiV1(`/jobs/${job.id}/retry`, 'POST', { force });
    await onReload();
    notify('Re-queued for delivery');
  });

  const cancel = (job: DeliveryDto) => guard('cancel:' + job.id, async () => {
    await apiV1(`/jobs/${job.id}/cancel`, 'POST', {});
    await onReload();
    notify('Delivery cancelled');
  });

  const row = (job: DeliveryDto) => (
    <div key={job.id} className="rounded-xl border p-3 mb-2" style={inputStyle}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-sm font-bold">{job.platform}</span>
          <StatusPill status={job.status} />
        </div>
        <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
          {job.status === 'published' ? ago(job.published_at) : job.scheduled_at ? when(job.scheduled_at) : ago(job.updated_at)}
        </span>
      </div>
      <div className="text-xs mt-1 truncate" style={{ color: 'var(--muted)' }}>
        {Object.entries(job.target).map(([k, v]) => `${k}: ${v}`).join(' · ') || 'no target set'}
        {' · '}attempt {job.attempts}/{job.max_attempts}
      </div>
      {job.last_error && <div className="text-xs mt-1 text-red-300 break-words">{job.last_error}</div>}
      {job.provider_post_id && (
        <div className="text-xs mt-1 flex items-center gap-2">
          <span style={{ color: 'var(--muted)' }}>receipt {job.provider_post_id}</span>
          {job.url && <a href={job.url} target="_blank" rel="noreferrer" className="text-pink-300 inline-flex items-center gap-1">Open <ExternalLink size={11} /></a>}
        </div>
      )}
      <div className="flex gap-2 mt-2">
        {['failed', 'blocked'].includes(job.status) && (
          <button className={btnGhost} style={inputStyle} disabled={!!busy || demo} onClick={() => retry(job)}>
            {busy === 'retry:' + job.id ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />} Retry
          </button>
        )}
        {job.status === 'unknown' && (
          <button className={btnGhost} style={inputStyle} disabled={!!busy || demo} onClick={() => retry(job, true)} title="The platform may already have the post; retrying can duplicate it">
            <AlertTriangle size={13} /> Force retry
          </button>
        )}
        {['pending', 'queued', 'blocked', 'failed'].includes(job.status) && (
          <button className={btnGhost} style={inputStyle} disabled={!!busy || demo} onClick={() => cancel(job)}>
            <XCircle size={13} /> Cancel
          </button>
        )}
      </div>
    </div>
  );

  const section = (title: string, list: DeliveryDto[], hint: string) => (
    <section className="mb-4">
      <h2 className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--muted)' }}>{title} · {list.length}</h2>
      {list.length ? list.map(row) : <p className="text-xs mb-2" style={{ color: 'var(--muted)' }}>{hint}</p>}
    </section>
  );

  return (
    <div>
      {posts.length > 0 && (
        <div className={`${card} mb-4`} style={cardStyle}>
          <h2 className="text-sm font-bold mb-2">Recent posts</h2>
          {posts.slice(0, 5).map((post) => (
            <div key={post.id} className="flex items-center justify-between gap-2 text-xs py-1.5 border-b last:border-0" style={{ borderColor: 'var(--border)' }}>
              <span className="truncate flex-1">{post.caption || '(media only)'}</span>
              <StatusPill status={post.status} />
            </div>
          ))}
        </div>
      )}
      {section('Upcoming & in flight', grouped.upcoming, 'Nothing queued. Publish a draft from the Publish tab.')}
      {section('Needs attention', grouped.attention, 'No failed deliveries.')}
      {section('History', grouped.done.slice(0, 20), 'No deliveries yet.')}
    </div>
  );
}

/* ---------------------------------------------------------------- compose */
function ComposeTab({ drafts, providers, busy, guard, notify, onReload, demo }: {
  drafts: Draft[]; providers: ProviderDto[]; busy: string; guard: (l: string, fn: () => Promise<void>) => Promise<void>;
  notify: (m: string, t?: 'ok' | 'err') => void; onReload: () => Promise<void>; demo: boolean;
}) {
  const [caption, setCaption] = useState('');
  const [selected, setSelected] = useState<Platform[]>([]);
  const [targets, setTargets] = useState<Record<string, Record<string, string>>>({});
  const [scheduleAt, setScheduleAt] = useState('');
  const [draftId, setDraftId] = useState('');
  const [result, setResult] = useState<PostDto | null>(null);

  const ready = providers.filter((p) => p.connection && !p.connection.paused);
  const chosen = providers.filter((p) => selected.includes(p.platform));
  const problems = chosen.flatMap((p) => {
    const out: string[] = [];
    if (caption.length > p.limits.maxChars) out.push(`${p.platform}: ${caption.length}/${p.limits.maxChars} characters`);
    for (const key of p.limits.requiresTarget ?? []) {
      if (!targets[p.platform]?.[key]) out.push(`${p.platform}: "${key}" is required`);
    }
    return out;
  });

  const applyDraft = (id: string) => {
    setDraftId(id);
    const draft = drafts.find((d) => d.id === id);
    if (!draft) return;
    setCaption(draft.caption ?? '');
    if (draft.platform && providers.some((p) => p.platform === draft.platform && p.connection)) setSelected([draft.platform as Platform]);
  };

  const submit = (publishNow: boolean) => guard('publish', async () => {
    const draft = drafts.find((d) => d.id === draftId);
    const body: Record<string, unknown> = {
      caption,
      platforms: selected,
      targets,
      ...(draft?.videoSrc || draft?.image ? { mediaId: (draft.videoSrc || draft.image) as string } : {}),
      ...(publishNow ? { publishNow: true } : scheduleAt ? { scheduledAt: new Date(scheduleAt).getTime() } : {}),
    };
    const post = await apiV1<PostDto>('/posts', 'POST', body);
    setResult(post);
    await onReload();
    notify(publishNow ? 'Delivery attempted — check the queue for receipts' : 'Post saved and queued');
  });

  return (
    <div className="space-y-3">
      <div className={card} style={cardStyle}>
        <label className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>Start from a saved draft</label>
        <select className={`${input} mt-1`} style={inputStyle} value={draftId} onChange={(e) => applyDraft(e.target.value)}>
          <option value="">Blank post</option>
          {drafts.map((d) => <option key={d.id} value={d.id}>{(d.caption || '(no caption)').slice(0, 60)} · {d.platform}</option>)}
        </select>

        <label className="text-xs font-bold uppercase tracking-wider block mt-3" style={{ color: 'var(--muted)' }}>Caption</label>
        <textarea className={`${input} mt-1 min-h-[96px]`} style={inputStyle} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="What are you publishing?" />

        <label className="text-xs font-bold uppercase tracking-wider block mt-3" style={{ color: 'var(--muted)' }}>Platforms</label>
        <div className="flex flex-wrap gap-1.5 mt-1">
          {providers.map((p) => {
            const connected = Boolean(p.connection) && !p.connection?.paused;
            const active = selected.includes(p.platform);
            return (
              <button key={p.platform} disabled={!connected} title={connected ? p.platform : 'Connect this account first'}
                onClick={() => setSelected((s) => active ? s.filter((x) => x !== p.platform) : [...s, p.platform])}
                className={`rounded-full px-3 py-1.5 text-xs font-bold border ${active ? 'grad-bg text-white border-transparent' : ''} ${!connected ? 'opacity-40 cursor-not-allowed' : ''}`}
                style={active ? undefined : inputStyle}>
                {active && <Check size={11} className="inline mr-1" />}{p.platform}
              </button>
            );
          })}
        </div>

        {chosen.filter((p) => (p.limits.requiresTarget ?? []).length).map((p) => (
          <div key={p.platform} className="mt-3">
            <label className="text-xs font-bold" style={{ color: 'var(--muted)' }}>{p.platform} target</label>
            {(p.limits.requiresTarget ?? []).map((key) => (
              <input key={key} className={`${input} mt-1`} style={inputStyle} placeholder={key}
                value={targets[p.platform]?.[key] ?? ''}
                onChange={(e) => setTargets((t) => ({ ...t, [p.platform]: { ...(t[p.platform] ?? {}), [key]: e.target.value } }))} />
            ))}
          </div>
        ))}

        <label className="text-xs font-bold uppercase tracking-wider block mt-3" style={{ color: 'var(--muted)' }}>Schedule (optional)</label>
        <input type="datetime-local" className={`${input} mt-1`} style={inputStyle} value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} />

        {problems.length > 0 && (
          <ul className="mt-3 text-xs text-amber-300 space-y-1">
            {problems.map((p) => <li key={p}>• {p}</li>)}
          </ul>
        )}

        <div className="flex gap-2 mt-4">
          <button className={btnPrimary} disabled={demo || !selected.length || !!busy || problems.length > 0} onClick={() => submit(true)}>
            {busy === 'publish' ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Publish now
          </button>
          <button className={btnGhost} style={inputStyle} disabled={demo || !selected.length || !!busy || problems.length > 0} onClick={() => submit(false)}>
            <Clock size={15} /> {scheduleAt ? 'Schedule' : 'Save to queue'}
          </button>
        </div>
        {!ready.length && <p className="text-xs mt-2" style={{ color: 'var(--muted)' }}>Connect at least one account in the Accounts tab to publish.</p>}
      </div>

      {result && (
        <div className={card} style={cardStyle}>
          <h3 className="text-sm font-bold mb-2">Delivery result</h3>
          {result.targets.map((t) => (
            <div key={t.id} className="text-xs py-1 flex items-center justify-between gap-2">
              <span>{t.platform}</span>
              <StatusPill status={t.status} />
              <span className="truncate" style={{ color: 'var(--muted)' }}>{t.url || t.last_error || t.provider_post_id || ''}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------ connections */
function ConnectionsTab({ providers, busy, guard, notify, onReload, demo }: {
  providers: ProviderDto[]; busy: string; guard: (l: string, fn: () => Promise<void>) => Promise<void>;
  notify: (m: string, t?: 'ok' | 'err') => void; onReload: () => Promise<void>; demo: boolean;
}) {
  const [tokens, setTokens] = useState<Record<string, string>>({});

  const connectOAuth = (platform: Platform) => guard('oauth:' + platform, async () => {
    const { url } = await oauthStartV1(platform);
    window.location.assign(url);
  });

  const importToken = (platform: Platform) => guard('token:' + platform, async () => {
    const token = tokens[platform];
    if (!token) return;
    await apiV1(`/connections/${platform}/token`, 'POST', { token });
    setTokens((t) => ({ ...t, [platform]: '' }));
    await onReload();
    notify(platform + ' connected');
  });

  const verify = (platform: Platform) => guard('verify:' + platform, async () => {
    await apiV1(`/connections/${platform}/verify`, 'POST', {});
    await onReload();
    notify(platform + ' identity confirmed');
  });

  const toggle = (platform: Platform, paused: boolean) => guard('pause:' + platform, async () => {
    await apiV1(`/connections/${platform}`, 'PATCH', { paused });
    await onReload();
    notify(paused ? platform + ' paused' : platform + ' resumed');
  });

  const remove = (platform: Platform) => guard('remove:' + platform, async () => {
    await apiV1(`/connections/${platform}`, 'DELETE');
    await onReload();
    notify(platform + ' disconnected');
  });

  return (
    <div className="space-y-2">
      {providers.map((p) => (
        <div key={p.platform} className={card} style={cardStyle}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold">{p.platform}</span>
                {p.connection ? <CheckCircle2 size={14} className="text-emerald-400" /> : <span className="text-[11px]" style={{ color: 'var(--muted)' }}>not connected</span>}
                {p.connection?.paused && <span className="text-[11px] text-amber-400 font-bold">paused</span>}
              </div>
              <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--muted)' }}>
                {p.connection ? p.connection.label : p.configured ? 'Server ready' : 'Server missing: ' + p.missing.join(', ')}
                {' · '}{p.limits.maxChars} chars · {p.limits.media.filter((m) => m !== 'none').join('/') || 'text only'}
              </p>
            </div>
            <div className="flex gap-1.5 shrink-0">
              {p.connection && (
                <>
                  <button className={btnGhost} style={inputStyle} disabled={!!busy || demo} onClick={() => verify(p.platform)} title="Verify identity">
                    {busy === 'verify:' + p.platform ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
                  </button>
                  <button className={btnGhost} style={inputStyle} disabled={!!busy || demo} onClick={() => toggle(p.platform, !p.connection!.paused)}>
                    {p.connection.paused ? 'Resume' : 'Pause'}
                  </button>
                  <button className={btnGhost} style={inputStyle} disabled={!!busy || demo} onClick={() => remove(p.platform)} title="Disconnect">
                    <Trash2 size={13} />
                  </button>
                </>
              )}
            </div>
          </div>

          {!p.connection && (
            <div className="mt-3 space-y-2">
              {p.supportsOAuth && p.configured && (
                <button className={btnPrimary} disabled={!!busy || demo} onClick={() => connectOAuth(p.platform)}>
                  {busy === 'oauth:' + p.platform ? <Loader2 size={14} className="animate-spin" /> : <Globe size={14} />} Connect with {p.platform} OAuth
                </button>
              )}
              <div className="flex gap-1.5">
                <input className={input} style={inputStyle} placeholder={p.tokenHint ?? 'Paste an access token'} value={tokens[p.platform] ?? ''}
                  onChange={(e) => setTokens((t) => ({ ...t, [p.platform]: e.target.value }))} />
                <button className={btnGhost} style={inputStyle} disabled={!!busy || demo || !(tokens[p.platform] ?? '').trim()} onClick={() => importToken(p.platform)}>
                  {busy === 'token:' + p.platform ? <Loader2 size={14} className="animate-spin" /> : 'Save'}
                </button>
              </div>
              {p.docsUrl && <a href={p.docsUrl} target="_blank" rel="noreferrer" className="text-[11px] text-pink-300 inline-flex items-center gap-1">Create credentials <ExternalLink size={10} /></a>}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------- analytics */
function AnalyticsTab({ analytics, providers, connected }: { analytics: AnalyticsDto | null; providers: ProviderDto[]; connected: number }) {
  if (!analytics) return <div className={`${card} text-sm`} style={cardStyle}>Loading metrics…</div>;
  const cards = [
    { label: 'Published posts', value: analytics.posts.published ?? 0 },
    { label: 'Scheduled', value: analytics.scheduled },
    { label: 'Attempts', value: analytics.deliveries.attempts },
    { label: 'Success rate', value: analytics.deliveries.successRate == null ? '—' : Math.round(analytics.deliveries.successRate * 100) + '%' },
    { label: 'p50 latency', value: analytics.deliveries.latencyMs.p50 == null ? '—' : analytics.deliveries.latencyMs.p50 + ' ms' },
    { label: 'p95 latency', value: analytics.deliveries.latencyMs.p95 == null ? '—' : analytics.deliveries.latencyMs.p95 + ' ms' },
  ];
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {cards.map((c) => (
          <div key={c.label} className={card} style={cardStyle}>
            <div className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--muted)' }}>{c.label}</div>
            <div className="text-xl font-extrabold mt-1">{c.value}</div>
          </div>
        ))}
      </div>
      <div className={card} style={cardStyle}>
        <h3 className="text-sm font-bold mb-2">Per platform</h3>
        {providers.filter((p) => p.connection).map((p) => {
          const stats = analytics.deliveries.byPlatform[p.platform] ?? {};
          return (
            <div key={p.platform} className="flex items-center justify-between text-xs py-1.5 border-b last:border-0" style={{ borderColor: 'var(--border)' }}>
              <span className="font-semibold">{p.platform}</span>
              <span style={{ color: 'var(--muted)' }}>
                {Object.entries(stats).map(([k, v]) => `${k} ${v}`).join(' · ') || 'no deliveries yet'}
              </span>
            </div>
          );
        })}
        {connected === 0 && <p className="text-xs" style={{ color: 'var(--muted)' }}>No accounts connected yet.</p>}
      </div>
      <div className={`${card} text-xs`} style={cardStyle}>
        Next delivery: <strong>{when(analytics.next_delivery_at)}</strong>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- webhooks */
function WebhooksTab({ guard, busy, notify }: { guard: (l: string, fn: () => Promise<void>) => Promise<void>; busy: string; notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [endpoints, setEndpoints] = useState<WebhookDto[]>([]);
  const [url, setUrl] = useState('');
  const [events, setEvents] = useState('*');
  const [secret, setSecret] = useState<{ id: string; value: string } | null>(null);
  const [deliveries, setDeliveries] = useState<Record<string, DeliveryRecordDto[]>>({});
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await apiV1<{ webhooks: WebhookDto[] }>('/webhooks');
      setEndpoints(res.webhooks);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load webhooks');
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const create = () => guard('hook-create', async () => {
    const created = await apiV1<{ id: string; secret: string }>('/webhooks', 'POST', {
      url,
      events: events.split(',').map((e) => e.trim()).filter(Boolean),
    });
    setSecret({ id: created.id, value: created.secret });
    setUrl('');
    await load();
    notify('Endpoint created — copy the signing secret now');
  });

  const test = (id: string) => guard('hook-test:' + id, async () => {
    const res = await apiV1<{ delivered: number; failed: number }>(`/webhooks/${id}/test`, 'POST', {});
    const list = await apiV1<{ deliveries: DeliveryRecordDto[] }>(`/webhooks/${id}/deliveries?limit=10`);
    setDeliveries((d) => ({ ...d, [id]: list.deliveries }));
    notify(res.delivered ? 'Test delivered' : 'Test queued — receiver did not accept it yet', res.delivered ? 'ok' : 'err');
  });

  const remove = (id: string) => guard('hook-del:' + id, async () => {
    await apiV1(`/webhooks/${id}`, 'DELETE');
    await load();
    notify('Endpoint removed');
  });

  return (
    <div className="space-y-3">
      {error && <div className="rounded-xl bg-red-950 text-red-200 p-3 text-sm">{error}</div>}
      <div className={card} style={cardStyle}>
        <h3 className="text-sm font-bold mb-2">New endpoint</h3>
        <input className={input} style={inputStyle} placeholder="https://your-app.example.com/socialhub/hook" value={url} onChange={(e) => setUrl(e.target.value)} />
        <input className={`${input} mt-2`} style={inputStyle} placeholder="Events (comma separated, e.g. publish.*, post.*)" value={events} onChange={(e) => setEvents(e.target.value)} />
        <button className={`${btnPrimary} mt-2`} disabled={!!busy || !url.trim()} onClick={create}>
          {busy === 'hook-create' ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Add endpoint
        </button>
        {secret && (
          <div className="mt-3 rounded-xl border p-2 text-xs" style={inputStyle}>
            <p className="font-bold mb-1">Signing secret (shown once)</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate">{secret.value}</code>
              <button className={btnGhost} style={inputStyle} onClick={() => { void navigator.clipboard?.writeText(secret.value); notify('Secret copied'); }}><Copy size={12} /></button>
            </div>
            <p className="mt-1" style={{ color: 'var(--muted)' }}>Verify <code>X-SocialHub-Signature</code> as <code>t=…,v1=HMAC-SHA256(secret, "t.body")</code>.</p>
          </div>
        )}
      </div>

      {endpoints.map((e) => (
        <div key={e.id} className={card} style={cardStyle}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold truncate">{e.url}</span>
            <div className="flex gap-1.5">
              <button className={btnGhost} style={inputStyle} disabled={!!busy} onClick={() => test(e.id)}>
                {busy === 'hook-test:' + e.id ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} />} Test
              </button>
              <button className={btnGhost} style={inputStyle} disabled={!!busy} onClick={() => remove(e.id)}><Trash2 size={12} /></button>
            </div>
          </div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--muted)' }}>{e.events.join(', ')} · {e.active ? 'active' : 'disabled'}</div>
          {(deliveries[e.id] ?? []).slice(0, 4).map((d) => (
            <div key={d.id} className="text-[11px] mt-1 flex justify-between gap-2" style={{ color: 'var(--muted)' }}>
              <span>{d.event}</span><span>{d.status} · {d.attempts} attempt(s) {d.response_status ? '· HTTP ' + d.response_status : ''}</span>
            </div>
          ))}
        </div>
      ))}
      {!endpoints.length && <p className="text-xs" style={{ color: 'var(--muted)' }}>No endpoints yet. Add one to receive publish receipts and failures.</p>}
    </div>
  );
}

/* ------------------------------------------------------------------- keys */
function KeysTab({ guard, busy, notify, demo }: { guard: (l: string, fn: () => Promise<void>) => Promise<void>; busy: string; notify: (m: string, t?: 'ok' | 'err') => void; demo: boolean }) {
  const [keys, setKeys] = useState<KeyDto[]>([]);
  const [name, setName] = useState('');
  const [scopes, setScopes] = useState('posts:read,posts:write,publish');
  const [created, setCreated] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await apiV1<{ keys: KeyDto[] }>('/keys');
      setKeys(res.keys);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load keys');
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const create = () => guard('key-create', async () => {
    const res = await apiV1<{ key: string }>('/keys', 'POST', {
      name: name || 'Untitled key',
      scopes: scopes.split(',').map((s) => s.trim()).filter(Boolean),
    });
    setCreated(res.key);
    setName('');
    await load();
    notify('Key created — copy it now');
  });

  const revoke = (id: string) => guard('key-revoke:' + id, async () => {
    await apiV1(`/keys/${id}`, 'DELETE');
    await load();
    notify('Key revoked');
  });

  return (
    <div className="space-y-3">
      {error && <div className="rounded-xl bg-red-950 text-red-200 p-3 text-sm">{error}</div>}
      <div className={card} style={cardStyle}>
        <h3 className="text-sm font-bold mb-2">Create an API key</h3>
        <input className={input} style={inputStyle} placeholder="Name (e.g. zapier-prod)" value={name} onChange={(e) => setName(e.target.value)} />
        <input className={`${input} mt-2`} style={inputStyle} placeholder="Scopes" value={scopes} onChange={(e) => setScopes(e.target.value)} />
        <p className="text-[11px] mt-1" style={{ color: 'var(--muted)' }}>Scopes: posts:read, posts:write, publish, connections:read, connections:write, media:write, webhooks:manage, keys:manage, analytics:read</p>
        <button className={`${btnPrimary} mt-2`} disabled={!!busy || demo} onClick={create}>
          {busy === 'key-create' ? <Loader2 size={14} className="animate-spin" /> : <KeyRound size={14} />} Create key
        </button>
        {created && (
          <div className="mt-3 rounded-xl border p-2 text-xs" style={inputStyle}>
            <p className="font-bold mb-1">Key (shown once)</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate">{created}</code>
              <button className={btnGhost} style={inputStyle} onClick={() => { void navigator.clipboard?.writeText(created); notify('Key copied'); }}><Copy size={12} /></button>
            </div>
            <p className="mt-1" style={{ color: 'var(--muted)' }}>Use it as <code>Authorization: Bearer …</code> or pass it to either SDK.</p>
          </div>
        )}
      </div>

      {keys.map((k) => (
        <div key={k.id} className={`${card} flex items-center justify-between gap-2`} style={cardStyle}>
          <div className="min-w-0">
            <div className="text-sm font-bold">{k.name} <span className="text-[11px] font-normal" style={{ color: 'var(--muted)' }}>shk_{k.prefix}_…</span></div>
            <div className="text-[11px]" style={{ color: 'var(--muted)' }}>{k.scopes.join(', ')} · used {ago(k.last_used_at)}{k.revoked_at ? ' · revoked' : ''}</div>
          </div>
          {!k.revoked_at && <button className={btnGhost} style={inputStyle} disabled={!!busy || demo} onClick={() => revoke(k.id)}>Revoke</button>}
        </div>
      ))}
      {!keys.length && <p className="text-xs" style={{ color: 'var(--muted)' }}>No keys yet.</p>}
    </div>
  );
}
