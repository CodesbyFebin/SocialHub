import type {Persist,Post,Story,CommentT,Msg,Chat,Person,Notif,Platform} from '../shared/schema.ts';
import {initialState,platforms} from '../shared/schema.ts';
import * as samples from './samples';
import {api,mediaSrc,uploadMedia,useWorkspaceSave} from './client';
import type {Account,Snapshot,ConnectionInfo} from './client';
import {ConnectionsPanel} from './Connections';
import {PipelinePanel} from './Pipeline';
import {AutomationPanel} from './Automation';
import {SecurityModal} from './Security';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Home, Compass, MessageCircle, Bell, Search, Plus, Heart, Bookmark, Share2, Repeat2,
  Play, Pause, Volume2, VolumeX, X, ChevronLeft, ChevronRight, MoreHorizontal, Send,
  Smile, Link2, EyeOff, Flag, Trash2, Edit3, Check, Users, Radio, BadgeCheck, Clapperboard,
  Image as ImageIcon, Type, RotateCcw, Forward, AtSign, Settings, LogOut,
  Mail, Lock, Loader2, CheckCircle2, XCircle, RefreshCw, CalendarDays, Zap, ShieldCheck,
} from 'lucide-react';
import parisImg from './assets/1ccb586917c3af4a-image_9f4031d53d9d.webp';
import phoneImg from './assets/6114c362f134dcc5-image_c930bf7d4c76.webp';
import keralaImg from './assets/ef96b5a581c35b83-image_d4173b59d9a2.webp';
import studioImg from './assets/e79c8d150b727dc1-image_b5d672e3d106.webp';

const IMAGES: Record<string, string> = { paris: parisImg, phone: phoneImg, kerala: keralaImg, studio: studioImg };
const IMAGE_LIST = [
  { id: 'paris', label: 'Paris street', src: parisImg },
  { id: 'phone', label: 'Smartphone', src: phoneImg },
  { id: 'kerala', label: 'Kerala backwaters', src: keralaImg },
  { id: 'studio', label: 'Creator studio', src: studioImg },
];

const PLATFORMS = [...platforms];
const PLATFORM_STYLE: Record<Platform, { grad: string; short: string; color: string }> = {
  Instagram: { grad: 'linear-gradient(45deg,#f09433,#e6683c,#dc2743,#cc2366,#bc1888)', short: 'IG', color: '#e1306c' },
  YouTube: { grad: 'linear-gradient(45deg,#ff0000,#cc0000)', short: 'YT', color: '#ff2e2e' },
  Facebook: { grad: 'linear-gradient(45deg,#1877f2,#0d5bd6)', short: 'FB', color: '#2b8cff' },
  Twitter: { grad: 'linear-gradient(45deg,#1da1f2,#14171a)', short: 'X', color: '#e7e9ea' },
  Telegram: { grad: 'linear-gradient(45deg,#37aee2,#1e96c8)', short: 'TG', color: '#37aee2' },
  TikTok: { grad: 'linear-gradient(45deg,#25f4ee,#000000 55%,#fe2c55)', short: 'TT', color: '#fe2c55' },
  LinkedIn: { grad: 'linear-gradient(45deg,#0a66c2,#004182)', short: 'IN', color: '#0a66c2' },
  Pinterest: { grad: 'linear-gradient(45deg,#e60023,#ad081b)', short: 'PIN', color: '#e60023' },
  Threads: { grad: 'linear-gradient(45deg,#444,#000)', short: 'TH', color: '#d4d4d8' },
  Reddit: { grad: 'linear-gradient(45deg,#ff4500,#cc3700)', short: 'RD', color: '#ff4500' },
  WhatsApp: { grad: 'linear-gradient(45deg,#25d366,#128c7e)', short: 'WA', color: '#25d366' },
  Discord: { grad: 'linear-gradient(45deg,#5865f2,#404eed)', short: 'DC', color: '#5865f2' },
};
const GRADIENTS = [
  'linear-gradient(135deg,#667eea,#764ba2)', 'linear-gradient(135deg,#f093fb,#f5576c)',
  'linear-gradient(135deg,#4facfe,#00f2fe)', 'linear-gradient(135deg,#43e97b,#38f9d7)',
  'linear-gradient(135deg,#fa709a,#fee140)', 'linear-gradient(135deg,#30cfd0,#330867)',
];

