import React from 'react';
import {
  ArrowRight, BarChart3, CalendarDays, Check, CheckCircle2, ChevronRight, Clapperboard, Code2, Eye,
  Facebook, Globe2, Instagram, LayoutDashboard, Linkedin, Loader2, MessageCircle, Music2,
  Pencil, Plug, Radar, Send, ShieldCheck, Sparkles, Youtube,
} from 'lucide-react';

/* ------------------------------------------------------------------ copy */

const PIPELINE = [
  { label: 'Generate', icon: Sparkles },
  { label: 'Edit', icon: Pencil },
  { label: 'Render', icon: Clapperboard },
  { label: 'Approve', icon: CheckCircle2 },
  { label: 'Schedule', icon: CalendarDays },
  { label: 'Publish', icon: Send },
  { label: 'Monitor', icon: BarChart3 },
];

const PRODUCTS = [
  { title: 'SocialHub', subtitle: 'Unified Workspace', icon: Globe2, href: '#access', tone: 'violet' },
  { title: 'AI Content Factory', subtitle: 'Ideas → Content', icon: Sparkles, href: '/factory/', tone: 'pink' },
  { title: 'Shorts Factory', subtitle: 'Vertical Video Engine', icon: Clapperboard, href: '/factory/', tone: 'rose' },
  { title: 'CODEO Studio', subtitle: 'Creative Production', icon: Code2, href: '/factory/#codeo', tone: 'indigo' },
  { title: 'Operations Studio', subtitle: 'Control & Insights', icon: Radar, href: '/api/v1/docs', tone: 'amber' },
];

/** The 22 scheduled languages of India, in their own script. */
const LANGUAGES: Array<[string, string]> = [
  ['অসমীয়া', 'Assamese'], ['বাংলা', 'Bengali'], ['बड़ो', 'Bodo'], ['डोगरी', 'Dogri'],
  ['ગુજરાતી', 'Gujarati'], ['हिन्दी', 'Hindi'], ['ಕನ್ನಡ', 'Kannada'], ['کٲشُر', 'Kashmiri'],
  ['कोंकणी', 'Konkani'], ['मैथिली', 'Maithili'], ['മലയാളം', 'Malayalam'], ['ꯃꯤꯇꯩꯂꯣꯟ', 'Manipuri'],
  ['मराठी', 'Marathi'], ['नेपाली', 'Nepali'], ['ଓଡ଼ିଆ', 'Odia'], ['ਪੰਜਾਬੀ', 'Punjabi'],
  ['संस्कृतम्', 'Sanskrit'], ['ᱥᱟᱱᱛᱟᱲᱤ', 'Santali'], ['سنڌي', 'Sindhi'], ['தமிழ்', 'Tamil'],
  ['తెలుగు', 'Telugu'], ['اردو', 'Urdu'],
];

const PLATFORM_DOTS = [
  { name: 'YouTube', icon: Youtube, color: '#ff0033' },
  { name: 'Instagram', icon: Instagram, color: '#e1306c' },
  { name: 'Facebook', icon: Facebook, color: '#1877f2' },
  { name: 'X', icon: null, color: '#f4f4f5' },
  { name: 'LinkedIn', icon: Linkedin, color: '#0a66c2' },
  { name: 'Telegram', icon: Send, color: '#37aee2' },
  { name: 'WhatsApp', icon: MessageCircle, color: '#25d366' },
];

/* --------------------------------------------------------------- artwork */

