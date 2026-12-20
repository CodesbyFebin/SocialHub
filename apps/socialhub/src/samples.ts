import type {Post,Story,Person,Platform,Chat,CommentT,Msg,Notif} from '../shared/schema.ts';
const c = (id: string, author: string, handle: string, text: string, time: string, likes: number): CommentT => ({ id, author, handle, text, time, likes });

export const SEED_POSTS: Post[] = [
  { id: 'p1', author: 'Travel Explorer', handle: 'travel_explorer', platform: 'Instagram', time: '2h', category: 'Travel', image: 'paris', likes: 12847, shares: 842, views: '98K', verified: true,
    caption: 'Golden hour in Paris hits different 🇫🇷✨ Wandering these streets with no plan is the best plan. Where should I go next? #Paris #Travel #Wanderlust #AIRevolution',
    comments: [c('c1', 'Sarah Johnson', 'sarah_ig', 'This light is unreal 😍 Saving this for my trip!', '1h', 214), c('c2', 'Alex Turner', 'alex_tw', 'Montmartre at sunset next, trust me.', '44m', 89), c('c3', 'Emma Wilson', 'emma_w', 'The colours!! What did you shoot this on?', '20m', 45)] },
  { id: 'p2', author: 'Tech Reviews Pro', handle: 'techreviewspro', platform: 'YouTube', time: '5h', category: 'Tech', image: 'phone', video: true, duration: '12:47', likes: 45200, shares: 3100, views: '1.2M', verified: true,
    caption: 'I tested the new flagship smartphone for 30 days — camera, battery, thermals, everything. Full honest review is live now 📱 #TechReview #Smartphone #Gadgets',
    comments: [c('c4', 'Tech Guru', 'tech_guru', 'That night-mode comparison at 4:12 sold me.', '3h', 1204), c('c5', 'Priya Nair', 'priya_codes', 'Battery test was brutal but fair. Great video!', '2h', 567)] },
  { id: 'p3', author: 'Alex Turner', handle: 'alex_tw', platform: 'Twitter', time: '1h', category: 'Tech', likes: 8934, shares: 2104, views: '412K', verified: true,
    caption: 'Hot take: the next wave of innovation won\'t come from bigger models — it\'ll come from smaller, faster ones running on your phone. The #AIRevolution is going local. 🤖',
    comments: [c('c6', 'Priya Nair', 'priya_codes', 'On-device inference is already wild. Agree 100%.', '48m', 342), c('c7', 'John Carter', 'john_fb', 'Privacy win too. This is the way.', '30m', 128)] },
  { id: 'p4', author: 'Meta AI Community', handle: 'metaai', platform: 'Facebook', time: '3h', category: 'Tech', gradient: 0, likes: 23400, shares: 5600, views: '890K', verified: true,
    caption: 'New AI features just landed ✨ Smarter replies, instant photo edits, and summaries in every group. Which one will you try first? #AIRevolution #NewFeatures',
    comments: [c('c8', 'John Carter', 'john_fb', 'The photo edit tool is genuinely impressive.', '2h', 890), c('c9', 'Emma Wilson', 'emma_w', 'Group summaries saved our family chat 😅', '1h', 456)] },
  { id: 'p5', author: 'Tech News Daily', handle: 'technewsdaily', platform: 'Telegram', time: '32m', category: 'Tech', likes: 15600, shares: 9800, views: '2.1M', verified: true,
    caption: '🚨 BREAKING: A major AI model just dropped with real-time voice, vision and coding in one. We\'re live-testing it in the channel right now. #AIRevolution #BreakingNews',
    comments: [c('c10', 'Tech Guru', 'tech_guru', 'The latency is actually insane this time.', '25m', 678), c('c11', 'Sarah Johnson', 'sarah_ig', 'Following along live 👀', '18m', 234)] },
  { id: 'p6', author: 'Wander Kerala', handle: 'wander_kerala', platform: 'Instagram', time: '7h', category: 'Travel', image: 'kerala', likes: 19320, shares: 1240, views: '210K', verified: true,
    caption: 'Slow mornings on the Kerala backwaters 🌴🛶 Mist on the water, chai in hand, nowhere to be. This is your sign to book that houseboat. #Kerala #Backwaters #IncredibleIndia #Travel',
    comments: [c('c12', 'Emma Wilson', 'emma_w', 'Bucket list, officially. When is the best season?', '5h', 312), c('c13', 'Travel Explorer', 'travel_explorer', 'Alleppey sunrises are undefeated 🙌', '4h', 198)] },
  { id: 'p7', author: 'Creator Studio', handle: 'creatorstudio', platform: 'Instagram', time: '9h', category: 'Creator', image: 'studio', likes: 9870, shares: 640, views: '76K',
    caption: 'Studio glow-up complete 🎙️ New lights, new backdrop, same chaotic energy. Full setup tour drops tomorrow! #CreatorStudio #SetupTour #ContentCreator',
    comments: [c('c14', 'Sarah Johnson', 'sarah_ig', 'That lighting setup though 🔥', '7h', 167), c('c15', 'Tech Reviews Pro', 'techreviewspro', 'Clean! Which key light is that?', '6h', 98)] },
  { id: 'p8', author: 'Foodie Frames', handle: 'foodie_frames', platform: 'Instagram', time: '4h', category: 'Food', image: 'kerala', likes: 7650, shares: 430, views: '54K',
    caption: 'Kerala sadhya on a banana leaf, eaten with hands, by the water. No restaurant on earth beats this 🍛🌿 #Foodie #KeralaFood #Sadhya',
    comments: [c('c16', 'Priya Nair', 'priya_codes', 'Avial + payasam = perfection.', '3h', 143), c('c17', 'John Carter', 'john_fb', 'Now I\'m hungry at my desk, thanks 😂', '2h', 76)] },
  { id: 'p9', author: 'Sports Central', handle: 'sportscentral', platform: 'Twitter', time: '56m', category: 'Sports', likes: 31200, shares: 8700, views: '1.8M', verified: true,
    caption: 'CHAMPIONS LEAGUE FINAL. Last-minute winner. Scenes you cannot script ⚽🏆 Who had that on their bingo card?! #ChampionsLeague #UCLFinal',
    comments: [c('c18', 'Alex Turner', 'alex_tw', 'I aged ten years in stoppage time.', '40m', 2100), c('c19', 'Emma Wilson', 'emma_w', 'That goal will be replayed for a decade.', '31m', 940)] },
  { id: 'p10', author: 'Cinema Scope', handle: 'cinemascope', platform: 'Facebook', time: '6h', category: 'Music', gradient: 1, likes: 18900, shares: 4200, views: '640K',
    caption: 'The New Marvel Movie trailer just broke the internet 🎬 40M views in 6 hours. That final shot?! Theories in the comments, no spoilers. #Marvel #NewMarvelMovie',
    comments: [c('c20', 'John Carter', 'john_fb', 'That post-credit tease changed everything.', '4h', 765), c('c21', 'Sarah Johnson', 'sarah_ig', 'Booked opening night already 🍿', '3h', 402)] },
  { id: 'p11', author: 'Priya Nair', handle: 'priya_codes', platform: 'Twitter', time: '2h', category: 'Tech', likes: 12400, shares: 3900, views: '520K', verified: true,
    caption: 'I pair-programmed with an AI for a week and shipped 3x faster. The trick isn\'t better prompts — it\'s better specs. Thread 🧵 #Coding #AIRevolution #BuildInPublic',
    comments: [c('c22', 'Tech Guru', 'tech_guru', '"Specs over prompts" is going on my wall.', '1h', 890), c('c23', 'Alex Turner', 'alex_tw', 'Day 3 story had me nodding hard.', '52m', 311)] },
  { id: 'p12', author: 'Lens & Light', handle: 'lensandlight', platform: 'Instagram', time: '11h', category: 'Creator', image: 'paris', likes: 15400, shares: 980, views: '132K',
    caption: 'Same Paris corner, three lenses, three moods 📷 Swipe-worthy? Full breakdown in my story. #Photography #Paris #StreetPhotography',
    comments: [c('c24', 'Travel Explorer', 'travel_explorer', 'The 35mm frame wins for me.', '9h', 256), c('c25', 'Creator Studio', 'creatorstudio', 'Teaching a masterclass on this?', '8h', 134)] },
  { id: 'p13', author: 'Indie Waves', handle: 'indiewaves', platform: 'YouTube', time: '1d', category: 'Music', image: 'studio', video: true, duration: '4:32', likes: 28700, shares: 1900, views: '860K', verified: true,
    caption: 'We recorded a full live session in this tiny studio 🎸 One take, no edits. New single out now — link in description. #Music #LiveSession #Indie',
    comments: [c('c26', 'Emma Wilson', 'emma_w', 'On repeat all morning 🎧', '20h', 623), c('c27', 'Sarah Johnson', 'sarah_ig', 'That bridge gave me chills.', '18h', 411)] },
  { id: 'p14', author: 'Gadget Weekly', handle: 'gadgetweekly', platform: 'Telegram', time: '8h', category: 'Tech', image: 'phone', likes: 9200, shares: 2600, views: '340K',
    caption: '📱 Camera shootout results are in: the underdog phone won low-light by a mile. Full samples in the channel. #Smartphone #CameraTest #Tech',
    comments: [c('c28', 'Tech Reviews Pro', 'techreviewspro', 'Matches my testing exactly. Great work.', '6h', 289), c('c29', 'Priya Nair', 'priya_codes', 'The zoom samples are wild.', '5h', 121)] },
];