const fmt = (n: number) => (n >= 1000000 ? (n / 1000000).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K' : String(n));
const uid = () => crypto.randomUUID();
const nowTime = () => new Date().toISOString();
const displayTime = (value:string) => /^\d{4}-\d{2}-\d{2}T/.test(value) ? new Date(value).toLocaleString() : value;
const AV_COLORS = ['#e1306c', '#1877f2', '#37aee2', '#f59e0b', '#10b981', '#8b5cf6', '#ef4444', '#06b6d4'];
const avColor = (name: string) => AV_COLORS[[...name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % AV_COLORS.length];

function Avatar({ name, size = 40, ring }: { name: string; size?: number; ring?: Platform }) {
  const initials = name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const inner = (
    <div className="rounded-full flex items-center justify-center font-bold text-white shrink-0" style={{ width: size, height: size, background: avColor(name), fontSize: size * 0.36 }}>{initials}</div>
  );
  if (!ring) return inner;
  return <div className="rounded-full p-[2.5px] shrink-0" style={{ background: PLATFORM_STYLE[ring].grad }}>{inner}</div>;
}
function PlatformBadge({ platform }: { platform: Platform }) {
  const s = PLATFORM_STYLE[platform];
  return <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-full text-white" style={{ background: s.grad }}>{s.short} {platform === 'Twitter' ? 'X' : platform}</span>;
}

type View = 'home' | 'explore' | 'messages' | 'profile' | 'pipeline' | 'automation';

export default function App({initial,account,connections,onConnections,onSignOut,onSample,demo=false}:{initial:Snapshot;account:Account;connections:ConnectionInfo[];onConnections:(items:ConnectionInfo[])=>void;onSignOut:()=>void;onSample:()=>void;demo?:boolean}) {
  const {persist,setPersist,status,error,retry,exportLocal}=useWorkspaceSave(initial,demo);
  const SEED_POSTS=demo?samples.SEED_POSTS:[]; const SEED_STORIES=demo?samples.SEED_STORIES:[]; const SEED_CHATS=demo?samples.SEED_CHATS:[];const SEED_NOTIFS=demo?samples.SEED_NOTIFS:[];
  const PEOPLE=demo?samples.PEOPLE:[];const TRENDING=demo?samples.TRENDING:[];const GROUPS=demo?samples.GROUPS:[];const CHANNELS=demo?samples.CHANNELS:[];
  const [view, setView] = useState<View>('home');
  const [query, setQuery] = useState('');
  const [contentChip, setContentChip] = useState('All');
  const [platformTab, setPlatformTab] = useState<'All' | Platform>('All');
  const [exploreCat, setExploreCat] = useState('All');
  const [toast, setToast] = useState<{ msg: string; actionLabel?: string; action?: () => void } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [composerOpen, setComposerOpen] = useState(false);
  const [storyCreatorOpen, setStoryCreatorOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [storyIdx, setStoryIdx] = useState<number | null>(null);
  const [detailPostId, setDetailPostId] = useState<string | null>(null);
  const [videoPostId, setVideoPostId] = useState<string | null>(null);
  const [sharePostId, setSharePostId] = useState<string | null>(null);
  const [forwardPostId, setForwardPostId] = useState<string | null>(null);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [listModal, setListModal] = useState<'followers' | 'following' | null>(null);
  const [profileTab, setProfileTab] = useState<'posts' | 'saved' | 'liked'>('posts');
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const [accountsOpen, setAccountsOpen] = useState(false);
  const [separatePlatform, setSeparatePlatform] = useState<Platform | null>(null);

  useEffect(()=>{const params=new URLSearchParams(location.search);const result=params.get('oauth');if(result){setToast({msg:result==='success'?'Authorization completed. Check Connected Accounts.':result==='cancelled'?'Authorization cancelled. No new connection saved.':'Authorization did not complete. Check setup and permissions.'});params.delete('oauth');history.replaceState(null,'',location.pathname+(params.size?'?'+params.toString():''));}},[]);
  const showToast = (msg: string, actionLabel?: string, action?: () => void) => {
    setToast({ msg, actionLabel, action });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4200);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setComposerOpen(false); setStoryCreatorOpen(false); setNotifOpen(false); setStoryIdx(null);
        setDetailPostId(null); setVideoPostId(null); setSharePostId(null); setForwardPostId(null);
        setEditProfileOpen(false); setListModal(null); setSettingsOpen(false);
        setConnectOpen(false); setAccountsOpen(false); setSeparatePlatform(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const update = (fn: (p: Persist) => Persist) => setPersist((p) => fn(p));
  const toggleIn = (key: 'liked' | 'saved' | 'reposted' | 'follows' | 'joined' | 'storyLikes' | 'commentLikes', id: string) =>
    update((p) => ({ ...p, [key]: p[key].includes(id) ? p[key].filter((x) => x !== id) : [...p[key], id] }));

  const allPosts = useMemo(() => [...persist.userPosts, ...SEED_POSTS].filter((p) => !persist.deleted.includes(p.id)), [persist.userPosts, persist.deleted]);
  const visiblePosts = allPosts.filter((p) => !persist.hidden.includes(p.id));
  const stories = useMemo(() => [...persist.userStories.filter(s=>!s.createdAt||Date.now()-s.createdAt<86400000), ...SEED_STORIES], [persist.userStories]);
  const chats = useMemo(() => [...SEED_CHATS, ...persist.extraChats], [persist.extraChats]);
  const chatMessages = (chat: Chat): Msg[] => [...chat.messages, ...(persist.extraMessages[chat.id] || [])];
  const chatUnread = (chat: Chat) => (persist.clearedUnread.includes(chat.id) ? 0 : chat.unread);
  const totalUnread = chats.reduce((a, ch) => a + chatUnread(ch), 0);
  const unreadNotifs = SEED_NOTIFS.filter((n) => !persist.readNotifs.includes(n.id)).length;

  const commentsOf = (post: Post) => [...post.comments, ...(persist.extraComments[post.id] || [])];
  const likeCount = (post: Post) => post.likes + (persist.liked.includes(post.id) ? 1 : 0);
  const shareCount = (post: Post) => post.shares + (persist.reposted.includes(post.id) ? 1 : 0);

  const activeAccount={email:account.email,connections:Object.fromEntries(connections.map(c=>[c.provider,{status:c.connection?'separate':'none',handle:c.connection?.label,paused:c.connection?.paused}]))};
  const hasGmail=connections.some(c=>!!c.connection);
  const isConn=(p:Platform)=>connections.some(c=>c.provider===p&&c.connection&&!c.connection.paused);
  const connectedCount=connections.filter(c=>c.connection&&!c.connection.paused).length;
  const isAvail=(p:Platform)=>!persist.onlyConnected||isConn(p);
  const openConnectPlatform=(platform:Platform)=>{setSeparatePlatform(platform);setAccountsOpen(true)};
  const linkingProps={items:connections,onChange:onConnections,onlyConnected:persist.onlyConnected,onToggle:()=>update(p=>({...p,onlyConnected:!p.onlyConnected})),disabled:demo};
  const leave=()=>{if(status==='Saved'||demo||window.confirm('Unsaved changes may be lost. Leave workspace?'))onSignOut()};
  const openSample=()=>{if(status==='Saved'||demo||window.confirm('Unsaved changes may be lost. Open sample?'))onSample()};
  useEffect(()=>{const match=/^\/post\/([a-zA-Z0-9_.-]+)$/.exec(window.location.pathname);if(match)setDetailPostId(match[1]);if(new URLSearchParams(location.search).get('view')==='profile')setView('profile');},[]);
  const matchesQuery = (post: Post) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase().replace('#', '');
    return (post.caption + ' ' + post.author + ' ' + post.handle + ' ' + post.category + ' ' + post.platform).toLowerCase().includes(q);
  };

  const feedPosts = visiblePosts.filter((p) =>
    matchesQuery(p) &&
    (!persist.onlyConnected || isConn(p.platform)) &&
    (platformTab === 'All' || p.platform === platformTab) &&
    (contentChip === 'All' ? true : contentChip === 'Posts' ? !p.video : contentChip === 'Videos' ? p.video : false));

  const copyText = async (text: string, msg: string) => {
    try { await navigator.clipboard.writeText(text); showToast(msg); }
    catch { showToast('Clipboard unavailable. Copy manually from the address bar.'); }
  };

  const addComment = (postId: string, text: string) => {
    const comment: CommentT = { id: uid(), author: persist.profile.name, handle: persist.profile.handle, text, time: nowTime(), likes: 0 };
    update((p) => ({ ...p, extraComments: { ...p.extraComments, [postId]: [...(p.extraComments[postId] || []), comment] } }));
  };

  const sendMessage = (chatId: string, text: string, from = 'You', mine = true) => {
    const msg: Msg = { id: uid(), from, text, time: nowTime(), mine };
    update((p) => ({ ...p, extraMessages: { ...p.extraMessages, [chatId]: [...(p.extraMessages[chatId] || []), msg] } }));
    return msg;
  };

  const ensureChat = (person: Person): string => {
    const existing = chats.find((ch) => ch.handle === person.handle && ch.platform===person.platform);
    if (existing) return existing.id;
    const id = 'chat-' + uid();
    update((p) => ({ ...p, extraChats: [...p.extraChats, { id, name: person.name, handle: person.handle, platform: person.platform, unread: 0, online: false, messages: [] }] }));
    return id;
  };

  const openChat = (chatId: string) => {
    setActiveChatId(chatId); setView('messages');
    update((p) => ({ ...p, clearedUnread: p.clearedUnread.includes(chatId) ? p.clearedUnread : [...p.clearedUnread, chatId] }));
  };

  const searchPeople = query.trim() ? PEOPLE.filter((p) => (p.name + p.handle).toLowerCase().includes(query.toLowerCase())) : [];
  const searchTags = query.trim() ? TRENDING.filter((t) => t.topic.toLowerCase().includes(query.toLowerCase().replace('#', ''))) : [];

  const goSearch = (q: string) => { setQuery(q.trim()); setView('home'); setContentChip('All'); setPlatformTab('All'); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  const navItems: { id: View; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'home', label: 'Home', icon: <Home size={22} /> },
    { id: 'explore', label: 'Explore', icon: <Compass size={22} /> },
    { id: 'messages', label: 'Messages', icon: <MessageCircle size={22} />, badge: totalUnread },
    { id: 'profile', label: 'Profile', icon: <Avatar name={persist.profile.name} size={24} /> },
    { id: 'automation', label: 'Automation', icon: <Zap size={22} /> },
  ];

  return (
    <div data-safe-area-inset-root className="min-h-screen overflow-x-clip" style={{ boxSizing: 'border-box', paddingTop: 'var(--safe-area-inset-top)', background: 'var(--bg)' }}>
      <div className="max-w-[1280px] mx-auto px-4 py-2 flex gap-3 items-center justify-between text-xs text-zinc-400" role="status">
      <div className="flex flex-wrap gap-2"><a className="text-pink-300" href="/ultimate/">Ultimate 3.0</a><a className="text-pink-300" href="/factory/">Content Factory</a><a className="text-pink-300" href="/factory/#codeo">CODEO Studio</a><button className="text-pink-300 flex items-center gap-1" onClick={()=>setView('pipeline')}><CalendarDays size={14}/> Pipeline</button><button className="text-pink-300 flex items-center gap-1" onClick={()=>setView('automation')}><Zap size={14}/> Automation</button></div><span>{demo?'SAMPLE PREVIEW · synthetic content, no persistence':'PRIVATE WORKSPACE · local drafts and approved delivery'} · {status}</span>
      <button className="text-pink-300" onClick={leave}>{demo?'Exit sample':'Sign out'}</button>
    </div>
    {error&&<div className="p-3 text-sm bg-red-950 text-red-200" role="alert">{error} <button className="underline" onClick={retry}>Retry</button> · <button className="underline" onClick={exportLocal}>Export unsaved</button> · <button onClick={()=>location.reload()} className="underline">Reload</button></div>}
    {/* Header */}
      <header data-safe-area-sticky-top className="sticky z-40 border-b backdrop-blur-xl" style={{ top: 'var(--safe-area-inset-top)', background: 'rgba(10,10,10,.88)', borderColor: 'var(--border)' }}>
        <div className="max-w-[1280px] mx-auto px-3 sm:px-4 h-[60px] flex items-center gap-3">
          <button aria-label="SocialHub home" onClick={() => { setView('home'); setQuery(''); }} className="flex items-center gap-2 shrink-0">
            <span className="text-[19px] sm:text-[22px] font-extrabold tracking-tight grad-text">SocialHub</span>
            <span className="hidden sm:flex gap-1" aria-hidden>
              {PLATFORMS.map((p) => <span key={p} title={p} className={`w-2 h-2 rounded-full ${isConn(p) ? 'animate-pulse' : ''}`} style={{ background: !isConn(p) ? '#3f3f46' : PLATFORM_STYLE[p].grad }} />)}
            </span>
          </button>
          <div className="flex-1 min-w-0 max-w-md mx-auto relative">
            <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search posts, people, #hashtags…"
              aria-label="Search" className="w-full rounded-full py-2 pl-9 pr-9 text-sm outline-none border focus:border-pink-500"
              style={{ background: 'var(--surface2)', borderColor: 'var(--border)' }} />
            {query && (
              <button aria-label="Clear search" onClick={() => setQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-white/10"><X size={15} /></button>
            )}
          </div>
          {activeAccount ? (
            <button aria-label={`Connected accounts for ${activeAccount.email}`} onClick={() => setAccountsOpen(true)}
              className="flex items-center gap-2 shrink-0 rounded-full border pl-1 pr-2.5 py-1 hover:border-pink-500" style={{ borderColor: 'var(--border)', background: 'var(--surface2)' }}>
              <span className="w-7 h-7 rounded-full grad-bg text-white flex items-center justify-center text-[13px] font-extrabold">{activeAccount.email.charAt(0).toUpperCase()}</span>
              <span className="hidden md:block text-xs font-bold max-w-[130px] truncate">{activeAccount.email}</span>
              <span className="hidden sm:flex gap-1" aria-hidden>
                {PLATFORMS.map((p) => <span key={p} className={`w-2 h-2 rounded-full ${isConn(p) ? 'animate-pulse' : ''}`} style={{ background: isConn(p) ? PLATFORM_STYLE[p].grad : '#3f3f46' }} />)}
              </span>
              <span className="text-[11px] font-extrabold text-emerald-400">{connectedCount}/{PLATFORMS.length}</span>
            </button>
          ) : (
            <button onClick={() => setConnectOpen(true)} className="flex items-center gap-1.5 shrink-0 grad-bg text-white text-xs sm:text-sm font-bold px-3 sm:px-4 py-2 rounded-full whitespace-nowrap">
              <Mail size={15} /> Connect accounts
            </button>
          )}
          <button aria-label="Notifications" onClick={() => setNotifOpen(true)} className="relative p-2 rounded-full hover:bg-white/10 shrink-0">
            <Bell size={22} />
            {unreadNotifs > 0 && <span className="absolute top-0.5 right-0.5 min-w-[17px] h-[17px] px-0.5 rounded-full bg-red-500 text-[10px] font-bold flex items-center justify-center">{unreadNotifs}</span>}
          </button>
          <button aria-label="Messages" onClick={() => setView('messages')} className="relative p-2 rounded-full hover:bg-white/10 shrink-0 hidden sm:block">
            <MessageCircle size={22} />
            {totalUnread > 0 && <span className="absolute top-0.5 right-0.5 min-w-[17px] h-[17px] px-0.5 rounded-full bg-red-500 text-[10px] font-bold flex items-center justify-center">{totalUnread}</span>}
          </button>
          <button onClick={() => setComposerOpen(true)} className="hidden md:flex items-center gap-1.5 grad-bg text-white text-sm font-bold px-4 py-2 rounded-full shrink-0"><Plus size={17} /> Create</button>
        </div>
      </header>

      <div className="max-w-[1280px] mx-auto flex items-start">
        {/* Desktop sidebar */}
        <aside className="hidden lg:flex flex-col gap-1 w-[220px] shrink-0 sticky px-3 py-5" style={{ top: 'calc(var(--safe-area-inset-top) + 60px)' }}>
          {navItems.map((item) => (
            <button key={item.id} onClick={() => setView(item.id)}
              className={`flex items-center gap-3 px-4 py-3 rounded-2xl text-[15px] font-semibold text-left transition hover:bg-white/5 ${view === item.id ? 'bg-white/[.07]' : ''}`}
              style={{ color: view === item.id ? 'var(--text)' : 'var(--muted)' }}>
              <span className="relative">{item.icon}
                {!!item.badge && <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-0.5 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">{item.badge}</span>}
              </span>{item.label}
            </button>
          ))}
          <button onClick={() => setNotifOpen(true)} className="flex items-center gap-3 px-4 py-3 rounded-2xl text-[15px] font-semibold hover:bg-white/5" style={{ color: 'var(--muted)' }}>
            <span className="relative"><Bell size={22} />{unreadNotifs > 0 && <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-0.5 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">{unreadNotifs}</span>}</span>
            Notifications
          </button>
          <button onClick={() => setComposerOpen(true)} className="mt-3 grad-bg text-white font-bold py-3 rounded-full flex items-center justify-center gap-2"><Plus size={19} /> Create Post</button>
          <div className="mt-6 px-4">
            <p className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--muted)' }}>Platforms</p>
            {PLATFORMS.map((p) => (
              <button key={p} onClick={() => { setPlatformTab(platformTab === p ? 'All' : p); setView('home'); }} className="flex items-center gap-2.5 py-1.5 text-sm font-medium w-full text-left hover:opacity-80">
                <span className={`w-2.5 h-2.5 rounded-full ${isConn(p) ? 'animate-pulse' : ''}`} style={{ background: !isConn(p) ? '#3f3f46' : PLATFORM_STYLE[p].grad }} />{p === 'Twitter' ? 'Twitter / X' : p}
                {hasGmail && !isAvail(p) && <Lock size={13} style={{ color: 'var(--muted)' }} />}
                {platformTab === p && <Check size={15} className="ml-auto text-pink-500" />}
              </button>
            ))}
          </div>
        </aside>

        {/* Main column */}
        <main className="flex-1 min-w-0 max-w-[640px] mx-auto w-full px-3 sm:px-4 pb-28 lg:pb-10">
          {view === 'pipeline' && <PipelinePanel demo={demo} connections={connections} drafts={persist.userPosts} saveStatus={status}/> }
          {view === 'automation' && <AutomationPanel demo={demo} drafts={persist.userPosts} onToast={(msg:string)=>showToast(msg)} />}
          {view === 'home' && (
            <HomeView {...{ query, searchPeople, searchTags, contentChip, setContentChip, platformTab, setPlatformTab, feedPosts, stories, persist, goSearch,
              hasGmail, connectedCount, activeEmail: activeAccount?.email, isAvail, PEOPLE, TRENDING, GROUPS, CHANNELS, demo,
              onConnectGmail: () => setConnectOpen(true), onConnectPlatform: openConnectPlatform,
              onDismissWelcome: () => update((p) => ({ ...p, welcomeDismissed: true })),
              onStory: (i: number) => setStoryIdx(i), onAddStory: () => setStoryCreatorOpen(true),
              postProps: { persist, commentsOf, likeCount, shareCount, toggleIn, update, addComment, copyText, showToast, goSearch,
                onDetail: setDetailPostId, onVideo: setVideoPostId, onShare: setSharePostId, onForward: setForwardPostId } }} />
          )}
          {view === 'explore' && (
            <ExploreView posts={visiblePosts.filter((p) => matchesQuery(p) && (!persist.onlyConnected || isConn(p.platform)))} cat={exploreCat} setCat={setExploreCat} query={query}
              likeCount={likeCount} commentsOf={commentsOf} onDetail={setDetailPostId} onVideo={setVideoPostId} />
          )}
          {view === 'messages' && (
            <MessagesView chats={chats} chatMessages={chatMessages} chatUnread={chatUnread} activeChatId={activeChatId}
              onOpen={openChat} onBack={() => setActiveChatId(null)} sendMessage={sendMessage} ensureChat={ensureChat}
              persist={persist} update={update} showToast={showToast} people={PEOPLE} demo={demo} />
          )}
          {view === 'profile' && (
            <ProfileView persist={persist} allPosts={allPosts} likeCount={likeCount} commentsOf={commentsOf} shareCount={shareCount}
              profileTab={profileTab} setProfileTab={setProfileTab} onEdit={() => setEditProfileOpen(true)}
              onList={setListModal} copyText={copyText} update={update} showToast={showToast} toggleIn={toggleIn}
              addComment={addComment} goSearch={goSearch} onDetail={setDetailPostId} onVideo={setVideoPostId}
              onShare={setSharePostId} onForward={setForwardPostId} settingsOpen={settingsOpen} setSettingsOpen={setSettingsOpen} linking={linkingProps} onSignOut={leave} onSample={openSample} demo={demo}
              onReset={() => { if(window.confirm('Reset your private workspace content? This does not unlink provider accounts.')) {setPersist(initialState(account.name,persist.profile.handle));setSettingsOpen(false);showToast('Workspace reset');} }} />
          )}
        </main>

        {/* Right column */}
        <aside className="hidden xl:block w-[320px] shrink-0 sticky px-4 py-5 space-y-5" style={{ top: 'calc(var(--safe-area-inset-top) + 60px)' }}>
          <section className="rounded-3xl p-4 border" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
            <h2 className="font-extrabold text-[17px] mb-3">{demo?'Sample trends':'Workspace'}</h2>{!demo&&<p className="text-sm text-zinc-400">Create drafts or authorize a provider. No external feed is imported.</p>}
            {TRENDING.map((t, i) => (
              <button key={t.topic} onClick={() => goSearch(t.query)} className="flex w-full items-center gap-3 py-2 text-left rounded-xl px-2 -mx-2 hover:bg-white/5">
                <span className="text-sm font-bold w-5" style={{ color: 'var(--muted)' }}>{i + 1}</span>
                <span className="min-w-0"><span className="block font-bold text-sm truncate">{t.topic}</span>
                <span className="block text-xs" style={{ color: 'var(--muted)' }}>{t.count}</span></span>
              </button>
            ))}
          </section>
          <section className="rounded-3xl p-4 border" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
            <h2 className="font-extrabold text-[17px] mb-3">{demo?'Sample people':'Preview'}</h2>{!demo&&<button onClick={openSample} className="text-sm text-pink-300">Explore sample content</button>}
            {PEOPLE.slice(0, 4).map((person) => (
              <PersonRow key={person.handle} person={person} following={persist.follows.includes(person.handle)}
                onToggle={() => toggleIn('follows', person.handle)} compact />
            ))}
          </section>
        </aside>
      </div>

      {/* Mobile bottom nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t backdrop-blur-xl" style={{ background: 'rgba(10,10,10,.92)', borderColor: 'var(--border)', paddingBottom: 'env(safe-area-inset-bottom)' }} aria-label="Main">
        <div className="grid grid-cols-5 items-end max-w-[640px] mx-auto px-2 pt-1.5 pb-2">
          <NavBtn active={view === 'home'} label="Home" onClick={() => setView('home')}><Home size={24} /></NavBtn>
          <NavBtn active={view === 'explore'} label="Explore" onClick={() => setView('explore')}><Compass size={24} /></NavBtn>
          <div className="flex justify-center">
            <button aria-label="Create post" onClick={() => setComposerOpen(true)} className="grad-bg text-white w-[52px] h-[52px] rounded-full flex items-center justify-center -mt-6 shadow-lg shadow-pink-900/50 border-4" style={{ borderColor: 'var(--bg)' }}>
              <Plus size={28} />
            </button>
          </div>
          <NavBtn active={view === 'messages'} label="Messages" badge={totalUnread} onClick={() => setView('messages')}><MessageCircle size={24} /></NavBtn>
          <NavBtn active={view === 'profile'} label="Profile" onClick={() => setView('profile')}><Avatar name={persist.profile.name} size={26} /></NavBtn>
        </div>
      </nav>

      {/* Overlays */}
      {notifOpen && (
        <NotificationsDrawer notifs={SEED_NOTIFS} read={persist.readNotifs}
          onClose={() => setNotifOpen(false)}
          onMarkAll={() => { update((p) => ({ ...p, readNotifs: SEED_NOTIFS.map((n) => n.id) })); showToast('All notifications marked read'); }}
          onOpen={(n) => {
            update((p) => ({ ...p, readNotifs: p.readNotifs.includes(n.id) ? p.readNotifs : [...p.readNotifs, n.id] }));
            setNotifOpen(false);
            if (n.kind === 'post') setDetailPostId(n.target);
            else if (n.kind === 'chat') openChat(n.target);
            else { setView('profile'); setListModal('followers'); }
          }} />
      )}
      {composerOpen && (
        <Composer profile={persist.profile} hasGmail={false} connections={null} demo={demo}
          onConnectPlatform={openConnectPlatform} onClose={() => setComposerOpen(false)}
          onPublishPost={(post) => { update((p) => ({ ...p, userPosts: [post, ...p.userPosts] })); setComposerOpen(false); setView('home'); setPlatformTab('All'); setContentChip('All'); setQuery(''); showToast('Draft added to workspace — not published externally'); }}
          onPublishStory={(story) => { update((p) => ({ ...p, userStories: [story, ...p.userStories] })); setComposerOpen(false); setView('home'); showToast('Story draft added to workspace'); }} />
      )}
      {storyCreatorOpen && (
        <StoryCreator profile={persist.profile} onClose={() => setStoryCreatorOpen(false)}
          onPublish={(story) => { update((p) => ({ ...p, userStories: [story, ...p.userStories] })); setStoryCreatorOpen(false); showToast('Story draft added to workspace'); }} />
      )}
      {storyIdx !== null && stories[storyIdx] && (
        <StoryViewer stories={stories} idx={storyIdx} setIdx={setStoryIdx} onClose={() => setStoryIdx(null)}
          liked={persist.storyLikes} onLike={(id) => toggleIn('storyLikes', id)}
          onReply={(story, text) => {
            const person = PEOPLE.find((p) => p.handle === story.handle) || { name: story.name, handle: story.handle, platform: story.platform, bio: '', followers: '' };
            const chatId = ensureChat(person);
            sendMessage(chatId, `Story note: “${text}”`);
            showToast('Reply draft saved locally');
          }} />
      )}
      {detailPostId && allPosts.find((p) => p.id === detailPostId) && (
        <PostDetailModal post={allPosts.find((p) => p.id === detailPostId)!} onClose={() => setDetailPostId(null)}
          postProps={{ persist, commentsOf, likeCount, shareCount, toggleIn, update, addComment, copyText, showToast, goSearch: (q: string) => { setDetailPostId(null); goSearch(q); }, onDetail: setDetailPostId, onVideo: setVideoPostId, onShare: setSharePostId, onForward: setForwardPostId }} />
      )}
      {videoPostId && allPosts.find((p) => p.id === videoPostId) && (
        <VideoModal post={allPosts.find((p) => p.id === videoPostId)!} onClose={() => setVideoPostId(null)}
          liked={persist.liked.includes(videoPostId)} likeCount={likeCount(allPosts.find((p) => p.id === videoPostId)!)}
          onLike={() => toggleIn('liked', videoPostId)} comments={commentsOf(allPosts.find((p) => p.id === videoPostId)!)}
          onComment={(t) => addComment(videoPostId, t)} profile={persist.profile} />
      )}
      {(sharePostId || forwardPostId) && (
        <ShareSheet post={allPosts.find((p) => p.id === (sharePostId || forwardPostId))!} forwardOnly={!!forwardPostId}
          chats={chats} onClose={() => { setSharePostId(null); setForwardPostId(null); }}
          onCopy={() => copyText(location.origin+'/post/'+(sharePostId || forwardPostId), 'Private workspace link copied')}
          onSend={(chat) => {
            const post = allPosts.find((p) => p.id === (sharePostId || forwardPostId))!;
            sendMessage(chat.id, `📎 Shared a post by @${post.handle}: “${post.caption.slice(0, 90)}…”`);
            setSharePostId(null); setForwardPostId(null); showToast('Shared note saved locally — not sent');
          }}
          onRepost={() => { if (sharePostId) toggleIn('reposted', sharePostId); setSharePostId(null); showToast('Added to your local profile'); }} />
      )}
      {editProfileOpen && (
        <EditProfile profile={persist.profile} onClose={() => setEditProfileOpen(false)}
          onSave={(profile) => { update((p) => ({ ...p, profile })); setEditProfileOpen(false); showToast('Profile updated'); }} />
      )}
      {listModal && (
        <PeopleListModal kind={listModal} follows={persist.follows} onToggle={(h) => toggleIn('follows', h)} onClose={() => setListModal(null)} people={PEOPLE} />
      )}

      {(connectOpen||accountsOpen) && (
        <Overlay onClose={()=>{setConnectOpen(false);setAccountsOpen(false);setSeparatePlatform(null)}} bottom>
          <div className="w-full max-w-lg rounded-3xl border p-5 bg-zinc-900">
            <button className="float-right p-2" aria-label="Close connected accounts" onClick={()=>{setConnectOpen(false);setAccountsOpen(false);setSeparatePlatform(null)}}><X size={20}/></button>
            <ConnectionsPanel {...linkingProps} selected={separatePlatform}/>
          </div>
        </Overlay>
      )}

      {toast && (
        <div className="fixed bottom-24 lg:bottom-8 left-1/2 -translate-x-1/2 z-[90] toast-in flex items-center gap-3 px-4 py-3 rounded-full shadow-2xl border max-w-[92vw]"
          style={{ background: '#26262a', borderColor: 'var(--border)' }} role="status">
          <span className="text-sm font-semibold truncate">{toast.msg}</span>
          {toast.actionLabel && <button className="text-sm font-bold text-pink-400 shrink-0" onClick={() => { toast.action?.(); setToast(null); }}>{toast.actionLabel}</button>}
          <button aria-label="Dismiss" onClick={() => setToast(null)} className="shrink-0 opacity-70 hover:opacity-100"><X size={15} /></button>
        </div>
      )}
    </div>
  );
}

function NavBtn({ children, label, active, badge, onClick }: { children: React.ReactNode; label: string; active: boolean; badge?: number; onClick: () => void }) {
  return (
    <button aria-label={label} onClick={onClick} className="flex flex-col items-center gap-0.5 py-1 relative" style={{ color: active ? 'var(--text)' : 'var(--muted)' }}>
      <span className="relative">{children}
        {!!badge && <span className="absolute -top-1.5 -right-2.5 min-w-[17px] h-[17px] px-0.5 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">{badge}</span>}
      </span>
      <span className="text-[10px] font-semibold">{label}</span>
    </button>
  );
}

function PersonRow({ person, following, onToggle, compact }: { person: Person; following: boolean; onToggle: () => void; compact?: boolean }) {
  return (
    <div className="flex items-center gap-3 py-2">
      <Avatar name={person.name} size={compact ? 40 : 48} ring={person.platform} />
      <div className="flex-1 min-w-0">
        <p className="font-bold text-sm truncate flex items-center gap-1.5">{person.name} <PlatformBadge platform={person.platform} /></p>
        <p className="text-xs truncate" style={{ color: 'var(--muted)' }}>@{person.handle} · {person.followers} followers</p>
        {!compact && <p className="text-xs truncate" style={{ color: 'var(--muted)' }}>{person.bio}</p>}
      </div>
      <button onClick={onToggle} className={`text-xs font-bold px-3.5 py-1.5 rounded-full shrink-0 ${following ? 'border' : 'grad-bg text-white'}`}
        style={following ? { borderColor: 'var(--border)', color: 'var(--muted)' } : undefined}>
        {following ? 'Following' : 'Follow'}
      </button>
    </div>
  );
}

/* ---------------- HOME ---------------- */
function HomeView(props: any) {
  const { query, searchPeople, searchTags, contentChip, setContentChip, platformTab, setPlatformTab, feedPosts, stories, persist, goSearch, onStory, onAddStory, postProps,
    hasGmail, connectedCount, activeEmail, isAvail, PEOPLE, TRENDING, GROUPS, CHANNELS, demo, onConnectGmail, onConnectPlatform, onDismissWelcome } = props;
  const chips = ['All', 'Posts', 'Videos', 'People', 'Groups', 'Channels'];
  const tabLocked = platformTab !== 'All' && !isAvail(platformTab);
  const [visibleCount, setVisibleCount] = useState(7);
  useEffect(() => { setVisibleCount(7); }, [query, contentChip, platformTab]);
  return (
    <div className="fade-up">
      <h1 className="sr-only">Home feed</h1>
      {!hasGmail && !persist.welcomeDismissed && (
        <section className="rounded-3xl border p-5 mt-4 fade-up" style={{ background: 'linear-gradient(135deg,rgba(240,148,51,.16),rgba(220,39,67,.14),rgba(188,24,136,.16))', borderColor: 'var(--border)' }} aria-label="Connect accounts">
          <h2 className="text-xl font-extrabold">One workspace. Connected accounts.</h2>
          <p className="text-sm mt-1.5" style={{ color: 'var(--muted)' }}>
            Connect Google / YouTube and authorize Instagram, Facebook, X and Telegram separately. SocialHub never scans email addresses for accounts.
          </p>
          <div className="flex gap-1.5 mt-3" aria-hidden>
            {PLATFORMS.map((p) => <span key={p} className="text-[10px] font-extrabold text-white px-2 py-1 rounded-full" style={{ background: PLATFORM_STYLE[p].grad }}>{PLATFORM_STYLE[p].short}</span>)}
          </div>
          <div className="flex flex-wrap gap-2.5 mt-4">
            <button onClick={onConnectGmail} className="grad-bg text-white text-sm font-bold px-5 py-2.5 rounded-full flex items-center gap-2"><Mail size={16} /> Connect accounts</button>
            <button onClick={onDismissWelcome} className="text-sm font-bold px-5 py-2.5 rounded-full border hover:border-pink-500" style={{ borderColor: 'var(--border)' }}>Dismiss</button>
          </div>
        </section>
      )}
      {/* Stories */}
      <div className="flex gap-4 overflow-x-auto no-scrollbar py-4 -mx-1 px-1">
        <button onClick={onAddStory} className="flex flex-col items-center gap-1.5 shrink-0 w-[68px]" aria-label="Add your story">
          <span className="relative">
            <Avatar name={persist.profile.name} size={60} />
            {hasGmail
              ? <span className="absolute -bottom-1 -right-1 min-w-6 h-6 px-1 rounded-full grad-bg text-white flex items-center justify-center border-2 text-[10px] font-extrabold" style={{ borderColor: 'var(--bg)' }} title={`${connectedCount} of ${PLATFORMS.length} platforms connected`}>{connectedCount}/{PLATFORMS.length}</span>
              : <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full grad-bg text-white flex items-center justify-center border-2" style={{ borderColor: 'var(--bg)' }}><Plus size={13} /></span>}
          </span>
          <span className="text-[11px] font-semibold truncate w-full text-center">{hasGmail ? `Your Story · ${connectedCount}/{PLATFORMS.length}` : 'Your Story'}</span>
        </button>
        {stories.map((story: Story, i: number) => (
          <button key={story.id} onClick={() => onStory(i)} className="flex flex-col items-center gap-1.5 shrink-0 w-[68px]" aria-label={`View ${story.name}'s story`}>
            <span className="rounded-full p-[3px]" style={{ background: PLATFORM_STYLE[story.platform].grad }}>
              <span className="w-[60px] h-[60px] rounded-full border-2 flex items-center justify-center font-extrabold text-lg text-white" style={{ borderColor: 'var(--bg)', background: story.gradient !== undefined ? GRADIENTS[story.gradient] : avColor(story.name) }}>
                {story.name.split(' ').map((w: string) => w[0]).slice(0, 2).join('')}
              </span>
            </span>
            <span className="text-[11px] font-semibold truncate w-full text-center">{story.mine ? 'Your story' : story.handle}</span>
          </button>
        ))}
      </div>

      {/* Search results summary */}
      {query.trim() && (
        <section className="rounded-3xl border p-4 mb-4 fade-up" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }} aria-label="Search results">
          <p className="font-extrabold">Results for “{query}”</p>
          {searchTags.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-3">
              {searchTags.map((t: any) => (
                <button key={t.topic} onClick={() => goSearch(t.query)} className="text-xs font-bold px-3 py-1.5 rounded-full border hover:border-pink-500" style={{ borderColor: 'var(--border)' }}>{t.topic} · {t.count}</button>
              ))}
            </div>
          )}
          {searchPeople.map((person: Person) => (
            <PersonRow key={person.handle} person={person} following={persist.follows.includes(person.handle)} onToggle={() => postProps.toggleIn('follows', person.handle)} />
          ))}
          {searchPeople.length === 0 && feedPosts.length === 0 && <p className="text-sm mt-2" style={{ color: 'var(--muted)' }}>Nothing found. Try another search.</p>}
        </section>
      )}

      {/* Content chips */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar py-1" role="tablist" aria-label="Content type">
        {chips.map((chip) => (
          <button key={chip} role="tab" aria-selected={contentChip === chip} onClick={() => setContentChip(chip)}
            className={`px-4 py-1.5 rounded-full text-sm font-bold shrink-0 border transition ${contentChip === chip ? 'grad-bg text-white border-transparent' : 'hover:border-pink-500'}`}
            style={contentChip === chip ? undefined : { borderColor: 'var(--border)', color: 'var(--muted)' }}>{chip}</button>
        ))}
      </div>
      {/* Platform tabs */}
      <div className="flex gap-1 overflow-x-auto no-scrollbar mt-2 border-b" style={{ borderColor: 'var(--border)' }} role="tablist" aria-label="Platform">
        {(['All', ...PLATFORMS] as const).map((p) => (
          <button key={p} role="tab" aria-selected={platformTab === p} onClick={() => setPlatformTab(p)}
            className="px-3.5 py-2.5 text-sm font-bold shrink-0 relative flex items-center gap-1.5"
            style={{ color: platformTab === p ? 'var(--text)' : 'var(--muted)' }}>
            {p !== 'All' && <span className="w-2 h-2 rounded-full" style={{ background: hasGmail && !isAvail(p) ? '#3f3f46' : PLATFORM_STYLE[p].grad }} />}
            {p === 'Twitter' ? 'Twitter/X' : p}
            {hasGmail && p !== 'All' && !isAvail(p) && <Lock size={12} style={{ color: 'var(--muted)' }} />}
            {platformTab === p && <span className="absolute bottom-0 inset-x-2 h-[3px] rounded-full grad-bg" />}
          </button>
        ))}
      </div>

      {/* Mobile trending */}
      <div className="xl:hidden flex gap-2 overflow-x-auto no-scrollbar py-3">
        {TRENDING.map((t) => (
          <button key={t.topic} onClick={() => goSearch(t.query)} className="shrink-0 text-left rounded-2xl border px-3.5 py-2.5 hover:border-pink-500" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
            <span className="block text-[13px] font-extrabold">{t.topic}</span>
            <span className="block text-[11px]" style={{ color: 'var(--muted)' }}>{t.count}</span>
          </button>
        ))}
      </div>

      {contentChip === 'People' && (
        <section className="rounded-3xl border p-4 fade-up" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
          <h2 className="font-extrabold mb-1">People to follow</h2>
          {PEOPLE.filter((p) => !query || (p.name + p.handle).toLowerCase().includes(query.toLowerCase())).map((person) => (
            <PersonRow key={person.handle} person={person} following={persist.follows.includes(person.handle)} onToggle={() => postProps.toggleIn('follows', person.handle)} />
          ))}
        </section>
      )}
      {(contentChip === 'Groups' || contentChip === 'Channels') && (
        <div className="space-y-3 fade-up">
          {(contentChip === 'Groups' ? GROUPS : CHANNELS).map((g) => {
            const joined = persist.joined.includes(g.id);
            return (
              <article key={g.id} className="rounded-3xl border p-4 flex gap-3.5" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
                <span className="w-14 h-14 rounded-2xl flex items-center justify-center text-white shrink-0" style={{ background: PLATFORM_STYLE[g.platform].grad }}>
                  {g.kind === 'Group' ? <Users size={26} /> : <Radio size={26} />}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-extrabold flex items-center gap-2 flex-wrap">{g.name} <PlatformBadge platform={g.platform} /></p>
                  <p className="text-xs" style={{ color: 'var(--muted)' }}>{g.members}</p>
                  <p className="text-sm mt-1">{g.desc}</p>
                </div>
                <button onClick={() => { postProps.toggleIn('joined', g.id); postProps.showToast(joined ? `Left ${g.name}` : `Joined ${g.name} 🎉`); }}
                  className={`self-start text-xs font-bold px-4 py-2 rounded-full shrink-0 ${joined ? 'border' : 'grad-bg text-white'}`}
                  style={joined ? { borderColor: 'var(--border)', color: 'var(--muted)' } : undefined}>
                  {joined ? 'Joined ✓' : 'Join'}
                </button>
              </article>
            );
          })}
        </div>
      )}
      {!['People', 'Groups', 'Channels'].includes(contentChip) && (
        <div className="space-y-4 pt-2">
          {tabLocked && (
            <section className="rounded-3xl border p-6 text-center fade-up" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }} aria-label={`${platformTab} not connected`}>
              <span className="mx-auto w-14 h-14 rounded-2xl flex items-center justify-center text-white" style={{ background: '#3f3f46' }}><Lock size={26} /></span>
              <h2 className="font-extrabold text-lg mt-3">{platformTab === 'Twitter' ? 'Twitter/X' : platformTab} isn't connected</h2>
              <p className="text-sm mt-1.5 [overflow-wrap:anywhere]" style={{ color: 'var(--muted)' }}>
                {activeEmail} has no enabled connection to {platformTab === 'Twitter' ? 'Twitter/X' : platformTab}, or sync is paused. Authorize it in Connected Accounts or turn off the connection filter.
              </p>
              <div className="flex flex-wrap justify-center gap-2.5 mt-4">
                <button onClick={() => onConnectPlatform(platformTab)} className="grad-bg text-white text-sm font-bold px-5 py-2.5 rounded-full">Connect {platformTab === 'Twitter' ? 'Twitter/X' : platformTab}</button>
                <button onClick={onConnectGmail} className="text-sm font-bold px-5 py-2.5 rounded-full border hover:border-pink-500" style={{ borderColor: 'var(--border)' }}>Manage accounts</button>
                <button onClick={() => setPlatformTab('All')} className="text-sm font-bold px-5 py-2.5 rounded-full border hover:border-pink-500" style={{ borderColor: 'var(--border)' }}>View all platforms</button>
              </div>
            </section>
          )}
          {!tabLocked && feedPosts.slice(0, visibleCount).map((post: Post) => <PostCard key={post.id} post={post} {...postProps} />)}
          {!tabLocked && feedPosts.length > visibleCount && (
            <button onClick={() => setVisibleCount((v) => v + 7)} className="w-full py-3.5 rounded-full border font-bold text-sm hover:border-pink-500" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
              Show more posts ({feedPosts.length - visibleCount} more)
            </button>
          )}
          {!tabLocked && feedPosts.length === 0 && (
            <div className="text-center py-16">
              <p className="text-4xl mb-3">🔍</p>
              <p className="font-bold">No posts match</p>
              <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>Try a different search or platform.</p>
              <button onClick={() => goSearch('')} className="mt-4 grad-bg text-white text-sm font-bold px-5 py-2 rounded-full">Clear filters</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------- POST CARD ---------------- */
function CaptionText({ text, onTag }: { text: string; onTag: (q: string) => void }) {
  return (
    <p className="text-[15px] leading-relaxed [overflow-wrap:anywhere]">
      {text.split(/(\s+)/).map((word, i) =>
        word.startsWith('#') && word.length > 1
          ? <button key={i} onClick={() => onTag(word.slice(1).replace(/[^a-zA-Z0-9]/g, ''))} className="font-semibold text-sky-400 hover:underline">{word}</button>
          : <span key={i}>{word}</span>)}
    </p>
  );
}

function PostCard(props: any) {
  const { post, persist, commentsOf, likeCount, shareCount, toggleIn, update, addComment, copyText, showToast, goSearch, onDetail, onVideo, onShare, onForward, expandedDefault } = props;
  const [showComments, setShowComments] = useState(!!expandedDefault);
  const [draft, setDraft] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [reactOpen, setReactOpen] = useState(false);
  const [burst, setBurst] = useState(false);
  const [popLike, setPopLike] = useState(false);
  const liked = persist.liked.includes(post.id);
  const saved = persist.saved.includes(post.id);
  const reposted = persist.reposted.includes(post.id);
  const following = persist.follows.includes(post.handle);
  const comments = commentsOf(post);
  const reaction = persist.reactions[post.id];
  const isTextCard = !post.image&&!post.videoSrc;

  const doLike = (force = false) => {
    if (force && liked) return;
    update((p:Persist)=>{const liked=p.liked.includes(post.id);const reactions={...p.reactions};if(liked)delete reactions[post.id];return {...p,reactions,liked:liked?p.liked.filter(x=>x!==post.id):[...p.liked,post.id]};});
    setPopLike(true); setTimeout(() => setPopLike(false), 400);
  };
  const doubleTap = () => { doLike(true); setBurst(true); setTimeout(() => setBurst(false), 850); };
  const submitComment = () => { if (!draft.trim()) return; addComment(post.id, draft.trim()); setDraft(''); setShowComments(true); };

  return (
    <article className="rounded-3xl border overflow-hidden fade-up" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
      <div className="flex items-center gap-3 px-4 pt-4 pb-3">
        <Avatar name={post.mine && !post.accountHandle ? persist.profile.name : post.author} size={42} ring={post.platform} />
        <div className="flex-1 min-w-0">
          <p className="font-bold text-[15px] truncate flex items-center gap-1.5">
            {post.mine && !post.accountHandle ? persist.profile.name : post.author}
            {post.verified && <BadgeCheck size={16} className="text-sky-400 shrink-0" />}
            <PlatformBadge platform={post.platform} />
          </p>
          <p className="text-xs truncate" style={{ color: 'var(--muted)' }}>@{post.mine && !post.accountHandle ? persist.profile.handle : post.handle} · {displayTime(post.time)} · {post.mine?'Private draft':post.views+' sample views'}</p>
        </div>
        {!post.mine && (
          <button onClick={() => { toggleIn('follows', post.handle); showToast(following ? `Unfollowed @${post.handle}` : `Following @${post.handle}`); }}
            className={`text-xs font-bold px-3.5 py-1.5 rounded-full shrink-0 ${following ? 'border' : 'grad-bg text-white'}`}
            style={following ? { borderColor: 'var(--border)', color: 'var(--muted)' } : undefined}>
            {following ? 'Following' : 'Follow'}
          </button>
        )}
        <div className="relative shrink-0">
          <button aria-label="Post options" onClick={() => setMenuOpen(!menuOpen)} className="p-1.5 rounded-full hover:bg-white/10"><MoreHorizontal size={20} /></button>
          {menuOpen && (
            <div className="absolute right-0 top-9 z-30 w-52 rounded-2xl border py-1.5 shadow-2xl" style={{ background: 'var(--surface3)', borderColor: 'var(--border)' }}>
              <MenuItem icon={<Bookmark size={16} />} label={saved ? 'Remove from Saved' : 'Save post'} onClick={() => { toggleIn('saved', post.id); setMenuOpen(false); showToast(saved ? 'Removed from Saved' : 'Saved to your profile'); }} />
              <MenuItem icon={<Link2 size={16} />} label="Copy link" onClick={() => { copyText(location.origin+'/post/'+post.id, 'Private workspace link copied'); setMenuOpen(false); }} />
              <MenuItem icon={<EyeOff size={16} />} label="Hide post" onClick={() => {
                update((p: Persist) => ({ ...p, hidden: [...p.hidden, post.id] })); setMenuOpen(false);
                showToast('Post hidden', 'Undo', () => update((p: Persist) => ({ ...p, hidden: p.hidden.filter((x) => x !== post.id) })));
              }} />
              {post.mine
                ? <MenuItem icon={<Trash2 size={16} />} label="Delete post" danger onClick={() => { update((p: Persist) => ({ ...p, deleted: [...p.deleted, post.id] })); setMenuOpen(false); showToast('Post deleted'); }} />
                : <MenuItem icon={<Flag size={16} />} label={persist.reported.includes(post.id) ? 'Reported ✓' : 'Report post'} danger onClick={() => {
                    if (!persist.reported.includes(post.id)) update((p: Persist) => ({ ...p, reported: [...p.reported, post.id] }));
                    setMenuOpen(false); showToast('Report note saved locally; not submitted to a platform');
                  }} />}
            </div>
          )}
        </div>
      </div>

      <div className="px-4 pb-3"><CaptionText text={post.caption} onTag={goSearch} /></div>
      {persist.reported.includes(post.id) && <p className="px-4 pb-2 text-xs font-semibold text-amber-400">⚑ You reported this post</p>}

      {post.videoSrc&&<video controls preload="metadata" className="w-full max-h-96" src={mediaSrc(post.videoSrc)} />}
      {post.image && (
        <div className="relative select-none" onDoubleClick={doubleTap}>
          <img loading="lazy" src={mediaSrc(post.image)} alt={post.caption.slice(0, 60)} className="w-full aspect-[4/3] object-cover" draggable={false} />
          {burst && <span className="absolute inset-0 flex items-center justify-center pointer-events-none"><Heart size={90} className="heart-burst text-white fill-white drop-shadow-2xl" /></span>}
          {post.video && !post.videoSrc && (
            <button aria-label="View sample video placeholder" onClick={() => onVideo(post.id)} className="absolute inset-0 flex items-center justify-center group">
              <span className="w-16 h-16 rounded-full bg-black/60 backdrop-blur flex items-center justify-center group-hover:scale-110 transition"><Play size={30} className="text-white fill-white ml-1" /></span>
              <span className="absolute bottom-3 right-3 bg-black/75 text-white text-xs font-bold px-2 py-0.5 rounded-md">{post.duration}</span>
              <span className="absolute bottom-3 left-3 bg-red-600 text-white text-[11px] font-extrabold px-2 py-0.5 rounded-md flex items-center gap-1"><Clapperboard size={12} /> VIDEO</span>
            </button>
          )}
        </div>
      )}
      {isTextCard && post.gradient !== undefined && (
        <div className="mx-4 mb-1 rounded-2xl p-6 min-h-[140px] flex items-center justify-center text-center relative select-none" style={{ background: GRADIENTS[post.gradient] }} onDoubleClick={doubleTap}>
          <p className="text-white font-extrabold text-lg leading-snug drop-shadow">{post.caption.split('.')[0]}.</p>
          {burst && <span className="absolute inset-0 flex items-center justify-center pointer-events-none"><Heart size={70} className="heart-burst text-white fill-white" /></span>}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-1 px-3 py-2.5 relative">
        <div className="relative">
          <button aria-label={liked ? 'Unlike' : 'Like'} onClick={() => doLike()}
            onMouseEnter={() => (post.platform === 'Facebook' || post.platform === 'Telegram') && setReactOpen(true)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full hover:bg-white/5 text-sm font-semibold">
            <Heart size={21} className={`${popLike ? 'pop' : ''} ${liked || reaction ? 'text-pink-500 fill-pink-500' : ''}`} />
            {reaction ? <span>{reaction}</span> : null}{fmt(likeCount(post))}
          </button>
          {reactOpen && (
            <div className="absolute -top-11 left-0 z-30 flex gap-1 rounded-full border px-2 py-1.5 shadow-2xl" style={{ background: 'var(--surface3)', borderColor: 'var(--border)' }}
              onMouseLeave={() => setReactOpen(false)}>
              {['❤️', '😂', '😮', '😢', '🔥', '👍'].map((emoji) => (
                <button key={emoji} aria-label={`React ${emoji}`} className="text-xl hover:scale-125 transition"
                  onClick={() => { update((p: Persist) => ({ ...p, reactions: { ...p.reactions, [post.id]: emoji } })); if (!liked) toggleIn('liked', post.id); setReactOpen(false); }}>{emoji}</button>
              ))}
            </div>
          )}
        </div>
        <button aria-label="Comments" onClick={() => setShowComments(!showComments)} className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full hover:bg-white/5 text-sm font-semibold">
          <MessageCircle size={21} />{fmt(comments.length)}
        </button>
        <button aria-label={reposted ? 'Undo repost' : 'Repost'} onClick={() => { toggleIn('reposted', post.id); showToast(reposted ? 'Repost removed' : post.platform === 'Twitter' ? 'Added to local reposts' : 'Added to local reposts'); }}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full hover:bg-white/5 text-sm font-semibold ${reposted ? 'text-emerald-400' : ''}`}>
          <Repeat2 size={21} />{fmt(shareCount(post))}
        </button>
        <button aria-label="Share" onClick={() => onShare(post.id)} className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full hover:bg-white/5 text-sm font-semibold">
          <Share2 size={20} />
        </button>
        <button aria-label="Forward" onClick={() => onForward(post.id)} className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full hover:bg-white/5 text-sm font-semibold">
          <Forward size={20} />
        </button>
        <button aria-label={saved ? 'Remove bookmark' : 'Bookmark'} onClick={() => { toggleIn('saved', post.id); showToast(saved ? 'Removed from Saved' : 'Saved — find it in Profile › Saved'); }}
          className="ml-auto px-2.5 py-1.5 rounded-full hover:bg-white/5">
          <Bookmark size={21} className={saved ? 'text-amber-400 fill-amber-400' : ''} />
        </button>
      </div>

      {showComments && (
        <div className="px-4 pb-4 pt-1 border-t fade-up" style={{ borderColor: 'var(--border)' }}>
          <div className="space-y-3 py-2 max-h-72 overflow-y-auto thin-scroll">
            {comments.map((comment: CommentT) => (
              <div key={comment.id} className="flex gap-2.5">
                <Avatar name={comment.author} size={32} />
                <div className="min-w-0">
                  <p className="text-sm [overflow-wrap:anywhere]"><span className="font-bold">{comment.author}</span> <span style={{ color: 'var(--muted)' }}>@{comment.handle} · {displayTime(comment.time)}</span></p>
                  <p className="text-sm [overflow-wrap:anywhere]">{comment.text}</p>
                  <CommentLike initial={comment.likes} liked={persist.commentLikes.includes(comment.id)} onToggle={()=>toggleIn('commentLikes',comment.id)}/>
                </div>
              </div>
            ))}
            {comments.length === 0 && <p className="text-sm" style={{ color: 'var(--muted)' }}>No comments yet — start the conversation.</p>}
          </div>
          <div className="flex items-center gap-2.5 mt-2">
            <Avatar name={persist.profile.name} size={34} />
            <input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submitComment()}
              maxLength={5000} placeholder={`Comment as @${persist.profile.handle}…`} aria-label="Add a comment"
              className="flex-1 rounded-full px-4 py-2 text-sm outline-none border focus:border-pink-500 min-w-0"
              style={{ background: 'var(--surface2)', borderColor: 'var(--border)' }} />
            <button aria-label="Post comment" onClick={submitComment} disabled={!draft.trim()} className="grad-bg text-white p-2.5 rounded-full shrink-0"><Send size={16} /></button>
          </div>
        </div>
      )}
      {!expandedDefault && (
        <button onClick={() => onDetail(post.id)} className="w-full text-center text-xs font-semibold py-2 border-t hover:bg-white/5" style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}>
          View full post
        </button>
      )}
    </article>
  );
}
function MenuItem({ icon, label, onClick, danger }: { icon: React.ReactNode; label: string; onClick: () => void; danger?: boolean }) {
  return <button onClick={onClick} className={`flex items-center gap-2.5 w-full px-4 py-2.5 text-sm font-semibold text-left hover:bg-white/5 ${danger ? 'text-red-400' : ''}`}>{icon}{label}</button>;
}
function CommentLike({ initial,liked,onToggle }: { initial: number;liked:boolean;onToggle:()=>void }) {
  return (
    <button onClick={onToggle} aria-label="Like comment" className={`flex items-center gap-1 text-xs font-semibold mt-0.5 ${liked ? 'text-pink-500' : ''}`} style={liked ? undefined : { color: 'var(--muted)' }}>
      <Heart size={12} className={liked ? 'fill-pink-500' : ''} />{fmt(initial + (liked ? 1 : 0))}
    </button>
  );
}

/* ---------------- EXPLORE ---------------- */
function ExploreView({ posts, cat, setCat, query, likeCount, commentsOf, onDetail, onVideo }: any) {
  const cats = ['All', 'Travel', 'Tech', 'Food', 'Sports', 'Music', 'Creator'];
  const shown = posts.filter((p: Post) => cat === 'All' || p.category === cat);
  const crops = ['object-center', 'object-top', 'object-bottom', 'object-left', 'object-right'];
  const ratios = ['aspect-[3/4]', 'aspect-square', 'aspect-[4/5]', 'aspect-[3/4]', 'aspect-square', 'aspect-[4/3]'];
  return (
    <div className="fade-up pt-4">
      <h1 className="text-2xl font-extrabold">Explore</h1>
      {query && <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>Showing results for “{query}”</p>}
      <div className="flex gap-2 overflow-x-auto no-scrollbar py-4">
        {cats.map((catName) => (
          <button key={catName} onClick={() => setCat(catName)}
            className={`px-4 py-1.5 rounded-full text-sm font-bold shrink-0 border ${cat === catName ? 'grad-bg text-white border-transparent' : 'hover:border-pink-500'}`}
            style={cat === catName ? undefined : { borderColor: 'var(--border)', color: 'var(--muted)' }}>{catName}</button>
        ))}
      </div>
      {shown.length === 0 && <p className="text-center py-16 font-semibold" style={{ color: 'var(--muted)' }}>Nothing here yet — try another category.</p>}
      <div className="masonry">
        {shown.map((post: Post, i: number) => (
          <button key={post.id} onClick={() => (post.video ? onVideo(post.id) : onDetail(post.id))}
            className="relative w-full rounded-2xl overflow-hidden group text-left block" aria-label={`Open post by ${post.author}`}>
            {post.image
              ? <img loading="lazy" src={mediaSrc(post.image)} alt={post.caption.slice(0, 50)} className={`w-full ${ratios[i % ratios.length]} object-cover ${crops[i % crops.length]} group-hover:scale-105 transition duration-300`} style={{ transform: i % 3 === 2 ? 'scale(1.25)' : undefined }} />
              : <span className={`w-full ${ratios[i % ratios.length]} flex items-center justify-center p-4 text-center`} style={{ background: GRADIENTS[post.gradient ?? i % GRADIENTS.length] }}>
                  <span className="text-white font-extrabold text-[15px] leading-snug drop-shadow">{post.caption.split('.')[0]}.</span>
                </span>}
            {post.video && <span className="absolute top-2 right-2 bg-black/60 text-white rounded-full p-1.5"><Play size={14} className="fill-white" /></span>}
            <span className="absolute top-2 left-2"><PlatformBadge platform={post.platform} /></span>
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-3 pt-8 opacity-0 group-hover:opacity-100 focus:opacity-100 transition">
              <span className="flex items-center gap-3 text-white text-sm font-bold">
                <span className="flex items-center gap-1"><Heart size={15} className="fill-white" />{fmt(likeCount(post))}</span>
                <span className="flex items-center gap-1"><MessageCircle size={15} className="fill-white" />{commentsOf(post).length}</span>
              </span>
              <span className="block text-white/85 text-xs mt-1 truncate">@{post.handle}</span>
            </span>
            <span className="absolute bottom-2 left-2.5 flex items-center gap-2.5 text-white text-xs font-bold drop-shadow lg:hidden">
              <span className="flex items-center gap-1"><Heart size={13} className="fill-white" />{fmt(likeCount(post))}</span>
              <span className="flex items-center gap-1"><MessageCircle size={13} className="fill-white" />{commentsOf(post).length}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------- MESSAGES ---------------- */
function MessagesView({ chats, chatMessages, chatUnread, activeChatId, onOpen, onBack, sendMessage, ensureChat, persist, update, showToast,people=[],demo=false }: any) {
  const [chatQuery, setChatQuery] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const typing: string|null = null;
  const [reactFor, setReactFor] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(()=>{setDraft('');},[activeChatId]);

  const active: Chat | undefined = chats.find((ch: Chat) => ch.id === activeChatId);
  const msgs: Msg[] = active ? chatMessages(active) : [];

  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }); }, [msgs.length, typing, activeChatId]);

  const send = () => {
    if (!draft.trim() || !active) return;
    const text = draft.trim(); setDraft('');
    sendMessage(active.id, text);
    showToast('Message draft saved locally — not delivered');
  };

  const filtered = chats.filter((ch: Chat) => (ch.name + ch.handle).toLowerCase().includes(chatQuery.toLowerCase()));

  return (
    <div className="fade-up pt-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">Message drafts</h1>
        <button onClick={() => setPickerOpen(true)} className="grad-bg text-white text-sm font-bold px-4 py-2 rounded-full flex items-center gap-1.5"><Edit3 size={15} /> New draft</button>
      </div>
      <div className="lg:grid lg:grid-cols-[300px_1fr] lg:gap-4 lg:mt-4">
        {/* List */}
        <section className={`${active ? 'hidden lg:block' : 'block'} mt-4 lg:mt-0`}>
          <div className="relative mb-3">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
            <input value={chatQuery} onChange={(e) => setChatQuery(e.target.value)} placeholder="Search chats…" aria-label="Search chats"
              className="w-full rounded-full py-2 pl-9 pr-4 text-sm outline-none border focus:border-pink-500" style={{ background: 'var(--surface2)', borderColor: 'var(--border)' }} />
          </div>
          <div className="space-y-1">
            {filtered.map((chat: Chat) => {
              const all = chatMessages(chat); const last = all[all.length - 1];
              const unread = chatUnread(chat);
              return (
                <button key={chat.id} onClick={() => onOpen(chat.id)}
                  className={`flex items-center gap-3 w-full text-left p-3 rounded-2xl hover:bg-white/5 ${activeChatId === chat.id ? 'bg-white/[.06]' : ''}`}>
                  <span className="relative shrink-0">
                    <Avatar name={chat.name} size={50} ring={chat.platform} />
                    {chat.online && <span className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2" style={{ borderColor: 'var(--bg)' }} />}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="flex items-center gap-2"><span className="font-bold text-[15px] truncate">{chat.name}</span><PlatformBadge platform={chat.platform} /></span>
                    <span className="block text-[13px] truncate" style={{ color: unread ? 'var(--text)' : 'var(--muted)', fontWeight: unread ? 700 : 400 }}>
                      {last ? `${last.mine ? 'You: ' : chat.group ? last.from.split(' ')[0] + ': ' : ''}${last.text}` : 'Say hello 👋'}
                    </span>
                  </span>
                  <span className="text-right shrink-0">
                    <span className="block text-[11px]" style={{ color: 'var(--muted)' }}>{last?.time || ''}</span>
                    {unread > 0 && <span className="inline-flex mt-1 min-w-[20px] h-5 px-1 rounded-full grad-bg text-white text-[11px] font-bold items-center justify-center">{unread}</span>}
                  </span>
                </button>
              );
            })}
            {filtered.length === 0 && <p className="text-sm text-center py-8" style={{ color: 'var(--muted)' }}>No chats match “{chatQuery}”.</p>}
          </div>
        </section>

        {/* Thread */}
        <section className={`${active ? 'flex' : 'hidden lg:flex'} flex-col rounded-3xl border overflow-hidden mt-4 lg:mt-0`} style={{ background: 'var(--surface)', borderColor: 'var(--border)', height: 'min(72dvh, 720px)' }}>
          {!active && <div className="flex-1 flex flex-col items-center justify-center gap-2 p-8 text-center">
            <MessageCircle size={44} style={{ color: 'var(--muted)' }} />
            <p className="font-bold">Pick a conversation</p>
            <p className="text-sm" style={{ color: 'var(--muted)' }}>Or start a new one with the button above.</p>
          </div>}
          {active && (
            <>
              <div className="flex items-center gap-3 px-4 py-3 border-b" style={{ borderColor: 'var(--border)' }}>
                <button aria-label="Back to chats" onClick={onBack} className="lg:hidden p-1 -ml-1 rounded-full hover:bg-white/10"><ChevronLeft size={22} /></button>
                <Avatar name={active.name} size={40} ring={active.platform} />
                <div className="min-w-0">
                  <p className="font-bold truncate flex items-center gap-2">{active.name} <PlatformBadge platform={active.platform} /></p>
                  <p className="text-xs truncate" style={{ color: 'var(--muted)' }}>
                    {typing === active.id ? 'typing…' : active.group ? `Group · ${active.members?.join(', ')}` : active.online ? 'Active now' : '@' + active.handle}
                  </p>
                </div>
              </div>
              <div ref={scrollRef} className="flex-1 overflow-y-auto thin-scroll px-4 py-4 space-y-3">
                {msgs.map((msg: Msg) => (
                  <div key={msg.id} className={`flex ${msg.mine ? 'justify-end' : 'justify-start'} group`}>
                    <div className="max-w-[78%] relative">
                      {active.group && !msg.mine && <p className="text-[11px] font-bold mb-0.5 ml-1" style={{ color: 'var(--muted)' }}>{msg.from}</p>}
                      <div className={`px-3.5 py-2.5 rounded-3xl text-[15px] leading-snug [overflow-wrap:anywhere] ${msg.mine ? 'grad-bg text-white rounded-br-md' : 'rounded-bl-md'}`}
                        style={msg.mine ? undefined : { background: 'var(--surface3)' }}>
                        {msg.text}
                      </div>
                      <p className={`text-[10px] mt-1 ${msg.mine ? 'text-right' : ''}`} style={{ color: 'var(--muted)' }}>{displayTime(msg.time)}</p>
                      {persist.msgReactions[msg.id] && <span className="absolute -bottom-2 right-1 bg-[#2c2c30] border rounded-full px-1 text-xs" style={{ borderColor: 'var(--border)' }}>{persist.msgReactions[msg.id]}</span>}
                      <button aria-label="React to message" onClick={() => setReactFor(reactFor === msg.id ? null : msg.id)}
                        className={`absolute top-1 ${msg.mine ? '-left-8' : '-right-8'} p-1 rounded-full hover:bg-white/10 opacity-70 lg:opacity-0 lg:group-hover:opacity-100`}>
                        <Smile size={16} />
                      </button>
                      {reactFor === msg.id && (
                        <div className={`absolute -top-9 ${msg.mine ? 'right-0' : 'left-0'} z-20 flex gap-1 rounded-full border px-2 py-1 shadow-2xl`} style={{ background: 'var(--surface3)', borderColor: 'var(--border)' }}>
                          {['❤️', '😂', '😮', '👍', '🔥'].map((emoji) => (
                            <button key={emoji} aria-label={`React ${emoji}`} className="text-lg hover:scale-125 transition"
                              onClick={() => { update((p: Persist) => ({ ...p, msgReactions: { ...p.msgReactions, [msg.id]: emoji } })); setReactFor(null); }}>{emoji}</button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {typing === active.id && (
                  <div className="flex justify-start">
                    <div className="px-4 py-3 rounded-3xl rounded-bl-md flex gap-1" style={{ background: 'var(--surface3)' }} aria-label="Typing">
                      {[0, 1, 2].map((i) => <span key={i} className="typing-dot w-2 h-2 rounded-full bg-zinc-400" style={{ animationDelay: `${i * 0.18}s` }} />)}
                    </div>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2 px-3 py-3 border-t" style={{ borderColor: 'var(--border)' }}>
                <input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()}
                  maxLength={5000} placeholder={`Draft for ${active.name}…`} aria-label="Type a message"
                  className="flex-1 rounded-full px-4 py-2.5 text-[15px] outline-none border focus:border-pink-500 min-w-0"
                  style={{ background: 'var(--surface2)', borderColor: 'var(--border)' }} />
                <button aria-label="Save message draft" onClick={send} disabled={!draft.trim()} className="grad-bg text-white p-3 rounded-full shrink-0"><Send size={17} /></button>
              </div>
            </>
          )}
        </section>
      </div>

      {pickerOpen && (
        <Overlay onClose={() => setPickerOpen(false)}>
          <div className="w-full max-w-md rounded-3xl border p-5 fade-up" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-extrabold text-lg">New message draft</h2>
              <button aria-label="Close" onClick={() => setPickerOpen(false)} className="p-1.5 rounded-full hover:bg-white/10"><X size={20} /></button>
            </div>
            {!demo&&<form className="space-y-2 py-3" onSubmit={e=>{e.preventDefault();const form=new FormData(e.currentTarget);const name=String(form.get('name')).trim();if(!name)return;const id=ensureChat({name,handle:'draft-'+uid(),platform:String(form.get('platform')),bio:'',followers:''});setPickerOpen(false);onOpen(id);}}><input name="name" aria-label="Draft recipient label" className="bg-zinc-800 w-full p-2 rounded-xl" placeholder="Recipient label (private)" maxLength={80} required/><select name="platform" className="bg-zinc-800 p-2 rounded-xl w-full">{PLATFORMS.map(p=><option key={p}>{p}</option>)}</select><button className="grad-bg rounded-full px-4 py-2">Create draft thread</button></form>}
            {people.map((person:Person) => (
              <button key={person.handle} className="flex items-center gap-3 w-full text-left py-2.5 px-2 rounded-2xl hover:bg-white/5"
                onClick={() => { const id = ensureChat(person); setPickerOpen(false); onOpen(id); showToast('Chat with ' + person.name + ' opened'); }}>
                <Avatar name={person.name} size={44} ring={person.platform} />
                <span className="min-w-0"><span className="block font-bold text-sm truncate">{person.name}</span>
                <span className="block text-xs truncate" style={{ color: 'var(--muted)' }}>@{person.handle} · {person.platform}</span></span>
              </button>
            ))}
          </div>
        </Overlay>
      )}
    </div>
  );
}

/* ---------------- PROFILE ---------------- */
function ProfileView(props: any) {
  const { persist, allPosts, profileTab, setProfileTab, onEdit, onList, copyText, update, showToast, settingsOpen, setSettingsOpen, onReset, linking,onSignOut,onSample,demo } = props;
  const [securityOpen, setSecurityOpen] = useState(false);
  const myPosts = allPosts.filter((p: Post) => p.mine || persist.reposted.includes(p.id));
  const savedPosts = allPosts.filter((p: Post) => persist.saved.includes(p.id));
  const likedPosts = allPosts.filter((p: Post) => persist.liked.includes(p.id));
  const shown = profileTab === 'posts' ? myPosts : profileTab === 'saved' ? savedPosts : likedPosts;
  return (
    <>

    <div className="fade-up">
      <h1 className="sr-only">Profile</h1>
      <div className="relative -mx-3 sm:-mx-4">
        <img src={IMAGES[persist.profile.cover] || studioImg} alt="Profile cover" className="w-full h-44 sm:h-52 object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
        <div className="absolute top-3 right-3">
          <button aria-label="Profile settings" onClick={() => setSettingsOpen(!settingsOpen)} className="bg-black/55 backdrop-blur text-white p-2.5 rounded-full hover:bg-black/75"><Settings size={19} /></button>
          {settingsOpen && (
            <div className="absolute right-0 top-12 w-56 rounded-2xl border py-1.5 shadow-2xl z-30" style={{ background: 'var(--surface3)', borderColor: 'var(--border)' }}>
              <MenuItem icon={<Edit3 size={16} />} label="Edit profile" onClick={() => { setSettingsOpen(false); onEdit(); }} />
              <MenuItem icon={<ShieldCheck size={16} />} label="Security · two-factor" onClick={() => { setSettingsOpen(false); setSecurityOpen(true); }} />
              <MenuItem icon={<RotateCcw size={16} />} label="Reset workspace" onClick={onReset} />
              <MenuItem icon={<LogOut size={16} />} label="Sign out" onClick={onSignOut} />
            </div>
          )}
        </div>
      </div>
      <div className="px-1">
        <div className="-mt-12 relative z-10 flex items-end justify-between">
          <span className="rounded-full p-[3px] grad-bg"><span className="block rounded-full border-4" style={{ borderColor: 'var(--bg)' }}><Avatar name={persist.profile.name} size={84} /></span></span>
          <div className="flex gap-2 pb-1">
            <button onClick={onEdit} className="text-sm font-bold px-4 py-2 rounded-full border hover:border-pink-500" style={{ borderColor: 'var(--border)' }}>Edit Profile</button>
            <button onClick={() => copyText(location.origin+'/?view=profile', 'Private workspace profile link copied')} className="grad-bg text-white text-sm font-bold px-4 py-2 rounded-full flex items-center gap-1.5"><Share2 size={15} /> Share</button>
          </div>
        </div>
        <h2 className="text-[22px] font-extrabold mt-2 [overflow-wrap:anywhere]">{persist.profile.name}</h2>
        <p className="text-sm" style={{ color: 'var(--muted)' }}>@{persist.profile.handle}</p>
        <p className="text-[15px] mt-1.5 [overflow-wrap:anywhere]">{persist.profile.bio}</p>
        <div className="flex gap-2 mt-3">
          {PLATFORMS.map((p) => <span key={p} title={p} className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-extrabold text-white" style={{ background: PLATFORM_STYLE[p].grad }}>{PLATFORM_STYLE[p].short}</span>)}
        </div>
        <div className="grid grid-cols-3 gap-2 mt-5 text-center">
          <div className="rounded-2xl border py-3" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
            <p className="font-extrabold text-lg">{myPosts.length}</p><p className="text-xs" style={{ color: 'var(--muted)' }}>Posts</p>
          </div>
          <button onClick={() => onList('followers')} className="rounded-2xl border py-3 hover:border-pink-500" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
            <p className="font-extrabold text-lg">—</p><p className="text-xs" style={{ color: 'var(--muted)' }}>Followers</p>
          </button>
          <button onClick={() => onList('following')} className="rounded-2xl border py-3 hover:border-pink-500" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
            <p className="font-extrabold text-lg">{persist.follows.length}</p><p className="text-xs" style={{ color: 'var(--muted)' }}>Following</p>
          </button>
        </div>

        <section className="rounded-3xl border p-4 sm:p-5 mt-5" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }} aria-label="Connected accounts">
          <ConnectionsPanel {...linking} />
        </section>

        <div className="flex mt-5 border-b" style={{ borderColor: 'var(--border)' }} role="tablist" aria-label="Profile posts">
          {([['posts', 'Your Posts'], ['saved', 'Saved'], ['liked', 'Liked']] as const).map(([id, label]) => (
            <button key={id} role="tab" aria-selected={profileTab === id} onClick={() => setProfileTab(id)}
              className="flex-1 py-3 text-sm font-bold relative" style={{ color: profileTab === id ? 'var(--text)' : 'var(--muted)' }}>
              {label}{profileTab === id && <span className="absolute bottom-0 inset-x-6 h-[3px] rounded-full grad-bg" />}
            </button>
          ))}
        </div>
        <div className="space-y-4 pt-4">
          {shown.map((post: Post) => <PostCard key={post.id} post={post} {...props} />)}
          {shown.length === 0 && (
            <p className="text-center py-12 text-sm font-semibold" style={{ color: 'var(--muted)' }}>
              {profileTab === 'posts' ? 'No posts yet — tap + to create your first one.' : profileTab === 'saved' ? 'Nothing saved yet. Bookmark a post and it lands here.' : 'Posts you like will show up here.'}
            </p>
          )}
        </div>
        <button onClick={onReset} className="mt-8 mb-2 mx-auto flex items-center gap-2 text-xs font-semibold hover:text-red-400" style={{ color: 'var(--muted)' }}>
          <RotateCcw size={13} /> Reset workspace
        </button>
        {!demo&&<div className="mt-4 space-y-2 text-sm"><a className="block text-pink-300" href="/api/export">Export account data</a><button className="block text-pink-300" onClick={onSample}>Open sample preview</button><button className="block text-red-300" onClick={async()=>{const confirm=window.prompt('Type DELETE MY ACCOUNT to delete workspace, media and credentials.');if(confirm!=='DELETE MY ACCOUNT')return;try{await api('/account','DELETE',{confirm});window.location.assign('/')}catch(e){showToast(String(e));}}}>Delete account</button></div>}
      </div>
    </div>
      {securityOpen && <SecurityModal onClose={() => setSecurityOpen(false)} />}
    </>
  );
}

/* ---------------- OVERLAYS ---------------- */
function Overlay({ children, onClose, bottom }: { children: React.ReactNode; onClose: () => void; bottom?: boolean }) {
  const ref=useRef<HTMLDivElement>(null);
  useEffect(()=>{const prior=document.activeElement as HTMLElement;const root=ref.current;root?.focus();const trap=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.stopPropagation();onClose();}if(e.key!=='Tab'||!root)return;const nodes=Array.from(root.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),a[href]'));if(!nodes.length){e.preventDefault();return;}const first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&(document.activeElement===first||document.activeElement===root)){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}};root?.addEventListener('keydown',trap);return()=>{root?.removeEventListener('keydown',trap);prior?.focus()};},[]);
  return (
    <div className="fixed inset-0 z-[70] overflow-y-auto pt-[max(1rem,var(--safe-area-inset-top))] pb-4 px-3" style={{ background: 'rgba(0,0,0,.78)', backdropFilter: 'blur(6px)' }}
      onClick={onClose} ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label="SocialHub dialog">
      <div className={`min-h-full flex ${bottom ? 'items-end sm:items-center' : 'items-center'} justify-center`}>
        <div onClick={(e) => e.stopPropagation()} className="w-full flex justify-center">{children}</div>
      </div>
    </div>
  );
}

function NotificationsDrawer({ notifs, read, onClose, onMarkAll, onOpen }: any) {
  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="Notifications">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <aside className="absolute right-0 top-0 h-full w-[min(400px,92vw)] border-l overflow-y-auto thin-scroll fade-up pt-[max(0px,var(--safe-area-inset-top))]"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between px-5 py-4 border-b sticky top-0" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
          <h2 className="font-extrabold text-lg">Notifications</h2>
          <div className="flex items-center gap-1">
            <button onClick={onMarkAll} className="text-xs font-bold text-pink-400 px-2 py-1.5 rounded-full hover:bg-white/5">Mark all read</button>
            <button aria-label="Close notifications" onClick={onClose} className="p-1.5 rounded-full hover:bg-white/10"><X size={20} /></button>
          </div>
        </div>
        {notifs.map((n: Notif) => {
          const isRead = read.includes(n.id);
          return (
            <button key={n.id} onClick={() => onOpen(n)} className="flex gap-3 w-full text-left px-5 py-4 hover:bg-white/5 border-b" style={{ borderColor: 'var(--border)', opacity: isRead ? 0.65 : 1 }}>
              <span className="text-xl shrink-0">{n.icon}</span>
              <span className="flex-1 min-w-0">
                <span className="block text-sm leading-snug [overflow-wrap:anywhere]">{n.text}</span>
                <span className="block text-xs mt-1" style={{ color: 'var(--muted)' }}>{n.time} ago</span>
              </span>
              {!isRead && <span className="w-2.5 h-2.5 rounded-full grad-bg shrink-0 mt-1.5" />}
            </button>
          );
        })}
      </aside>
    </div>
  );
}

const HASHTAG_SUGGESTIONS = ['#AIRevolution', '#Travel', '#Tech', '#Kerala', '#Photography', '#CreatorLife', '#Foodie', '#Music'];
const CHAR_GUIDE: Record<Platform, number> = { Instagram: 2200, YouTube: 5000, Facebook: 2000, Twitter: 280, Telegram: 4096, TikTok:5000, LinkedIn:5000, Pinterest:5000, Threads:5000, Reddit:5000, WhatsApp:5000, Discord:5000 };

function Composer({ profile, hasGmail, connections, onConnectPlatform, onClose, onPublishPost, onPublishStory,demo=false }: any) {
  const platformAvailable = (_p: Platform) => true;
  const [mode, setMode] = useState<'post' | 'story'>('post');
  const [platform, setPlatform] = useState<Platform>(() => PLATFORMS.find((p) => platformAvailable(p)) || 'Instagram');
  const [caption, setCaption] = useState('');
  const [media, setMedia] = useState<string>('none');
  const [videoSrc,setVideoSrc]=useState<string|undefined>(); const [uploading,setUploading]=useState(false);const [uploadError,setUploadError]=useState('');
  const [gradient, setGradient] = useState<number | null>(null);
  const accent = PLATFORM_STYLE[platform];
  const over = caption.length > CHAR_GUIDE[platform];

  const publish = () => {
    if (mode === 'story') {
      onPublishStory({ id: 'story-' + uid(), name: profile.name, handle: profile.handle, platform, image: media !== 'none' && gradient === null ? media : undefined, gradient: gradient ?? (media === 'none' ? 0 : undefined), caption: caption.trim() || 'My story ✨', mine: true,createdAt:Date.now() } as Story);
    } else {
      onPublishPost({ id: 'post-' + uid(), author:profile.name,handle:profile.handle,platform,time:nowTime(),caption:caption.trim(),
        image:media!=='none'&&gradient===null&&!videoSrc?media:undefined,videoSrc,video:!!videoSrc,gradient:gradient??undefined,
        category:'Creator',likes:0,shares:0,views:'0',comments:[],mine:true } as Post);
    }
  };

  return (
    <Overlay onClose={onClose} bottom>
      <div className="w-full max-w-lg rounded-3xl border overflow-hidden fade-up max-h-none" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: 'var(--border)' }}>
          <h2 className="font-extrabold text-lg">{mode === 'post' ? 'Create post' : 'Create story'}</h2>
          <button aria-label="Close composer" onClick={onClose} className="p-1.5 rounded-full hover:bg-white/10"><X size={20} /></button>
        </div>
        <div className="px-5 py-4 space-y-4 max-h-[72dvh] overflow-y-auto thin-scroll">
          <p className="text-xs text-zinc-400">Private draft only. Publishing requires a separate supported provider action.</p><div className="grid grid-cols-2 gap-2 p-1 rounded-full" style={{ background: 'var(--surface2)' }}>
            {(['post', 'story'] as const).map((md) => (
              <button key={md} onClick={() => {setMode(md);if(md==='story')setVideoSrc(undefined);}} className={`py-2 rounded-full text-sm font-bold capitalize ${mode === md ? 'grad-bg text-white' : ''}`} style={mode === md ? undefined : { color: 'var(--muted)' }}>{md}</button>
            ))}
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--muted)' }}>Platform</p>
            <div className="flex flex-wrap gap-2">
              {PLATFORMS.map((p) => {
                const available = platformAvailable(p);
                return (
                  <span key={p} className="flex flex-col items-center gap-0.5">
                    <button disabled={!available} onClick={() => setPlatform(p)} aria-label={available ? `Draft for ${p}` : `${p} not connected`}
                      className="flex items-center gap-1.5 text-[13px] font-bold px-3 py-2 rounded-full border text-white"
                      style={{ background: platform === p && available ? PLATFORM_STYLE[p].grad : 'var(--surface2)', borderColor: platform === p && available ? 'transparent' : 'var(--border)', color: platform === p && available ? '#fff' : 'var(--muted)' }}>
                      {!available && <Lock size={12} />}{p === 'Twitter' ? 'Twitter/X' : p}
                    </button>
                    {!available && (
                      <button onClick={() => onConnectPlatform(p)} className="text-[11px] font-extrabold text-pink-400 hover:underline">Connect</button>
                    )}
                  </span>
                );
              })}
            </div>
            {hasGmail && connections?.[platform]?.handle && (
              <p className="text-xs mt-2" style={{ color: 'var(--muted)' }}>Target identity <span className="font-bold" style={{ color: 'var(--text)' }}>{connections[platform].handle}</span> on {platform === 'Twitter' ? 'Twitter/X' : platform}</p>
            )}
          </div>
          <div className="flex gap-3">
            <Avatar name={profile.name} size={42} ring={platform} />
            <div className="flex-1 min-w-0">
              <p className="font-bold text-sm">{profile.name} <span className="font-medium" style={{ color: 'var(--muted)' }}>@{profile.handle}</span></p>
              <textarea value={caption} onChange={(e) => setCaption(e.target.value)} rows={3} autoFocus
                placeholder={mode === 'story' ? 'Add a caption for your story…' : `Draft content for ${platform === 'Twitter' ? 'X' : platform}…`}
                aria-label="Caption" className="w-full bg-transparent outline-none resize-none text-[15px] mt-1 placeholder:text-zinc-500" />
              <p className={`text-xs text-right font-semibold ${over ? 'text-red-400' : ''}`} style={over ? undefined : { color: 'var(--muted)' }}>
                {caption.length} / {CHAR_GUIDE[platform]} · local draft guide{platform === 'Twitter' ? ' · short & punchy wins on X' : ''}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {HASHTAG_SUGGESTIONS.map((tag) => (
              <button key={tag} onClick={() => setCaption((cap) => (cap.includes(tag) ? cap : (cap + ' ' + tag).trim()))}
                className="text-xs font-bold px-2.5 py-1 rounded-full border text-sky-400 hover:border-sky-400" style={{ borderColor: 'var(--border)' }}>{tag}</button>
            ))}
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider mb-2 flex items-center gap-1.5" style={{ color: 'var(--muted)' }}><ImageIcon size={13} /> Media</p>
            {!demo&&<label className="block text-sm text-pink-300 mb-2">Upload private media (max 8 MiB)<input type="file" aria-label="Upload media" accept={mode==='story'?'image/png,image/jpeg,image/webp':'image/png,image/jpeg,image/webp,video/mp4,video/webm'} disabled={uploading} className="block w-full text-xs mt-2" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;setUploading(true);setUploadError('');try{const r=await uploadMedia(file);setGradient(null);if(r.mime.startsWith('video/')){setVideoSrc(r.id);setMedia('none')}else{setVideoSrc(undefined);setMedia(r.id)}}catch(err){setUploadError(String(err))}finally{setUploading(false)}}}/></label>}
            {uploadError&&<p role="alert" className="text-xs text-red-300">{uploadError}</p>}
            {videoSrc&&<video src={mediaSrc(videoSrc)} controls preload="metadata" className="w-full max-h-44"/>}
            <div className="grid grid-cols-5 gap-2">
              {IMAGE_LIST.map((img) => (
                <button key={img.id} aria-label={`Use ${img.label} image`} onClick={() => { setMedia(img.id); setGradient(null);setVideoSrc(undefined); }}
                  className={`rounded-xl overflow-hidden aspect-square border-[3px] ${media === img.id && gradient === null ? 'border-pink-500' : 'border-transparent'}`}>
                  <img src={img.src} alt={img.label} className="w-full h-full object-cover" />
                </button>
              ))}
              <button aria-label="No media, text only" onClick={() => { setMedia('none'); setGradient(null);setVideoSrc(undefined); }}
                className={`rounded-xl aspect-square border-[3px] flex flex-col items-center justify-center gap-1 text-[10px] font-bold ${media === 'none' && gradient === null ? 'border-pink-500' : 'border-transparent'}`}
                style={{ background: 'var(--surface3)', color: 'var(--muted)' }}><Type size={18} />Text only</button>
            </div>
            <div className="flex gap-2 mt-2.5">
              {GRADIENTS.map((g, i) => (
                <button key={i} aria-label={`Gradient background ${i + 1}`} onClick={() => {setGradient(i);setVideoSrc(undefined);}}
                  className={`w-9 h-9 rounded-full border-[3px] ${gradient === i ? 'border-white' : 'border-transparent'}`} style={{ background: g }} />
              ))}
              <span className="text-xs self-center" style={{ color: 'var(--muted)' }}>or a gradient card</span>
            </div>
          </div>
          {/* Live preview */}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--muted)' }}>Preview · {platform}</p>
            <div className="rounded-2xl border overflow-hidden" style={{ borderColor: accent.color, background: 'var(--surface2)' }}>
              <div className="flex items-center gap-2.5 px-3.5 py-2.5">
                <Avatar name={profile.name} size={34} ring={platform} />
                <span className="font-bold text-sm truncate">{profile.name}</span><PlatformBadge platform={platform} />
              </div>
              {gradient !== null
                ? <div className="mx-3.5 mb-3 rounded-xl p-5 min-h-[110px] flex items-center justify-center text-center" style={{ background: GRADIENTS[gradient] }}>
                    <p className="text-white font-extrabold drop-shadow [overflow-wrap:anywhere]">{caption || 'Your words, big and bold ✨'}</p></div>
                : media !== 'none'
                  ? <img src={mediaSrc(media)} alt="Post preview" className="w-full aspect-[16/10] object-cover" />
                  : null}
              {gradient === null && <p className="px-3.5 py-3 text-sm [overflow-wrap:anywhere]">{caption || <span style={{ color: 'var(--muted)' }}>Your caption will appear here…</span>}</p>}
            </div>
          </div>
        </div>
        <div className="px-5 py-4 border-t flex gap-3" style={{ borderColor: 'var(--border)' }}>
          <button onClick={onClose} className="flex-1 py-3 rounded-full border font-bold text-sm hover:border-pink-500" style={{ borderColor: 'var(--border)' }}>Cancel</button>
          <button onClick={publish} disabled={uploading||(!caption.trim() && media === 'none' && gradient === null&&!videoSrc)||over}
            className="flex-[2] py-3 rounded-full font-extrabold text-sm text-white" style={{ background: accent.grad }}>
            Save {mode === 'post' ? 'post' : 'story'} draft
          </button>
        </div>
      </div>
    </Overlay>
  );
}

function StoryCreator({ profile, onClose, onPublish }: any) {
  const [media, setMedia] = useState('kerala');
  const [gradient, setGradient] = useState<number | null>(null);
  const [caption, setCaption] = useState('');
  return (
    <Overlay onClose={onClose} bottom>
      <div className="w-full max-w-sm rounded-3xl border overflow-hidden fade-up" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between px-5 py-4">
          <h2 className="font-extrabold text-lg">Add to your story</h2>
          <button aria-label="Close" onClick={onClose} className="p-1.5 rounded-full hover:bg-white/10"><X size={20} /></button>
        </div>
        <div className="px-5 pb-5 space-y-4">
          <div className="relative rounded-3xl overflow-hidden aspect-[3/4] max-h-[46dvh] w-full mx-auto">
            {gradient !== null
              ? <div className="absolute inset-0" style={{ background: GRADIENTS[gradient] }} />
              : <img src={mediaSrc(media)} alt="Story preview" className="absolute inset-0 w-full h-full object-cover" />}
            <div className="absolute top-3 left-3 flex items-center gap-2">
              <Avatar name={profile.name} size={32} />
              <span className="text-white text-sm font-bold drop-shadow">@{profile.handle}</span>
            </div>
            {caption && <p className="absolute bottom-5 inset-x-4 text-center text-white font-extrabold text-lg drop-shadow-lg [overflow-wrap:anywhere]">{caption}</p>}
          </div>
          <input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Add text to your story…" maxLength={5000} aria-label="Story caption"
            className="w-full rounded-full px-4 py-2.5 text-sm outline-none border focus:border-pink-500" style={{ background: 'var(--surface2)', borderColor: 'var(--border)' }} />
          <div className="grid grid-cols-4 gap-2">
            {IMAGE_LIST.map((img) => (
              <button key={img.id} aria-label={`Use ${img.label}`} onClick={() => { setMedia(img.id); setGradient(null); }}
                className={`rounded-xl overflow-hidden aspect-square border-[3px] ${media === img.id && gradient === null ? 'border-pink-500' : 'border-transparent'}`}>
                <img src={img.src} alt={img.label} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            {GRADIENTS.map((g, i) => (
              <button key={i} aria-label={`Gradient ${i + 1}`} onClick={() => setGradient(i)}
                className={`w-9 h-9 rounded-full border-[3px] ${gradient === i ? 'border-white' : 'border-transparent'}`} style={{ background: g }} />
            ))}
          </div>
          <button onClick={() => onPublish({ id: 'story-' + uid(), name: profile.name, handle: profile.handle, platform: 'Instagram', image: gradient === null ? media : undefined, gradient: gradient ?? undefined, caption: caption.trim() || 'My story ✨', mine: true,createdAt:Date.now() } as Story)}
            className="w-full grad-bg text-white font-extrabold py-3 rounded-full">Save story draft</button>
        </div>
      </div>
    </Overlay>
  );
}

function StoryViewer({ stories, idx, setIdx, onClose, liked, onLike, onReply }: any) {
  const story: Story = stories[idx];
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reply, setReply] = useState('');
  const next = () => { if (idx < stories.length - 1) { setIdx(idx + 1); setProgress(0); } else onClose(); };
  const prev = () => { if (idx > 0) { setIdx(idx - 1); setProgress(0); } };

  useEffect(() => { setProgress(0); }, [idx]);
  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setProgress(p=>Math.min(100,p+2)),90);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, paused]);

  useEffect(()=>{if(progress>=100&&!paused)next()},[progress,paused]);
  return (
    <div className="fixed inset-0 z-[80] bg-black/95 flex items-center justify-center pt-[max(1rem,var(--safe-area-inset-top))] pb-4 px-3" role="dialog" aria-modal="true" aria-label="Story viewer">
      <button aria-label="Previous story" onClick={prev} className="hidden sm:flex p-2 rounded-full bg-white/10 text-white hover:bg-white/20 mr-3 shrink-0"><ChevronLeft size={24} /></button>
      <div className="relative w-full max-w-[420px] rounded-3xl overflow-hidden select-none" style={{ height: 'min(82dvh, 760px)' }}
        onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
        onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)}>
        {story.image
          ? <img src={mediaSrc(story.image)} alt={story.caption || story.name} className="absolute inset-0 w-full h-full object-cover" draggable={false} />
          : <div className="absolute inset-0" style={{ background: GRADIENTS[story.gradient ?? 0] }} />}
        <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/65" />
        <div className="absolute top-3 inset-x-3 flex gap-1.5">
          {stories.map((s: Story, i: number) => (
            <span key={s.id} className="flex-1 h-[3px] rounded-full bg-white/35 overflow-hidden">
              <span className="block h-full bg-white rounded-full" style={{ width: i < idx ? '100%' : i === idx ? `${progress}%` : '0%' }} />
            </span>
          ))}
        </div>
        <div className="absolute top-7 left-3.5 right-3.5 flex items-center gap-2.5">
          <Avatar name={story.name} size={38} ring={story.platform} />
          <div className="flex-1 min-w-0">
            <p className="text-white font-bold text-sm truncate flex items-center gap-2">{story.mine ? 'Your story' : story.name} <PlatformBadge platform={story.platform} /></p>
            <p className="text-white/75 text-xs">@{story.handle}</p>
          </div>
          <button aria-label="Close story" onClick={onClose} className="text-white p-1.5 rounded-full bg-black/35 hover:bg-black/55"><X size={20} /></button>
        </div>
        <button aria-label="Previous" onClick={prev} className="absolute left-0 top-24 bottom-28 w-1/3" />
        <button aria-label="Next" onClick={next} className="absolute right-0 top-24 bottom-28 w-1/3" />
        {story.caption && <p className="absolute bottom-24 inset-x-5 text-center text-white font-extrabold text-[22px] leading-snug drop-shadow-lg pointer-events-none [overflow-wrap:anywhere]">{story.caption}</p>}
        <div className="absolute bottom-4 inset-x-3.5 flex items-center gap-2.5">
          <input value={reply} onChange={(e) => setReply(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && reply.trim()) { onReply(story, reply.trim()); setReply(''); } }}
            onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
            placeholder={`Reply to ${story.mine ? 'yourself' : story.name.split(' ')[0]}…`} aria-label="Reply to story"
            className="flex-1 min-w-0 rounded-full px-4 py-2.5 text-sm bg-black/40 border border-white/50 text-white placeholder:text-white/70 outline-none backdrop-blur" />
          <button aria-label="Like story" onClick={() => onLike(story.id)} className="shrink-0 p-1">
            <Heart size={30} className={liked.includes(story.id) ? 'text-pink-500 fill-pink-500 pop' : 'text-white'} />
          </button>
          <button aria-label="Save reply draft" disabled={!reply.trim()} onClick={() => { onReply(story, reply.trim()); setReply(''); }} className="shrink-0 text-white p-1 disabled:opacity-40">
            <Send size={26} />
          </button>
        </div>
      </div>
      <button aria-label="Next story" onClick={next} className="hidden sm:flex p-2 rounded-full bg-white/10 text-white hover:bg-white/20 ml-3 shrink-0"><ChevronRight size={24} /></button>
    </div>
  );
}

function PostDetailModal({ post, onClose, postProps }: any) {
  return (
    <Overlay onClose={onClose}>
      <div className="w-full max-w-[600px] fade-up">
        <div className="flex justify-end mb-2">
          <button aria-label="Close post" onClick={onClose} className="bg-white/10 text-white p-2 rounded-full hover:bg-white/20"><X size={20} /></button>
        </div>
        <PostCard post={post} {...postProps} expandedDefault />
      </div>
    </Overlay>
  );
}

function VideoModal({ post, onClose, liked, likeCount, onLike, comments, onComment, profile }: any) {
  const [draft,setDraft]=useState('');
  return (
    <Overlay onClose={onClose}>
      <div className="w-full max-w-[680px] rounded-3xl border overflow-hidden fade-up" style={{ background: '#000', borderColor: 'var(--border)' }}>
        <div className="relative">
          {post.videoSrc?<video className="w-full aspect-video" controls preload="metadata" src={mediaSrc(post.videoSrc)}/>:<div><img src={mediaSrc(post.image)} alt="Sample thumbnail" className="w-full aspect-video object-cover"/><p className="p-3 text-sm text-amber-300">Sample thumbnail only — no video source available.</p></div>}
          <button aria-label="Close video" onClick={onClose} className="absolute top-3 right-3 bg-black/60 text-white p-2 rounded-full"><X size={19}/></button>
        </div>
        <div className="p-4" style={{ background: 'var(--surface)' }}>
          <p className="font-bold flex items-center gap-2 flex-wrap">{post.author} {post.verified && <BadgeCheck size={16} className="text-sky-400" />} <span className="font-medium text-sm" style={{ color: 'var(--muted)' }}>@{post.handle}</span></p>
          <p className="text-sm mt-1.5 [overflow-wrap:anywhere]">{post.caption}</p>
          <button onClick={onLike} aria-label="Like video" className="flex items-center gap-1.5 mt-3 px-3.5 py-1.5 rounded-full border text-sm font-bold hover:border-pink-500" style={{ borderColor: 'var(--border)' }}>
            <Heart size={18} className={liked ? 'text-pink-500 fill-pink-500' : ''} />{fmt(likeCount)}
          </button>
          <div className="space-y-3 mt-4 max-h-44 overflow-y-auto thin-scroll">
            {comments.map((comment: CommentT) => (
              <div key={comment.id} className="flex gap-2.5">
                <Avatar name={comment.author} size={30} />
                <p className="text-sm min-w-0 [overflow-wrap:anywhere]"><span className="font-bold">{comment.author}</span> <span style={{ color: 'var(--muted)' }}>· {displayTime(comment.time)}</span><br />{comment.text}</p>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2.5 mt-3">
            <Avatar name={profile.name} size={32} />
            <input value={draft} onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && draft.trim()) { onComment(draft.trim()); setDraft(''); } }}
              placeholder="Add a comment…" aria-label="Comment on video"
              className="flex-1 min-w-0 rounded-full px-4 py-2 text-sm outline-none border focus:border-pink-500" style={{ background: 'var(--surface2)', borderColor: 'var(--border)' }} />
            <button aria-label="Post comment" disabled={!draft.trim()} onClick={() => { onComment(draft.trim()); setDraft(''); }} className="grad-bg text-white p-2.5 rounded-full shrink-0"><Send size={15} /></button>
          </div>
        </div>
      </div>
    </Overlay>
  );
}

function ShareSheet({ post, forwardOnly, chats, onClose, onCopy, onSend, onRepost }: any) {
  if (!post) return null;
  return (
    <Overlay onClose={onClose} bottom>
      <div className="w-full max-w-md rounded-3xl border p-5 fade-up" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between">
          <h2 className="font-extrabold text-lg">{forwardOnly ? 'Forward post' : 'Share post'}</h2>
          <button aria-label="Close" onClick={onClose} className="p-1.5 rounded-full hover:bg-white/10"><X size={20} /></button>
        </div>
        <p className="text-sm mt-1 line-clamp-2" style={{ color: 'var(--muted)' }}>@{post.handle}: {post.caption}</p>
        {!forwardOnly && (
          <div className="grid grid-cols-2 gap-2.5 mt-4">
            <button onClick={onCopy} className="flex items-center justify-center gap-2 py-3 rounded-2xl border font-bold text-sm hover:border-pink-500" style={{ borderColor: 'var(--border)' }}><Link2 size={17} /> Copy link</button>
            <button onClick={onRepost} className="flex items-center justify-center gap-2 py-3 rounded-2xl border font-bold text-sm hover:border-emerald-500" style={{ borderColor: 'var(--border)' }}><Repeat2 size={17} /> Repost</button>
          </div>
        )}
        <p className="text-xs font-bold uppercase tracking-wider mt-5 mb-1" style={{ color: 'var(--muted)' }}>Save to a draft thread</p>
        <div className="max-h-64 overflow-y-auto thin-scroll">
          {chats.map((chat: Chat) => (
            <button key={chat.id} onClick={() => onSend(chat)} className="flex items-center gap-3 w-full text-left py-2.5 px-2 rounded-2xl hover:bg-white/5">
              <Avatar name={chat.name} size={42} ring={chat.platform} />
              <span className="flex-1 min-w-0"><span className="block font-bold text-sm truncate">{chat.name}</span>
              <span className="block text-xs" style={{ color: 'var(--muted)' }}>{chat.group ? 'Group chat' : '@' + chat.handle}</span></span>
              <Send size={17} style={{ color: 'var(--muted)' }} />
            </button>
          ))}
        </div>
      </div>
    </Overlay>
  );
}

function EditProfile({ profile, onClose, onSave }: any) {
  const [name, setName] = useState(profile.name);
  const [handle, setHandle] = useState(profile.handle);
  const [bio, setBio] = useState(profile.bio);
  const [cover, setCover] = useState(profile.cover);
  const field = "w-full rounded-2xl px-4 py-2.5 text-[15px] outline-none border focus:border-pink-500";
  const fieldStyle = { background: 'var(--surface2)', borderColor: 'var(--border)' };
  return (
    <Overlay onClose={onClose} bottom>
      <div className="w-full max-w-md rounded-3xl border overflow-hidden fade-up" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: 'var(--border)' }}>
          <h2 className="font-extrabold text-lg">Edit profile</h2>
          <button aria-label="Close" onClick={onClose} className="p-1.5 rounded-full hover:bg-white/10"><X size={20} /></button>
        </div>
        <div className="px-5 py-4 space-y-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--muted)' }}>Cover photo</p>
            <div className="grid grid-cols-4 gap-2">
              {IMAGE_LIST.map((img) => (
                <button key={img.id} aria-label={`Cover: ${img.label}`} onClick={() => setCover(img.id)}
                  className={`rounded-xl overflow-hidden aspect-[4/3] border-[3px] ${cover === img.id ? 'border-pink-500' : 'border-transparent'}`}>
                  <img src={img.src} alt={img.label} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
            <img src={IMAGES[cover]} alt="Cover preview" className="w-full h-24 object-cover rounded-2xl mt-2.5" />
          </div>
          <label className="block"><span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>Name</span>
            <input maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className={field + ' mt-1.5'} style={fieldStyle} /></label>
          <label className="block"><span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>Handle</span>
            <span className="relative block mt-1.5"><AtSign size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
            <input maxLength={120} value={handle} onChange={(e) => setHandle(e.target.value.replace(/[^a-zA-Z0-9_.]/g, ''))} className={field + ' pl-10'} style={fieldStyle} /></span></label>
          <label className="block"><span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>Bio</span>
            <textarea maxLength={500} value={bio} onChange={(e) => setBio(e.target.value)} rows={3} className={field + ' mt-1.5 resize-none'} style={fieldStyle} /></label>
          <div className="flex items-center gap-3 rounded-2xl border p-3" style={{ borderColor: 'var(--border)', background: 'var(--surface2)' }}>
            <Avatar name={name || 'You'} size={42} />
            <div className="min-w-0"><p className="font-bold text-sm truncate">{name || 'You'}</p>
            <p className="text-xs truncate" style={{ color: 'var(--muted)' }}>@{handle || 'you'} · {bio}</p></div>
          </div>
        </div>
        <div className="px-5 py-4 border-t flex gap-3" style={{ borderColor: 'var(--border)' }}>
          <button onClick={onClose} className="flex-1 py-3 rounded-full border font-bold text-sm hover:border-pink-500" style={{ borderColor: 'var(--border)' }}>Cancel</button>
          <button disabled={!name.trim() || !handle.trim()} onClick={() => onSave({ name: name.trim(), handle: handle.trim(), bio: bio.trim(), cover })}
            className="flex-[2] py-3 rounded-full grad-bg text-white font-extrabold text-sm">Save changes</button>
        </div>
      </div>
    </Overlay>
  );
}

function PeopleListModal({ kind, follows, onToggle, onClose,people:PEOPLE=[] }: any) {
  const people = kind === 'following' ? PEOPLE.filter((p) => follows.includes(p.handle)) : PEOPLE;
  return (
    <Overlay onClose={onClose} bottom>
      <div className="w-full max-w-md rounded-3xl border p-5 fade-up" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between mb-1">
          <h2 className="font-extrabold text-lg capitalize">{kind}</h2>
          <button aria-label="Close" onClick={onClose} className="p-1.5 rounded-full hover:bg-white/10"><X size={20} /></button>
        </div>
        <p className="text-xs mb-2" style={{ color: 'var(--muted)' }}>{kind === 'followers' ? 'No verified follower data available' : `${people.length} shown`}</p>
        <div className="max-h-[60dvh] overflow-y-auto thin-scroll">
          {people.map((person) => (
            <PersonRow key={person.handle} person={person} following={follows.includes(person.handle)} onToggle={() => onToggle(person.handle)} />
          ))}
          {people.length === 0 && <p className="text-sm text-center py-8" style={{ color: 'var(--muted)' }}>Not following anyone here yet.</p>}
        </div>
      </div>
    </Overlay>
  );
}