function LogoMark({ size = 44 }: { size?: number }) {
  return (
    <span
      className="landing-logo shrink-0"
      style={{ width: size, height: size, borderRadius: size * 0.28 }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 48 48" width={size * 0.62} height={size * 0.62} role="presentation">
        <defs>
          <linearGradient id="markGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#c4b5fd" />
            <stop offset="55%" stopColor="#a855f7" />
            <stop offset="100%" stopColor="#ec4899" />
          </linearGradient>
        </defs>
        <path
          d="M24 4c2.6 6.4 4.9 10.3 8.1 13.1C35.5 20 39.4 21.6 44 24c-4.6 2.4-8.5 4-11.9 6.9C28.9 33.7 26.6 37.6 24 44c-2.6-6.4-4.9-10.3-8.1-13.1C12.5 28 8.6 26.4 4 24c4.6-2.4 8.5-4 11.9-6.9C19.1 14.3 21.4 10.4 24 4Z"
          fill="url(#markGrad)"
        />
        <circle cx="24" cy="24" r="4.4" fill="#0a0a12" />
      </svg>
    </span>
  );
}

/** Static mock of the workspace — drawn in DOM, no images, no network. */
function WorkspaceMock() {
  return (
    <div className="relative hidden lg:block" aria-hidden="true">
      <div className="landing-orb" />
      <div className="glass rounded-2xl p-3 shadow-2xl relative">
        <div className="flex items-center gap-2 px-1 pb-2">
          <span className="flex gap-1.5">
            <i className="w-2.5 h-2.5 rounded-full bg-[#ff5f57]" />
            <i className="w-2.5 h-2.5 rounded-full bg-[#febc2e]" />
            <i className="w-2.5 h-2.5 rounded-full bg-[#28c840]" />
          </span>
          <span className="text-[11px] font-semibold text-zinc-300">SocialHub Workspace</span>
          <span className="ml-auto flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-emerald-500/10 border border-emerald-400/30 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
            <Check size={10} /> All connected
          </span>
        </div>

        <div className="flex gap-3">
          {/* sidebar */}
          <div className="w-[112px] shrink-0 rounded-xl bg-white/[.03] border border-white/5 p-2 space-y-1">
            {[
              { icon: LayoutDashboard, label: 'Dashboard', active: true },
              { icon: Globe2, label: 'Content' },
              { icon: Clapperboard, label: 'Shorts' },
              { icon: Code2, label: 'CODEO' },
              { icon: Radar, label: 'Operations' },
              { icon: BarChart3, label: 'Analytics' },
              { icon: Plug, label: 'Platforms' },
            ].map(({ icon: Icon, label, active }) => (
              <div key={label} className={`flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-[10px] font-semibold ${active ? 'bg-violet-500/20 text-violet-200' : 'text-zinc-400'}`}>
                <Icon size={11} /> {label}
              </div>
            ))}
          </div>

          {/* main */}
          <div className="flex-1 min-w-0 space-y-2">
            <div className="rounded-xl bg-white/[.04] border border-white/5 p-2.5">
              <p className="text-[12px] font-bold text-zinc-100">Create once. Publish everywhere.</p>
              <div className="flex items-center gap-1.5 mt-2">
                {PLATFORM_DOTS.map(({ name, icon: Icon, color }) => (
                  <span key={name} className="grid place-items-center w-6 h-6 rounded-lg bg-white/10 border border-white/10" title={name}>
                    {Icon ? <Icon size={12} style={{ color }} /> : <span className="text-[11px] font-black" style={{ color }}>𝕏</span>}
                  </span>
                ))}
                <span className="grid place-items-center w-6 h-6 rounded-lg border border-dashed border-white/20 text-[11px] text-zinc-400">+</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {[
                { script: 'മലയാളം', label: 'Malayalam', pct: 82 },
                { script: 'हिन्दी', label: 'Hindi', pct: 64 },
                { script: 'தமிழ்', label: 'Tamil', pct: 48 },
              ].map((lang) => (
                <div key={lang.label} className="rounded-lg bg-white/[.04] border border-white/5 p-1.5">
                  <p className="text-[11px] font-bold text-zinc-100 leading-tight">{lang.script}</p>
                  <p className="text-[8px] text-zinc-400">{lang.label}</p>
                  <span className="mt-1 block h-1 rounded-full bg-white/10 overflow-hidden">
                    <span className="block h-full rounded-full landing-bar" style={{ width: lang.pct + '%' }} />
                  </span>
                </div>
              ))}
            </div>

            <div className="flex gap-1.5">
              <div className="rounded-lg bg-white/[.04] border border-white/5 p-1.5 flex items-center gap-1.5 flex-1 min-w-0">
                <span className="grid place-items-center w-9 h-12 rounded-md landing-shorts shrink-0"><Clapperboard size={12} className="text-white" /></span>
                <span className="min-w-0">
                  <p className="text-[10px] font-bold text-zinc-100 truncate">Shorts Factory</p>
                  <p className="text-[8px] text-zinc-400 truncate">9:16 · Reels · Shorts</p>
                </span>
              </div>
              <div className="rounded-lg bg-white/[.04] border border-white/5 p-1.5 flex-1 min-w-0">
                <p className="text-[9px] font-bold text-zinc-200 flex items-center gap-1"><ShieldCheck size={10} className="text-emerald-400" /> Consent verified</p>
                <p className="text-[8px] text-zinc-400 mt-0.5">Authorized &amp; logged</p>
                <p className="text-[8px] text-zinc-500 mt-1">Approved · Scheduled · Published</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* floating cards */}
      <div className="glass absolute -right-3 -top-11 rounded-xl px-3 py-2 shadow-xl">
        <p className="text-[10px] font-bold text-zinc-100 flex items-center gap-1"><Sparkles size={11} className="text-pink-300" /> AI Content Factory</p>
        <p className="text-[9px] text-zinc-400">Ideas → Scripts → Posts</p>
      </div>
      <div className="glass absolute -left-6 bottom-6 rounded-xl px-3 py-2 shadow-xl">
        <p className="text-[10px] font-bold text-zinc-100 flex items-center gap-1"><ShieldCheck size={11} className="text-emerald-400" /> Consent Verified</p>
        <p className="text-[9px] text-zinc-400">Authorized &amp; logged</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ view */

export interface LandingProps {
  mode: 'signin' | 'register';
  config: { googleOAuth: boolean; registrationOpen: boolean; registrationInviteRequired: boolean };
  values: { name: string; email: string; password: string; invite: string };
  onChange: (field: 'name' | 'email' | 'password' | 'invite', value: string) => void;
  onSubmit: (event: React.FormEvent) => void;
  onToggleMode: () => void;
  onGoogle: () => void;
  onSample: () => void;
  error: string;
  busy: boolean;
  oauthStatus: string | null;
  /** Set when the password was correct and a TOTP / recovery code is still owed. */
  mfaChallenge?: string | null;
  mfaCode?: string;
  onMfaCodeChange?: (value: string) => void;
  onMfaSubmit?: (event: React.FormEvent) => void;
  onMfaCancel?: () => void;
}

const OAUTH_MESSAGES: Record<string, string> = {
  existing: 'An account with this email exists. Sign in using its original method.',
  cancelled: 'Consent cancelled.',
  closed: 'Registration is closed.',
  failed: 'Google sign-in could not be verified.',
};

export function Landing(props: LandingProps) {
  const { mode, config, values, onChange, onSubmit, onToggleMode, onGoogle, onSample, error, busy, oauthStatus, mfaChallenge, mfaCode, onMfaCodeChange, onMfaSubmit, onMfaCancel } = props;
  const registering = mode === 'register';
  const oauthError = oauthStatus && oauthStatus !== 'success' ? OAUTH_MESSAGES[oauthStatus] ?? 'Authorization incomplete' : '';

  return (
    <div className="landing min-h-screen w-full overflow-x-hidden">
      {/* ------------------------------------------------ brand bar */}
      <header className="mx-auto flex max-w-[1240px] items-center gap-3 px-4 sm:px-6 pt-5 sm:pt-7">
        <LogoMark />
        <div className="leading-none">
          <p className="text-[15px] sm:text-[17px] font-extrabold tracking-tight text-white">
            Codesby<span className="landing-hub-text">Febin</span>
          </p>
          <p className="mt-1 text-[9px] sm:text-[10px] font-semibold tracking-[0.34em] text-zinc-500">SOCIALHUB</p>
        </div>
        <nav className="ml-auto hidden sm:flex items-center gap-2 text-[11px] font-semibold">
          <span className="landing-chip">India-first</span>
          <span className="landing-chip">22 languages</span>
          <a className="landing-chip landing-chip-link" href="/api/v1/docs">Open API v1 <ArrowRight size={11} /></a>
        </nav>
      </header>

      {/* ------------------------------------------------ hero */}
      <main className="mx-auto max-w-[1240px] px-4 sm:px-6">
        <div className="grid gap-8 lg:gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center pt-8 sm:pt-12 pb-10">
          <div className="min-w-0">
            <h1 className="hero-word text-white">
              Social<span className="hero-hub">Hub</span>{' '}
              <span className="hero-version">5.0</span>
            </h1>

            <p className="mt-4 sm:mt-5 text-[17px] sm:text-[20px] lg:text-[21px] leading-snug font-semibold text-zinc-200 max-w-[46ch]">
              One workspace. <span className="landing-accent">Every authorized platform.</span>
              <br />
              One content factory.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="landing-badge"><ShieldCheck size={13} /> Proof over Promises</span>
              <span className="landing-chip">Consent-based publishing</span>
              <span className="landing-chip">Verifiable production</span>
            </div>

            <p className="mt-3 text-[12px] sm:text-[13px] text-zinc-400">
              India-first · Malayalam-first · Unified social workspace + AI content factory
            </p>

            <span className="tricolour mt-5 block h-[3px] w-28 rounded-full" aria-hidden="true" />

            <div className="mt-5 flex items-center gap-2 lg:hidden">
              <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-zinc-500">Connected</span>
              <span className="flex items-center gap-1.5">
                {PLATFORM_DOTS.map(({ name, icon: Icon, color }) => (
                  <span key={name} className="grid place-items-center w-6 h-6 rounded-lg bg-white/10 border border-white/10" title={name}>
                    {Icon ? <Icon size={12} style={{ color }} /> : <span className="text-[11px] font-black" style={{ color }}>𝕏</span>}
                  </span>
                ))}
              </span>
            </div>

            {/* ---------------------------------------- auth card */}
            <section id="access" className="glass mt-6 rounded-2xl p-5 sm:p-6 max-w-md">
              <h2 className="text-lg font-extrabold text-white">
                {mfaChallenge ? 'Two-factor verification' : registering ? 'Create your private workspace' : 'Sign in to your workspace'}
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                {registering
                  ? 'One account, individually authorized platform connections.'
                  : 'Your drafts, approvals and publish receipts stay on this server.'}
              </p>

              {mfaChallenge ? (
                <form className="mt-4 space-y-3" onSubmit={onMfaSubmit}>
                  <p className="text-xs text-zinc-400">
                    Your password was accepted. Enter the 6-digit code from your authenticator app — or one of your recovery codes.
                  </p>
                  <label className="block text-xs font-semibold text-zinc-300">
                    Authentication code
                    <input
                      className="landing-input mt-1 tracking-[0.3em]"
                      value={mfaCode ?? ''}
                      onChange={(e) => onMfaCodeChange?.(e.target.value)}
                      inputMode="text"
                      autoComplete="one-time-code"
                      autoFocus
                      maxLength={12}
                      required
                    />
                  </label>
                  <button className="landing-cta w-full rounded-full p-3 font-bold text-white inline-flex items-center justify-center gap-2" disabled={busy}>
                    {busy && <Loader2 size={15} className="animate-spin" />}
                    Verify and sign in
                  </button>
                  <button type="button" className="text-xs font-semibold text-pink-300" onClick={onMfaCancel}>
                    Use a different account
                  </button>
                </form>
              ) : (
              <form className="mt-4 space-y-3" onSubmit={onSubmit}>
                {registering && (
                  <label className="block text-xs font-semibold text-zinc-300">
                    Display name
                    <input
                      className="landing-input mt-1"
                      value={values.name}
                      onChange={(e) => onChange('name', e.target.value)}
                      maxLength={80}
                      required
                    />
                  </label>
                )}
                <label className="block text-xs font-semibold text-zinc-300">
                  Email
                  <input
                    className="landing-input mt-1"
                    value={values.email}
                    onChange={(e) => onChange('email', e.target.value)}
                    type="email"
                    autoComplete="email"
                    required
                  />
                </label>
                <label className="block text-xs font-semibold text-zinc-300">
                  Password
                  <input
                    className="landing-input mt-1"
                    value={values.password}
                    onChange={(e) => onChange('password', e.target.value)}
                    type="password"
                    minLength={12}
                    maxLength={128}
                    autoComplete={registering ? 'new-password' : 'current-password'}
                    required
                  />
                </label>
                {registering && config.registrationInviteRequired && (
                  <label className="block text-xs font-semibold text-zinc-300">
                    Registration invitation
                    <input
                      className="landing-input mt-1"
                      type="password"
                      autoComplete="off"
                      value={values.invite}
                      onChange={(e) => onChange('invite', e.target.value)}
                      required
                    />
                  </label>
                )}

                <button className="landing-cta w-full rounded-full p-3 font-bold text-white inline-flex items-center justify-center gap-2" disabled={busy}>
                  {busy && <Loader2 size={15} className="animate-spin" />}
                  {registering ? 'Create private account' : 'Sign in'}
                </button>
              </form>

              )}

              {config.registrationOpen && (
                <button className="mt-3 text-xs font-semibold text-pink-300" onClick={onToggleMode} type="button">
                  {registering ? 'Already registered? Sign in' : 'Create an account'}
                </button>
              )}

              <button
                disabled={!config.googleOAuth || busy}
                className="mt-4 w-full rounded-full border border-white/15 p-3 text-sm font-bold text-zinc-200 hover:border-white/30"
                onClick={onGoogle}
                type="button"
              >
                Continue with Google{!config.googleOAuth ? ' (setup required)' : ''}
              </button>

              <button
                className="mt-2 w-full rounded-full p-3 text-xs font-semibold text-zinc-400 hover:text-zinc-200 inline-flex items-center justify-center gap-1.5"
                onClick={onSample}
                type="button"
              >
                <Eye size={13} /> Explore sample preview (not connected)
              </button>

              {(error || oauthError) && (
                <p className="mt-3 text-xs text-red-300" role="alert">{error || oauthError}</p>
              )}
            </section>
          </div>

          <WorkspaceMock />
        </div>

        {/* ------------------------------------------------ pipeline */}
        <section className="pb-8" aria-label="Publishing pipeline">
          <div className="landing-rail glass flex items-center gap-1 overflow-x-auto no-scrollbar rounded-2xl px-2.5 py-2.5 sm:justify-between">
            {PIPELINE.map(({ label, icon: Icon }, index) => (
              <React.Fragment key={label}>
                {index > 0 && <ChevronRight size={12} className="landing-chev shrink-0" aria-hidden="true" />}
                <span className="flex items-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-1.5 text-[11px] sm:text-xs font-bold text-zinc-300">
                  <Icon size={13} className="text-violet-300" /> {label}
                </span>
              </React.Fragment>
            ))}
          </div>
        </section>

        {/* ------------------------------------------------ products */}
        <section className="pb-8" aria-label="Products">
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-2.5">
            {PRODUCTS.map(({ title, subtitle, icon: Icon, href, tone }) => (
              <a key={title} href={href} className="landing-tile group">
                <span className={`landing-tile-icon tone-${tone}`}><Icon size={16} /></span>
                <span className="min-w-0">
                  <span className="block text-[12px] sm:text-[13px] font-extrabold text-zinc-100 truncate">{title}</span>
                  <span className="block text-[10px] text-zinc-400 truncate">{subtitle}</span>
                </span>
              </a>
            ))}
          </div>
        </section>

        {/* ------------------------------------------------ languages */}
        <section className="pb-10" aria-label="Indian languages">
          <div className="glass rounded-2xl p-4 sm:p-5">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-extrabold text-zinc-100">
                  <Globe2 size={15} className="text-violet-300" /> All Indian languages
                </h2>
                <p className="mt-0.5 text-[11px] text-zinc-400">22 scheduled languages · write and publish in any script</p>
              </div>
              <p className="text-[11px] font-semibold text-zinc-500">22 languages. One workspace.</p>
            </div>
            <ul className="mt-3 grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-1.5">
              {LANGUAGES.map(([native, english]) => (
                <li key={english} className="landing-lang">
                  <span className="block text-[12px] font-bold text-zinc-100 leading-tight">{native}</span>
                  <span className="block text-[9px] text-zinc-500">{english}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ------------------------------------------------ footer */}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/5 py-6 text-[11px] text-zinc-500">
          <p className="flex items-center gap-1.5 font-semibold text-zinc-400">
            <ShieldCheck size={13} className="text-emerald-400" /> Proof over Promises
          </p>
          <nav className="flex flex-wrap items-center gap-3">
            <a href="/api/v1/docs" className="hover:text-zinc-300">API &amp; SDK</a>
            <a href="/ultimate/" className="hover:text-zinc-300">Ultimate 3.0</a>
            <a href="/factory/" className="hover:text-zinc-300">Content Factory</a>
            <a href="/api/v1/openapi.json" className="hover:text-zinc-300">OpenAPI 3.1</a>
          </nav>
          <p className="flex items-center gap-1.5"><Music2 size={12} /> Made in India · Malayalam-first</p>
        </footer>
      </main>
    </div>
  );
}