export const SEED_STORIES: Story[] = [
  { id: 's1', name: 'Sarah Johnson', handle: 'sarah_ig', platform: 'Instagram', image: 'paris', caption: 'Paris mornings ☕🇫🇷' },
  { id: 's2', name: 'Tech Guru', handle: 'tech_guru', platform: 'YouTube', image: 'phone', caption: 'Unboxing day! 📱' },
  { id: 's3', name: 'News Channel', handle: 'news_channel', platform: 'Telegram', gradient: 3, caption: '🚨 Live updates all day' },
  { id: 's4', name: 'John Carter', handle: 'john_fb', platform: 'Facebook', image: 'studio', caption: 'New setup, who dis 🎙️' },
  { id: 's5', name: 'Alex Turner', handle: 'alex_tw', platform: 'Twitter', gradient: 0, caption: 'Hot takes incoming 🔥' },
  { id: 's6', name: 'Wander Kerala', handle: 'wander_kerala', platform: 'Instagram', image: 'kerala', caption: 'Backwater sunrises 🌴' },
  { id: 's7', name: 'Emma Wilson', handle: 'emma_w', platform: 'Instagram', image: 'studio', caption: 'Behind the scenes 🎬' },
  { id: 's8', name: 'Priya Nair', handle: 'priya_codes', platform: 'Twitter', gradient: 5, caption: 'Shipping day 🚀' },
];

export const PEOPLE: Person[] = [
  { name: 'Sarah Johnson', handle: 'sarah_ig', platform: 'Instagram', bio: 'Photographer · chasing golden hour', followers: '84.2K' },
  { name: 'Tech Guru', handle: 'tech_guru', platform: 'YouTube', bio: 'Reviews, teardowns & honest takes', followers: '1.4M' },
  { name: 'Alex Turner', handle: 'alex_tw', platform: 'Twitter', bio: 'Thinking out loud about tech', followers: '212K' },
  { name: 'Emma Wilson', handle: 'emma_w', platform: 'Instagram', bio: 'Filmmaker & storyteller', followers: '56.7K' },
  { name: 'John Carter', handle: 'john_fb', platform: 'Facebook', bio: 'Community builder', followers: '18.3K' },
  { name: 'Priya Nair', handle: 'priya_codes', platform: 'Twitter', bio: 'Building with AI, in public', followers: '97.5K' },
  { name: 'Travel Explorer', handle: 'travel_explorer', platform: 'Instagram', bio: '47 countries and counting', followers: '2.1M' },
  { name: 'Tech News Daily', handle: 'technewsdaily', platform: 'Telegram', bio: 'Breaking tech, no noise', followers: '890K' },
];

export const GROUPS = [
  { id: 'g1', name: 'Tech Enthusiasts', kind: 'Group', platform: 'Facebook' as Platform, members: '128K members', desc: 'Daily gadget talk, deals and debates.' },
  { id: 'g2', name: 'Kerala Travel Club', kind: 'Group', platform: 'Facebook' as Platform, members: '46K members', desc: 'Houseboats, hidden beaches, food trails.' },
  { id: 'g3', name: 'Creator Studio Circle', kind: 'Group', platform: 'Instagram' as Platform, members: '32K members', desc: 'Setups, lighting and growth tips.' },
  { id: 'g4', name: 'Photography Walks', kind: 'Group', platform: 'Instagram' as Platform, members: '21K members', desc: 'Weekly photo walks in 40 cities.' },
];
export const CHANNELS = [
  { id: 'ch1', name: 'Tech News Daily', kind: 'Channel', platform: 'Telegram' as Platform, members: '890K subscribers', desc: 'Breaking tech headlines, hourly.' },
  { id: 'ch2', name: 'Gadget Weekly', kind: 'Channel', platform: 'Telegram' as Platform, members: '340K subscribers', desc: 'Reviews and camera shootouts.' },
  { id: 'ch3', name: 'Indie Waves', kind: 'Channel', platform: 'YouTube' as Platform, members: '512K subscribers', desc: 'Live sessions and new singles.' },
  { id: 'ch4', name: 'Sports Central', kind: 'Channel', platform: 'Twitter' as Platform, members: '1.8M followers', desc: 'Scores, scenes and hot takes.' },
];

export const TRENDING = [
  { topic: '#AIRevolution', count: '125K posts', query: 'AIRevolution' },
  { topic: 'Champions League Final', count: '89K posts', query: 'Champions League' },
  { topic: 'New Marvel Movie', count: '234K posts', query: 'Marvel' },
  { topic: '#Kerala', count: '42K posts', query: 'Kerala' },
  { topic: '#Smartphone', count: '67K posts', query: 'Smartphone' },
  { topic: '#Photography', count: '38K posts', query: 'Photography' },
];

const m = (id: string, from: string, text: string, time: string, mine = false): Msg => ({ id, from, text, time, mine });
export const SEED_CHATS: Chat[] = [
  { id: 'chat-sarah', name: 'Sarah Johnson', handle: 'sarah_ig', platform: 'Instagram', unread: 2, online: true, messages: [
    m('m1', 'Sarah Johnson', 'Hey! Did you see the Paris photos I posted?', '10:12'),
    m('m2', 'You', 'Yes! The golden hour one is stunning 😍', '10:15', true),
    m('m3', 'Sarah Johnson', 'Thank you! We should plan a photo walk soon', '10:16'),
    m('m4', 'Sarah Johnson', 'Also I found that café you mentioned ☕', '10:17'),
  ]},
  { id: 'chat-tech', name: 'Tech Enthusiasts', handle: 'tech_enthusiasts', platform: 'Facebook', group: true, members: ['Tech Guru', 'Priya Nair', 'Alex Turner'], unread: 5, online: true, messages: [
    m('m5', 'Tech Guru', 'The new flagship camera is actually wild', '09:02'),
    m('m6', 'Priya Nair', 'Low-light samples just dropped in Gadget Weekly', '09:05'),
    m('m7', 'Alex Turner', 'On-device AI is the real story here though', '09:11'),
    m('m8', 'You', 'Agreed — latency is everything', '09:14', true),
    m('m9', 'Tech Guru', 'Live teardown in the group tonight, 8pm 🔧', '09:20'),
  ]},
  { id: 'chat-alex', name: 'Alex Turner', handle: 'alex_tw', platform: 'Twitter', unread: 1, messages: [
    m('m10', 'Alex Turner', 'Your take on small models aged well', 'Yesterday'),
    m('m11', 'You', 'Ha! Told you. Local-first is coming', 'Yesterday', true),
    m('m12', 'Alex Turner', 'Thread blew up btw — 400K views', 'Yesterday'),
  ]},
  { id: 'chat-emma', name: 'Emma Wilson', handle: 'emma_w', platform: 'Instagram', unread: 0, online: true, messages: [
    m('m13', 'Emma Wilson', 'The studio session video is finally up!', 'Tue'),
    m('m14', 'You', 'Watching tonight 🎬', 'Tue', true),
    m('m15', 'Emma Wilson', 'Tell me what you think of the bridge', 'Tue'),
  ]},
  { id: 'chat-news', name: 'Tech News Daily', handle: 'technewsdaily', platform: 'Telegram', unread: 3, messages: [
    m('m16', 'Tech News Daily', '🚨 BREAKING: major AI model just dropped', '08:30'),
    m('m17', 'Tech News Daily', 'Real-time voice + vision + coding in one', '08:31'),
    m('m18', 'Tech News Daily', 'We are live-testing it in the channel now', '08:32'),
  ]},
];

export const SEED_NOTIFS: Notif[] = [
  { id: 'n1', icon: '❤️', text: 'Sarah Johnson liked your comment on the Paris post', time: '12m', kind: 'post', target: 'p1' },
  { id: 'n2', icon: '💬', text: 'Tech Guru replied: "That night-mode comparison sold me"', time: '38m', kind: 'post', target: 'p2' },
  { id: 'n3', icon: '👥', text: 'Priya Nair started following you', time: '1h', kind: 'profile', target: 'priya_codes' },
  { id: 'n4', icon: '✉️', text: 'Sarah Johnson sent you 2 new messages', time: '2h', kind: 'chat', target: 'chat-sarah' },
  { id: 'n5', icon: '🔥', text: '#AIRevolution is trending — 125K posts', time: '3h', kind: 'post', target: 'p5' },
  { id: 'n6', icon: '▶️', text: 'Indie Waves uploaded: Live session, one take', time: '5h', kind: 'post', target: 'p13' },
  { id: 'n7', icon: '👥', text: 'Emma Wilson started following you', time: '8h', kind: 'profile', target: 'emma_w' },
];

