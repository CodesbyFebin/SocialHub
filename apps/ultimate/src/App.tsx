import Operations from "./Operations";
import Automation from "./Automation";
import {api,listRecords,OFFLINE,saveVideo,loadVideos,deleteVideo} from "./records";
import {validateValue,collectionOf} from "../../socialhub/shared/ultimate-records";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Play, Pause, Sparkles, Save, Download, Copy, Check, Lock, Volume2, CalendarDays,
  Workflow, Clapperboard, FileText, TrendingUp, Image as ImageIcon, RotateCcw,
  ChevronRight, Clock3, ShieldCheck, PlugZap, Library, AlertTriangle, RefreshCw,
  Youtube, Instagram, Facebook, Gauge, ListChecks, KeyRound, Ban, Send,
  Search, Bell, Mail, Compass, Home, Plus, LayoutGrid, Bookmark, CheckCircle2, Hash, AtSign, X,
  Menu, Settings, Globe, Film, Code, Layers, LayoutDashboard, PenLine, FolderOpen, Trash2, ExternalLink,
} from "lucide-react";
import mindImg from "./assets/87a5c4d03b9fcf36-image_8587d2104094.webp";
import kidsImg from "./assets/e9d1e3c9338c6f9c-image_a8f32e2c9f41.webp";
import humourImg from "./assets/32ddd09ccee98380-image_5055d56d9157.webp";
import bettaImg from "./assets/c99b8dffd7a07fcd-image_5f3edfb72c17.webp";
import horrorImg from "./assets/4e277d63a9c43893-image_a9e44f7c20ce.webp";
import monoImg from "./assets/13467c626d28b92f-image_f8ec7a2c9504.webp";
import romanceImg from "./assets/38f0ba578cf31477-image_207bedae56a8.webp";
import detectiveImg from "./assets/d4045bf966225ab7-image_5b536315f22e.webp";
import portalImg from "./assets/be2beead6910bb6d-image_e14572c731d6.webp";
import monoScene1 from "./assets/5e7281a2189b4936-image_41853fc3e23c.webp";
import monoScene2 from "./assets/48757b517060153d-image_053924144676.webp";
import monoScene3 from "./assets/a6d2107a9e887d77-image_59c2d72338cc.webp";

/* ================= Channels ================= */
interface Channel {
  id: string; name: string; mal: string; time: string; durMin: number; durMax: number; durDefault: number;
  accent: string; img: string; seed: string; lock: string; voice: string; lang: string;
  categoryId: string; madeForKids: boolean; disclaimer: string;
  today: { title: string; hook: string; thumb: string; duration: number };
  settings: string[]; problems: string[]; twists: string[]; objects: string[]; morals: string[];
  titleTpl: string[]; hookTpl: string[]; thumbTpl: string[]; hashtags: string[]; keywords: string[];
  lines: [string, string, string, string, string];
}
const NEG = "different character, changed face, realistic photo, blurry, extra fingers, watermark, real brand logos, text artifacts, gore";
const P = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "");

const CHANNELS: Channel[] = [
  {
    id: "mind-dopamine", name: "Mind Motivation / Brain Dopamine", mal: "മനസ്സ് · ഫോക്കസ്", time: "06:00", durMin: 30, durMax: 45, durDefault: 38,
    accent: "#9b5de5", img: mindImg, seed: "BRAIN-001",
    lock: "Glowing purple-pink 3D brain character meditating cross-legged, calm happy face, golden dopamine sparkles, sunrise gradient, vertical 9:16, no text, no logos",
    voice: "Calm-confident Manglish/English male, slow punch lines, rate 0.98", lang: "en-IN", categoryId: "27", madeForKids: false,
    disclaimer: "Motivation and habit education only — not medical advice.",
    today: { title: "Phone First 10 Minutes = Dopamine Trap!", hook: "രാവിലെ phone എടുത്താൽ brain തീർന്നു!", thumb: "DOPAMINE TRAP!", duration: 38 },
    settings: ["the first 10 minutes after waking", "your study desk at 6 AM", "the bus ride to work", "the last hour before sleep", "a silent morning walk", "your exam-week table", "the gym entrance", "a tea break without phone", "the first page of a notebook", "a rainy Sunday morning", "the office lift ride", "your bedside table", "a 25-minute focus timer", "the walk after lunch", "a phone-free dinner", "the 5 AM alarm moment"],
    problems: ["phone scrolling steals the first dopamine hit", "notifications keep breaking deep focus", "comparing your life on social media", "starting big and quitting by day three", "waiting for motivation before starting", "multitasking everything at once", "sugar and reels before real work", "negative self-talk on loop", "no sleep, then no willpower", "checking messages every two minutes", "a messy desk, a messy mind", "saying yes to every distraction", "doomscrolling before bed", "skipping the small daily win", "fear of starting imperfectly", "boring tasks feeling impossible"],
    twists: ["the 2-minute rule restarts the brain", "one tiny win releases real dopamine", "phone in another room, focus returns", "sunlight before screen resets the clock", "writing the task makes it half done", "boredom is the doorway to creativity", "a 10-minute walk beats a 1-hour scroll", "reward after work, never before", "one tab, one task, one timer", "the brain loves progress it can see", "cold water, deep breath, begin again", "small streaks build big identity", "delay the scroll by just 10 minutes", "finish ugly, then improve"],
    objects: ["a paper notebook", "a kitchen timer", "a glass of water", "running shoes by the door", "a sticky-note streak chart", "a phone kept face-down", "a morning checklist", "a single highlighted task", "a window of sunlight", "a habit tracker", "headphones with no music", "a one-page journal", "a water bottle", "a calendar cross-mark", "a desk lamp", "a deep-breath pause"],
    morals: ["Dopamine earn cheyyu, borrow cheyyaruthu!", "Small win daily, big brain yearly!", "Focus aanu superpower!", "Motivation varilla, system aanu vendathu!", "First hour, full day!", "Brain-ne train cheythaal life train aakum!"],
    titleTpl: ["{P} — Brain Trick!", "Stop {P} Like This!", "Your Brain Hates {P}!", "38 Seconds to Beat {P}!"],
    hookTpl: ["Brain തീരുന്ന ശീലം ഇതാണ്!", "ഇത് ചെയ്താൽ focus പോകും!", "Dopamine trap കണ്ടോ?", "ഒരു ചെറിയ trick, വലിയ focus!"],
    thumbTpl: ["DOPAMINE TRAP!", "FOCUS TRICK!", "BRAIN HACK!", "STOP SCROLLING!", "SMALL WIN!"],
    hashtags: ["#MindMotivation", "#BrainDopamine", "#DopamineDetox", "#FocusTips", "#ManglishMotivation", "#HabitBuilding", "#MorningRoutine", "#SelfImprovement", "#MalayalamMotivation", "#DeepWork", "#Mindset", "#DailyHabits", "#Productivity", "#YouTubeShorts", "#ReelsIndia"],
    keywords: ["brain dopamine motivation", "dopamine detox Malayalam", "focus habits Manglish", "morning routine motivation"],
    lines: ["{hook} Kettittundo? {setting} — avide aanu game thudangunnathu.", "Problem enthaannu ariyamo? {problem}. Brain easy dopamine thedi pokum, pinne real work boring aakum.", "Pakshe oru twist undu: {twist}. {object} mathi thudangaan.", "Innu thanne try cheyyu. Cheriya win, clear mind, strong day. Medical claim alla — nalla habit mathram.", "{moral} Ningalude first hour engane? Comment cheyyu, follow cheyyu — naale next brain trick!"],
  },
  {
    id: "kids-story", name: "Kids Story", mal: "കുട്ടിക്കഥ", time: "07:30", durMin: 60, durMax: 90, durDefault: 75,
    accent: "#f2b705", img: kidsImg, seed: "APPU-001",
    lock: "Baby elephant Appu with big kind eyes and green parrot Mithu on his head, soft 3D storybook style, Kerala village, mango trees, vertical 9:16, no text, no logos",
    voice: "Gentle warm Malayalam female storyteller, slow, smiling, rate 0.92", lang: "ml-IN", categoryId: "24", madeForKids: true,
    disclaimer: "Made for kids. Gentle moral story, no scary content.",
    today: { title: "അപ്പു ആനയും കാണാതായ മാങ്ങയും", hook: "അപ്പുവിന്റെ മാങ്ങ ആരെടുത്തു?", thumb: "മാങ്ങ എവിടെ?", duration: 75 },
    settings: ["മാങ്ങ മരത്തിന് താഴെ", "കുളക്കരയിൽ", "മഴ പെയ്യുന്ന വഴിയിൽ", "പൂന്തോട്ടത്തിൽ", "അമ്പലപ്പറമ്പിൽ", "കായൽക്കരയിൽ", "മുളങ്കാട്ടിൽ", "വാഴത്തോട്ടത്തിൽ", "ചന്ത വഴിയിൽ", "മലയടിവാരത്തിൽ", "പുഴയോരത്ത്", "കിണറ്റിൻകരയിൽ", "പാടവരമ്പത്ത്", "തെങ്ങിൻതോപ്പിൽ", "മുത്തശ്ശിയുടെ വീട്ടുമുറ്റത്ത്", "സ്കൂൾ മുറ്റത്ത്"],
    problems: ["അപ്പുവിന്റെ പ്രിയപ്പെട്ട സാധനം കാണാതായി", "മിഥു പറക്കാൻ പേടിച്ചു", "ചെറിയ മുയൽ വഴി തെറ്റി", "മഴയിൽ കുഞ്ഞിക്കിളി നനഞ്ഞു", "അപ്പു പങ്കുവെക്കാൻ മടിച്ചു", "ആമയ്ക്ക് വേഗം കുറവാണെന്ന് സങ്കടം", "പൂവ് വിരിയാതെ നിന്നു", "കുഞ്ഞൻ അണ്ണാൻ ഒളിച്ചിരുന്നു", "അപ്പുവിന് ഉയരം പേടി", "മിഥു സത്യം പറയാൻ മടിച്ചു", "ചെറിയ വിത്ത് മുളയ്ക്കാതെ നിന്നു", "കൂട്ടുകാരൻ കരഞ്ഞുകൊണ്ടിരുന്നു", "അപ്പു ക്ഷമ കളഞ്ഞു", "ഇരുട്ടിനെ പേടിച്ച് മിഥു വിറച്ചു", "നദി കടക്കാൻ വഴിയില്ല", "കളിപ്പാട്ടം പൊട്ടിപ്പോയി"],
    twists: ["കാൽപ്പാടുകൾ നോക്കി സത്യം കണ്ടു", "ഒരു ചെറിയ സഹായം വലിയ സന്തോഷമായി", "മിഥുവിന്റെ പാട്ട് എല്ലാവരെയും വിളിച്ചു", "പങ്കുവെച്ചപ്പോൾ ഇരട്ടി കിട്ടി", "ക്ഷമയോടെ കാത്തപ്പോൾ പൂവ് വിരിഞ്ഞു", "സത്യം പറഞ്ഞപ്പോൾ എല്ലാം ശരിയായി", "ചെറിയ ചുവട് വലിയ ദൂരം താണ്ടി", "കൂട്ടുകാരെല്ലാം ഒരുമിച്ച് ശ്രമിച്ചു", "മഴ നിന്നപ്പോൾ മഴവില്ല് വന്നു", "ഒളിച്ചിരുന്നവൻ ചിരിച്ചുകൊണ്ട് വന്നു", "വിത്തിന് വെള്ളവും സ്നേഹവും കിട്ടി", "പേടി മാറി ധൈര്യം വന്നു", "ആമ പതുക്കെ ലക്ഷ്യത്തിലെത്തി", "നന്ദി പറഞ്ഞപ്പോൾ മനസ്സ് നിറഞ്ഞു"],
    objects: ["ഒരു പഴുത്ത മാങ്ങ", "ചുവന്ന പൂവ്", "ചെറിയ കുട", "മുളങ്കുഴൽ", "പച്ച ഇല", "വെള്ളാരംകല്ല്", "കുഞ്ഞു വിത്ത്", "തേൻകൂട്", "നീല പൂമ്പാറ്റ", "മഴവില്ല്", "ചക്കപ്പഴം", "കിളിക്കൂട്", "പുല്ലാങ്കുഴൽ", "മഞ്ഞൾപ്പൂവ്", "ഓലക്കുട", "ചിരട്ടപ്പാത്രം"],
    morals: ["പങ്കുവെച്ചാൽ സന്തോഷം ഇരട്ടിയാകും!", "സത്യം പറഞ്ഞാൽ മനസ്സ് തെളിയും!", "ക്ഷമയാണ് ഏറ്റവും വലിയ ശക്തി!", "ചെറിയ സഹായവും വലിയ കാര്യമാണ്!", "കൂട്ടുകാരോടൊപ്പം എന്തും എളുപ്പം!", "നന്ദി പറയാൻ മറക്കരുത്!"],
    titleTpl: ["അപ്പുവും {O}യും", "മിഥുവും {O}യും", "അപ്പു ആനയുടെ കുഞ്ഞു സാഹസം", "{S} അപ്പുവിന് എന്ത് പറ്റി?"],
    hookTpl: ["അപ്പുവിന് എന്ത് പറ്റി?", "മിഥു എന്താണ് കണ്ടത്?", "ആരാണ് ഒളിച്ചിരിക്കുന്നത്?", "കുഞ്ഞിക്കഥ തുടങ്ങാം!"],
    thumbTpl: ["മാങ്ങ എവിടെ?", "അപ്പു പേടിച്ചോ?", "മിഥു വന്നു!", "ആരെടുത്തു?", "കുഞ്ഞു സാഹസം!"],
    hashtags: ["#KidsStory", "#MalayalamKidsStory", "#AppuAana", "#KuttiKadha", "#MoralStory", "#KidsShorts", "#MalayalamCartoon", "#StoryForKids", "#BedtimeStory", "#KeralaKids", "#ElephantStory", "#ParrotStory", "#MadeForKids", "#YouTubeKids", "#DailyStory"],
    keywords: ["Malayalam kids story", "Appu elephant story", "kutti kadha moral story", "Malayalam bedtime story kids"],
    lines: ["{hook} കൂട്ടുകാരേ, {setting} അപ്പുവും മിഥുവും കളിക്കുകയായിരുന്നു.", "അപ്പോഴാണ് ഒരു പ്രശ്നം വന്നത് — {problem}. അപ്പുവിന്റെ മുഖം വാടി, മിഥു ചിറകടിച്ചു.", "പക്ഷേ മിഥു പറഞ്ഞു, പേടിക്കേണ്ട! {twist}. {object} ആയിരുന്നു അവരുടെ സഹായി.", "എല്ലാവരും ചിരിച്ചു, അപ്പു സന്തോഷത്തോടെ തുമ്പിക്കൈ ഉയർത്തി. മിഥു പാട്ട് പാടി!", "{moral} നാളെ പുതിയ കഥയുമായി അപ്പു വരും. കൂട്ടുകാരേ, ടാറ്റാ!"],
  },
  {
    id: "daily-humour", name: "Daily Humour", mal: "ചായക്കട ചിരി", time: "13:00", durMin: 30, durMax: 45, durDefault: 35,
    accent: "#f77f00", img: humourImg, seed: "CHAYA-001",
    lock: "Funny Malayali tea-shop uncle with big moustache, checked shirt and mundu, holding a steaming tea glass, Kerala chaya kada, 3D comic style, vertical 9:16, no text, no logos",
    voice: "Fast Manglish male comedy, tea-shop timing, rate 1.08", lang: "ml-IN", categoryId: "23", madeForKids: false,
    disclaimer: "Family-safe comedy. Fictional characters.",
    today: { title: "ഒരു ചായ, അഞ്ച് ഉപദേശം!", hook: "ചായ ചോദിച്ചാൽ ജീവിതം പഠിപ്പിക്കും!", thumb: "1 CHAYA = 5 ADVICE", duration: 35 },
    settings: ["ചായക്കടയിലെ ബെഞ്ചിൽ", "ബസ് സ്റ്റോപ്പിൽ", "മീൻ മാർക്കറ്റിൽ", "ബാർബർ ഷോപ്പിൽ", "റേഷൻ കടയിൽ", "ഓട്ടോ സ്റ്റാൻഡിൽ", "പഞ്ചായത്ത് ഓഫീസിൽ", "ക്രിക്കറ്റ് ഗ്രൗണ്ടിൽ", "മൊബൈൽ റീചാർജ് കടയിൽ", "വീട്ടിലെ ഉമ്മറത്ത്", "പെട്രോൾ പമ്പിൽ", "തയ്യൽക്കടയിൽ", "ലൈബ്രറിയിൽ", "കല്യാണ വീട്ടിൽ", "ട്രെയിൻ കമ്പാർട്ട്മെന്റിൽ", "പലചരക്ക് കടയിൽ"],
    problems: ["ഒരു ചായ ചോദിച്ചപ്പോൾ അഞ്ച് ഉപദേശം കിട്ടി", "Wi-Fi പാസ്‌വേഡ് ചോദിച്ചാൽ ചരിത്രം പറയും", "വില ചോദിച്ചാൽ ജീവിതകഥ തുടങ്ങും", "ഫോൺ ചാർജ് ചെയ്യാൻ പോയാൽ പ്രസംഗം കേൾക്കണം", "വഴി ചോദിച്ചാൽ നാട് മുഴുവൻ ചുറ്റിക്കും", "കടം ചോദിച്ചാൽ കണക്ക് പുസ്തകം തുറക്കും", "മഴയത്ത് കുട ചോദിച്ചാൽ കാലാവസ്ഥാ റിപ്പോർട്ട്", "ജോലി കിട്ടിയെന്ന് പറഞ്ഞാൽ ശമ്പളം ചോദിക്കും", "ഡയറ്റ് തുടങ്ങിയെന്ന് പറഞ്ഞാൽ പഴംപൊരി നീട്ടും", "വൈകിയെന്ന് പറഞ്ഞാൽ ട്രാഫിക് കഥ", "പുതിയ ഫോൺ കണ്ടാൽ വിലയും EMIയും", "ക്രിക്കറ്റ് സ്കോർ ചോദിച്ചാൽ 1983 മുതൽ", "പച്ചക്കറി വാങ്ങിയാൽ പാചക ക്ലാസ്", "ബസ് വരുമോ എന്ന് ചോദിച്ചാൽ ജ്യോതിഷം", "ഉറക്കം വരുന്നെന്ന് പറഞ്ഞാൽ കട്ടൻ ചായ", "സൈലന്റ് ആയിരുന്നാൽ എന്ത് പറ്റിയെന്ന് അന്വേഷണം"],
    twists: ["ഉപദേശം കേട്ട് ചായ തണുത്തു", "അവസാനം ഉപദേശം കൊടുത്തവൻ തന്നെ കുടുങ്ങി", "ബില്ല് വന്നപ്പോൾ എല്ലാവരും മുങ്ങി", "ചായക്കാരൻ തന്നെ പാഠം പഠിച്ചു", "ഒരു വാക്കിൽ മറുപടി കൊടുത്ത് ജയിച്ചു", "മൊബൈൽ റിംഗ് ചെയ്ത് രക്ഷിച്ചു", "മഴ വന്ന് സീൻ മാറ്റി", "കുട്ടി പറഞ്ഞ മറുപടിയിൽ എല്ലാവരും ചിരിച്ചു", "അമ്മൂമ്മ വന്ന് ഫൈനൽ ഡയലോഗ് പറഞ്ഞു", "ചായ രണ്ടായി, ഉപദേശം പത്തായി", "കണക്ക് തെറ്റി ചിരി പൊട്ടി", "ഓട്ടോക്കാരൻ ഹോൺ അടിച്ച് രക്ഷകനായി", "പഴംപൊരി എല്ലാ തർക്കവും തീർത്തു", "സെൽഫി എടുത്തപ്പോൾ പശ്ചാത്തലത്തിൽ തമാശ"],
    objects: ["ഒരു ഗ്ലാസ് കട്ടൻ ചായ", "പഴംപൊരി", "പഴയ റേഡിയോ", "കണക്ക് പുസ്തകം", "മടക്കിയ പത്രം", "സ്റ്റീൽ ഗ്ലാസ്", "വാഴയില പൊതി", "ചായ അരിപ്പ", "പഴയ സൈക്കിൾ", "മൊബൈൽ ചാർജർ", "കുട", "ബെഞ്ച്", "ചില്ലറ നാണയം", "മിക്സ്ചർ പാക്കറ്റ്", "തോർത്ത്", "കണ്ണട"],
    morals: ["ചായ കുടിക്കാം, ഉപദേശം ഫ്രീ!", "നാട്ടിൻപുറത്ത് എല്ലാം ഒരു കഥയാണ്!", "ചിരിച്ചാൽ ദിവസം നന്നാകും!", "ഉപദേശം കേൾക്കാം, ചായ ചൂടോടെ കുടിക്കാം!", "ഒരു ചായ, ആയിരം ചിരി!", "കൂട്ടുകാർ ഉണ്ടെങ്കിൽ കഥയുണ്ട്!"],
    titleTpl: ["{O} ചോദിച്ചപ്പോൾ!", "ചായക്കടയിലെ പുതിയ കഥ!", "{S} നടന്നത് കണ്ടോ?", "ഒരു ചായ, പിന്നെ എന്തായി?"],
    hookTpl: ["ചായ ചോദിച്ചാൽ ഇങ്ങനെയാകും!", "ഇത് കേട്ടാൽ ചിരിക്കും!", "ചേട്ടന്റെ മറുപടി കണ്ടോ?", "നാട്ടിലെ പുതിയ തമാശ!"],
    thumbTpl: ["ചായ + ഉപദേശം!", "ചേട്ടൻ ഷോക്ക്!", "ചിരി ഉറപ്പ്!", "അവസാനം എന്തായി?", "1 CHAYA STORY"],
    hashtags: ["#DailyHumour", "#MalayalamComedy", "#ChayaKada", "#ManglishComedy", "#KeralaComedy", "#FunnyShorts", "#MalayaliHumour", "#TeaShopComedy", "#ComedyReels", "#NadanThamasha", "#MalayalamReels", "#DailyLaugh", "#FamilyComedy", "#YouTubeShorts", "#ReelsMalayalam"],
    keywords: ["Malayalam comedy shorts", "chaya kada comedy", "Manglish humour reels", "Kerala tea shop comedy"],
    lines: ["{hook} {setting} ഇരിക്കുമ്പോഴാണ് സംഭവം.", "{problem}. ചേട്ടൻ തുടങ്ങി, നമ്മൾ കേട്ടിരുന്നു!", "അപ്പോഴാണ് ട്വിസ്റ്റ് — {twist}. {object} ആയിരുന്നു സാക്ഷി!", "എല്ലാവരും ചിരിച്ച് മറിഞ്ഞു. ചായ തണുത്താലും ചിരി ചൂടായിരുന്നു!", "{moral} നിങ്ങൾക്കും ഇങ്ങനെ പറ്റിയിട്ടുണ്ടോ? കമന്റ് ചെയ്യൂ, ഫോളോ ചെയ്യൂ!"],
  },
  {
    id: "betta-daily", name: "Betta Fish Daily", mal: "ബെറ്റ മീൻ", time: "18:30", durMin: 30, durMax: 60, durDefault: 45,
    accent: "#06a8d7", img: bettaImg, seed: "BETTA-001",
    lock: "Stunning blue and red betta fish with flowing fins in a planted aquarium, bubbles, soft blue light, photoreal 3D render, vertical 9:16, no text, no logos",
    voice: "Calm clear English/Manglish, gentle pace, rate 0.95", lang: "en-IN", categoryId: "15", madeForKids: false,
    disclaimer: "General betta care education only. Always research your fish's needs and consult an aquatic vet for health issues.",
    today: { title: "Betta Flaring: Happy or Angry?", hook: "Your betta is NOT always angry!", thumb: "HAPPY OR ANGRY?", duration: 45 },
    settings: ["a planted 20-litre tank", "near the floating plants", "the betta's bubble nest corner", "a calm blackwater setup", "beside the almond leaf", "the feeding corner", "a sponge-filter tank", "near the resting leaf hammock", "the morning light side of the tank", "a jungle-style aquascape", "the betta's favourite cave", "a shallow breeding-free display tank", "near gentle water flow", "the mirror-training spot", "a tannin-tinted tank", "the top water surface"],
    problems: ["flaring at its own reflection", "building a bubble nest but no mate around", "sleeping sideways on a leaf", "refusing pellets one morning", "chasing its tail in circles", "hiding after a water change", "making bubbles at the surface", "darkening colours at night", "hovering near the filter", "jumping at feeding time", "resting at the bottom briefly", "following your finger along the glass", "flaring at a snail neighbour", "ignoring a new decoration", "gulping air at the surface", "showing stress stripes after travel"],
    twists: ["flaring is exercise and communication, in short sessions", "a bubble nest means conditions feel safe", "the labyrinth organ lets bettas breathe surface air", "resting leaves save energy for heavy fins", "varied diet keeps colours bright", "stable warm water matters more than fancy decor", "gentle flow protects long fins", "tannins from almond leaves mimic natural habitat", "a lid prevents surprise jumps", "routine feeding builds trust", "dim evening light signals rest time", "plants give hiding spots and confidence", "short mirror sessions, then rest", "clean conditioned water prevents most issues", "each betta has its own personality"],
    objects: ["an Indian almond leaf", "a leaf hammock", "floating salvinia", "a sponge filter", "a betta mirror", "frozen bloodworms", "a thermometer", "water conditioner", "a feeding ring", "anubias plant", "a ceramic cave", "a turkey baster for spot cleaning", "a tank lid", "pellets soaked before feeding", "a soft LED light", "driftwood"],
    morals: ["Calm water, happy betta!", "Observe first, react second!", "Small tank care, daily love!", "Your betta talks — learn its language!", "Stable routine beats fancy gadgets!", "Healthy fins, happy fish!"],
    titleTpl: ["Betta {P}?", "Why Your Betta Is {P}", "Betta Fact: {T}", "Is This Normal? Betta Edition"],
    hookTpl: ["Your betta is NOT always angry!", "Stop doing this to your betta!", "This betta behaviour is normal!", "Betta owners, watch this!"],
    thumbTpl: ["HAPPY OR ANGRY?", "BETTA FACT!", "IS IT NORMAL?", "STOP THIS!", "BUBBLE NEST!"],
    hashtags: ["#BettaFish", "#BettaDaily", "#BettaCare", "#AquariumLife", "#FishKeeping", "#BettaLover", "#PlantedTank", "#Aquascape", "#FishFacts", "#BettaCommunity", "#AquariumHobby", "#TropicalFish", "#FishTank", "#YouTubeShorts", "#ReelsIndia"],
    keywords: ["betta fish care facts", "betta flaring meaning", "betta bubble nest", "betta behaviour explained"],
    lines: ["{hook} Look at this — in {setting}, our betta is {problem}.", "Many keepers panic here. But watch closely: this behaviour has a reason.", "Here is the fact: {twist}. {object} can help your setup too.", "Remember, general care education only — stable, warm, conditioned water and observation come first.", "{moral} Does your betta do this? Comment below and follow for tomorrow's betta fact!"],
  },
  {
    id: "horror-comedy", name: "Horror Comedy", mal: "പ്രേതക്കഥ ചിരി", time: "20:30", durMin: 45, durMax: 90, durDefault: 60,
    accent: "#1db954", img: horrorImg, seed: "PRETHAM-001",
    lock: "Funny friendly ghost wearing white mundu and sunglasses, holding a tea glass, scared expression, old Kerala tharavadu house at night, moonlight, 3D comic horror, vertical 9:16, no gore, no text, no logos",
    voice: "Spooky-then-silly Manglish male, whisper to scream to laugh, rate 1.02", lang: "ml-IN", categoryId: "23", madeForKids: false,
    disclaimer: "Family horror-comedy. Fictional ghost, no gore, no real paranormal claims.",
    today: { title: "പ്രേതം ചായ കുടിച്ചപ്പോൾ!", hook: "പ്രേതത്തിന് പേടി എലിയെ!", thumb: "പ്രേതം പേടിച്ചു!", duration: 60 },
    settings: ["പഴയ തറവാട്ടിലെ ഇടനാഴിയിൽ", "അർദ്ധരാത്രി അടുക്കളയിൽ", "മാവിൻ ചുവട്ടിൽ", "കിണറ്റിൻകരയിൽ", "പൂട്ടിയ മുറിയുടെ മുന്നിൽ", "മഴയുള്ള രാത്രി ഉമ്മറത്ത്", "പഴയ ലൈബ്രറിയിൽ", "തട്ടിൻപുറത്ത്", "കുളക്കരയിൽ", "വാഴത്തോട്ടത്തിൽ", "പഴയ ബസ് സ്റ്റോപ്പിൽ", "അമ്പലവഴിയിൽ", "ഇരുണ്ട പടിക്കെട്ടിൽ", "മുളങ്കാട്ടിൽ", "പഴയ സിനിമാ തിയേറ്ററിൽ", "ചായക്കട അടച്ച ശേഷം"],
    problems: ["പ്രേതം ചായ കുടിക്കാൻ വന്നു", "വാതിൽ തനിയെ തുറന്നു", "അടുക്കളയിൽ പാത്രം വീണു", "പ്രേതത്തിന് എലിയെ പേടി", "ലൈറ്റ് മിന്നിമറഞ്ഞു", "ആരോ പേര് വിളിച്ചു", "പ്രേതം വൈഫൈ പാസ്‌വേഡ് ചോദിച്ചു", "കണ്ണാടിയിൽ നിഴൽ മാത്രം", "പ്രേതത്തിന് ഇരുട്ടിനെ പേടി", "പഴയ റേഡിയോ തനിയെ പാടി", "പ്രേതം മൊബൈൽ ചാർജ് ചോദിച്ചു", "പടികൾ കയറുന്ന ശബ്ദം", "പ്രേതം പഴംപൊരി മോഷ്ടിച്ചു", "പൂച്ച പ്രേതത്തെ നോക്കി നിന്നു", "പ്രേതം ഉറങ്ങാൻ സ്ഥലം ചോദിച്ചു", "മഴയത്ത് കുട തനിയെ നടന്നു"],
    twists: ["പ്രേതം തന്നെ പേടിച്ച് ഓടി", "ശബ്ദം പൂച്ചയുടേതായിരുന്നു", "എലി വന്നപ്പോൾ പ്രേതം മേശപ്പുറത്ത് കയറി", "ചായ കുടിച്ച് പ്രേതം കൂട്ടുകാരനായി", "അമ്മൂമ്മ വന്നപ്പോൾ പ്രേതം മര്യാദക്കാരനായി", "ലൈറ്റ് വന്നപ്പോൾ എല്ലാം സാധാരണ", "പ്രേതം സെൽഫി ചോദിച്ചു", "പഴംപൊരി പങ്കുവെച്ച് സമാധാനമായി", "പ്രേതത്തിന് പാട്ട് കേട്ടാൽ ഉറക്കം വരും", "കുട്ടി പറഞ്ഞ തമാശയിൽ പ്രേതം ചിരിച്ചു", "പ്രേതം വഴി തെറ്റി വന്നതായിരുന്നു", "മൊബൈൽ ടോർച്ച് എല്ലാ പേടിയും മാറ്റി", "പ്രേതം നന്ദി പറഞ്ഞ് മാഞ്ഞു", "രാവിലെ ആയപ്പോൾ പ്രേതം ഡ്യൂട്ടി കഴിഞ്ഞു"],
    objects: ["ഒരു ഗ്ലാസ് ചായ", "പഴയ ടോർച്ച്", "മെഴുകുതിരി", "പഴംപൊരി", "കറുത്ത പൂച്ച", "പഴയ റേഡിയോ", "കുട", "ചങ്ങല ശബ്ദം", "മുല്ലപ്പൂ മണം", "പഴയ ഫോട്ടോ", "മൊബൈൽ ഫോൺ", "വാഴയില", "കണ്ണട", "തോർത്ത്", "മണി", "പഴയ താക്കോൽ"],
    morals: ["പേടിയും ചിരിയും ഒരുമിച്ച് വരും!", "പ്രേതത്തിനും ചായ വേണം!", "ധൈര്യം ഉണ്ടെങ്കിൽ ഇരുട്ടും ചിരിക്കും!", "എല്ലാ ശബ്ദവും പ്രേതമല്ല!", "കൂട്ടുകാരൻ ആയാൽ പ്രേതവും പാവം!", "രാത്രി ചിരി, രാവിലെ കഥ!"],
    titleTpl: ["പ്രേതം {S}!", "{O} കണ്ടപ്പോൾ പ്രേതം!", "അർദ്ധരാത്രി പ്രേതക്കഥ!", "പ്രേതത്തിന് എന്ത് പറ്റി?"],
    hookTpl: ["പ്രേതത്തിന് പേടി എലിയെ!", "അർദ്ധരാത്രി ആരാണ് വന്നത്?", "പ്രേതം ചായ ചോദിച്ചു!", "ഇരുട്ടിൽ ആ ശബ്ദം എന്താണ്?"],
    thumbTpl: ["പ്രേതം പേടിച്ചു!", "ചായ കുടിച്ച പ്രേതം!", "എലി വന്നു!", "അർദ്ധരാത്രി!", "പ്രേതം ഓടി!"],
    hashtags: ["#HorrorComedy", "#MalayalamHorrorComedy", "#PrethamStory", "#FunnyGhost", "#ManglishComedy", "#KeralaHorror", "#GhostComedy", "#FamilyHorror", "#MalayalamReels", "#ComedyShorts", "#TharavaduStory", "#NightComedy", "#Pretham", "#YouTubeShorts", "#ReelsMalayalam"],
    keywords: ["Malayalam horror comedy", "funny ghost story Malayalam", "pretham comedy shorts", "family horror comedy Kerala"],
    lines: ["{hook} അർദ്ധരാത്രി... {setting} ഒരു നിഴൽ നീങ്ങി!", "{problem}. വീട്ടുകാർ വിറച്ചു, പൂച്ച മാത്രം നോക്കി നിന്നു.", "പക്ഷേ ട്വിസ്റ്റ് കേൾക്കൂ — {twist}. {object} ആയിരുന്നു എല്ലാത്തിനും കാരണം!", "പേടി മാറി, ചിരി പൊട്ടി. പ്രേതം സൺഗ്ലാസ് വെച്ച് പോസ് ചെയ്തു!", "{moral} നിങ്ങൾ പേടിച്ചോ ചിരിച്ചോ? കമന്റ് ചെയ്യൂ — നാളെ രാത്രി വീണ്ടും കാണാം!"],
  },
];
const MONO = { id: "monopoly-first", name: "Monopoly First — Mono Chettan", seed: "MONO-001", img: monoImg, accent: "#e63946" };

/* ================= SocialHub channel profiles (7) ================= */
interface ChannelProfile {
  id: string; name: string; niche: string; lock: string; seed: string; time: string; img: string; accent: string; paused?: boolean;
}
const CHANNEL_PROFILES: ChannelProfile[] = [
  ...CHANNELS.map((c) => ({ id: c.id, name: c.name, niche: c.mal, lock: c.lock, seed: c.seed, time: c.time, img: c.img, accent: c.accent })),
  { id: "all-stories", name: "All-Stories Long-Form", niche: "Sunday long-form · all 9 story types", lock: "Genre hero per story type — Romance, Mystery, Sci-Fi, Horror… character lock per package", seed: "ALLSTORY-001", time: "21:00", img: detectiveImg, accent: "#8b5cf6" },
  { id: "monopoly-test", name: "Monopoly First — Mono Chettan", niche: "Channel 00 · TEST · paused, not in daily 5", lock: "Mono Chettan hero character, Monopoly board world", seed: "MONO-001", time: "—", img: monoImg, accent: "#e63946", paused: true },
];
const profileFor = (channelId: string) => CHANNEL_PROFILES.find((p) => p.id === channelId) ?? CHANNEL_PROFILES[5];

/* ================= X / Telegram renditions ================= */
export function xPostFor(hook: string, hashtags: string[]): string {
  const tags = hashtags.slice(0, 4).join(" ");
  let text = `${hook} ${tags}`.trim();
  if (text.length > 280) text = `${hook.slice(0, Math.max(0, 277 - tags.length))}… ${tags}`.slice(0, 280);
  return text;
}
export function telegramPostFor(channel: string, title: string, hook: string, timeIST: string, hashtags: string[]): string {
  return `📺 ${channel}\n🎬 ${title}\n${hook}\n🕘 ${timeIST} IST\n${hashtags.slice(0, 8).join(" ")}`;
}

/* ================= Generator (deterministic, no duplication) ================= */
function hashSeed(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed: number) { let a = seed; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const todayIST = () => new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const dueIST=(date:string,time:string,now=Date.now())=>{const at=Date.parse(`${date}T${time || "00:00"}:00+05:30`);return Number.isFinite(at)&&at<=now};
const parseDate = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const dayOfYear = (s: string) => { const d = parseDate(s); return Math.floor((d.getTime() - new Date(d.getFullYear(), 0, 0).getTime()) / 86400000); };
export const fingerprintOf = (title: string, hook: string, core: string) =>
  hashSeed(`${title}|${hook}|${core}`.toLowerCase().replace(/\s+/g, " ").trim()).toString(16).padStart(8, "0");

export interface Scene { label: string; time: string; start: number; end: number; dialogue: string; caption: string; visual: string; camera: string; sfx: string }
export interface Episode {
  episodeId: string; channelId: string; date: string; dayOfYear: number; variant: number;
  title: string; titles: string[]; hook: string; thumbnailText: string; durationSec: number; publishTimeIST: string;
  core: string; fingerprint: string; scenes: Scene[]; status: string;
  seo: { caption: string; description: string; hashtags: string[]; tags: string; primaryKeyword: string; secondaryKeywords: string[]; pinnedComment: string; bestPostTime: string; score: number; xPost: string; telegramPost: string };
}
const SCENE_LABELS = ["HOOK", "SETUP", "TWIST", "PAYOFF", "CTA / LOOP"];
const CAMERAS = ["Crash zoom into face", "Slow push-in", "Whip pan + snap zoom", "Warm tracking shot", "Crane-up hero reveal"];
const SFX = ["Record scratch + sting", "Soft ambient bed", "Comic boing / whoosh", "Warm chime", "Loop sting + pop"];

function generateEpisode(ch: Channel, dateStr: string, variant: number, todayStr: string): Episode {
  const doy = dayOfYear(dateStr);
  const r = rng(hashSeed(`${ch.id}|${dateStr}|ep${doy}|salt${variant}`));
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const setting = pick(ch.settings), problem = pick(ch.problems), twist = pick(ch.twists), object = pick(ch.objects), moral = pick(ch.morals);
  const isTodayExact = dateStr === todayStr && variant === 0;
  const vars = { s: setting, p: problem, t: twist, o: object, S: setting, P: problem, T: twist, O: object };
  let title = P(pick(ch.titleTpl), vars).slice(0, 50);
  let hook = pick(ch.hookTpl);
  let thumb = pick(ch.thumbTpl);
  let duration = ch.durMin + Math.floor(r() * (ch.durMax - ch.durMin + 1));
  if (isTodayExact) { title = ch.today.title; hook = ch.today.hook; thumb = ch.today.thumb; duration = ch.today.duration; }
  const core = `${setting} :: ${problem} :: ${twist} :: ${object}`;
  const bounds = [0, 3, Math.round(duration * 0.32), Math.round(duration * 0.62), Math.round(duration * 0.85), duration];
  const lineVars = { hook, setting, problem, twist, object, moral };
  const captions = [hook.toUpperCase().slice(0, 42), setting.toUpperCase().slice(0, 42), "TWIST! 😱", moral.toUpperCase().slice(0, 42), "FOLLOW · NAALE VEENDUM!"];
  const scenes: Scene[] = ch.lines.map((line, i) => ({
    label: SCENE_LABELS[i], start: bounds[i], end: bounds[i + 1], time: `${bounds[i]}–${bounds[i + 1]}s`,
    dialogue: P(line, lineVars), caption: captions[i],
    visual: `${ch.lock}. Scene ${i + 1} (${SCENE_LABELS[i]}): ${setting}; ${problem}; beat: ${twist}; prop: ${object}. Seed ${ch.seed}. Negative: ${NEG}.`,
    camera: CAMERAS[i], sfx: SFX[i],
  }));
  const titles = [title, P(ch.titleTpl[(hashSeed(title) + 1) % ch.titleTpl.length], vars).slice(0, 50), `${hook} 😱`.slice(0, 50)];
  const seo = {
    caption: `${hook} 😱 ${title}\n${moral}\n${ch.hashtags.slice(0, 8).join(" ")}`,
    description: `${title}\n${hook}\nDaily ${ch.name} — new episode every day at ${ch.time} IST. Today: ${setting}; ${twist}.\n${ch.disclaimer}\nAI-generated visuals/voice disclosure: this video contains AI-generated content.\n\n${ch.hashtags.join(" ")}`,
    hashtags: ch.hashtags,
    tags: [...ch.keywords, ch.name.toLowerCase(), setting, "daily shorts", "9:16 reels"].join(", "),
    primaryKeyword: ch.keywords[0], secondaryKeywords: ch.keywords.slice(1),
    pinnedComment: ch.id === "betta-daily" ? "Does your betta do this too? Tell us below! 🐠" : "നിങ്ങൾക്ക് എന്ത് തോന്നി? കമന്റ് ചെയ്യൂ! 👇",
    bestPostTime: `${ch.time} IST daily (staggered slot)`,
    score: 84 + Math.floor(r() * 14),
    xPost: xPostFor(hook, ch.hashtags),
    telegramPost: telegramPostFor(ch.name, title, hook, ch.time, ch.hashtags),
  };
  return {
    episodeId: `${ch.id}-${dateStr}`, channelId: ch.id, date: dateStr, dayOfYear: doy, variant,
    title, titles, hook, thumbnailText: thumb, durationSec: duration, publishTimeIST: ch.time,
    core, fingerprint: fingerprintOf(title, hook, core), scenes, status: "Ready", seo,
  };
}
const comboCount = (ch: Channel) => ch.settings.length * ch.problems.length * ch.twists.length * ch.objects.length * ch.morals.length;

/* ================= Records API ================= */
interface SavedRecord { id: string; value: Record<string, any> }
function episodeValue(ep: Episode, platforms: Record<string, { status: string }>) {
  return {
    episodeId: ep.episodeId, channelId: ep.channelId, date: ep.date, dayOfYear: ep.dayOfYear,
    title: ep.title, hook: ep.hook, thumbnailText: ep.thumbnailText, durationSec: ep.durationSec,
    publishTimeIST: ep.publishTimeIST, caption: ep.seo.caption, hashtags: ep.seo.hashtags, tags: ep.seo.tags,
    xPost: ep.seo.xPost, telegramPost: ep.seo.telegramPost,
    keywords: [ep.seo.primaryKeyword, ...ep.seo.secondaryKeywords], scenes: ep.scenes,
    fingerprint: ep.fingerprint, status: ep.status, platforms,
  };
}

/* ================= Helpers ================= */
function copyText(text: string): boolean {
  const ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
  document.body.appendChild(ta); ta.select(); let ok = false;
  try { ok = document.execCommand("copy"); } catch { ok = false; }
  document.body.removeChild(ta); return ok;
}
function download(name: string, content: string | Blob, type = "text/plain") {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const url = URL.createObjectURL(blob); const a = document.createElement("a");
  a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}
const envSuffix = (id: string) => id.toUpperCase().replace(/-/g, "_");
const thumbWords = (t: string) => t.split(/\s+/).filter((w) => /[A-Za-z\u0D00-\u0D7F]/.test(w) && w.replace(/[^A-Za-z\u0D00-\u0D7F]/g, "").length > 1).length;

interface ChanConfig { youtubeId: string; instagramId: string; facebookPageId: string; xHandle: string; telegramHandle: string; connection: string }
const emptyConfig = (): ChanConfig => ({ youtubeId: "", instagramId: "", facebookPageId: "", xHandle: "", telegramHandle: "", connection: "not-connected" });
const HANDLE_FIELDS = [
  ["youtubeId", "YouTube"], ["instagramId", "Instagram"], ["facebookPageId", "Facebook"], ["xHandle", "X"], ["telegramHandle", "Telegram"],
] as const;

function qaGates(ch: Channel, ep: Episode, cfg: ChanConfig, ledgerFps: Set<string>) {
  const connected = cfg.connection === "connected-n8n";
  return [
    { label: "Rendered resolution 9:16 · 1080×1920 — not yet verified", pass: false, fix: "FFmpeg scale/crop to 1080x1920" },
    { label: `Duration ${ep.durationSec}s within 30–90s (channel ${ch.durMin}–${ch.durMax}s)`, pass: ep.durationSec >= 30 && ep.durationSec <= 90 && ep.durationSec >= ch.durMin && ep.durationSec <= ch.durMax, fix: "Re-time scenes / regenerate" },
    { label: "Audio present + loudness −14 LUFS — not yet verified", pass: false, fix: "Re-run TTS + loudnorm in n8n" },
    { label: "Scene caption text present (not burned-video verification)", pass: ep.scenes.every((s) => s.caption.length > 0), fix: "Re-run Whisper captions" },
    { label: `Thumbnail text ≤3 words (“${ep.thumbnailText}”)`, pass: thumbWords(ep.thumbnailText) <= 3, fix: "Shorten thumbnail text" },
    { label: `Title ≤50 chars (${ep.title.length})`, pass: ep.title.length <= 50, fix: "Trim title" },
    { label: `Hashtags present (${ep.seo.hashtags.length})`, pass: ep.seo.hashtags.length >= 10, fix: "Regenerate SEO pack" },
    { label: ch.madeForKids ? "Package policy: madeForKids = true (Kids Story)" : "Package policy: madeForKids = false", pass: true, fix: "Set status.madeForKids in upload payload" },
    { label: "AI-content disclosure in description", pass: ep.seo.description.includes("AI-generated"), fix: "Append disclosure line" },
    { label: `Fingerprint unique (${ep.fingerprint})`, pass: !ledgerFps.has(ep.fingerprint), fix: "Auto-regenerate with salt+1" },
    { label: `X post ≤280 chars (${ep.seo.xPost.length}/280) + Telegram post ready`, pass: ep.seo.xPost.length <= 280 && ep.seo.telegramPost.length > 0, fix: "Regenerate SEO pack (xPost/telegramPost)" },
    { label: connected ? "External setup self-reported; authorization unverified" : "External authorization not verified", pass: false, fix: "Connect in n8n (API + n8n blueprint tab), then mark Connected" },
  ];
}

/* ================= n8n ================= */
const agentPrompt = (ch: Channel) => `You are the daily agent for "${ch.name}" (${ch.id}), posting ${ch.time} IST, ${ch.durMin}-${ch.durMax}s vertical 9:16.
CHARACTER LOCK ${ch.seed} (never change): ${ch.lock}
NEGATIVE: ${NEG}
VOICE: ${ch.voice}
${ch.disclaimer}
Write ONE new episode different from the last 30 ledger titles/fingerprints. Hook in first 3s. Scenes: Hook 0-3s, Setup, Twist, Payoff, CTA/loop repeating the hook.
SEO: 3 titles <50 chars, thumbnail max 3 words, caption, description (with disclosure${ch.id === "betta-daily" ? " + care disclaimer" : ""}), 15 hashtags, tags, keywords, pinned comment.
Return strict JSON {episodeId:"${ch.id}-{date}",channelId:"${ch.id}",date,dayOfYear,title,hook,thumbnailText,durationSec,publishTimeIST:"${ch.time}",scenes:[{label,time,dialogue,caption,visual,camera,sfx}],seo:{...,xPost (max 280 chars, hook + hashtags),telegramPost (channel, title, hook, time IST, hashtags)},fingerprint,status:"Ready"}`;

const N8N_NODES = [
  { name: "Schedule Triggers ×5", type: "n8n-nodes-base.scheduleTrigger", purpose: "Staggered daily fires: 06:00 / 07:30 / 13:00 / 18:30 / 20:30 Asia/Kolkata — one channel per trigger.", config: "Cron: 0 6 * * * · 30 7 * * * · 0 13 * * * · 30 18 * * * · 30 20 * * * · Timezone Asia/Kolkata" },
  { name: "Loop 5 Channels", type: "n8n-nodes-base.splitInBatches", purpose: "Processes one channel at a time so a failure never blocks the other four.", config: "Batch size 1 · channel config from Set node / ledger" },
  { name: "Dedupe Ledger Check", type: "n8n-nodes-base.httpRequest", purpose: "GET episode by episodeId {channelId}-{date}; check fingerprint + title against ledger. Collision → salt+1 regenerate.", config: "If episodeId exists with platform published → skip that platform (idempotent retry)" },
  { name: "AI Agent: Story (per channel)", type: "@n8n/n8n-nodes-langchain.agent", purpose: "Writes today's unique episode using the per-channel system prompt + last 30 titles to avoid repeats.", config: "Temperature 0.9 · strict JSON output · prompts copyable below" },
  { name: "Character Lock", type: "n8n-nodes-base.code", purpose: "Prepends the locked seed prompt (BRAIN-001 / APPU-001 / CHAYA-001 / BETTA-001 / PRETHAM-001) to every visual.", config: "prompt = LOCK[seed] + scene.visual; negative appended" },
  { name: "TTS Voice", type: "n8n-nodes-base.httpRequest", purpose: "Locked voice per channel speaks the script.", config: "POST {{$env.TTS_ENDPOINT}}/synthesize · voice per channel · loudnorm −14 LUFS" },
  { name: "Scene Images", type: "n8n-nodes-base.httpRequest", purpose: "Vertical 1080×1920 scene images from locked prompts.", config: "FLUX · seed fixed per character · Authorization: Bearer {{$env.FLUX_API_KEY}}" },
  { name: "FFmpeg Render 1080×1920", type: "n8n-nodes-base.executeCommand", purpose: "Ken Burns, burned captions, music ducking, H.264 9:16 export, duration gate 30–90s.", config: "ffmpeg -vf scale=1080:1920,zoompan… -c:v libx264 -c:a aac episode.mp4" },
  { name: "Whisper Captions", type: "n8n-nodes-base.httpRequest", purpose: "Word-timed captions → burned subtitles + SRT for YouTube captions insert.", config: "Whisper large-v3 · word_timestamps true" },
  { name: "QA Gate (IF)", type: "n8n-nodes-base.if", purpose: "All gates must pass (spec, duration, audio, captions, thumb ≤3 words, title ≤50, hashtags, madeForKids, AI disclosure, fingerprint). Fail → HOLD + auto-fix/regenerate, never publish broken.", config: "IF all gates true → publish branch; else → regenerate (max 3) → evergreen backup episode" },
  { name: "Story Mode Branch (IF mode=long)", type: "n8n-nodes-base.if", purpose: "AI Studio Pro payload carries storyType, visualStyle, mode, language. IF mode=long → long-form branch; ELSE → shorts branch to all 3 platforms.", config: "IF {{$json.mode}} == 'long' → Long-Form Chunk Loop; else → Public Storage → YT Shorts + IG Reels + FB Reels" },
  { name: "Long-Form Chunk Loop + Stitch + Teaser", type: "n8n-nodes-base.splitInBatches", purpose: "Renders 5-minute chunks with checkpoint/resume (a failed chunk never restarts the whole video), stitches, adds chapters every ~5 min, uploads YouTube long-form only, then auto-cuts one 30–90s teaser Short/Reel from the strongest hook scene to Shorts/Reels.", config: "Loop chunks of 5 min → checkpoint per chunk in ledger → ffmpeg concat → chapters in description → YouTube long upload → teaser branch (YT Shorts + IG + FB)" },
  { name: "Public Storage Upload", type: "n8n-nodes-base.httpRequest", purpose: "Uploads MP4 + thumbnail to public storage/CDN — Instagram needs a public video_url.", config: "PUT {{$env.STORAGE_BUCKET}}/episodes/{episodeId}.mp4 → public URL" },
  { name: "YouTube Resumable Upload", type: "n8n-nodes-base.httpRequest", purpose: "POST resumable session, PUT bytes, then thumbnails.set. One OAuth consent per channel/brand account.", config: "POST https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status · OAuth2 scope https://www.googleapis.com/auth/youtube.upload + https://www.googleapis.com/auth/youtube.force-ssl · token from {{$env.YT_REFRESH_TOKEN_<CHANNEL>}}" },
  { name: "Instagram Container → Poll → Publish", type: "n8n-nodes-base.httpRequest", purpose: "Create REELS container with public video_url, poll status_code until FINISHED, then media_publish.", config: "POST https://graph.facebook.com/v21.0/{ig-user-id}/media → GET /{container-id}?fields=status_code → POST /{ig-user-id}/media_publish · token {{$env.IG_ACCESS_TOKEN_<CHANNEL>}}" },
  { name: "Facebook Reels 3-Phase", type: "n8n-nodes-base.httpRequest", purpose: "start → upload bytes to rupload → finish PUBLISHED. Pages only, 9:16, 3–90s.", config: "POST https://graph.facebook.com/v21.0/{page-id}/video_reels upload_phase=start|finish · Authorization: OAuth {{$env.META_PAGE_TOKEN_<CHANNEL>}}" },
  { name: "X Post + Video Upload", type: "n8n-nodes-base.httpRequest", purpose: "Posts xPost (≤280 chars) with the video: chunked media upload, then create post. Needs X API access on the channel's X account.", config: "POST https://api.x.com/2/tweets {text: {{$json.xPost}}, media:{media_ids:[...]}} · media upload via https://upload.twitter.com/1.1/media/upload.json (INIT/APPEND/FINALIZE) · OAuth1/OAuth2 from {{$env.X_ACCESS_TOKEN_<CHANNEL>}} · idempotency key episodeId+x" },
  { name: "Telegram Send (Bot)", type: "n8n-nodes-base.httpRequest", purpose: "Sends the video + telegramPost caption to the channel. The bot must be a channel admin; bot token lives only in the n8n vault.", config: "POST https://api.telegram.org/bot{{$env.TELEGRAM_BOT_TOKEN}}/sendVideo {chat_id: @channelusername, video: public_url, caption: {{$json.telegramPost}}} · idempotency key episodeId+telegram" },
  { name: "Per-Platform Status Callback", type: "n8n-nodes-base.httpRequest", purpose: "After each platform branch, writes platforms.{platform}.status back to the ledger (published + external ID, or failed + error). Per-platform error isolation: one platform failing never blocks the other four.", config: "PATCH ledger by episodeId · idempotency key episodeId+platform · branches run with Continue On Fail" },
  { name: "Ledger Update", type: "n8n-nodes-base.httpRequest", purpose: "Writes external video IDs + per-platform status for YouTube, Instagram, Facebook, X and Telegram. Retry only the failed platform; never re-upload a published one.", config: "Upsert by episodeId · per-platform idempotency key episodeId+platform" },
  { name: "Error Trigger → Retry / DLQ / Alert", type: "n8n-nodes-base.errorTrigger", purpose: "Per-platform retry with backoff 1m/5m/15m/1h, then dead-letter queue + alert. One platform's failure never blocks others. 7 evergreen backups per channel cover a failed render.", config: "Retry policy on HTTP nodes · DLQ sheet/table · alert webhook {{$env.ALERT_WEBHOOK_URL}}" },
];
function buildWorkflow() {
  const nodes = N8N_NODES.map((n, i) => ({
    parameters: n.name.startsWith("Schedule")
      ? { rule: { interval: [{ field: "cronExpression", expression: "0 6 * * *" }, { field: "cronExpression", expression: "30 7 * * *" }, { field: "cronExpression", expression: "0 13 * * *" }, { field: "cronExpression", expression: "30 18 * * *" }, { field: "cronExpression", expression: "30 20 * * *" }] }, timezone: "Asia/Kolkata", notes: n.config }
      : { notes: `${n.purpose}\n${n.config}` },
    id: `cc-node-${i + 1}`, name: n.name, type: n.type, typeVersion: 1,
    position: [240 + (i % 4) * 320, 300 + Math.floor(i / 4) * 230],
  }));
  const connections: Record<string, unknown> = {};
  N8N_NODES.forEach((n, i) => { if (i < N8N_NODES.length - 1) connections[n.name] = { main: [[{ node: N8N_NODES[i + 1].name, type: "main", index: 0 }]] }; });
  return {
    name: "5-CHANNEL CONTROL CENTER — planning blueprint (not executable)",
    active: false,
    kind: "socialhub.n8n.blueprint.v1",
    warning: "Unconfigured architecture notes only. Not a deployable workflow. No provider capability or connection is verified.",
    nodes, connections, settings: { timezone: "Asia/Kolkata", executionOrder: "v1" },
    meta: {
      channels: CHANNELS.map((c) => ({ channelId: c.id, publishTimeIST: c.time, seed: c.seed, duration: `${c.durMin}-${c.durMax}s`, madeForKids: c.madeForKids })),
      note: "Secrets only as n8n credentials / {{$env.*}} expressions. Never paste tokens into the studio app.",
      agentPrompts: Object.fromEntries(CHANNELS.map((c) => [c.id, agentPrompt(c)])),
      aiStudioPro: {
        payloadFields: ["storyType", "visualStyle", "mode", "language", "idea", "durationSec", "teaserDurationSec", "fingerprint", "episodeId", "xPost", "telegramPost"],
        socialhub: {
          platforms: ["youtube", "instagram", "facebook", "x", "telegram"],
          renditionsPerPackage: 5,
          errorIsolation: "Each platform branch runs Continue On Fail — one platform failing never blocks the others.",
          idempotency: "episodeId+platform",
          retry: "Backoff 1m/5m/15m/1h per platform, then DLQ + alert.",
          statusCallback: "platforms.{platform}.status updated in the ledger after every attempt.",
          xNode: "Chunked media upload + POST /2/tweets with xPost (≤280 chars). X API access required.",
          telegramNode: "Bot sendVideo with telegramPost caption; bot must be channel admin; token only in n8n vault.",
        },
        storyTypes: STORY_TYPES.map((t) => ({ storyType: t.name, route: t.route, safety: t.safety, music: t.music })),
        longFormBranch: "IF mode=long: 5-min chunk loop with checkpoint/resume → stitch → chapters every ~5 min → YouTube long-form upload only → auto teaser Short/Reel (30–90s) branch to Shorts/Reels. ELSE shorts branch: 30–90s 9:16 to YouTube Shorts + Instagram Reels + Facebook Reels.",
        storyTypeAgentPrompts: Object.fromEntries(STORY_TYPES.map((t) => [t.name, storyAgentPrompt(t.name)])),
      },
    },
  };
}

/* ================= Small UI ================= */
function CopyBtn({ text, label = "Copy", k, copied, setCopied }: { text: string; label?: string; k: string; copied: string; setCopied: (s: string) => void }) {
  return (
    <button onClick={() => { if (copyText(text)) { setCopied(k); setTimeout(() => setCopied(""), 1600); } }}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--line)] bg-black/30 px-3 py-1.5 text-xs font-bold text-[var(--gold2)] transition hover:border-[var(--gold)] active:scale-95">
      {copied === k ? <Check size={13} /> : <Copy size={13} />} {copied === k ? "Copied!" : label}
    </button>
  );
}
const card = "rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5 shadow-[0_18px_40px_rgba(0,0,0,.35)]";
function SectionTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-display text-base tracking-wide text-[var(--cream)] sm:text-lg">{children}</h2>{right}
    </div>
  );
}
const TABS = [
  { id: "social", label: "SocialHub Feed", icon: LayoutGrid },
  { id: "today", label: "Factory Channels", icon: Clapperboard },
  { id: "studio", label: "Story Template Studio", icon: Sparkles },
  { id: "plan", label: "Ledger 365", icon: CalendarDays },
  { id: "api", label: "API + n8n blueprint", icon: PlugZap },
] as const;
type TabId = (typeof TABS)[number]["id"] | "qa" | "n8n" | "overview" | "drafts" | "pipeline" | "platforms12" | "aifactory" | "codeo" | "media" | "exports" | "settings" | "automation" | "operations";
type SocialView = "feed" | "explore" | "inbox" | "channels";
interface StudioPreset { idea: string; storyType: string; target: string; platform: string }

/* ================= AI STUDIO PRO — ALL STORIES ================= */
type StoryMode = "shorts" | "long";
interface StoryTypeDef {
  name: string; icon: string; music: string; route: string; autoChannel: string; safety: string;
  hero: string; partner: string; setting: string; twist: string; hook: string; thumb: string; voice: string;
}
const STORY_TYPES: StoryTypeDef[] = [
  { name: "Drama", icon: "🎭", music: "Emotional piano + strings, warm swell at payoff", route: "All-Stories / Daily Humour", autoChannel: "all-stories", safety: "Family-safe emotional beats", hero: "Meera, a schoolteacher in her 30s, maroon sari, determined eyes", partner: "her estranged father, silver moustache, checked shirt", setting: "a rain-washed Kerala family home", twist: "the letter nobody opened for 20 years", hook: "20 saal purana letter aaj khula!", thumb: "WOH LETTER?!", voice: "Warm emotional narration, pauses before reveals" },
  { name: "Romance", icon: "💕", music: "Soft romantic piano + flute, gentle rain ambience", route: "All-Stories only (adult)", autoChannel: "all-stories", safety: "Adult lane — NEVER Kids, madeForKids=false", hero: "Anaya, late 20s, teal kurti, holding a brass umbrella", partner: "Rohan, late 20s, cream shirt, sketchbook under his arm", setting: "Kerala backwaters at golden hour, houseboat passing", twist: "the umbrella they shared belonged to both their grandparents", hook: "Ek umbrella, do ajnabi, ek kahani!", thumb: "PEHLI BAARISH", voice: "Soft, smiling, unhurried romantic narration" },
  { name: "Horror", icon: "👻", music: "Dark suspense drone, distant bell, silence before scares", route: "Horror Comedy (soft) / All-Stories (dark)", autoChannel: "horror-comedy", safety: "Soft version for daily channel; dark only on All-Stories", hero: "Kiran, 20s, torch in hand, nervous grin", partner: "the friendly mundu ghost with sunglasses", setting: "an old tharavadu house at midnight", twist: "the ghost is scared of the same sound", hook: "Aadhi raat ko woh awaaz phir aayi!", thumb: "WOH AWAAZ?!", voice: "Whisper building to a startled gasp, then relief" },
  { name: "Thriller", icon: "🔪", music: "Pulsing bass + ticking clock, rising tension", route: "All-Stories", autoChannel: "all-stories", safety: "Suspense without gore; never Kids", hero: "Inspector Sara, sharp eyes, dark jacket, notebook always ready", partner: "a silent witness who saw everything", setting: "a foggy Fort Kochi alley at dawn", twist: "the CCTV clock was 11 minutes slow", hook: "11 minute ka jhooth pakda gaya!", thumb: "11 MINUTE?!", voice: "Tight, urgent, cliffhanger pacing" },
  { name: "Action", icon: "💥", music: "Epic drums + brass hits, chase tempo", route: "All-Stories", autoChannel: "all-stories", safety: "Stylised action, no gore; never Kids", hero: "Arjun, courier rider, red jacket, fearless grin", partner: "his mechanic sister with a modified auto-rickshaw", setting: "monsoon streets and a harbour chase", twist: "the package everyone wants is empty — the map is on the box", hook: "Package khali tha, phir bhi sab peeche!", thumb: "KHAALI PACKAGE?!", voice: "High-energy, punchy, trailer-style delivery" },
  { name: "Comedy", icon: "😂", music: "Playful ukulele + comic boings, tea-shop ambience", route: "Daily Humour / Horror Comedy", autoChannel: "daily-humour", safety: "Family-safe humour", hero: "Chaya-kada Chettan, big moustache, checked shirt and mundu", partner: "the customer who only asked for one tea", setting: "a buzzing Kerala tea shop", twist: "one tea came with five free advices", hook: "Ek chai maangi, paanch advice mile!", thumb: "1 CHAI = 5 ADVICE", voice: "Fast comic timing, tea-shop banter" },
  { name: "Sci-Fi", icon: "🚀", music: "Synth arpeggios + deep space pads", route: "All-Stories / Mind (inspiration)", autoChannel: "all-stories", safety: "Wonder-first; Mind lane must not invent science facts", hero: "Nila, young explorer, orange jacket, glowing compass", partner: "a small round robot with one big eye", setting: "a portal above the backwaters, flying auto-rickshaw", twist: "the portal opens only when she tells the truth", hook: "Portal sach bolne par hi khulta hai!", thumb: "PORTAL KHULA?!", voice: "Curious, wonder-filled, clear exposition" },
  { name: "Fantasy", icon: "🐉", music: "Orchestral adventure, harp + choir swells", route: "Kids (family-safe) / All-Stories", autoChannel: "all-stories", safety: "Family-safe version may route to Kids", hero: "Appu the baby elephant with Mithu the parrot", partner: "a tiny dragon afraid of heights", setting: "a mango grove under a double rainbow", twist: "the dragon's sneeze makes flowers bloom", hook: "Dragon ki chheenk se phool khile!", thumb: "DRAGON SNEEZE!", voice: "Gentle storybook narration, magical lift" },
  { name: "Mystery", icon: "🔍", music: "Solo piano, sparse notes, rain on tin roof", route: "All-Stories", autoChannel: "all-stories", safety: "Puzzle-first, no gore; never Kids for dark cases", hero: "Detective Dev, long coat, brass magnifier, calm smile", partner: "an old key-maker who remembers every lock", setting: "a Fort Kochi alley of Portuguese-era doors", twist: "the key fits a door that was walled up 100 years ago", hook: "Yeh chaabi 100 saal se band darwaza kholti hai!", thumb: "BAND DARWAZA?!", voice: "Measured, curious, reveal-weighted pauses" },
];
const STORY_STYLES = [
  ["Realistic 3.0", "photorealistic 3D render, cinematic lighting, 8k detail", "#3b82f6"],
  ["3D Family Animation", "warm 3D family-animation look, expressive faces, soft light", "#8b5cf6"],
  ["3D Cartoon 3.0", "vibrant 3D cartoon, bold shapes, saturated colour", "#f59e0b"],
  ["Cinematic 3D", "cinematic 3D, shallow depth of field, film colour grade", "#ef4444"],
  ["Illustration", "rich digital illustration, painterly edges", "#10b981"],
  ["Comic Book", "comic-book panels, ink outlines, halftone shading", "#f97316"],
  ["Handcrafted", "handcrafted clay-and-felt miniature look", "#ec4899"],
  ["Picture Book", "children's picture-book watercolour, gentle texture", "#a78bfa"],
  ["Epic", "epic scale, dramatic skies, heroic composition", "#6366f1"],
  ["Simple Sketch", "simple pencil sketch, clean lines, minimal colour", "#9ca3af"],
  ["Sacred Art", "reverent sacred-art composition, golden light", "#fbbf24"],
  ["Flat Art", "minimal flat vector art, bold colour blocks", "#14b8a6"],
  ["Classicism", "classical painting, chiaroscuro, museum finish", "#c084fc"],
  ["Anime", "anime key-visual style, clean cel shading", "#fb7185"],
  ["Watercolor", "loose watercolour washes, paper grain", "#06b6d4"],
] as const;
const STORY_TOOLS = [
  { id: "chat", icon: "🤖", name: "Smart AI Chat", desc: "Idea brainstorm — angles, hooks, twists for your story.", tag: "Brainstorm" },
  { id: "story", icon: "📖", name: "Story → Video (All Types)", desc: "Full production package: script, scenes, prompts, SEO.", tag: "All 9 types" },
  { id: "image", icon: "🎨", name: "Image Generator", desc: "Image prompt pack with character lock + style suffix.", tag: "Prompt pack" },
  { id: "video", icon: "🎥", name: "Video Generator", desc: "Scene-by-scene video prompts, camera + motion notes.", tag: "Scene prompts" },
  { id: "voice", icon: "🎤", name: "Voice", desc: "Voice direction + browser TTS preview of the hook.", tag: "TTS preview" },
  { id: "music", icon: "🎵", name: "Music", desc: "Music prompt + mood matched to the story type.", tag: "Mood prompt" },
  { id: "thumbnail", icon: "🖼", name: "Thumbnail Creator", desc: "Thumbnail text + poster preview, download-ready.", tag: "CTR text" },
  { id: "script", icon: "📝", name: "Script Writer", desc: "Timed script structure scaled to your duration.", tag: "SEO hooks" },
] as const;
const GENRE_POSTERS = [
  { label: "Romance · Drama", img: romanceImg, type: "Romance", note: "Kerala couple, umbrella, backwaters" },
  { label: "Thriller · Action · Mystery", img: detectiveImg, type: "Mystery", note: "Detective, brass key, Fort Kochi alley" },
  { label: "Sci-Fi · Fantasy", img: portalImg, type: "Sci-Fi", note: "Portal explorer, dragon, flying auto" },
  { label: "Horror · Comedy", img: horrorImg, type: "Horror", note: "Friendly ghost, tharavadu night" },
  { label: "Kids · Fantasy Family", img: kidsImg, type: "Fantasy", note: "Appu elephant + Mithu parrot" },
];
const TARGET_CHANNELS = [
  { id: "auto", label: "Auto-route (by story type)" },
  { id: "kids-story", label: "Kids Story" },
  { id: "horror-comedy", label: "Horror Comedy" },
  { id: "daily-humour", label: "Daily Humour" },
  { id: "mind-dopamine", label: "Mind Dopamine" },
  { id: "betta-daily", label: "Betta Daily" },
  { id: "all-stories", label: "All-Stories Long-Form" },
  { id: "monopoly-test", label: "Monopoly Test" },
];
const LANGUAGES = ["Malayalam", "Manglish", "Hindi", "Hinglish", "English"] as const;
const SHORT_DURATIONS = [30, 45, 60, 90];
const LONG_DURATIONS = [5, 10, 15, 20, 25, 30, 40, 50];
const AGENTS = ["Brain", "Writer", "Artist", "Director", "Voice", "Composer", "Editor", "SEO"] as const;
const KIDS_BLOCKED_TYPES = ["Romance", "Horror", "Thriller", "Action"];

interface StoryChapter { title: string; time: string; summary: string; beats: { n: number; time: string; beat: string; imagePrompt: string }[] }
interface StoryPkg {
  idea: string; storyType: string; visualStyle: string; styleSuffix: string; mode: StoryMode; language: string;
  durationSec: number; durationLabel: string; title: string; titles: string[]; logline: string; hook: string; thumbnailText: string;
  characters: { name: string; lock: string }[]; scenes: Scene[]; chapters: StoryChapter[];
  voiceDirection: string; music: string; teaser: { durationSec: number; script: string[] } | null;
  seo: { caption: string; description: string; hashtags: string[]; tags: string; keywords: string[]; pinnedComment: string; xPost: string; telegramPost: string };
  estimate: { scenes: number; images: number; words: number; ttsChars: number; chunks: number; n8nSteps: number };
  fingerprint: string; channelId: string; channelLabel: string; publishTimeIST: string; episodeId: string;
}
const posterForType = (type: string) =>
  type === "Romance" || type === "Drama" ? romanceImg :
  type === "Thriller" || type === "Action" || type === "Mystery" ? detectiveImg :
  type === "Sci-Fi" || type === "Fantasy" ? portalImg :
  type === "Horror" || type === "Comedy" ? horrorImg : kidsImg;

function resolveRoute(type: string, mode: StoryMode, target: string, date: string) {
  const def = STORY_TYPES.find((t) => t.name === type) ?? STORY_TYPES[8];
  let channelId = target === "auto" ? def.autoChannel : target;
  if (mode === "long" && target === "auto") channelId = "all-stories";
  const daily = CHANNELS.find((c) => c.id === channelId);
  const channelLabel = daily ? daily.name : channelId === "monopoly-test" ? "Monopoly Test (Channel 00)" : "All-Stories Long-Form";
  const episodeId = daily ? `${daily.id}-${date}` : `all-stories-${type.toLowerCase()}-${date}`;
  return { channelId, channelLabel, episodeId, publishTimeIST: daily ? daily.time : "21:00" };
}

function generateStoryPackage(opts: {
  idea: string; storyType: string; visualStyle: string; mode: StoryMode; language: string;
  duration: number; target: string; date: string; salt: number;
}): StoryPkg {
  const def = STORY_TYPES.find((t) => t.name === opts.storyType) ?? STORY_TYPES[8];
  const style = STORY_STYLES.find((s) => s[0] === opts.visualStyle) ?? STORY_STYLES[0];
  const idea = opts.idea.trim() || def.hook;
  const isDemo = idea.toLowerCase().includes("brass key") && opts.storyType === "Mystery";
  const durationSec = opts.mode === "long" ? opts.duration * 60 : opts.duration;
  const durationLabel = opts.mode === "long" ? `${opts.duration}min` : `${opts.duration}s`;
  const r = rng(hashSeed(`${idea}|${opts.storyType}|${opts.visualStyle}|${opts.mode}|${opts.duration}|${opts.language}|salt${opts.salt}`));
  const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)];
  const route = resolveRoute(opts.storyType, opts.mode, opts.target, opts.date);
  const ideaShort = idea.replace(/\s+/g, " ").slice(0, 64);
  const title = isDemo ? "The Brass Key of Fort Kochi"
    : pick([`${def.name}: ${ideaShort}`, `The ${def.name} of ${def.setting.split(" ").slice(-3).join(" ")}`, `${def.hook.replace("!", "")} — ${def.name} Story`]).slice(0, 72);
  const hook = isDemo ? "Yeh chaabi 100 saal se band darwaza kholti hai!" : def.hook;
  const thumbnailText = isDemo ? "BAND DARWAZA?!" : def.thumb;
  const logline = `A ${opts.mode === "long" ? `${opts.duration}-minute` : `${opts.duration}-second`} ${def.name.toLowerCase()} story in ${opts.language}: ${ideaShort} — until ${def.twist} changes everything.`;
  const characters = [
    { name: "Lead", lock: `${def.hero}. Same face, outfit and hairstyle in every scene. Character lock ${def.name.toUpperCase()}-LEAD-001.` },
    { name: "Partner / Foil", lock: `${def.partner}. Same face and outfit in every scene. Character lock ${def.name.toUpperCase()}-FOIL-001.` },
    { name: "World", lock: `${def.setting}, consistent geography and props across scenes, vertical-safe composition. Negative: ${NEG}.` },
  ];
  const beatPool = [
    `Opening image in ${def.setting}`, "A small detail nobody notices — yet", "The lead makes a choice that cannot be undone",
    "A clue / message / visitor changes the plan", "First attempt fails in an unexpected way", "The partner reveals what they were hiding",
    `Echo of the hook: “${hook}”`, "Quiet moment — the emotional stakes land", "The twist starts to show its edges",
    `Reveal: ${def.twist}`, "Race against the clock / weather / crowd", "A sacrifice or brave decision",
    "The payoff the audience waited for", "One last surprise in the final frame", "Loop line that sends viewers back to scene 1",
  ];
  const sceneCount = opts.mode === "long" ? opts.duration * 6 : opts.duration <= 30 ? 5 : opts.duration <= 60 ? 6 : 7;
  const words = Math.round((durationSec / 60) * 140);
  const chapters: StoryChapter[] = [];
  if (opts.mode === "long") {
    const chapterCount = Math.ceil(opts.duration / 5);
    for (let c = 0; c < chapterCount; c++) {
      const startMin = c * 5, endMin = Math.min(opts.duration, startMin + 5);
      const beats = Array.from({ length: (endMin - startMin) * 6 }, (_, i) => {
        const globalN = c * 30 + i + 1;
        const sec = startMin * 60 + i * 10;
        const beat = `${beatPool[(globalN + Math.floor(r() * 3)) % beatPool.length]} (beat ${globalN})`;
        return {
          n: globalN, time: `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`, beat,
          imagePrompt: `${characters[0].lock} ${beat}. ${style[1]}, ${opts.mode === "long" ? "16:9 option or 9:16" : "9:16"}, no text, no logos.`,
        };
      });
      chapters.push({
        title: `Chapter ${c + 1}: ${["The Hook", "The World Opens", "First Complication", "The Turn", "Deepening Stakes", "The Reveal Builds", "No Way Back", "The Confrontation", "The Payoff", "The Final Door"][c] ?? `Part ${c + 1}`}`,
        time: `${startMin}:00–${endMin}:00`,
        summary: `${def.name} chapter ${c + 1} of ${chapterCount}: ${beatPool[c % beatPool.length].toLowerCase()}, building toward ${def.twist}. Rendered as one 5-minute chunk with checkpoint/resume.`,
        beats,
      });
    }
  }
  const scenes: Scene[] = opts.mode === "shorts"
    ? Array.from({ length: sceneCount }, (_, i) => {
        const start = Math.round((durationSec / sceneCount) * i), end = Math.round((durationSec / sceneCount) * (i + 1));
        const beat = i === 0 ? `HOOK — ${hook}` : beatPool[(i * 2 + Math.floor(r() * 2)) % beatPool.length];
        return {
          label: ["HOOK", "SETUP", "BUILD", "TWIST", "PAYOFF", "EMOTION", "CTA / LOOP"][i] ?? `SCENE ${i + 1}`,
          time: `${start}–${end}s`, start, end,
          dialogue: i === 0 ? hook : i === sceneCount - 1 ? `${hook} — full story ke liye follow karo!` : `${beat}. (${opts.language} narration, ~${Math.round(words / sceneCount)} words)`,
          caption: (i === 0 ? hook : beat).toUpperCase().slice(0, 42),
          visual: `${characters[0].lock} ${beat} in ${def.setting}. ${style[1]}, vertical 9:16 1080×1920, no text, no logos. Negative: ${NEG}.`,
          camera: CAMERAS[i % CAMERAS.length], sfx: SFX[i % SFX.length],
        };
      })
    : chapters.map((ch, i) => ({
        label: ch.title.toUpperCase().slice(0, 30), time: ch.time, start: i * 300, end: Math.min(durationSec, (i + 1) * 300),
        dialogue: ch.summary, caption: ch.title.toUpperCase().slice(0, 42),
        visual: `${characters[0].lock} ${ch.summary} ${style[1]}, 16:9 long-form (9:16 teaser cut separately), no text, no logos.`,
        camera: CAMERAS[i % CAMERAS.length], sfx: SFX[i % SFX.length],
      }));
  const teaser = opts.mode === "long" ? {
    durationSec: 60,
    script: [
      `0–3s HOOK: “${hook}” — strongest frame from Chapter 1, crash zoom.`,
      `3–15s SETUP: ${ideaShort} — one line, one striking visual.`,
      `15–35s TEASE: ${def.twist}… but do not show the payoff.`,
      `35–52s STAKES: the lead's impossible choice, music swell (${def.music}).`,
      `52–60s CTA: “Poori ${opts.duration}-minute kahani YouTube par — link pinned comment mein!” Loop back to hook frame.`,
    ],
  } : null;
  const hashtags = [`#${def.name.replace("-", "")}Story`, "#AllStories", "#AIStudioPro", `#${opts.language}Story`, "#KeralaStories",
    opts.mode === "long" ? "#LongFormStory" : "#YouTubeShorts", "#StoryTime", "#MalayalamStory", "#HinglishStory", "#DailyStory",
    "#ReelsIndia", "#Shorts", "#AnimatedStory", "#Storytelling", "#NewStory"];
  const chapterLines = chapters.map((ch) => `${ch.time.split("–")[0]} ${ch.title}`).join("\n");
  return {
    idea, storyType: def.name, visualStyle: style[0], styleSuffix: style[1], mode: opts.mode, language: opts.language,
    durationSec, durationLabel, title,
    titles: [title, `${hook}`.slice(0, 72), `${def.name} Story — ${ideaShort}`.slice(0, 72)],
    logline, hook, thumbnailText, characters, scenes, chapters,
    voiceDirection: `${def.voice}. Language: ${opts.language}. ~140 words/min → ~${words.toLocaleString("en-IN")} words. Loudness −14 LUFS.`,
    music: `${def.music}. Prompt: “${def.music.toLowerCase()}, ${def.name.toLowerCase()} story underscore, loopable, no vocals, duck under narration”.`,
    teaser,
    seo: {
      caption: `${hook} ${title}\n${hashtags.slice(0, 8).join(" ")}`,
      description: `${title}\n${logline}\n${opts.mode === "long" ? `\nChapters:\n${chapterLines}\n` : ""}AI-generated visuals/voice disclosure: this video contains AI-generated content.\n\n${hashtags.join(" ")}`,
      hashtags, tags: `${def.name.toLowerCase()} story, ${opts.language.toLowerCase()} story, ${ideaShort.toLowerCase()}, all stories, ai studio pro`,
      keywords: [`${def.name.toLowerCase()} story ${opts.language.toLowerCase()}`, `${ideaShort.toLowerCase()}`, "all story types animated"],
      pinnedComment: opts.mode === "long" ? "Teaser dekha? Poori kahani yahi hai — sabse shocking chapter kaunsa laga? 👇" : "Ending expect kiya tha? Comment karo! 👇",
      xPost: xPostFor(hook, hashtags),
      telegramPost: telegramPostFor(route.channelLabel, title, hook, route.publishTimeIST, hashtags),
    },
    estimate: {
      scenes: sceneCount, images: sceneCount, words, ttsChars: Math.round(words * 5.5),
      chunks: opts.mode === "long" ? Math.ceil(opts.duration / 5) : 1,
      n8nSteps: opts.mode === "long" ? Math.ceil(opts.duration / 5) * 6 + 12 : 16,
    },
    fingerprint: fingerprintOf(title, hook, `${idea}|${def.name}|${style[0]}|${durationLabel}|salt${opts.salt}`),
    channelId: route.channelId, channelLabel: route.channelLabel, publishTimeIST: route.publishTimeIST, episodeId: route.episodeId,
  };
}
function storyPackageText(pkg: StoryPkg): string {
  const lines = [
    `AI STUDIO PRO — ALL STORIES · PRODUCTION PACKAGE`,
    `Title: ${pkg.title}`, `Story type: ${pkg.storyType} · Style: ${pkg.visualStyle} · Mode: ${pkg.mode} · Duration: ${pkg.durationLabel} · Language: ${pkg.language}`,
    `Channel: ${pkg.channelLabel} (${pkg.channelId}) · Episode ID: ${pkg.episodeId} · Fingerprint: ${pkg.fingerprint}`,
    `Idea: ${pkg.idea}`, `Logline: ${pkg.logline}`, `Hook (0–3s): ${pkg.hook}`, `Thumbnail text: ${pkg.thumbnailText}`,
    ``, `CHARACTERS (character lock)`, ...pkg.characters.map((c) => `- ${c.name}: ${c.lock}`),
    ``, `VOICE: ${pkg.voiceDirection}`, `MUSIC: ${pkg.music}`,
  ];
  if (pkg.mode === "shorts") {
    lines.push(``, `SCENES (${pkg.scenes.length})`);
    pkg.scenes.forEach((s) => lines.push(`[${s.time} ${s.label}] ${s.dialogue}`, `  Caption: ${s.caption}`, `  Image prompt: ${s.visual}`, `  Camera: ${s.camera} · SFX: ${s.sfx}`));
  } else {
    lines.push(``, `CHAPTERS (${pkg.chapters.length} × 5-min chunks, checkpoint/resume)`);
    pkg.chapters.forEach((ch) => {
      lines.push(``, `${ch.time} ${ch.title}`, ch.summary);
      ch.beats.forEach((b) => lines.push(`  ${b.time} #${b.n} ${b.beat}`, `    Image prompt: ${b.imagePrompt}`));
    });
    if (pkg.teaser) lines.push(``, `TEASER SHORT/REEL (${pkg.teaser.durationSec}s)`, ...pkg.teaser.script);
  }
  lines.push(``, `SEO`, `Titles: ${pkg.seo && pkg.titles.join(" | ")}`, `Caption: ${pkg.seo.caption}`,
    `Description:\n${pkg.seo.description}`, `Hashtags: ${pkg.seo.hashtags.join(" ")}`, `Tags: ${pkg.seo.tags}`,
    `Keywords: ${pkg.seo.keywords.join(" · ")}`, `Pinned comment: ${pkg.seo.pinnedComment}`,
    `X post (${pkg.seo.xPost.length}/280): ${pkg.seo.xPost}`, `Telegram post:\n${pkg.seo.telegramPost}`,
    ``, `PRODUCTION ESTIMATE`, `Scenes ~${pkg.estimate.scenes} · Images ~${pkg.estimate.images} · Script ~${pkg.estimate.words} words · TTS ~${pkg.estimate.ttsChars} chars · Render chunks ${pkg.estimate.chunks} · n8n steps ~${pkg.estimate.n8nSteps}`,
    `Status: ready_awaiting_api_connection — render/publish runs in n8n, never faked as Published.`);
  return lines.join("\n");
}
const storyAgentPrompt = (type: string) => {
  const def = STORY_TYPES.find((t) => t.name === type) ?? STORY_TYPES[8];
  return `You are the ${def.name} story agent for AI STUDIO PRO — ALL STORIES. Routing: ${def.route}. Safety: ${def.safety}.
Payload fields: {storyType:"${def.name}", visualStyle, mode:"shorts|long", language, idea, durationSec, fingerprint, episodeId, xPost, telegramPost}. Shorts publish to YouTube + Instagram + Facebook + X + Telegram with per-platform error isolation and idempotency key episodeId+platform.
SHORTS mode (30/45/60/90s, 9:16): 5–7 timed scenes, hook in 0–3s, publish YouTube Shorts + Instagram Reels + Facebook Reels.
LONG mode (5–50 min, 16:9 option): chapters every ~5 min, render in 5-min chunks with checkpoint/resume, stitch, YouTube long-form only, then auto-cut one 30–90s teaser Short/Reel from the strongest hook scene.
Music mood: ${def.music}. Voice: ${def.voice}. Script ~140 words/min.
Return strict JSON {title, hook, thumbnailText, logline, characters:[{name,lock}], scenes|chapters, teaser, seo, fingerprint, status:"ready_awaiting_api_connection"}. Never repeat a ledger fingerprint/title.`;
};

function StoryStudio({ date, ledger, copied, setCopied, setNotice, refresh, preset }: {
  date: string; ledger: SavedRecord[]; copied: string; setCopied: (s: string) => void;
  setNotice: (s: string) => void; refresh: () => Promise<void>; preset: StudioPreset | null;
}) {
  const DEMO_IDEA = "Fort Kochi alley mein mila purana brass key, jo ek band darwaze ka raaz kholta hai";
  const presetChannel = preset ? CHANNELS.find((c) => c.id === preset.target) : undefined;
  const initMode: StoryMode = preset && preset.target !== "all-stories" ? "shorts" : "long";
  const initDuration = presetChannel ? presetChannel.durDefault : 10;
  const [idea, setIdea] = useState(preset?.idea || DEMO_IDEA);
  const [storyType, setStoryType] = useState(preset?.storyType || "Mystery");
  const [visualStyle, setVisualStyle] = useState<string>("Realistic 3.0");
  const [language, setLanguage] = useState<string>("Hinglish");
  const [mode, setMode] = useState<StoryMode>(initMode);
  const [duration, setDuration] = useState(initDuration);
  const [target, setTarget] = useState(preset?.target || "all-stories");
  const [tool, setTool] = useState<string>("story");
  const [agentStep, setAgentStep] = useState<number>(AGENTS.length);
  const [openChapter, setOpenChapter] = useState(0);
  const [visibleBeats, setVisibleBeats] = useState<Record<number, number>>({});
  const [saving, setSaving] = useState(false);
  const [pkg, setPkg] = useState<StoryPkg>(() => generateStoryPackage({
    idea: preset?.idea || DEMO_IDEA, storyType: preset?.storyType || "Mystery", visualStyle: "Realistic 3.0",
    mode: initMode, language: "Hinglish", duration: initDuration, target: preset?.target || "all-stories", date, salt: 0,
  }));
  const agentTimer = useRef<number | null>(null);
  useEffect(() => () => { if (agentTimer.current) window.clearInterval(agentTimer.current); }, []);

  const safetyBlocked = target === "kids-story" && KIDS_BLOCKED_TYPES.includes(storyType);
  const factLane = target === "betta-daily" || target === "mind-dopamine";
  const routePreview = resolveRoute(storyType, mode, target, date);
  const focusCls = (id: string) => tool === id ? "ring-2 ring-violet-400" : "";
  const scrollTo = (id: string) => window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);

  const pickTool = (id: string, name: string) => {
    setTool(id);
    const map: Record<string, string> = { chat: "studio-builder", story: "studio-output", image: "studio-scenes", video: "studio-scenes", voice: "studio-voice", music: "studio-voice", thumbnail: "studio-thumb", script: "studio-scenes" };
    scrollTo(map[id] ?? "studio-output");
    setNotice(`${name} preset active — output focus highlighted below. Production package is generated in-app; render/publish runs in n8n.`);
  };
  const generate = () => {
    if (safetyBlocked) {
      setNotice(`⛔ SAFETY GATE: ${storyType} can never go to Kids Story (madeForKids protection). Auto-suggestion: All-Stories Long-Form — tap the button in the builder to switch.`);
      scrollTo("studio-builder"); return;
    }
    if (!idea.trim()) { setNotice("Pehle story idea likho — phir Generate dabao."); return; }
    const ledgerTitles = new Set(ledger.map((x) => String(x.value?.title ?? "").toLowerCase()));
    const ledgerFps = new Set(ledger.map((x) => String(x.value?.fingerprint ?? "")));
    let salt = 0;
    let next = generateStoryPackage({ idea, storyType, visualStyle, mode, language, duration, target, date, salt });
    let blockedCount = 0;
    while ((ledgerTitles.has(next.title.toLowerCase()) || ledgerFps.has(next.fingerprint)) &&
           !ledger.some((x) => x.value?.episodeId === next.episodeId && x.value?.fingerprint === next.fingerprint) && salt < 20) {
      salt++; blockedCount++;
      next = generateStoryPackage({ idea, storyType, visualStyle, mode, language, duration, target, date, salt });
    }
    setPkg(next); setOpenChapter(0); setVisibleBeats({});
    if (agentTimer.current) window.clearInterval(agentTimer.current);
    setAgentStep(0);
    let step = 0;
    agentTimer.current = window.setInterval(() => {
      step++; setAgentStep(step);
      if (step >= AGENTS.length && agentTimer.current) window.clearInterval(agentTimer.current);
    }, 320);
    setNotice(`✨ ${next.storyType} package generated: “${next.title}” (${next.durationLabel}, ${next.visualStyle})${blockedCount ? ` · ${blockedCount} ledger collision(s) blocked & regenerated (salt+${salt})` : " · fingerprint unique vs ledger"}. Status: ready_awaiting_api_connection.`);
    scrollTo("studio-output");
  };
  const fileBase = `${pkg.storyType}_${pkg.visualStyle.replace(/\s+/g, "-")}_${pkg.durationLabel}_${date}`;
  const speakHook = () => {
    try {
      const synth = window.speechSynthesis; if (!synth) { setNotice("Browser TTS not available here — voice direction is in the package."); return; }
      synth.cancel();
      const u = new SpeechSynthesisUtterance(`${pkg.hook} ${pkg.logline}`);
      u.lang = pkg.language === "Malayalam" || pkg.language === "Manglish" ? "ml-IN" : pkg.language === "English" ? "en-IN" : "hi-IN";
      u.rate = 0.98; synth.speak(u);
      setNotice("🎤 Playing browser TTS preview of hook + logline (final voice renders in n8n).");
    } catch { setNotice("Browser TTS preview failed — voice direction is in the package."); }
  };
  const saveToLedger = async () => {
    if (safetyBlocked) { setNotice(`⛔ SAFETY GATE: ${storyType} cannot be saved to Kids Story. Switch target to All-Stories first.`); return; }
    setSaving(true);
    const st = "ready_awaiting_api_connection";
    const value = {
      episodeId: pkg.episodeId, channelId: pkg.channelId, date, title: pkg.title, hook: pkg.hook,
      thumbnailText: pkg.thumbnailText, durationSec: pkg.durationSec, publishTimeIST: pkg.publishTimeIST,
      caption: pkg.seo.caption, hashtags: pkg.seo.hashtags, tags: pkg.seo.tags, keywords: pkg.seo.keywords,
      xPost: pkg.seo.xPost, telegramPost: pkg.seo.telegramPost,
      scenes: pkg.scenes, fingerprint: pkg.fingerprint, status: st,
      platforms: pkg.mode === "long"
        ? { youtube: { status: st }, instagram: { status: st, rendition: "teaser" }, facebook: { status: st, rendition: "teaser" }, x: { status: st, rendition: "teaser" }, telegram: { status: st }, teaserShorts: { status: st, teaserDurationSec: pkg.teaser?.durationSec ?? 60 } }
        : { youtube: { status: st }, instagram: { status: st }, facebook: { status: st }, x: { status: st }, telegram: { status: st } },
      storyType: pkg.storyType, visualStyle: pkg.visualStyle, mode: pkg.mode, language: pkg.language,
      teaserDurationSec: pkg.teaser?.durationSec ?? 0,
    };
    try {
      const existing = await listRecords("episodes");
      const found = existing.find((x) => x.value?.episodeId === pkg.episodeId);
      if (found) await api("records.replace", { collection: "episodes", id: found.id, value });
      else await api("records.create", { collection: "episodes", value, idempotency_key: pkg.episodeId });
      await refresh();
      setNotice(`Saved ✓ ${pkg.episodeId} to ledger (upsert — never duplicates). Status stays ${st} until real APIs are externally declared (unverified).`);
    } catch (e) {
      setNotice(`Could not save ${pkg.episodeId}: ${e instanceof Error ? e.message : String(e)} — storage may be unavailable; package stays loaded, retry after resolving storage access.`);
    } finally { setSaving(false); }
  };

  return (
    <div className="popin mt-3 space-y-5">
      <section className="overflow-hidden rounded-3xl border border-violet-400/50 bg-gradient-to-br from-violet-600/25 via-[var(--surface)] to-emerald-500/15 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-gradient-to-r from-violet-500 to-emerald-500 px-3 py-1 text-[11px] font-black tracking-widest text-white">AI STUDIO PRO — ALL STORIES</span>
          <span className="rounded-full border border-violet-300/40 px-3 py-1 text-[11px] font-bold text-violet-200">Stories are NOT just kids — all 9 types</span>
          <span className="rounded-full border border-[var(--line)] px-3 py-1 text-[11px] font-bold text-[var(--muted)]">Production package generated in-app · render/publish runs in n8n</span>
        </div>
        <h2 className="font-display mt-3 text-[clamp(1.3rem,4.5vw,2.1rem)] leading-tight text-[var(--cream)]">Ek idea, <span className="text-violet-300">koi bhi story</span> — <span className="text-emerald-300">Short ya Long</span></h2>

        {/* Mode reconciliation */}
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {([
            { m: "shorts" as StoryMode, title: "⚡ SHORTS MODE — 30s / 45s / 60s / 90s (default lane)", rows: [["Format", "9:16 · 1080×1920"], ["Platforms", "YouTube Shorts + Instagram Reels + Facebook Reels"], ["Feeds", "The 5 daily channels"], ["Scenes", "5–7 timed scenes"], ["Script", "~70–210 words (140/min)"]] },
            { m: "long" as StoryMode, title: "🎬 LONG STORY MODE — 5 / 10 / 15 / 20 / 25 / 30 / 40 / 50 min", rows: [["Format", "16:9 option (9:16 teaser cut separately)"], ["Platforms", "YouTube long-form only — NOT Reels"], ["Render", "5-minute chunks, checkpoint/resume, chapters every ~5 min"], ["Scenes", "~6/min (50 min ≈ 300 scenes, 10 chapters)"], ["Script", "~700–7,000 words + auto 30–90s teaser Short/Reel"]] },
          ]).map((cardMode) => (
            <button key={cardMode.m} onClick={() => { setMode(cardMode.m); setDuration(cardMode.m === "shorts" ? 60 : 10); setNotice(cardMode.m === "shorts" ? "Shorts Mode: 30–90s, feeds the 5 daily channels on all 3 platforms." : "Long Story Mode: 5–50 min YouTube long-form, 5-min chunk renders + auto teaser Short."); }}
              className={`min-w-0 rounded-3xl border-2 p-3.5 text-left transition active:scale-[.99] ${mode === cardMode.m ? "border-emerald-400 bg-black/40" : "border-[var(--line)] bg-black/25 hover:border-violet-400/60"}`}>
              <span className="flex flex-wrap items-center gap-2 text-[13px] font-black [overflow-wrap:anywhere]">{cardMode.title}
                {mode === cardMode.m && <span className="rounded-full bg-emerald-400 px-2 py-0.5 text-[10px] font-black text-black">ACTIVE</span>}</span>
              <span className="mt-2 block space-y-1">
                {cardMode.rows.map(([k, v]) => (
                  <span key={k} className="flex gap-2 text-[12.5px]"><b className="w-20 shrink-0 text-violet-200">{k}</b><span className="min-w-0 text-[var(--muted)] [overflow-wrap:anywhere]">{v}</span></span>
                ))}
              </span>
            </button>
          ))}
        </div>

        {/* Genre posters */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {GENRE_POSTERS.map((p) => (
            <button key={p.label} onClick={() => { setStoryType(p.type); setNotice(`🎬 ${p.label} poster — story type preselected: ${p.type}. Idea likho aur Generate dabao.`); scrollTo("studio-builder"); }}
              className={`group min-w-0 overflow-hidden rounded-3xl border-2 text-left transition active:scale-[.98] ${storyType === p.type ? "border-emerald-400" : "border-transparent hover:border-violet-400/70"}`}>
              <span className="relative block aspect-[4/3] w-full overflow-hidden bg-black lg:aspect-[3/4]">
                <img src={p.img} alt={`${p.label} genre poster — ${p.note}`} className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-2.5 pt-8">
                  <span className="block text-[12.5px] font-black leading-tight text-white [overflow-wrap:anywhere]">{p.label}</span>
                  <span className="block text-[11px] text-white/70 [overflow-wrap:anywhere]">{p.note}</span>
                </span>
                {storyType === p.type && <span className="absolute right-2 top-2 rounded-full bg-emerald-400 px-2 py-0.5 text-[10px] font-black text-black">✓ {p.type}</span>}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Tools grid */}
      <section className={card}>
        <SectionTitle>🧰 Studio Tools — tap a tool, output focus sets itself</SectionTitle>
        <div className="grid grid-cols-1 gap-2.5 min-[480px]:grid-cols-2 lg:grid-cols-4">
          {STORY_TOOLS.map((t) => (
            <button key={t.id} onClick={() => pickTool(t.id, t.name)}
              className={`min-w-0 rounded-3xl border-2 p-3.5 text-left transition active:scale-[.98] ${tool === t.id ? "border-violet-400 bg-violet-500/15" : "border-[var(--line)] bg-black/25 hover:border-violet-400/60"}`}>
              <span className="text-2xl" aria-hidden>{t.icon}</span>
              <span className="mt-1.5 block text-sm font-black leading-tight [overflow-wrap:anywhere]">{t.name}</span>
              <span className="mt-1 block text-[12.5px] leading-snug text-[var(--muted)] [overflow-wrap:anywhere]">{t.desc}</span>
              <span className="mt-2 inline-block rounded-full bg-gradient-to-r from-violet-500/40 to-emerald-500/40 px-2 py-0.5 text-[10px] font-black text-emerald-200">{t.tag}</span>
            </button>
          ))}
        </div>
        <p className="mt-3 text-[12.5px] text-[var(--muted)]">Honest label: outputs are a <b className="text-[var(--ink)]">production package generated in-app</b> (script, prompts, SEO, estimates). Actual rendering and publishing run in n8n with your credentials — no fake “unlimited free rendering” claim.</p>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[1fr_minmax(0,380px)]">
        {/* Builder */}
        <section id="studio-builder" className={`${card} ${focusCls("chat")}`}>
          <SectionTitle right={<span className="rounded-full bg-black/40 px-2.5 py-1 font-mono text-[11px] font-bold text-violet-200 [overflow-wrap:anywhere]">{routePreview.episodeId}</span>}>
            ✍️ Story Builder
          </SectionTitle>
          {preset && (
            <p className="mb-3 rounded-2xl border border-violet-400/50 bg-violet-500/15 px-3.5 py-2.5 text-[13px] font-bold [overflow-wrap:anywhere]">
              📲 SocialHub preset: {profileFor(preset.target).name} · {preset.platform} · {preset.storyType} — idea, type and target pre-filled below. Generate, then Save to Ledger; the package appears in the SocialHub feed with all 5 platform renditions.
            </p>
          )}
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold uppercase tracking-widest text-[var(--muted)]">Story idea — koi bhi type</span>
            <textarea value={idea} onChange={(e) => setIdea(e.target.value)} rows={2}
              placeholder="Apni story idea likhein — Horror, Romance, Action, Mystery, ya koi bhi type…"
              className="w-full rounded-2xl border border-[var(--line)] bg-black/30 px-3.5 py-2.5 text-sm outline-none [overflow-wrap:anywhere] focus:border-violet-400" />
          </label>

          <p className="mb-1.5 mt-4 text-[11px] font-bold uppercase tracking-widest text-[var(--muted)]">📖 Story type (9)</p>
          <div className="grid grid-cols-3 gap-2">
            {STORY_TYPES.map((t) => (
              <button key={t.name} onClick={() => { setStoryType(t.name); setNotice(`${t.icon} ${t.name} selected → routes to ${t.route}. Music: ${t.music}.`); }}
                className={`min-w-0 rounded-2xl border-2 px-2 py-2.5 text-[13px] font-black transition active:scale-95 ${storyType === t.name ? "border-emerald-400 bg-gradient-to-br from-violet-500/50 to-emerald-500/40 text-white" : "border-[var(--line)] bg-black/25 text-[var(--muted)] hover:text-[var(--ink)]"}`}>
                <span aria-hidden>{t.icon}</span> <span className="[overflow-wrap:anywhere]">{t.name}</span>
              </button>
            ))}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-[var(--muted)]">Language</p>
              <div className="flex flex-wrap gap-1.5">
                {LANGUAGES.map((l) => (
                  <button key={l} onClick={() => setLanguage(l)}
                    className={`rounded-full px-3 py-1.5 text-[12.5px] font-bold transition active:scale-95 ${language === l ? "bg-violet-500 text-white" : "border border-[var(--line)] text-[var(--muted)]"}`}>{l}</button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-[var(--muted)]">Mode</p>
              <div className="flex gap-1.5">
                {([["shorts", "⚡ Shorts 30–90s"], ["long", "🎬 Long 5–50 min"]] as [StoryMode, string][]).map(([m, label]) => (
                  <button key={m} onClick={() => { setMode(m); setDuration(m === "shorts" ? 60 : 10); }}
                    className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-black transition active:scale-95 ${mode === m ? "bg-emerald-400 text-black" : "border border-[var(--line)] text-[var(--muted)]"}`}>{label}</button>
                ))}
              </div>
            </div>
          </div>

          <p className="mb-1.5 mt-4 text-[11px] font-bold uppercase tracking-widest text-[var(--muted)]">
            ⏱ Duration — {mode === "shorts" ? "Shorts/Reels" : "Long-form (chapters + teaser auto)"}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {(mode === "shorts" ? SHORT_DURATIONS : LONG_DURATIONS).map((d) => (
              <button key={d} onClick={() => setDuration(d)}
                className={`rounded-2xl border-2 px-3.5 py-2 text-[13px] font-black transition active:scale-95 ${duration === d ? "border-emerald-400 bg-emerald-400/20 text-emerald-200" : "border-[var(--line)] bg-black/25 text-[var(--muted)]"}`}>
                {mode === "shorts" ? `${d}s` : `${d} min`}
                <span className="block text-[10px] font-bold opacity-80">~{Math.round(((mode === "long" ? d * 60 : d) / 60) * 140).toLocaleString("en-IN")} words</span>
              </button>
            ))}
          </div>

          <p className="mb-1.5 mt-4 text-[11px] font-bold uppercase tracking-widest text-[var(--muted)]">🎨 Visual style (15) — prompt suffix included</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {STORY_STYLES.map(([name, suffix, color]) => (
              <button key={name} onClick={() => { setVisualStyle(name); setNotice(`🎨 Style: ${name} — suffix “${suffix}” har image prompt mein lagega.`); }}
                className={`min-w-0 rounded-2xl border-2 p-2.5 text-left transition active:scale-[.97] ${visualStyle === name ? "border-emerald-400 bg-black/40" : "border-[var(--line)] bg-black/25 hover:border-violet-400/60"}`}>
                <span className="flex items-center gap-1.5 text-[12.5px] font-black leading-tight">
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: color }} />
                  <span className="min-w-0 [overflow-wrap:anywhere]">{name}</span>
                  {visualStyle === name && <Check size={13} className="shrink-0 text-emerald-300" />}
                </span>
                <span className="mt-1 block text-[11px] leading-snug text-[var(--muted)] [overflow-wrap:anywhere]">{suffix}</span>
              </button>
            ))}
          </div>

          <label className="mt-4 block">
            <span className="mb-1 block text-[11px] font-bold uppercase tracking-widest text-[var(--muted)]">Target channel</span>
            <select value={target} onChange={(e) => setTarget(e.target.value)}
              className="w-full rounded-2xl border border-[var(--line)] bg-black/30 px-3.5 py-2.5 text-sm font-bold outline-none">
              {TARGET_CHANNELS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </label>
          <p className="mt-2 text-[12.5px] text-[var(--muted)]">Routes to: <b className="text-emerald-300">{routePreview.channelLabel}</b> · {routePreview.publishTimeIST} IST · <span className="font-mono [overflow-wrap:anywhere]">{routePreview.episodeId}</span></p>

          {safetyBlocked && (
            <div className="popin mt-3 rounded-2xl border border-[var(--red)] bg-[var(--red)]/10 p-3.5 text-sm" role="alert">
              <b>⛔ SAFETY GATE:</b> {storyType} stories can <b>never</b> go to Kids Story — that lane is madeForKids=true, gentle moral stories only.
              Romance/Horror/Thriller/Action belong on All-Stories (madeForKids=false).
              <button onClick={() => { setTarget("all-stories"); setNotice(`✓ Target switched to All-Stories Long-Form — ${storyType} is safe there.`); }}
                className="mt-2.5 flex items-center gap-2 rounded-full bg-emerald-400 px-4 py-2 text-[13px] font-black text-black transition active:scale-95">
                <ShieldCheck size={14} /> Auto-suggest: switch to All-Stories
              </button>
            </div>
          )}
          {factLane && !safetyBlocked && (
            <p className="mt-3 rounded-2xl border border-[var(--gold)]/60 bg-[var(--gold)]/10 p-3 text-[13px]">
              ⚠️ <b>Fact lane:</b> {target === "betta-daily" ? "Betta Daily" : "Mind Dopamine"} is education-first — the story must not invent {target === "betta-daily" ? "fish-care" : "medical/brain"} facts. Fiction stays clearly labelled; care/health claims need the channel disclaimer.
            </p>
          )}

          <button onClick={generate}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-violet-500 to-emerald-500 px-6 py-3.5 text-[15px] font-black text-white shadow-lg transition hover:brightness-110 active:scale-[.98]">
            <Sparkles size={18} /> Generate Story Package — {storyType} · {mode === "shorts" ? `${duration}s Short` : `${duration} min Long + teaser`}
          </button>
        </section>

        {/* Routing + safety table */}
        <section className={card}>
          <SectionTitle>🧭 Routing + Safety Rules</SectionTitle>
          <ul className="space-y-1.5">
            {STORY_TYPES.map((t) => (
              <li key={t.name}>
                <button onClick={() => { setStoryType(t.name); setNotice(`${t.icon} ${t.name} → ${t.route}. ${t.safety}.`); }}
                  className={`w-full min-w-0 rounded-2xl px-3 py-2 text-left text-[12.5px] transition active:scale-[.99] ${storyType === t.name ? "bg-violet-500/20 ring-1 ring-violet-400" : "bg-black/25 hover:bg-black/40"}`}>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <b>{t.icon} {t.name}</b><span className="text-emerald-300">→ {t.route}</span>
                    {KIDS_BLOCKED_TYPES.includes(t.name) && <span className="rounded-full bg-[var(--red)] px-1.5 py-0.5 text-[9px] font-black text-white">NEVER KIDS</span>}
                  </span>
                  <span className="mt-0.5 block text-[var(--muted)] [overflow-wrap:anywhere]">{t.safety} · 🎵 {t.music}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[12.5px] leading-relaxed text-[var(--muted)]">
            Betta + Mind are <b className="text-[var(--ink)]">fact lanes</b> — story types must not invent fish or medical facts there.
            Long mode always lands on YouTube long-form (+ teaser), even when a daily channel is picked as the home channel.
          </p>
          <div className="mt-3 rounded-2xl bg-black/30 p-3 text-[12.5px] leading-relaxed">
            <b className="text-violet-200">n8n branch:</b> IF mode=long → 5-min chunk loop (checkpoint/resume) → stitch → chapters → YouTube long upload → teaser Short branch to Shorts/Reels.
            ELSE → shorts branch to all 3 platforms. Payload carries storyType, visualStyle, mode, language.
          </div>
        </section>
      </div>

      {/* Agent pipeline */}
      <section className={card}>
        <SectionTitle right={<span className="text-xs font-black text-emerald-300">{agentStep >= AGENTS.length ? "✓ Package ready" : `Working… ${agentStep}/${AGENTS.length}`}</span>}>
          🤖 Agent Pipeline
        </SectionTitle>
        <div className="grid grid-cols-4 gap-2 lg:grid-cols-8">
          {AGENTS.map((a, i) => {
            const done = i < agentStep, active = i === agentStep;
            return (
              <div key={a} className={`min-w-0 rounded-2xl border p-2.5 text-center transition ${done ? "border-emerald-400/60 bg-emerald-400/10" : active ? "border-violet-400 bg-violet-500/20" : "border-[var(--line)] bg-black/25"}`}>
                <p className="text-lg" aria-hidden>{["🧠", "✍️", "🎨", "🎬", "🎤", "🎵", "✂️", "📈"][i]}</p>
                <p className="text-[12px] font-black [overflow-wrap:anywhere]">{a}</p>
                <p className={`text-[10.5px] font-bold ${done ? "text-emerald-300" : active ? "text-violet-200" : "text-[var(--muted)]"}`}>
                  {done ? "✓ Done" : active ? "● Working…" : "Ready"}
                </p>
              </div>
            );
          })}
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-black/40">
          <div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-emerald-400 transition-all duration-300" style={{ width: `${(agentStep / AGENTS.length) * 100}%` }} />
        </div>
      </section>

      {/* Output package */}
      <section id="studio-output" className={`${card} ${focusCls("story")}`}>
        <SectionTitle right={<span className="rounded-full bg-black/40 px-2.5 py-1 font-mono text-[11px] font-bold text-emerald-300 [overflow-wrap:anywhere]">fp {pkg.fingerprint}</span>}>
          📦 {pkg.storyType} Package — {pkg.durationLabel} · {pkg.visualStyle}
        </SectionTitle>
        <p className="text-lg font-black leading-snug [overflow-wrap:anywhere]">{pkg.title}</p>
        <p className="mt-1 text-sm text-[var(--muted)] [overflow-wrap:anywhere]">{pkg.logline}</p>
        <p className="mt-2 rounded-2xl bg-gradient-to-r from-violet-500/25 to-emerald-500/20 px-3.5 py-2.5 text-sm font-black [overflow-wrap:anywhere]">
          🎣 Hook 0–3s: “{pkg.hook}”
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5 text-[11.5px] font-bold">
          {[pkg.channelLabel, `${pkg.publishTimeIST} IST`, pkg.language, pkg.mode === "long" ? "YouTube long-form + teaser" : "Shorts + Reels ×3", "ready_awaiting_api_connection"].map((chip) => (
            <span key={chip} className="rounded-full bg-black/35 px-2.5 py-1 text-[var(--muted)] [overflow-wrap:anywhere]">{chip}</span>
          ))}
        </div>
        <div className="mt-3 space-y-2">
          {pkg.titles.map((t, i) => (
            <div key={i} className="flex items-center gap-2 rounded-2xl bg-black/25 px-3 py-2">
              <span className="min-w-0 flex-1 text-sm font-bold [overflow-wrap:anywhere]">{t}</span>
              <CopyBtn text={t} k={`story-title-${i}`} copied={copied} setCopied={setCopied} />
            </div>
          ))}
        </div>

        <h3 className="mb-2 mt-5 text-sm font-black">🧑‍🎤 Characters — character lock</h3>
        <div className="grid gap-2.5 md:grid-cols-3">
          {pkg.characters.map((c) => (
            <div key={c.name} className="min-w-0 rounded-2xl bg-black/25 p-3">
              <p className="text-[12px] font-black text-violet-200">{c.name}</p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--cream)]/85 [overflow-wrap:anywhere]">{c.lock}</p>
            </div>
          ))}
        </div>

        <div id="studio-scenes" className={`mt-5 rounded-3xl ${tool === "image" || tool === "video" || tool === "script" ? "ring-2 ring-violet-400" : ""}`}>
          <h3 className="mb-2 text-sm font-black">
            {pkg.mode === "shorts"
              ? `🎬 Structure — ${pkg.scenes.length} timed scenes (${pkg.durationLabel})`
              : `🎬 Structure — ${pkg.chapters.length} chapters × 5 min · ~${pkg.estimate.scenes} scenes · ~${pkg.estimate.words.toLocaleString("en-IN")} words`}
          </h3>
          {pkg.mode === "shorts" ? (
            <ol className="space-y-2.5">
              {pkg.scenes.map((s) => (
                <li key={s.label} className="rounded-2xl border border-[var(--line)] bg-black/20 p-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-violet-500 px-2 py-0.5 text-[11px] font-black text-white">{s.time}</span>
                    <span className="font-display text-[13px]">{s.label}</span>
                    <span className="ml-auto text-[11px] font-bold text-[var(--muted)]">🎥 {s.camera} · 🔊 {s.sfx}</span>
                  </div>
                  <p className="mt-1.5 text-sm font-semibold [overflow-wrap:anywhere]">“{s.dialogue}”</p>
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs font-bold text-[var(--muted)]">Image / video prompt ({pkg.visualStyle})</summary>
                    <p className="mt-1.5 rounded-xl bg-black/30 p-2.5 text-[12.5px] leading-relaxed [overflow-wrap:anywhere]">{s.visual}</p>
                  </details>
                </li>
              ))}
            </ol>
          ) : (
            <div className="space-y-2">
              {pkg.chapters.map((ch, ci) => {
                const open = openChapter === ci;
                const shown = visibleBeats[ci] ?? 6;
                return (
                  <div key={ch.title} className="overflow-hidden rounded-2xl border border-[var(--line)] bg-black/20">
                    <button onClick={() => setOpenChapter(open ? -1 : ci)} className="flex w-full flex-wrap items-center gap-2 px-3.5 py-3 text-left transition hover:bg-black/30 active:scale-[.995]">
                      <span className="rounded-lg bg-emerald-400 px-2 py-0.5 text-[11px] font-black text-black">{ch.time}</span>
                      <span className="min-w-0 flex-1 text-sm font-black [overflow-wrap:anywhere]">{ch.title}</span>
                      <span className="text-[11px] font-bold text-[var(--muted)]">{ch.beats.length} scenes · chunk {ci + 1}/{pkg.chapters.length} · {open ? "▲ close" : "▼ open"}</span>
                    </button>
                    {open && (
                      <div className="border-t border-[var(--line)] px-3.5 py-3">
                        <p className="text-[13px] text-[var(--muted)] [overflow-wrap:anywhere]">{ch.summary}</p>
                        <ol className="mt-2.5 space-y-1.5">
                          {ch.beats.slice(0, shown).map((b) => (
                            <li key={b.n} className="rounded-xl bg-black/30 px-3 py-2 text-[12.5px]">
                              <span className="font-mono font-bold text-violet-200">{b.time} #{b.n}</span>{" "}
                              <span className="[overflow-wrap:anywhere]">{b.beat}</span>
                              <details className="mt-1">
                                <summary className="cursor-pointer text-[11px] font-bold text-[var(--muted)]">Image prompt</summary>
                                <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--cream)]/80 [overflow-wrap:anywhere]">{b.imagePrompt}</p>
                              </details>
                            </li>
                          ))}
                        </ol>
                        {shown < ch.beats.length && (
                          <button onClick={() => setVisibleBeats((v) => ({ ...v, [ci]: Math.min(ch.beats.length, shown + 10) }))}
                            className="mt-2.5 rounded-full border border-violet-400 px-4 py-1.5 text-xs font-black text-violet-200 transition active:scale-95">
                            Show more scenes ({shown}/{ch.beats.length})
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              <p className="text-[12px] text-[var(--muted)]">Chapters render as separate 5-minute chunks with checkpoint/resume — a failed chunk never restarts the whole video. Full beat list is in the .txt/.json download.</p>
            </div>
          )}
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <div id="studio-voice" className={`min-w-0 rounded-3xl bg-black/25 p-3.5 ${tool === "voice" || tool === "music" ? "ring-2 ring-violet-400" : ""}`}>
            <h3 className="text-sm font-black">🎤 Voice + 🎵 Music</h3>
            <p className="mt-1.5 text-[13px] leading-relaxed [overflow-wrap:anywhere]"><b>Voice:</b> {pkg.voiceDirection}</p>
            <p className="mt-1.5 text-[13px] leading-relaxed [overflow-wrap:anywhere]"><b>Music:</b> {pkg.music}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={speakHook} className="inline-flex items-center gap-2 rounded-full bg-violet-500 px-4 py-2 text-[13px] font-black text-white transition active:scale-95">
                <Volume2 size={14} /> Play TTS Preview
              </button>
              <CopyBtn text={pkg.music} label="Copy music prompt" k="story-music" copied={copied} setCopied={setCopied} />
            </div>
            {pkg.teaser && (
              <div className="mt-4 rounded-2xl border border-emerald-400/50 bg-emerald-400/10 p-3">
                <p className="text-[13px] font-black">⚡ Auto Teaser Short/Reel — {pkg.teaser.durationSec}s (promotes the long video)</p>
                <ol className="mt-1.5 space-y-1 text-[12.5px] leading-relaxed">
                  {pkg.teaser.script.map((line) => <li key={line} className="[overflow-wrap:anywhere]">{line}</li>)}
                </ol>
              </div>
            )}
          </div>

          <div id="studio-thumb" className={`min-w-0 rounded-3xl bg-black/25 p-3.5 ${focusCls("thumbnail")}`}>
            <h3 className="text-sm font-black">🖼 Thumbnail — {pkg.storyType} poster</h3>
            <div className={`relative mx-auto mt-2.5 w-full overflow-hidden rounded-[1.4rem] border-4 border-black bg-black ${pkg.mode === "long" ? "aspect-video max-w-[420px]" : "aspect-[9/16] max-w-[240px]"}`}>
              <img src={posterForType(pkg.storyType)} alt={`${pkg.storyType} thumbnail poster`} className="absolute inset-0 h-full w-full object-cover" />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-3 pt-12">
                <p className="font-display thumb-outline text-center text-[clamp(1.4rem,6vw,2.1rem)] leading-[1.05] [overflow-wrap:anywhere]">
                  {pkg.thumbnailText.split(" ").map((w, i) => <span key={i} className="block" style={{ color: i === 0 ? "#ffd84d" : "#fff" }}>{w}</span>)}
                </p>
              </div>
              <span className="absolute left-2.5 top-2.5 rounded-md bg-black/60 px-2 py-1 text-[10px] font-black tracking-widest text-violet-200">
                {pkg.storyType.toUpperCase()} · {pkg.durationLabel} · {pkg.visualStyle.toUpperCase()}
              </span>
            </div>
            <p className="mt-2 text-center text-[12px] text-[var(--muted)]">Style suffix: <span className="[overflow-wrap:anywhere]">{pkg.styleSuffix}</span></p>
          </div>
        </div>

        <h3 className="mb-2 mt-5 text-sm font-black">📈 SEO Pack</h3>
        <div className="grid gap-2.5 lg:grid-cols-2">
          {[["Caption", pkg.seo.caption], ["Description" + (pkg.mode === "long" ? " (with chapters)" : ""), pkg.seo.description],
            ["Hashtags (15)", pkg.seo.hashtags.join(" ")], ["Tags", pkg.seo.tags],
            ["Keywords", pkg.seo.keywords.join(" · ")], ["Pinned comment", pkg.seo.pinnedComment],
            [`X post (${pkg.seo.xPost.length}/280)`, pkg.seo.xPost], ["Telegram post", pkg.seo.telegramPost]].map(([label, value]) => (
            <div key={label} className="min-w-0 rounded-2xl bg-black/25 p-3">
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--muted)]">{label}</span>
                <CopyBtn text={value} k={`story-seo-${label}`} copied={copied} setCopied={setCopied} />
              </div>
              <p className="max-h-40 overflow-y-auto whitespace-pre-wrap text-[12.5px] leading-relaxed [overflow-wrap:anywhere]">{value}</p>
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap gap-2 text-[12.5px] font-black">
          <span className="rounded-full bg-black/40 px-3 py-1.5">🎬 ~{pkg.estimate.scenes} scenes</span>
          <span className="rounded-full bg-black/40 px-3 py-1.5">🖼 ~{pkg.estimate.images} images</span>
          <span className="rounded-full bg-black/40 px-3 py-1.5">📝 ~{pkg.estimate.words.toLocaleString("en-IN")} words</span>
          <span className="rounded-full bg-black/40 px-3 py-1.5">🎤 TTS ~{pkg.estimate.ttsChars.toLocaleString("en-IN")} chars</span>
          <span className="rounded-full bg-black/40 px-3 py-1.5">🧩 {pkg.estimate.chunks} render chunk{pkg.estimate.chunks > 1 ? "s (5-min)" : ""}</span>
          <span className="rounded-full bg-black/40 px-3 py-1.5">🤖 ~{pkg.estimate.n8nSteps} n8n steps</span>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button onClick={() => { if (copyText(storyPackageText(pkg))) { setCopied("story-pkg"); setTimeout(() => setCopied(""), 1600); setNotice("📋 Full story package copied."); } }}
            className="inline-flex items-center gap-2 rounded-full border border-violet-400 px-4 py-2.5 text-sm font-black text-violet-200 transition active:scale-95">
            {copied === "story-pkg" ? <Check size={15} /> : <Copy size={15} />} {copied === "story-pkg" ? "Copied!" : "Copy Package"}
          </button>
          <button onClick={() => { download(`${fileBase}.txt`, storyPackageText(pkg)); setNotice(`💾 Downloaded ${fileBase}.txt`); }}
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-violet-500 to-emerald-500 px-4 py-2.5 text-sm font-black text-white transition active:scale-95">
            <Download size={15} /> Download .txt
          </button>
          <button onClick={() => { download(`${fileBase}.json`, JSON.stringify(pkg, null, 2), "application/json"); setNotice(`💾 Downloaded ${fileBase}.json — production package for n8n.`); }}
            className="inline-flex items-center gap-2 rounded-full border border-emerald-400 px-4 py-2.5 text-sm font-black text-emerald-300 transition active:scale-95">
            <Download size={15} /> Download .json
          </button>
          <button onClick={saveToLedger} disabled={saving}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--green)] px-4 py-2.5 text-sm font-black text-black transition active:scale-95 disabled:opacity-50">
            <Save size={15} /> {saving ? "Saving…" : "Save to Ledger"}
          </button>
        </div>
        <p className="mt-2.5 font-mono text-[11px] text-[var(--muted)] [overflow-wrap:anywhere]">File: {fileBase}.txt · Episode: {pkg.episodeId} · Status: ready_awaiting_api_connection (never faked Published)</p>
      </section>
    </div>
  );
}

/* ================= SOCIALHUB — distribution hub ================= */
type PlatformId = "youtube" | "instagram" | "facebook" | "x" | "telegram";
const PLATFORMS: { id: PlatformId; label: string; short: string; gradient: string; dot: string; handleField: keyof ChanConfig }[] = [
  { id: "instagram", label: "Instagram", short: "IG", gradient: "linear-gradient(135deg,#f094fb,#f5576c 50%,#ffd200)", dot: "#f5576c", handleField: "instagramId" },
  { id: "youtube", label: "YouTube", short: "YT", gradient: "linear-gradient(135deg,#ff0000,#cc0000)", dot: "#ff0000", handleField: "youtubeId" },
  { id: "facebook", label: "Facebook", short: "FB", gradient: "linear-gradient(135deg,#1877f2,#0d5b99)", dot: "#1877f2", handleField: "facebookPageId" },
  { id: "x", label: "X", short: "X", gradient: "linear-gradient(135deg,#444,#000)", dot: "#e7e9ea", handleField: "xHandle" },
  { id: "telegram", label: "Telegram", short: "TG", gradient: "linear-gradient(135deg,#0088cc,#006699)", dot: "#0088cc", handleField: "telegramHandle" },
];
interface FeedItem {
  episodeId: string; channelId: string; channelName: string; img: string; accent: string;
  title: string; hook: string; thumbnailText: string; durationSec: number; time: string; date: string;
  caption: string; description: string; hashtags: string[]; tags: string; keywords: string[];
  xPost: string; telegramPost: string; fingerprint: string; status: string;
  platforms: Record<string, { status: string }>; scenes: Scene[]; mode: string; teaser: string;
  rawValue: Record<string, any>;
}
const awaitingPlatforms = (): Record<string, { status: string }> =>
  Object.fromEntries(PLATFORMS.map((p) => [p.id, { status: "awaiting_api_connection" }]));
function feedFromEpisode(ep: Episode, ch: Channel): FeedItem {
  const platforms = awaitingPlatforms();
  return {
    episodeId: ep.episodeId, channelId: ch.id, channelName: ch.name, img: ch.img, accent: ch.accent,
    title: ep.title, hook: ep.hook, thumbnailText: ep.thumbnailText, durationSec: ep.durationSec,
    time: ep.publishTimeIST, date: ep.date, caption: ep.seo.caption, description: ep.seo.description,
    hashtags: ep.seo.hashtags, tags: ep.seo.tags, keywords: [ep.seo.primaryKeyword, ...ep.seo.secondaryKeywords],
    xPost: ep.seo.xPost, telegramPost: ep.seo.telegramPost, fingerprint: ep.fingerprint, status: ep.status,
    platforms, scenes: ep.scenes, mode: "shorts", teaser: "", rawValue: episodeValue(ep, platforms),
  };
}
function seedFeedItems(): FeedItem[] {
  const seedDate = "2026-12-20";
  const daily = CHANNELS.map((ch) => feedFromEpisode(generateEpisode(ch, seedDate, 0, seedDate), ch));
  const pkg = generateStoryPackage({
    idea: "Fort Kochi alley mein mila purana brass key, jo ek band darwaze ka raaz kholta hai",
    storyType: "Mystery", visualStyle: "Realistic 3.0", mode: "long", language: "Hinglish",
    duration: 10, target: "all-stories", date: seedDate, salt: 0,
  });
  const profile = profileFor("all-stories");
  const platforms = awaitingPlatforms();
  const longItem: FeedItem = {
    episodeId: "all-stories-mystery-2026-12-20", channelId: "all-stories", channelName: profile.name,
    img: detectiveImg, accent: profile.accent, title: pkg.title, hook: pkg.hook, thumbnailText: pkg.thumbnailText,
    durationSec: pkg.durationSec, time: "21:00", date: seedDate, caption: pkg.seo.caption,
    description: pkg.seo.description, hashtags: pkg.seo.hashtags, tags: pkg.seo.tags, keywords: pkg.seo.keywords,
    xPost: pkg.seo.xPost, telegramPost: pkg.seo.telegramPost, fingerprint: pkg.fingerprint,
    status: "ready_awaiting_api_connection", platforms, scenes: pkg.scenes, mode: "long",
    teaser: pkg.teaser ? pkg.teaser.script.join("\n") : "",
    rawValue: {
      episodeId: "all-stories-mystery-2026-12-20", channelId: "all-stories", date: seedDate, title: pkg.title,
      hook: pkg.hook, thumbnailText: pkg.thumbnailText, durationSec: pkg.durationSec, publishTimeIST: "21:00",
      caption: pkg.seo.caption, hashtags: pkg.seo.hashtags, tags: pkg.seo.tags, keywords: pkg.seo.keywords,
      xPost: pkg.seo.xPost, telegramPost: pkg.seo.telegramPost, scenes: pkg.scenes, fingerprint: pkg.fingerprint,
      status: "ready_awaiting_api_connection", platforms, storyType: pkg.storyType, visualStyle: pkg.visualStyle,
      mode: pkg.mode, language: pkg.language, teaserDurationSec: pkg.teaser?.durationSec ?? 60,
    },
  };
  return [...daily, longItem];
}
function feedFromRecord(rec: SavedRecord): FeedItem {
  const v = rec.value ?? {};
  const channelId = String(v.channelId ?? "all-stories");
  const profile = profileFor(channelId);
  const hashtags: string[] = Array.isArray(v.hashtags) ? v.hashtags.map(String) : [];
  const title = String(v.title ?? "Untitled package");
  const hook = String(v.hook ?? "");
  const time = String(v.publishTimeIST ?? profile.time);
  const platforms: Record<string, { status: string }> = { ...awaitingPlatforms() };
  if (v.platforms && typeof v.platforms === "object") {
    for (const p of PLATFORMS) {
      const st = (v.platforms as any)[p.id]?.status;
      if (st) platforms[p.id] = { status: String(st) };
    }
  }
  return {
    episodeId: String(v.episodeId ?? rec.id), channelId, channelName: profile.name,
    img: v.storyType ? posterForType(String(v.storyType)) : profile.img, accent: profile.accent,
    title, hook, thumbnailText: String(v.thumbnailText ?? title), durationSec: Number(v.durationSec ?? 0),
    time, date: String(v.date ?? ""), caption: String(v.caption ?? ""), description: String(v.caption ?? ""),
    hashtags, tags: String(v.tags ?? ""), keywords: Array.isArray(v.keywords) ? v.keywords.map(String) : [],
    xPost: String(v.xPost ?? xPostFor(hook, hashtags)),
    telegramPost: String(v.telegramPost ?? telegramPostFor(profile.name, title, hook, time, hashtags)),
    fingerprint: String(v.fingerprint ?? "—"), status: String(v.status ?? "Ready"), platforms,
    scenes: Array.isArray(v.scenes) ? v.scenes : [], mode: String(v.mode ?? "shorts"), teaser: "",
    rawValue: v,
  };
}
const fmtDuration = (sec: number) => sec >= 60 ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}` : `${sec}s`;
function renditionFor(item: FeedItem, platform: PlatformId): { label: string; text: string } {
  const long = item.mode === "long";
  switch (platform) {
    case "youtube":
      return { label: long ? "YouTube long-form" : "YouTube Shorts", text: `${item.title}\n\n${item.description || item.caption}\n\nTags: ${item.tags}` };
    case "instagram":
      return long
        ? { label: "Instagram Reel — teaser", text: `${item.hook}\n🎬 Teaser for the ${fmtDuration(item.durationSec)} long story — full video on YouTube.\n${item.teaser}\n${item.hashtags.join(" ")}` }
        : { label: "Instagram Reel", text: item.caption };
    case "facebook":
      return long
        ? { label: "Facebook Reel — teaser", text: `${item.hook}\n🎬 Teaser — full ${fmtDuration(item.durationSec)} story on YouTube at ${item.time} IST.\n${item.hashtags.slice(0, 8).join(" ")}` }
        : { label: "Facebook Reel", text: item.caption };
    case "x":
      return { label: long ? "X post — teaser" : "X post", text: item.xPost };
    case "telegram":
      return { label: "Telegram channel post", text: item.telegramPost };
  }
}
const TRENDS = [
  { topic: "Dopamine reset", category: "Mind · Focus", query: "dopamine", channelId: "mind-dopamine", storyType: "Drama", idea: "Dopamine reset: first 10 minutes without phone, brain reward earned not borrowed" },
  { topic: "Malayalam kids moral story", category: "Kids · Appu", query: "അപ്പു", channelId: "kids-story", storyType: "Fantasy", idea: "Appu elephant and Mithu parrot learn to share — Malayalam moral story for kids" },
  { topic: "Tea shop humour", category: "Humour · Chaya kada", query: "ചായ", channelId: "daily-humour", storyType: "Comedy", idea: "Tea shop humour: one chai, five free advices from Chettan" },
  { topic: "Betta flaring", category: "Betta · Care facts", query: "betta", channelId: "betta-daily", storyType: "Drama", idea: "Betta flaring explained: happy, angry, or exercise? Care facts only" },
  { topic: "Ghost comedy", category: "Horror Comedy", query: "പ്രേതം", channelId: "horror-comedy", storyType: "Horror", idea: "Friendly ghost comedy: the ghost is scared of a mouse at midnight" },
  { topic: "Fort Kochi mystery", category: "All-Stories · Mystery", query: "brass key", channelId: "all-stories", storyType: "Mystery", idea: "Fort Kochi alley mein mila purana brass key, jo ek band darwaze ka raaz kholta hai" },
];
function replyTemplates(profile: ChannelProfile): { category: string; text: string }[] {
  const t = profile.time === "—" ? "soon" : `${profile.time} IST`;
  if (profile.id === "kids-story") return [
    { category: "Praise (parent-facing)", text: "Thank you, parents! 🙏 അപ്പുവിന്റെ കഥ ഇഷ്ടപ്പെട്ടതിൽ സന്തോഷം. New gentle moral story tomorrow at 07:30 IST. (Made for kids — we reply to parents/guardians only, never DM children.)" },
    { category: "Question (parent-facing)", text: "Good question! This is a madeForKids moral story — no scary content, no comments/DMs with children. Parents, tell us which moral your little one loved most. 🐘" },
    { category: "Next episode request", text: "Request noted, parents! 📝 നാളെ 07:30 IST-ന് പുതിയ അപ്പു കഥ വരും. Which friend should Appu meet next — Mithu the parrot or the little rabbit?" },
    { category: "Complaint / correction", text: "Thank you for telling us, and sorry for the confusion. 🙏 We will check and correct it. Kids' safety and gentle content come first on this channel." },
  ];
  const lang: Record<string, [string, string, string, string]> = {
    "mind-dopamine": [
      "Thank you! 🙏 Small win daily, big brain yearly. Ningalude first hour engane poyi? Next brain trick tomorrow 06:00 IST.",
      "Good question! Ithoru habit/motivation tip mathram aanu — medical advice alla. Try the 2-minute rule and tell us how it felt.",
      "Noted! 📝 Next dopamine/focus topic queue-il undu. Tomorrow 06:00 IST — phone first 10 minutes challenge ready aano?",
      "Thanks for the correction — check cheythu fix cheyyam. 🙏 Motivation content aanu, medical claim alla ennu urappu varutham.",
    ],
    "daily-humour": [
      "ചിരിച്ചതിന് നന്ദി! 😂 ഒരു ചായ, ആയിരം ചിരി. നാളെ 13:00 IST-ന് പുതിയ ചായക്കട കഥ!",
      "അതൊരു നല്ല ചോദ്യം! ചേട്ടൻ ഉത്തരം പറയും — അടുത്ത എപ്പിസോഡിൽ. നിങ്ങൾക്കും ഇങ്ങനെ പറ്റിയിട്ടുണ്ടോ?",
      "Request കിട്ടി! 📝 നാളത്തെ തമാശ നിങ്ങളുടെ ഐഡിയ ആകാം. 13:00 IST-ന് കാണാം!",
      "സോറി ചേട്ടാ/ചേച്ചീ! 🙏 തെറ്റ് തിരുത്താം. ചായ ചൂടോടെ, ചിരി അതിലും ചൂടോടെ!",
    ],
    "betta-daily": [
      "Thank you! 🐠 Calm water, happy betta. Does your betta do this too? Next fact tomorrow 18:30 IST.",
      "Good question! General care education only — stable, warm, conditioned water first. For health issues, please consult an aquatic vet.",
      "Noted! 📝 That betta behaviour is in tomorrow's queue — 18:30 IST. Keep observing your fish and tell us what you see.",
      "Thanks for the correction — we will verify and fix it. 🙏 Fish welfare comes first; we never want to spread wrong care info.",
    ],
    "horror-comedy": [
      "പേടിച്ചോ ചിരിച്ചോ? 👻😂 നന്ദി! നാളെ 20:30 IST-ന് പ്രേതം വീണ്ടും വരും — ചായയുമായി!",
      "നല്ല ചോദ്യം! ഇതൊരു കുടുംബ ഹൊറർ-കോമഡി കഥ മാത്രമാണ് — യഥാർത്ഥ പ്രേത അവകാശവാദമില്ല.",
      "Request കിട്ടി! 📝 പ്രേതം അടുത്തത് എവിടെ പോകണം — തറവാടോ ചായക്കടയോ? 20:30 IST-ന് കാണാം!",
      "സോറി! 🙏 തെറ്റ് തിരുത്താം. പേടിയും ചിരിയും ഒരുമിച്ച് — അതാണ് നമ്മുടെ സ്റ്റൈൽ.",
    ],
  };
  const lines = lang[profile.id] ?? [
    `Thank you so much! 🙏 Next ${profile.name} episode at ${t}. Kaunsi scene sabse best lagi?`,
    "Good question! Jawab next episode mein milega — theory comment karo, sahi guess ko shoutout!",
    `Request noted! 📝 Next story queue mein hai — ${t} par milte hain.`,
    "Thanks for pointing that out, and sorry for the mistake. 🙏 We will check and correct it.",
  ];
  return [
    { category: "Praise", text: lines[0] }, { category: "Question", text: lines[1] },
    { category: "Next episode request", text: lines[2] }, { category: "Complaint / correction", text: lines[3] },
  ];
}

function SocialHub({ items, queueItems, ledger, configs, view, setView, copied, setCopied, setNotice,
  approved, bookmarked, queuedIds, onApprove, onBookmark, onQueue, onOpenFactory, onCreate, onSeedStudio, saveHandles, busy }: {
  items: FeedItem[]; queueItems: FeedItem[]; ledger: SavedRecord[]; configs: Record<string, ChanConfig>;
  view: SocialView; setView: (v: SocialView) => void; copied: string; setCopied: (s: string) => void;
  setNotice: (s: string) => void; approved: Set<string>; bookmarked: Set<string>; queuedIds: Set<string>;
  onApprove: (item: FeedItem) => void; onBookmark: (item: FeedItem) => void; onQueue: (item: FeedItem) => void;
  onOpenFactory: (channelId: string) => void; onCreate: () => void;
  onSeedStudio: (preset: StudioPreset) => void;
  saveHandles: (profile: ChannelProfile, draft: ChanConfig) => Promise<void>; busy: boolean;
}) {
  const [query, setQuery] = useState("");
  const [chip, setChip] = useState("All");
  const [platformFilter, setPlatformFilter] = useState<"all" | PlatformId>("all");
  const [channelFilter, setChannelFilter] = useState("all");
  const [expanded, setExpanded] = useState("");
  const [renditionSel, setRenditionSel] = useState<Record<string, PlatformId>>({});
  const [inboxChannel, setInboxChannel] = useState("kids-story");
  const [drafts, setDrafts] = useState<Record<string, ChanConfig>>(() =>
    Object.fromEntries(CHANNEL_PROFILES.map((p) => [p.id, configs[p.id] ?? emptyConfig()])));

  const activeProfiles = CHANNEL_PROFILES.filter((p) => !p.paused);
  const awaitingApiCount = queueItems.filter((i) => PLATFORMS.some((p) => i.platforms[p.id]?.status !== "published")).length;
  const awaitingHandleChannels = activeProfiles.filter((p) =>
    HANDLE_FIELDS.some(([f]) => !(configs[p.id]?.[f] ?? "").trim())).length;
  const awaitingHandleRenditions = queueItems.reduce((sum, item) => {
    const cfg = configs[item.channelId];
    return sum + PLATFORMS.filter((p) => !(cfg?.[p.handleField] ?? "").trim()).length;
  }, 0);
  const awaitingApiRenditions = queueItems.reduce((sum, item) =>
    sum + PLATFORMS.filter((p) => item.platforms[p.id]?.status !== "published").length, 0);

  const matchesQuery = (item: FeedItem) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    if (chip === "Channels") return item.channelName.toLowerCase().includes(q) || item.channelId.includes(q);
    if (chip === "Hashtags") return item.hashtags.join(" ").toLowerCase().includes(q.replace(/^#/, ""));
    return [item.title, item.hook, item.channelName, item.caption, item.xPost, item.hashtags.join(" "), item.keywords.join(" ")]
      .join(" ").toLowerCase().includes(q);
  };
  const feed = items.filter((item) =>
    (channelFilter === "all" || item.channelId === channelFilter) &&
    (chip !== "Posts" || item.mode !== "long") &&
    (chip !== "Videos" || item.mode === "long" || item.durationSec >= 45) &&
    matchesQuery(item));

  const openChannel = (channelId: string) => {
    setChannelFilter(channelId); setView("feed");
    const first = items.find((i) => i.channelId === channelId);
    if (first) setExpanded(first.episodeId);
    setNotice(`Filtered to ${profileFor(channelId).name}${first ? ` — package open: “${first.title}”` : ""}.`);
    window.setTimeout(() => document.getElementById("social-feed")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  };
  const trendCount = (trend: (typeof TRENDS)[number]) =>
    items.filter((i) => i.channelId === trend.channelId &&
      [i.title, i.hook, i.caption, i.keywords.join(" "), i.hashtags.join(" ")].join(" ").toLowerCase().includes(trend.query.toLowerCase())).length;

  const exploreTiles = [
    ...CHANNEL_PROFILES.map((p) => ({ img: p.img, label: p.name, sub: `${p.time} IST · ${p.seed}`, channelId: p.id, thumb: p.name.split(" /")[0].toUpperCase() })),
    { img: romanceImg, label: "Romance · Drama", sub: "All-Stories genre", channelId: "all-stories", thumb: "PEHLI BAARISH" },
    { img: portalImg, label: "Sci-Fi · Fantasy", sub: "All-Stories genre", channelId: "all-stories", thumb: "PORTAL KHULA?!" },
    { img: monoScene1, label: "Monopoly scene 1", sub: "Channel 00 test · paused", channelId: "monopoly-test", thumb: "MONO CHETTAN" },
    { img: monoScene2, label: "Monopoly scene 2", sub: "Channel 00 test · paused", channelId: "monopoly-test", thumb: "BOARD READY?" },
    { img: monoScene3, label: "Monopoly scene 3", sub: "Channel 00 test · paused", channelId: "monopoly-test", thumb: "DICE ROLL!" },
  ];
  const viewTitle = view === "feed" ? "Feed" : view === "explore" ? "Explore" : view === "inbox" ? "Inbox" : "Channels";

  return (
    <div className="popin -mx-3 mt-0 bg-[#0a0a0a] px-3 pb-4 pt-4 text-white sm:-mx-5 sm:px-5">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <h1 className="sh-social-logo text-[clamp(1.5rem,5vw,2rem)] font-black leading-none tracking-tight">SocialHub <span className="text-white" style={{ WebkitTextFillColor: "#fff" }}>{viewTitle}</span></h1>
          <span className="flex shrink-0 gap-1" aria-label="5 platforms: Instagram, YouTube, Facebook, X, Telegram">
            {PLATFORMS.map((p) => <span key={p.id} className="blink h-2 w-2 rounded-full" style={{ background: p.dot }} title={p.label} />)}
          </span>
        </div>
        <div className="ml-auto flex gap-2">
          <button aria-label={`Publish queue: ${awaitingApiCount} episodes awaiting API connection`}
            onClick={() => { setView("feed"); window.setTimeout(() => document.getElementById("publish-queue")?.scrollIntoView({ behavior: "smooth" }), 60); setNotice(`${awaitingApiCount} of today's ${queueItems.length} packages are awaiting API connection — nothing is Published until real APIs connect in n8n.`); }}
            className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#222] bg-[#161616] text-[#a0a0a0] transition hover:text-white active:scale-95">
            <Bell size={18} />
            {awaitingApiCount > 0 && <span className="absolute -right-1.5 -top-1.5 rounded-full bg-[#ff4757] px-1.5 py-0.5 text-[10px] font-black text-white">{awaitingApiCount}</span>}
          </button>
          <button aria-label={`Inbox: ${awaitingHandleChannels} channels awaiting handles`}
            onClick={() => { setView("inbox"); setNotice(`${awaitingHandleChannels} channel(s) still awaiting handles — add them in the Channels tab. Reply templates are ready in Inbox.`); }}
            className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#222] bg-[#161616] text-[#a0a0a0] transition hover:text-white active:scale-95">
            <Mail size={18} />
            {awaitingHandleChannels > 0 && <span className="absolute -right-1.5 -top-1.5 rounded-full bg-[#0088cc] px-1.5 py-0.5 text-[10px] font-black text-white">{awaitingHandleChannels}</span>}
          </button>
        </div>
      </div>
      <p className="mt-1.5 text-[13px] text-[#a0a0a0]">Distribution hub for our own channels — every card is a real episode package. Nothing here is Published until the platform APIs connect in n8n.</p>

      {/* Search + chips */}
      <div className="relative mt-3.5">
        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#666]" />
        <input value={query} onChange={(e) => { setQuery(e.target.value); if (view !== "feed") setView("feed"); }}
          placeholder="Search packages, hooks, channels, hashtags…" aria-label="Search SocialHub feed"
          className="w-full rounded-2xl border border-[#222] bg-[#161616] py-2.5 pl-10 pr-10 text-sm text-white outline-none [overflow-wrap:anywhere] placeholder:text-[#666] focus:border-[#667eea]" />
        {query && (
          <button aria-label="Clear search" onClick={() => setQuery("")}
            className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-[#222] text-[#a0a0a0] active:scale-95"><X size={13} /></button>
        )}
      </div>
      <div className="no-scrollbar mt-2.5 flex gap-1.5 overflow-x-auto pb-1">
        {["All", "Posts", "Videos", "Channels", "Hashtags"].map((c) => (
          <button key={c} onClick={() => { setChip(c); setView("feed"); }}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition active:scale-95 ${chip === c ? "sh-brand-gradient text-white" : "border border-[#222] bg-[#161616] text-[#a0a0a0]"}`}>{c}</button>
        ))}
        {channelFilter !== "all" && (
          <button onClick={() => setChannelFilter("all")} className="shrink-0 rounded-full bg-[#ffd200] px-3.5 py-1.5 text-xs font-black text-black active:scale-95">
            {profileFor(channelFilter).name.split(" /")[0]} ✕ clear
          </button>
        )}
      </div>

      {/* Platform filter */}
      <div className="no-scrollbar mt-1.5 flex gap-2 overflow-x-auto border-t border-[#222] pb-1 pt-3">
        <button onClick={() => { setPlatformFilter("all"); setView("feed"); }}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-[13px] font-bold transition active:scale-95 ${platformFilter === "all" ? "sh-brand-gradient text-white" : "border border-[#222] bg-[#161616] text-[#a0a0a0]"}`}>
          <LayoutGrid size={14} /> All
        </button>
        {PLATFORMS.map((p) => (
          <button key={p.id} onClick={() => { setPlatformFilter(p.id); setView("feed"); setNotice(`${p.label} filter — every card now shows its ${p.label} rendition first.`); }}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-[13px] font-bold text-white transition active:scale-95 ${platformFilter === p.id ? "" : "border border-[#222] bg-[#161616] !text-[#a0a0a0]"}`}
            style={platformFilter === p.id ? { background: p.gradient } : undefined}>
            {p.id === "instagram" ? <Instagram size={14} /> : p.id === "youtube" ? <Youtube size={14} /> : p.id === "facebook" ? <Facebook size={14} /> : p.id === "x" ? <AtSign size={14} /> : <Send size={14} />}
            {p.label}
          </button>
        ))}
      </div>

      {/* Sub-nav (desktop; bottom nav on mobile) */}
      <div className="mt-3 hidden flex-wrap gap-2 sm:flex">
        {([["feed", "Feed", Home], ["explore", "Explore", Compass], ["inbox", "Inbox", Mail], ["channels", "Channels", LayoutGrid]] as [SocialView, string, any][]).map(([v, label, Icon]) => (
          <button key={v} onClick={() => setView(v)}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-bold transition active:scale-95 ${view === v ? "bg-white text-black" : "border border-[#2a2a2a] text-[#a0a0a0] hover:text-white"}`}>
            <Icon size={14} /> {label}
          </button>
        ))}
        <button onClick={onCreate} className="sh-brand-gradient ml-auto inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-black text-white transition active:scale-95">
          <Plus size={15} /> Create
        </button>
      </div>

      {view === "feed" && (
        <>
          {/* Stories & Reels rail */}
          <section className="mt-4 rounded-3xl bg-[#111] p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-[17px] font-bold">Stories &amp; Reels — latest scheduled day</h2>
              <button onClick={() => { setChannelFilter("all"); setNotice("Showing all channels in the feed."); }} className="shrink-0 text-[13px] font-bold text-[#a78bfa] hover:underline">Watch All</button>
            </div>
            <div className="no-scrollbar flex gap-4 overflow-x-auto pb-1">
              <button onClick={onCreate} className="flex w-[76px] shrink-0 flex-col items-center gap-1.5 active:scale-95">
                <span className="relative block h-[72px] w-[72px] rounded-full p-[3px]" style={{ background: "linear-gradient(135deg,#667eea,#f093fb)" }}>
                  <span className="flex h-full w-full items-center justify-center rounded-full border-[3px] border-[#0a0a0a] bg-[#161616] text-[#00ff88]"><Plus size={26} /></span>
                  <span className="absolute bottom-0 right-0 flex h-6 w-6 items-center justify-center rounded-full border-[3px] border-[#0a0a0a] bg-[#00ff88] text-xs font-black text-black">+</span>
                </span>
                <span className="w-full text-center text-[11px] leading-tight text-[#a0a0a0]">Create Story</span>
              </button>
              {queueItems.map((item) => {
                const isApproved = approved.has(item.episodeId);
                const connected = configs[item.channelId]?.connection === "connected-n8n";
                const ring = isApproved || connected
                  ? "linear-gradient(135deg,#00ff88,#1db954)"
                  : "linear-gradient(135deg,#f094fb,#f5576c 50%,#ffd200)";
                return (
                  <button key={item.episodeId} onClick={() => openChannel(item.channelId)}
                    className="flex w-[76px] shrink-0 flex-col items-center gap-1.5 active:scale-95"
                    aria-label={`${item.channelName}, publishes ${item.time} IST — filter feed and open package`}>
                    <span className="block h-[72px] w-[72px] rounded-full p-[3px]" style={{ background: ring }}>
                      <span aria-hidden className="block h-full w-full rounded-full border-[3px] border-[#0a0a0a] bg-cover bg-center" style={{ backgroundImage: `url(${item.img})` }} />
                    </span>
                    <span className="w-full text-center text-[11px] font-semibold leading-tight [overflow-wrap:anywhere]">{item.channelName.split(" /")[0]}</span>
                    <span className="text-[10px] font-bold text-[#ffd200]">{item.time} IST</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[11px] text-[#666]">Ring: pink/gold = awaiting API · green = QA approved or externally declared (unverified).</p>
          </section>

          {/* Trending */}
          <section className="mt-3.5 rounded-3xl border border-[#222] bg-[#161616] p-4">
            <div className="mb-1 flex items-center justify-between gap-2">
              <h2 className="text-[17px] font-bold">Trending for You</h2>
              <span className="text-[12px] text-[#666]">from our packages, no fake counts</span>
            </div>
            {TRENDS.map((trend) => {
              const count = trendCount(trend);
              return (
                <div key={trend.topic} className="flex items-center gap-2 border-b border-[#222] py-2.5 last:border-b-0">
                  <button onClick={() => { setQuery(trend.query); setChip("All"); setChannelFilter("all"); setNotice(`Trend filter: “${trend.topic}” — searching “${trend.query}” in the feed.`); }}
                    className="min-w-0 flex-1 text-left transition hover:pl-1.5 active:scale-[.99]">
                    <span className="block text-xs text-[#666]">{trend.category}</span>
                    <span className="block font-bold [overflow-wrap:anywhere]">{trend.topic}</span>
                    <span className="block text-xs text-[#a0a0a0]">{count} package(s) in the feed use this topic</span>
                  </button>
                  <button onClick={() => onSeedStudio({ idea: trend.idea, storyType: trend.storyType, target: trend.channelId, platform: "All platforms" })}
                    className="shrink-0 rounded-full border border-[#2a2a2a] px-3 py-1.5 text-[11px] font-black text-[#a78bfa] transition hover:border-[#667eea] active:scale-95">
                    Seed Studio →
                  </button>
                </div>
              );
            })}
          </section>

          {/* Publish queue strip */}
          <section id="publish-queue" className="mt-3.5 rounded-3xl border border-[#222] bg-[#111] p-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[17px] font-bold">Publish Queue — 06:00 → 21:00 IST</h2>
              <span className="rounded-full bg-[#00ff88] px-2.5 py-1 text-[11px] font-black text-black">{queueItems.length} packages ready</span>
              <span className="rounded-full bg-[#ff4757] px-2.5 py-1 text-[11px] font-black text-white">{awaitingApiRenditions} renditions awaiting API</span>
              <span className="rounded-full bg-[#ffd200] px-2.5 py-1 text-[11px] font-black text-black">{awaitingHandleRenditions} awaiting handle</span>
            </div>
            <p className="mt-1.5 text-[12.5px] text-[#a0a0a0]">
              {queueItems.length} packages × 5 platforms = {queueItems.length * 5} renditions. <b className="text-white">Nothing is Published</b> until the real APIs connect in n8n — statuses below are honest.
            </p>
            <ol className="mt-3 space-y-2">
              {[...queueItems].sort((a, b) => a.time.localeCompare(b.time)).map((item) => (
                <li key={item.episodeId} className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 rounded-2xl bg-[#161616] px-3 py-2.5 text-[13px]">
                  <span className="font-black text-[#ffd200]">{item.time}</span>
                  <span aria-hidden className="h-8 w-8 shrink-0 rounded-full bg-cover bg-center" style={{ border: `2px solid ${item.accent}`, backgroundImage: `url(${item.img})` }} />
                  <button onClick={() => openChannel(item.channelId)} className="min-w-0 flex-1 text-left font-semibold [overflow-wrap:anywhere] hover:underline">
                    {item.channelName.split(" /")[0]} — {item.title}
                  </button>
                  <span className="flex flex-wrap gap-1">
                    {PLATFORMS.map((p) => (
                      <span key={p.id} title={`${p.label}: ${item.platforms[p.id]?.status ?? "awaiting_api_connection"}`}
                        className="rounded-full px-1.5 py-0.5 text-[10px] font-black text-white" style={{ background: p.gradient }}>
                        {p.short} {item.platforms[p.id]?.status === "published" ? "✓" : "⏳"}
                      </span>
                    ))}
                  </span>
                </li>
              ))}
            </ol>
          </section>

          {/* Feed */}
          <div id="social-feed" className="mt-4 space-y-4">
            <p className="text-[13px] font-bold text-[#a0a0a0]">
              {ledger.length > 0 ? `Saved episode packages (${feed.length} shown) · grouped by date, latest first` : `Example packages (${feed.length} shown) · grouped by date, latest first — save episodes to the ledger and they take over this feed`}
              {platformFilter !== "all" && <> · {PLATFORMS.find((p) => p.id === platformFilter)?.label} renditions first</>}
            </p>
            {feed.length === 0 && (
              <div className="rounded-3xl border border-[#222] bg-[#161616] p-6 text-center">
                <p className="font-bold">No packages match that search/filter.</p>
                <button onClick={() => { setQuery(""); setChip("All"); setChannelFilter("all"); setPlatformFilter("all"); }}
                  className="sh-brand-gradient mt-3 rounded-full px-4 py-2 text-[13px] font-black text-white active:scale-95">Clear search &amp; filters</button>
              </div>
            )}
            {feed.map((item, feedIdx) => {
              const activePlatform = renditionSel[item.episodeId] ?? (platformFilter !== "all" ? platformFilter : "instagram");
              const rendition = renditionFor(item, activePlatform);
              const isOpen = expanded === item.episodeId;
              const isApproved = approved.has(item.episodeId);
              const isBookmarked = bookmarked.has(item.episodeId);
              const isQueued = queuedIds.has(item.episodeId);
              return (
                <React.Fragment key={item.episodeId}>
                {(feedIdx === 0 || feed[feedIdx - 1].date !== item.date) && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <h3 className="text-sm font-black text-white">📅 {item.date || "No date"}</h3>
                    <span className="rounded-full bg-[#1c1c1c] px-2.5 py-0.5 text-[11px] font-bold text-[#a0a0a0]">
                      {feed.filter((f) => f.date === item.date).length} package(s) · latest date first
                    </span>
                  </div>
                )}
                <article className="popin overflow-hidden rounded-3xl border border-[#222] bg-[#161616]">
                  <div className="flex items-center gap-3 p-4 pb-2.5">
                    <button onClick={() => openChannel(item.channelId)} className="shrink-0 active:scale-95" aria-label={`Filter to ${item.channelName}`}>
                      <span aria-hidden className="block h-11 w-11 rounded-full bg-cover bg-center" style={{ border: `2px solid ${item.accent}`, backgroundImage: `url(${item.img})` }} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold [overflow-wrap:anywhere]">
                        {item.channelName}
                        {isApproved && <span className="inline-flex items-center gap-1 rounded-full bg-[#00ff88] px-1.5 py-0.5 text-[10px] font-black text-black"><CheckCircle2 size={10} /> QA approved</span>}
                      </p>
                      <p className="flex flex-wrap items-center gap-1.5 text-xs text-[#666]">
                        {item.time} IST · {item.date}
                        <span className="rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-white"
                          style={{ background: PLATFORMS.find((p) => p.id === activePlatform)?.gradient }}>
                          {PLATFORMS.find((p) => p.id === activePlatform)?.label}{item.mode === "long" && activePlatform !== "youtube" && activePlatform !== "telegram" ? " teaser" : ""}
                        </span>
                        {item.mode === "long" && <span className="rounded-full bg-[#8b5cf6] px-2 py-0.5 text-[10px] font-black uppercase text-white">Long-form</span>}
                      </p>
                    </div>
                    <button onClick={() => onBookmark(item)} aria-label={isBookmarked ? "Remove bookmark" : "Bookmark package"}
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition active:scale-95 ${isBookmarked ? "bg-[#ffd200] text-black" : "bg-[#1c1c1c] text-[#a0a0a0]"}`}>
                      <Bookmark size={16} fill={isBookmarked ? "currentColor" : "none"} />
                    </button>
                  </div>
                  <div className="px-4">
                    <p className="text-[15px] font-bold leading-snug [overflow-wrap:anywhere]">{item.title}</p>
                    <p className="font-mal mt-0.5 text-sm text-[#ffd84d] [overflow-wrap:anywhere]">{item.hook}</p>
                  </div>
                  <button onClick={() => setExpanded(isOpen ? "" : item.episodeId)} className="relative mt-3 block w-full active:scale-[.995]" aria-label={`Open package ${item.title}`}>
                    <span className={`relative block w-full overflow-hidden bg-black ${item.mode === "long" ? "aspect-video" : "aspect-[4/3] sm:aspect-[16/10]"}`}>
                      <img src={item.img} alt={`${item.channelName} thumbnail — ${item.thumbnailText}`} className="h-full w-full object-cover" />
                      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-3 pt-12">
                        <span className="font-display thumb-outline block text-center text-[clamp(1.3rem,6vw,2rem)] leading-[1.05] [overflow-wrap:anywhere]">
                          {item.thumbnailText.split(" ").map((w, i) => <span key={i} style={{ color: i === 0 ? "#ffd84d" : "#fff" }}>{w} </span>)}
                        </span>
                      </span>
                      <span className="absolute bottom-2.5 right-2.5 rounded-md bg-black/80 px-2 py-0.5 text-xs font-bold text-white">{fmtDuration(item.durationSec)}</span>
                      <span className="absolute left-2.5 top-2.5 rounded-md bg-black/60 px-2 py-1 text-[10px] font-black tracking-widest text-white">{item.time} IST</span>
                    </span>
                  </button>

                  {/* Platform rendition tabs */}
                  <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-4 pt-3">
                    {PLATFORMS.map((p) => (
                      <button key={p.id} onClick={() => setRenditionSel((s) => ({ ...s, [item.episodeId]: p.id }))}
                        className={`shrink-0 rounded-full px-3 py-1.5 text-[11.5px] font-black text-white transition active:scale-95 ${activePlatform === p.id ? "" : "border border-[#2a2a2a] bg-[#1c1c1c] !text-[#a0a0a0]"}`}
                        style={activePlatform === p.id ? { background: p.gradient } : undefined}>
                        {p.label}{item.mode === "long" && (p.id === "instagram" || p.id === "facebook" || p.id === "x") ? " teaser" : ""}
                      </button>
                    ))}
                  </div>
                  <div className="px-4 pt-2.5">
                    <p className="text-[11px] font-black uppercase tracking-widest text-[#666]">
                      {rendition.label} rendition{activePlatform === "x" && <> · <span className={item.xPost.length <= 280 ? "text-[#00ff88]" : "text-[#ff4757]"}>{item.xPost.length}/280 chars</span></>}
                    </p>
                    <p className="mt-1 max-h-44 overflow-y-auto whitespace-pre-wrap rounded-2xl bg-[#111] p-3 text-[13px] leading-relaxed text-[#d6d6d6] [overflow-wrap:anywhere]">{rendition.text}</p>
                  </div>

                  {/* Honest stats + platform statuses */}
                  <div className="flex flex-wrap gap-x-4 gap-y-1 px-4 pt-3 text-[12.5px] text-[#a0a0a0]">
                    <span>⏱ {fmtDuration(item.durationSec)}</span>
                    <span>🕘 {item.time} IST</span>
                    <span className="font-mono [overflow-wrap:anywhere]">fp {item.fingerprint}</span>
                    <span className="[overflow-wrap:anywhere]">Status: <b className="text-white">{isApproved ? "qa_approved" : item.status}</b></span>
                  </div>
                  <div className="flex flex-wrap gap-1 px-4 pt-2">
                    {PLATFORMS.map((p) => (
                      <span key={p.id} className="rounded-full bg-[#1c1c1c] px-2 py-0.5 text-[10px] font-bold text-[#a0a0a0] [overflow-wrap:anywhere]">
                        <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full align-middle" style={{ background: p.dot }} />
                        {p.short}: {item.platforms[p.id]?.status ?? "awaiting_api_connection"}
                      </span>
                    ))}
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap gap-2 p-4">
                    <button onClick={() => { if (copyText(rendition.text)) { setCopied(`rend-${item.episodeId}`); setTimeout(() => setCopied(""), 1600); setNotice(`📋 ${rendition.label} rendition copied for ${item.episodeId}.`); } }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#2a2a2a] px-3.5 py-2 text-[12.5px] font-black text-[#ffd84d] transition active:scale-95">
                      {copied === `rend-${item.episodeId}` ? <Check size={13} /> : <Copy size={13} />} Copy rendition
                    </button>
                    <button onClick={() => setExpanded(isOpen ? "" : item.episodeId)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#2a2a2a] px-3.5 py-2 text-[12.5px] font-black text-white transition active:scale-95">
                      <FileText size={13} /> {isOpen ? "Close package" : "Open package"}
                    </button>
                    <button onClick={() => onApprove(item)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12.5px] font-black transition active:scale-95 ${isApproved ? "bg-[#00ff88] text-black" : "border border-[#00ff88]/60 text-[#00ff88]"}`}>
                      <CheckCircle2 size={13} /> {isApproved ? "QA approved ✓" : "QA Approve"}
                    </button>
                    <button onClick={() => onBookmark(item)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12.5px] font-black transition active:scale-95 ${isBookmarked ? "bg-[#ffd200] text-black" : "border border-[#2a2a2a] text-[#a0a0a0]"}`}>
                      <Bookmark size={13} /> {isBookmarked ? "Bookmarked" : "Bookmark"}
                    </button>
                    <button onClick={() => onQueue(item)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12.5px] font-black transition active:scale-95 ${isQueued ? "bg-[#667eea] text-white" : "border border-[#2a2a2a] text-[#a0a0a0]"}`}>
                      <Send size={13} /> {isQueued ? "Queued for n8n" : "Queue status"}
                    </button>
                  </div>

                  {isOpen && (
                    <div className="popin border-t border-[#222] px-4 py-3.5">
                      <p className="font-mono text-[11px] text-[#666] [overflow-wrap:anywhere]">{item.episodeId} · {item.mode} · hashtags: {item.hashtags.join(" ")}</p>
                      <ol className="mt-2.5 space-y-2">
                        {item.scenes.map((s, i) => (
                          <li key={i} className="rounded-2xl bg-[#111] p-3 text-[13px]">
                            <span className="rounded-md px-1.5 py-0.5 text-[11px] font-black text-black" style={{ background: item.accent }}>{s.time}</span>{" "}
                            <b>{s.label}</b>
                            <span className="mt-1 block leading-relaxed text-[#d6d6d6] [overflow-wrap:anywhere]">“{s.dialogue}”</span>
                            <span className="mt-0.5 block text-xs text-[#a0a0a0] [overflow-wrap:anywhere]">Caption: {s.caption}</span>
                          </li>
                        ))}
                        {item.scenes.length === 0 && <li className="text-sm text-[#a0a0a0]">No scene script stored on this record.</li>}
                      </ol>
                      {CHANNELS.some((c) => c.id === item.channelId) && (
                        <button onClick={() => onOpenFactory(item.channelId)}
                          className="mt-3 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[12.5px] font-black text-black transition active:scale-95" style={{ background: item.accent }}>
                          <Clapperboard size={13} /> Open in Factory Channels studio
                        </button>
                      )}
                    </div>
                  )}
                </article>
                </React.Fragment>
              );
            })}
          </div>
        </>
      )}

      {view === "explore" && (
        <section className="mt-4">
          <h2 className="text-[17px] font-bold">Explore — channel &amp; genre wall</h2>
          <p className="mt-0.5 text-[13px] text-[#a0a0a0]">Tap a tile to filter the feed to that channel and open its package.</p>
          <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {exploreTiles.map((tile, i) => (
              <button key={`${tile.label}-${i}`} onClick={() => openChannel(tile.channelId)}
                className="group relative aspect-square min-w-0 overflow-hidden rounded-xl bg-black text-left active:scale-[.98]">
                <img src={tile.img} alt={`${tile.label} — ${tile.sub}`} className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-2.5 pt-10">
                  <span className="font-display block text-[13px] leading-tight text-[#ffd84d] [overflow-wrap:anywhere]">{tile.thumb}</span>
                  <span className="block text-[11.5px] font-bold text-white [overflow-wrap:anywhere]">{tile.label}</span>
                  <span className="block text-[11px] text-white/70 [overflow-wrap:anywhere]">{tile.sub}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {view === "inbox" && (
        <section className="mt-4 space-y-4">
          <div className="rounded-3xl border border-[#222] bg-[#161616] p-4">
            <h2 className="text-[17px] font-bold">Inbox — comment / DM reply queue</h2>
            <p className="mt-1 text-[13px] leading-relaxed text-[#a0a0a0]">
              No fake people, no fake messages. Replies go live only when platform APIs connect in n8n — until then, copy a template and reply manually in each app.
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {PLATFORMS.map((p) => {
                const missing = activeProfiles.filter((pr) => !(configs[pr.id]?.[p.handleField] ?? "").trim()).length;
                return (
                  <div key={p.id} className="rounded-2xl bg-[#111] p-3 text-[12.5px]">
                    <p className="font-black" style={{ color: p.dot }}>{p.label}</p>
                    <p className="mt-0.5 text-[#a0a0a0]">awaiting_api_connection</p>
                    <p className="text-[#a0a0a0]">{missing}/{activeProfiles.length} channels awaiting handle</p>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="rounded-3xl border border-[#222] bg-[#161616] p-4">
            <h3 className="font-bold">Reply templates by channel</h3>
            <div className="no-scrollbar mt-2.5 flex gap-1.5 overflow-x-auto pb-1">
              {CHANNEL_PROFILES.map((p) => (
                <button key={p.id} onClick={() => setInboxChannel(p.id)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-black transition active:scale-95 ${inboxChannel === p.id ? "text-black" : "border border-[#2a2a2a] text-[#a0a0a0]"}`}
                  style={inboxChannel === p.id ? { background: p.accent } : undefined}>
                  {p.name.split(" /")[0]}{p.paused ? " (paused)" : ""}
                </button>
              ))}
            </div>
            {inboxChannel === "kids-story" && (
              <p className="mt-3 rounded-2xl border border-[#ffd200]/60 bg-[#ffd200]/10 p-3 text-[13px]">
                🐘 <b>Kids Story is madeForKids=true:</b> parent-facing replies only. Never DM children; comments are disabled/limited on made-for-kids content.
              </p>
            )}
            <div className="mt-3 grid gap-2.5 lg:grid-cols-2">
              {replyTemplates(profileFor(inboxChannel)).map((tpl) => (
                <div key={tpl.category} className="min-w-0 rounded-2xl bg-[#111] p-3.5">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-black uppercase tracking-widest text-[#a0a0a0]">{tpl.category}</span>
                    <CopyBtn text={tpl.text} k={`tpl-${inboxChannel}-${tpl.category}`} copied={copied} setCopied={setCopied} />
                  </div>
                  <p className="text-[13px] leading-relaxed text-[#d6d6d6] [overflow-wrap:anywhere]">{tpl.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {view === "channels" && (
        <section className="mt-4">
          <h2 className="text-[17px] font-bold">Channels — 7 profiles</h2>
          <p className="mt-0.5 text-[13px] text-[#a0a0a0]">Non-secret handles only. Tokens and secrets live in the n8n vault, never in this shared app. Empty handle = awaiting_handle.</p>
          <div className="mt-3 grid gap-3.5 lg:grid-cols-2">
            {CHANNEL_PROFILES.map((profile) => {
              const draft = drafts[profile.id] ?? emptyConfig();
              const savedCount = ledger.filter((r) => r.value?.channelId === profile.id).length;
              const setDraft = (patch: Partial<ChanConfig>) =>
                setDrafts((d) => ({ ...d, [profile.id]: { ...(d[profile.id] ?? emptyConfig()), ...patch } }));
              return (
                <article key={profile.id} className="min-w-0 rounded-3xl border border-[#222] bg-[#161616] p-4" style={{ borderTop: `4px solid ${profile.accent}` }}>
                  <div className="flex items-start gap-3">
                    <img src={profile.img} alt={`${profile.name} avatar`} className="h-16 w-16 shrink-0 rounded-full object-cover" style={{ border: `3px solid ${profile.accent}` }} />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-black leading-tight [overflow-wrap:anywhere]">{profile.name}
                        {profile.paused && <span className="ml-1.5 rounded-full bg-[#2a2a2a] px-2 py-0.5 text-[10px] font-black text-[#a0a0a0]">PAUSED · TEST</span>}
                      </h3>
                      <p className="font-mal mt-0.5 text-[12.5px] text-[#a0a0a0] [overflow-wrap:anywhere]">{profile.niche}</p>
                      <p className="mt-1 flex flex-wrap gap-1.5 text-[11px] font-bold">
                        <span className="rounded-full bg-[#111] px-2 py-0.5 text-[#ffd200]">{profile.time} IST</span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#111] px-2 py-0.5 text-[#a0a0a0]"><Lock size={9} />{profile.seed}</span>
                        <span className="rounded-full bg-[#111] px-2 py-0.5 text-[#00ff88]">{savedCount} episode{savedCount === 1 ? "" : "s"} saved</span>
                        <span className={`rounded-full px-2 py-0.5 ${draft.connection === "connected-n8n" ? "bg-[#00ff88] text-black" : "bg-[#ff4757] text-white"}`}>
                          {draft.connection === "connected-n8n" ? "External setup declared (unverified)" : "Not connected"}
                        </span>
                      </p>
                    </div>
                  </div>
                  <p className="mt-2.5 text-[12px] leading-relaxed text-[#a0a0a0] [overflow-wrap:anywhere]">Locked character: {profile.lock}</p>
                  <div className="mt-3 space-y-2">
                    {HANDLE_FIELDS.map(([field, label]) => (
                      <label key={field} className="flex items-center gap-2 text-[12.5px]">
                        <span className="w-20 shrink-0 font-black text-[#a0a0a0]">{label}</span>
                        <input value={draft[field]} onChange={(e) => setDraft({ [field]: e.target.value } as Partial<ChanConfig>)}
                          placeholder={field === "youtubeId" ? "@handle or UC…" : field === "telegramHandle" ? "@channelusername" : "@handle / ID"}
                          aria-label={`${profile.name} ${label} handle`}
                          className="min-w-0 flex-1 rounded-xl border border-[#2a2a2a] bg-[#111] px-3 py-2 font-mono text-[12.5px] text-white outline-none focus:border-[#667eea]" />
                        {!draft[field].trim() && <span className="shrink-0 rounded-full bg-[#ffd200] px-2 py-0.5 text-[10px] font-black text-black">awaiting_handle</span>}
                      </label>
                    ))}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button onClick={() => saveHandles(profile, draft)} disabled={busy}
                      className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[12.5px] font-black text-black transition active:scale-95 disabled:opacity-50" style={{ background: profile.accent }}>
                      <Save size={13} /> Save Handles
                    </button>
                    <button onClick={() => openChannel(profile.id)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#2a2a2a] px-4 py-2 text-[12.5px] font-black text-white transition active:scale-95">
                      <Hash size={13} /> View in feed
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

/* ================= SOCIALHUB ULTIMATE 5.0 WORKSPACE ================= */
const wsCard = "rounded-3xl border border-[#26262f] bg-[#15151a] p-4 sm:p-5";
const wsInput = "w-full rounded-2xl border border-[#2a2a33] bg-black/30 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#b499ff] [overflow-wrap:anywhere]";
const wsLabel = "mb-1 block text-[11px] font-black uppercase tracking-widest text-[#a0a0a0]";
const wsPrimary = "sh2-grad inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-black text-white transition hover:brightness-110 active:scale-95 disabled:opacity-50";
const wsGhost = "inline-flex items-center gap-1.5 rounded-full border border-[#2a2a33] px-3.5 py-2 text-[12.5px] font-black text-[#c9c9d4] transition hover:border-[#b499ff] active:scale-95 disabled:opacity-50";
function WsHead({ title, sub, right }: { title: React.ReactNode; sub?: string; right?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-start gap-3 pt-4">
      <div className="min-w-0 flex-1">
        <h1 className="text-[clamp(1.45rem,5vw,2.2rem)] font-black leading-tight text-white [overflow-wrap:anywhere]">{title}</h1>
        {sub && <p className="mt-1 max-w-3xl text-sm leading-relaxed text-[#a0a0a0] [overflow-wrap:anywhere]">{sub}</p>}
      </div>
      {right}
    </div>
  );
}
const MEDIA_LIBRARY = [
  { imageId: "mind-brain", name: "Mind / Brain", img: mindImg, use: "Mind Dopamine channel" },
  { imageId: "kids-appu", name: "Kids / Appu", img: kidsImg, use: "Kids Story channel" },
  { imageId: "humour-tea", name: "Daily Humour tea", img: humourImg, use: "Daily Humour channel" },
  { imageId: "betta", name: "Betta fish", img: bettaImg, use: "Betta Daily channel" },
  { imageId: "horror-ghost", name: "Horror ghost", img: horrorImg, use: "Horror Comedy channel" },
  { imageId: "monopoly-hero", name: "Monopoly hero", img: monoImg, use: "Mono Chettan · Channel 00" },
  { imageId: "monopoly-scene-1", name: "Monopoly scene 1", img: monoScene1, use: "Monopoly test scenes" },
  { imageId: "monopoly-scene-2", name: "Monopoly scene 2", img: monoScene2, use: "Monopoly test scenes" },
  { imageId: "monopoly-scene-3", name: "Monopoly scene 3", img: monoScene3, use: "Monopoly test scenes" },
  { imageId: "romance-drama", name: "Romance / Drama", img: romanceImg, use: "All-Stories genre" },
  { imageId: "thriller-mystery", name: "Thriller / Mystery", img: detectiveImg, use: "All-Stories genre" },
  { imageId: "scifi-fantasy", name: "Sci-Fi / Fantasy", img: portalImg, use: "All-Stories genre" },
];
const mediaById = (id?: string) => MEDIA_LIBRARY.find((m) => m.imageId === id);
const PLATFORMS12 = [
  { id: "instagram", label: "Instagram", color: "#ed4383", gradient: "linear-gradient(135deg,#f094fb,#f5576c 50%,#ffd200)", url: "https://www.instagram.com", core: true },
  { id: "youtube", label: "YouTube", color: "#ff0000", gradient: "linear-gradient(135deg,#ff0000,#cc0000)", url: "https://www.youtube.com", core: true },
  { id: "facebook", label: "Facebook", color: "#1877f2", gradient: "linear-gradient(135deg,#1877f2,#0d5b99)", url: "https://www.facebook.com", core: true },
  { id: "x", label: "X / Twitter", color: "#e7e9ea", gradient: "linear-gradient(135deg,#444,#000)", url: "https://x.com", core: true },
  { id: "telegram", label: "Telegram", color: "#0088cc", gradient: "linear-gradient(135deg,#0088cc,#006699)", url: "https://telegram.org", core: true },
  { id: "tiktok", label: "TikTok", color: "#fe2c55", gradient: "linear-gradient(135deg,#25f4ee,#000 55%,#fe2c55)", url: "https://www.tiktok.com", core: false },
  { id: "linkedin", label: "LinkedIn", color: "#0a66c2", gradient: "linear-gradient(135deg,#0a66c2,#004182)", url: "https://www.linkedin.com", core: false },
  { id: "pinterest", label: "Pinterest", color: "#e60023", gradient: "linear-gradient(135deg,#e60023,#a3001a)", url: "https://www.pinterest.com", core: false },
  { id: "threads", label: "Threads", color: "#e7e9ea", gradient: "linear-gradient(135deg,#555,#000)", url: "https://www.threads.net", core: false },
  { id: "reddit", label: "Reddit", color: "#ff4500", gradient: "linear-gradient(135deg,#ff4500,#cc3700)", url: "https://www.reddit.com", core: false },
  { id: "whatsapp", label: "WhatsApp", color: "#25d366", gradient: "linear-gradient(135deg,#25d366,#128c7e)", url: "https://www.whatsapp.com", core: false },
  { id: "discord", label: "Discord", color: "#5865f2", gradient: "linear-gradient(135deg,#5865f2,#404eed)", url: "https://discord.com", core: false },
];
function manualRendition(item: FeedItem, platform: string): string {
  const tags = item.hashtags.slice(0, 6).join(" ");
  const kidsNote = item.channelId === "kids-story" ? "\n(Parent-facing post — madeForKids channel, gentle moral story.)" : "";
  switch (platform) {
    case "threads": return `${item.hook}\n${item.title} — ${item.channelName}, ${item.time} IST.\n${item.hashtags.slice(0, 5).join(" ")}${kidsNote}`.slice(0, 500);
    case "tiktok": return `${item.caption}\n${tags}${kidsNote}`;
    case "linkedin": return `New episode from ${item.channelName}: “${item.title}”\n\n${item.hook}\n\nPart of our daily short-form series (${item.date}, ${item.time} IST). Built with a locked character, timed scenes and a full SEO pack.\n\n${item.hashtags.slice(0, 5).join(" ")}${kidsNote}`;
    case "pinterest": return `Pin title: ${item.thumbnailText} — ${item.title}\nPin description: ${item.hook} ${item.channelName} daily episode (${fmtDuration(item.durationSec)}), ${item.date} ${item.time} IST. ${tags}${kidsNote}`;
    case "reddit": return `Title: ${item.title}\n\n${item.hook}\n\nFrom ${item.channelName} (${item.date}, ${item.time} IST, ${fmtDuration(item.durationSec)}). Happy to share how the episode package was built — script, scenes and SEO.${kidsNote}`;
    case "whatsapp": return `📺 *${item.channelName}*\n🎬 ${item.title}\n${item.hook}\n🕘 ${item.date} · ${item.time} IST\n${item.hashtags.slice(0, 5).join(" ")}${kidsNote}`;
    case "discord": return `**New episode — ${item.channelName}**\n🎬 **${item.title}**\n${item.hook}\n🕘 ${item.date} · ${item.time} IST · ${fmtDuration(item.durationSec)}\n${tags}${kidsNote}`;
    default: return item.caption;
  }
}
function adaptedRendition(item: FeedItem, platform: string): string {
  if (PLATFORMS.some((p) => p.id === platform)) return renditionFor(item, platform as PlatformId).text;
  return manualRendition(item, platform);
}
const STORY_TYPE_BY_CHANNEL: Record<string, string> = {
  "mind-dopamine": "Drama", "kids-story": "Fantasy", "daily-humour": "Comedy",
  "betta-daily": "Drama", "horror-comedy": "Horror", "all-stories": "Mystery", "monopoly-test": "Comedy",
};
async function upsertByField(collection: string, field: string, value: Record<string, any>) {
  const existing = await listRecords(collection);
  const found = existing.find((x) => String(x.value?.[field] ?? "") === String(value[field]));
  if (found) return api("records.replace", { collection, id: found.id, value: { ...found.value, ...value } });
  return api("records.create", { collection, value, idempotency_key: String(value[field]) });
}
const awaitingHandles = (configs: Record<string, ChanConfig>) =>
  CHANNEL_PROFILES.filter((p) => HANDLE_FIELDS.some(([f]) => !(configs[p.id]?.[f] ?? "").trim())).length;
const renditionsAwaitingApi = (items: FeedItem[]) =>
  items.reduce((sum, i) => sum + PLATFORMS.filter((p) => i.platforms[p.id]?.status !== "published").length, 0);

/* ---------- 1) Overview ---------- */
function Overview({ ws }: { ws: any }) {
  const latest: FeedItem[] = ws.latestQueueItems;
  const todayCount = ws.feedItems.filter((i: FeedItem) => i.date === ws.today).length;
  const stats: [string, string, string, TabId][] = [
    ["Episodes saved", String(ws.ledger.length), ws.ledgerState === "ok" ? "in the app database" : "storage unavailable", "social"],
    ["Scheduled latest day", String(latest.length), `${ws.latestFeedDate || "—"} · today (${ws.today}): ${todayCount}`, "pipeline"],
    ["Social drafts", String(ws.drafts.length), "user drafts in drafts collection", "drafts"],
    ["CODEO projects", String(ws.projects.length), "saved scene programs", "codeo"],
    ["Render exports", String(ws.renders.length), "metadata only, never video bytes", "exports"],
    ["Platform destinations", "12", "5 core API lanes + 7 manual", "platforms12"],
    ["Channels awaiting handles", `${awaitingHandles(ws.configs)}/7`, "add non-secret handles in Channels", "social"],
    ["Renditions awaiting API", String(renditionsAwaitingApi(ws.feedItems)), "nothing faked as Published", "platforms12"],
  ];
  const recent = [
    ...ws.drafts.map((d: SavedRecord) => ({ key: `d-${d.id}`, title: String(d.value?.title ?? "Untitled draft"), date: String(d.value?.manualDate ?? ""), kind: "Draft", tab: "drafts" as TabId })),
    ...ws.feedItems.map((i: FeedItem) => ({ key: i.episodeId, title: i.title, date: i.date, kind: `${i.channelName.split(" /")[0]} · ${i.time} IST`, tab: "social" as TabId })),
  ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  return (
    <div className="popin text-white">
      <section className="relative mt-4 overflow-hidden rounded-[2rem] border border-[#26262f] bg-[#15151a]">
        <div className="grid md:grid-cols-[1.25fr_1fr]">
          <div className="p-5 sm:p-7">
            <p className="text-[11px] font-black tracking-[0.2em] text-[#b499ff]">SOCIALHUB ULTIMATE 5.0 WORKSPACE</p>
            <h1 className="mt-2 text-[clamp(1.7rem,5.5vw,3rem)] font-black leading-[1.05]">
              Overview — <span className="sh2-logo">one factory,</span> 12 destinations
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#c9c9d4]">
              Mind Dopamine 06:00 · Kids Story 07:30 · Daily Humour 13:00 · Betta Daily 18:30 · Horror Comedy 20:30 IST,
              All-Stories Sunday long-form, Monopoly Channel 00 paused as test. Latest saved day: <b className="text-white">{ws.latestFeedDate || "—"}</b> ({latest.length} packages).
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button onClick={ws.openCreate} className={wsPrimary}><Plus size={15} /> Create episode</button>
              <button onClick={() => ws.go("social", "feed")} className={wsGhost}><LayoutGrid size={14} /> Open feed</button>
              <button onClick={() => ws.go("pipeline")} className={wsGhost}><Layers size={14} /> Content pipeline</button>
            </div>
            <p className="mt-3 text-[12.5px] text-[#a0a0a0]">Kids Story stays madeForKids, parent-facing only. Nothing is Published until real APIs connect in n8n or you mark it manually posted.</p>
          </div>
          <div className="grid grid-cols-3 md:grid-cols-2">
            {[monoImg, romanceImg, detectiveImg, portalImg].map((src, i) => (
              <img key={i} src={src} alt={["Monopoly hero — Mono Chettan", "Romance / Drama genre", "Thriller / Mystery genre", "Sci-Fi / Fantasy genre"][i]}
                className={`h-full min-h-[110px] w-full object-cover ${i === 3 ? "hidden md:block" : ""}`} />
            ))}
          </div>
        </div>
      </section>

      <section className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4" aria-label="Workspace statistics">
        {stats.map(([label, value, sub, tab]) => (
          <button key={label} onClick={() => tab === "social" ? ws.go("social", label.includes("handles") ? "channels" : "feed") : ws.go(tab)}
            className="min-w-0 rounded-3xl border border-[#26262f] bg-[#15151a] p-4 text-left transition hover:border-[#b499ff] active:scale-[.98]">
            <span className="block text-[11px] font-black uppercase tracking-widest text-[#a0a0a0] [overflow-wrap:anywhere]">{label}</span>
            <span className="sh2-logo mt-1 block text-[clamp(1.6rem,5vw,2.3rem)] font-black leading-none">{value}</span>
            <span className="mt-1 block text-[12px] text-[#a0a0a0] [overflow-wrap:anywhere]">{sub}</span>
          </button>
        ))}
      </section>

      <section className="mt-4 grid gap-3 md:grid-cols-3">
        {([
          ["AI & Video Factory", "Paste a script — local TF-IDF/TextRank-style analysis finds key lines and keywords in your browser. No uploads, no fabricated AI claims.", "aifactory", Film],
          ["CODEO Studio", "Safe JSON scene programs compiled to a storyboard, animated preview and a real browser video render (WebM/MP4 when supported).", "codeo", Code],
          ["Content Pipeline", "Review, scheduled, manual posting due and manually posted lanes for drafts and episodes — separate from API publishing.", "pipeline", Layers],
        ] as [string, string, TabId, any][]).map(([title, desc, tab, Icon]) => (
          <button key={title} onClick={() => ws.go(tab)} className="min-w-0 rounded-3xl border border-[#26262f] bg-[#15151a] p-5 text-left transition hover:border-[#ed4383] active:scale-[.98]">
            <span className="sh2-grad flex h-11 w-11 items-center justify-center rounded-2xl text-white"><Icon size={20} /></span>
            <span className="mt-3 block text-base font-black">{title}</span>
            <span className="mt-1 block text-[13px] leading-relaxed text-[#a0a0a0]">{desc}</span>
            <span className="mt-2 block text-[12.5px] font-black text-[#b499ff]">Open →</span>
          </button>
        ))}
      </section>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
        <section className={wsCard}>
          <h2 className="text-base font-black">Scheduled by publish time — {ws.latestFeedDate || "latest day"}</h2>
          <ol className="mt-3 space-y-2">
            {[...latest].sort((a, b) => a.time.localeCompare(b.time)).map((item) => (
              <li key={item.episodeId}>
                <button onClick={() => ws.go("social", "feed")} className="flex w-full flex-wrap items-center gap-2.5 rounded-2xl bg-black/25 px-3 py-2.5 text-left text-[13px] transition hover:bg-black/40 active:scale-[.99]">
                  <span className="font-black text-[#ffd84d]">{item.time} IST</span>
                  <img src={item.img} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" style={{ border: `2px solid ${item.accent}` }} />
                  <span className="min-w-0 flex-1 font-semibold [overflow-wrap:anywhere]">{item.channelName.split(" /")[0]} — {item.title}</span>
                  <span className="rounded-full bg-[#ed4383] px-2 py-0.5 text-[10px] font-black text-white">awaiting API</span>
                </button>
              </li>
            ))}
            {latest.length === 0 && <li className="text-sm text-[#a0a0a0]">No episodes loaded yet.</li>}
          </ol>
        </section>
        <section className={wsCard}>
          <h2 className="text-base font-black">Recent drafts &amp; episodes</h2>
          <ul className="mt-3 space-y-2">
            {recent.map((r) => (
              <li key={r.key}>
                <button onClick={() => ws.go(r.tab, r.tab === "social" ? "feed" : undefined)} className="flex w-full flex-wrap items-center gap-2 rounded-2xl bg-black/25 px-3 py-2.5 text-left text-[13px] transition hover:bg-black/40 active:scale-[.99]">
                  <span className="rounded-full bg-[#1c1c22] px-2 py-0.5 text-[10px] font-black text-[#b499ff]">{r.kind}</span>
                  <span className="min-w-0 flex-1 font-semibold [overflow-wrap:anywhere]">{r.title}</span>
                  <span className="text-[#a0a0a0]">{r.date}</span>
                </button>
              </li>
            ))}
            {recent.length === 0 && <li className="text-sm text-[#a0a0a0]">Nothing yet — create a draft or save episodes to the ledger.</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}

/* ---------- 2) Social drafts ---------- */
function SocialDrafts({ ws }: { ws: any }) {
  const [form, setForm] = useState({ title: "", channelId: "kids-story", platform: "instagram", caption: "", manualDate: ws.today, manualTime: "07:30", imageId: "kids-appu" });
  const [editing, setEditing] = useState<{ recordId: string; draftId: string; status: string } | null>(null);
  const [filter, setFilter] = useState("all");
  const [renditionPlatform, setRenditionPlatform] = useState("instagram");
  const [busyLocal, setBusyLocal] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState("");
  useEffect(() => {
    if (ws.draftThumbSeed?.imageId) {
      setForm((f) => ({ ...f, imageId: ws.draftThumbSeed.imageId }));
      ws.setNotice(`🖼 Draft thumbnail set from media library: ${ws.draftThumbSeed.imageId}. Fill the draft and Save.`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ws.draftThumbSeed?.nonce]);
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const platformLabel = PLATFORMS12.find((p) => p.id === form.platform)?.label ?? form.platform;
  const charLimit = form.platform === "x" ? 280 : form.platform === "threads" ? 500 : null;
  const save = async () => {
    if (!form.title.trim() || !form.caption.trim()) { ws.setNotice("Draft needs a title and caption/post text before saving."); return; }
    if (charLimit && form.caption.length > charLimit) { ws.setNotice(`Caption is ${form.caption.length}/${charLimit} chars for ${platformLabel} — shorten it before saving.`); return; }
    setBusyLocal(true);
    const draftId = editing?.draftId ?? `draft-${Date.now().toString(36)}-${hashSeed(form.title + form.caption).toString(16).slice(0, 6)}`;
    const value = { draftId, ...form, title: form.title.trim(), caption: form.caption.trim(),
      status: editing?.status ?? "review", updatedAt: new Date().toISOString() };
    try {
      await upsertByField("drafts", "draftId", value);
      await ws.refresh();
      ws.setNotice(`Saved ✓ draft ${draftId} (${platformLabel}, ${form.manualDate} ${form.manualTime}). It appears in Content pipeline under ${value.status === "review" ? "Review / drafts" : value.status}.`);
      setEditing(null);
      setForm({ title: "", channelId: form.channelId, platform: form.platform, caption: "", manualDate: ws.today, manualTime: form.manualTime, imageId: form.imageId });
    } catch (e) {
      ws.setNotice(`Could not save draft: ${e instanceof Error ? e.message : String(e)} — storage may be unavailable; your text stays in the form.`);
    } finally { setBusyLocal(false); }
  };
  const updateStatus = async (rec: SavedRecord, status: string, goPipeline = false) => {
    try {
      await api("records.replace", { collection: "drafts", id: rec.id, value: { ...rec.value, status, updatedAt: new Date().toISOString() } });
      await ws.refresh();
      ws.setNotice(`Draft “${String(rec.value?.title ?? "")}” moved to ${status === "scheduled" ? "Scheduled" : status}.`);
      if (goPipeline) ws.go("pipeline");
    } catch { ws.setNotice("Could not update draft — storage request failed."); }
  };
  const remove = async (rec: SavedRecord) => {
    try {
      await api("records.delete", { collection: "drafts", id: rec.id });
      await ws.refresh(); setConfirmDelete("");
      ws.setNotice(`Deleted draft “${String(rec.value?.title ?? "")}”.`);
    } catch { ws.setNotice("Could not delete draft — storage request failed."); }
  };
  const drafts = ws.drafts.filter((d: SavedRecord) => filter === "all" || d.value?.platform === filter);
  return (
    <div className="popin text-white">
      <WsHead title={<>Social <span className="sh2-logo">drafts</span></>}
        sub="Manual-posting drafts for any of the 12 destinations. Thumbnails come from the supplied media library — this app cannot accept file or photo uploads." />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,440px)_1fr]">
        <section className={wsCard}>
          <h2 className="text-base font-black">{editing ? `Edit draft ${editing.draftId}` : "New draft"}</h2>
          <div className="mt-3 space-y-3">
            <label className="block"><span className={wsLabel}>Title</span>
              <input value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="Draft title" className={wsInput} /></label>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block min-w-0"><span className={wsLabel}>Channel (7)</span>
                <select value={form.channelId} onChange={(e) => set({ channelId: e.target.value })} className={wsInput}>
                  {CHANNEL_PROFILES.map((p) => <option key={p.id} value={p.id}>{p.name.split(" /")[0]}{p.paused ? " (paused)" : ""}</option>)}
                </select></label>
              <label className="block min-w-0"><span className={wsLabel}>Destination (12)</span>
                <select value={form.platform} onChange={(e) => set({ platform: e.target.value })} className={wsInput}>
                  {PLATFORMS12.map((p) => <option key={p.id} value={p.id}>{p.label}{p.core ? " · core" : " · manual"}</option>)}
                </select></label>
            </div>
            {form.channelId === "kids-story" && (
              <p className="rounded-2xl border border-[#ffd200]/50 bg-[#ffd200]/10 p-3 text-[12.5px]">🐘 Kids Story is madeForKids — keep this draft parent-facing only.</p>
            )}
            <label className="block">
              <span className={wsLabel}>Caption / post text · <span className={charLimit && form.caption.length > charLimit ? "text-[#ff4757]" : "text-[#b499ff]"}>{form.caption.length}{charLimit ? `/${charLimit}` : ""} chars</span></span>
              <textarea value={form.caption} onChange={(e) => set({ caption: e.target.value })} rows={5}
                placeholder="Paste or write the caption here…" className={wsInput} />
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block min-w-0"><span className={wsLabel}>Manual posting date</span>
                <input type="date" value={form.manualDate} onChange={(e) => set({ manualDate: e.target.value })} className={wsInput} /></label>
              <label className="block min-w-0"><span className={wsLabel}>Time (IST)</span>
                <input type="time" value={form.manualTime} onChange={(e) => set({ manualTime: e.target.value })} className={wsInput} /></label>
            </div>
            <div>
              <span className={wsLabel}>Thumbnail — media library</span>
              <div className="flex items-center gap-3">
                <img src={mediaById(form.imageId)?.img} alt={mediaById(form.imageId)?.name ?? "Draft thumbnail"} className="h-16 w-16 shrink-0 rounded-2xl object-cover" />
                <select value={form.imageId} onChange={(e) => set({ imageId: e.target.value })} className={wsInput} aria-label="Draft thumbnail from media library">
                  {MEDIA_LIBRARY.map((m) => <option key={m.imageId} value={m.imageId}>{m.name} ({m.imageId})</option>)}
                </select>
              </div>
              <button onClick={() => ws.go("media")} className="mt-2 text-[12.5px] font-black text-[#b499ff] hover:underline">Browse media library →</button>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={save} disabled={busyLocal} className={wsPrimary}><Save size={15} /> {busyLocal ? "Saving…" : editing ? "Save changes" : "Save draft"}</button>
              {editing && <button onClick={() => { setEditing(null); setForm({ title: "", channelId: "kids-story", platform: "instagram", caption: "", manualDate: ws.today, manualTime: "07:30", imageId: "kids-appu" }); }} className={wsGhost}>Cancel edit</button>}
              <CopyBtn text={form.caption} label="Copy caption" k="draft-form-caption" copied={ws.copied} setCopied={ws.setCopied} />
            </div>
          </div>
        </section>

        <div className="min-w-0 space-y-4">
          <section className={wsCard}>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="flex-1 text-base font-black">Your drafts ({drafts.length})</h2>
              <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter drafts by platform"
                className="rounded-full border border-[#2a2a33] bg-black/30 px-3 py-2 text-[12.5px] font-bold text-white outline-none">
                <option value="all">All 12 platforms</option>
                {PLATFORMS12.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </select>
            </div>
            {ws.drafts.length === 0 && <p className="mt-3 text-sm text-[#a0a0a0]">No user drafts yet — write one on the left. Saved episodes below already work as ready drafts.</p>}
            {ws.drafts.length > 0 && drafts.length === 0 && <p className="mt-3 text-sm text-[#a0a0a0]">No drafts for that platform filter.</p>}
            <ul className="mt-3 space-y-2.5">
              {drafts.map((rec: SavedRecord) => {
                const v = rec.value ?? {};
                const plat = PLATFORMS12.find((p) => p.id === v.platform);
                return (
                  <li key={rec.id} className="rounded-2xl bg-black/25 p-3.5">
                    <div className="flex items-start gap-3">
                      <img src={mediaById(String(v.imageId))?.img ?? profileFor(String(v.channelId)).img} alt="" className="h-14 w-14 shrink-0 rounded-2xl object-cover" />
                      <div className="min-w-0 flex-1">
                        <p className="font-black leading-snug [overflow-wrap:anywhere]">{String(v.title ?? "Untitled")}</p>
                        <p className="mt-0.5 flex flex-wrap gap-1.5 text-[11px] font-bold">
                          <span className="rounded-full px-2 py-0.5 text-white" style={{ background: plat?.gradient ?? "#333" }}>{plat?.label ?? String(v.platform)}</span>
                          <span className="rounded-full bg-[#1c1c22] px-2 py-0.5 text-[#b499ff]">{profileFor(String(v.channelId)).name.split(" /")[0]}</span>
                          <span className="rounded-full bg-[#1c1c22] px-2 py-0.5 text-[#a0a0a0]">{String(v.manualDate ?? "")} {String(v.manualTime ?? "")} IST</span>
                          <span className="rounded-full bg-[#1c1c22] px-2 py-0.5 text-[#ffd84d]">{String(v.status ?? "review")}</span>
                        </p>
                        <p className="mt-1.5 line-clamp-3 whitespace-pre-wrap text-[13px] text-[#c9c9d4] [overflow-wrap:anywhere]">{String(v.caption ?? "")}</p>
                        <p className="mt-1 font-mono text-[10.5px] text-[#666] [overflow-wrap:anywhere]">{String(v.draftId ?? rec.id)} · thumb {String(v.imageId ?? "—")}</p>
                      </div>
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      <CopyBtn text={String(v.caption ?? "")} label="Copy caption" k={`draft-${rec.id}`} copied={ws.copied} setCopied={ws.setCopied} />
                      <button onClick={() => updateStatus(rec, "scheduled", true)} className={wsGhost}><Layers size={13} /> Send to pipeline</button>
                      <button onClick={() => ws.seedStudio({ idea: `${String(v.title ?? "")} — ${String(v.caption ?? "").slice(0, 220)}`, storyType: STORY_TYPE_BY_CHANNEL[String(v.channelId)] ?? "Drama", target: String(v.channelId ?? "all-stories"), platform: plat?.label ?? "All platforms" })}
                        className={wsGhost}><Sparkles size={13} /> Convert to AI Studio idea</button>
                      <button onClick={() => { setEditing({ recordId: rec.id, draftId: String(v.draftId ?? rec.id), status: String(v.status ?? "review") });
                        setForm({ title: String(v.title ?? ""), channelId: String(v.channelId ?? "kids-story"), platform: String(v.platform ?? "instagram"),
                          caption: String(v.caption ?? ""), manualDate: String(v.manualDate ?? ws.today), manualTime: String(v.manualTime ?? "07:30"), imageId: String(v.imageId ?? "kids-appu") });
                        window.scrollTo({ top: 0, behavior: "smooth" }); }} className={wsGhost}>Edit</button>
                      {confirmDelete === rec.id
                        ? <button onClick={() => remove(rec)} className="inline-flex items-center gap-1.5 rounded-full bg-[#ff4757] px-3.5 py-2 text-[12.5px] font-black text-white active:scale-95"><Trash2 size={13} /> Confirm delete</button>
                        : <button onClick={() => setConfirmDelete(rec.id)} className={wsGhost}><Trash2 size={13} /> Delete</button>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className={wsCard}>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="flex-1 text-base font-black">Episodes as ready drafts (read-only)</h2>
              <select value={renditionPlatform} onChange={(e) => setRenditionPlatform(e.target.value)} aria-label="Rendition platform for episode drafts"
                className="rounded-full border border-[#2a2a33] bg-black/30 px-3 py-2 text-[12.5px] font-bold text-white outline-none">
                {PLATFORMS12.map((p) => <option key={p.id} value={p.id}>{p.label} rendition</option>)}
              </select>
            </div>
            <ul className="mt-3 space-y-2">
              {ws.feedItems.map((item: FeedItem, idx: number) => (
                <React.Fragment key={item.episodeId}>
                  {(idx === 0 || ws.feedItems[idx - 1].date !== item.date) && (
                    <li className="pt-1 text-[12px] font-black text-[#b499ff]">📅 {item.date}</li>
                  )}
                  <li className="flex flex-wrap items-center gap-2.5 rounded-2xl bg-black/25 px-3 py-2.5 text-[13px]">
                    <img src={item.img} alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold [overflow-wrap:anywhere]">{item.title}</span>
                      <span className="block text-[11.5px] text-[#a0a0a0]">{item.channelName.split(" /")[0]} · {item.time} IST · awaiting API connection</span>
                    </span>
                    <CopyBtn text={adaptedRendition(item, renditionPlatform)} label={`Copy ${PLATFORMS12.find((p) => p.id === renditionPlatform)?.label}`} k={`epdraft-${item.episodeId}`} copied={ws.copied} setCopied={ws.setCopied} />
                  </li>
                </React.Fragment>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

/* ---------- 3) Content pipeline ---------- */
const PIPELINE_LANES = [
  { id: "review", label: "Review / drafts", color: "#b499ff", desc: "User drafts waiting for review" },
  { id: "scheduled", label: "Scheduled", color: "#ffd84d", desc: "By publish date/time (IST)" },
  { id: "manual-due", label: "Manual posting due", color: "#ed4383", desc: "Time passed — post manually, then mark" },
  { id: "posted", label: "Manually marked as posted", color: "#1db954", desc: "Marked by you — not API publishing" },
];
function ContentPipeline({ ws }: { ws: any }) {
  const [busyLocal, setBusyLocal] = useState("");
  const [now,setNow]=useState(Date.now());
  useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),1000);return ()=>clearInterval(t)},[]);
  const episodeLane = (item: FeedItem) => {
    const raw = item.rawValue ?? {};
    if (raw.manualPosted || raw.pipelineLane === "posted") return "posted";
    if (raw.pipelineLane && raw.pipelineLane!=="scheduled") return String(raw.pipelineLane);
    return dueIST(item.date,item.time,now) ? "manual-due" : "scheduled";
  };
  const items = [
    ...ws.drafts.map((rec: SavedRecord) => ({
      key: `draft-${rec.id}`, kind: "draft" as const, rec, item: null as FeedItem | null,
      title: String(rec.value?.title ?? "Untitled draft"), channelId: String(rec.value?.channelId ?? ""),
      date: String(rec.value?.manualDate ?? ""), time: String(rec.value?.manualTime ?? ""),
      lane: rec.value?.status==="scheduled"&&dueIST(String(rec.value.manualDate),String(rec.value.manualTime),now)?"manual-due":String(rec.value?.status ?? "review"), platform: String(rec.value?.platform ?? ""),
      img: mediaById(String(rec.value?.imageId))?.img ?? profileFor(String(rec.value?.channelId)).img,
    })),
    ...ws.feedItems.map((item: FeedItem) => ({
      key: item.episodeId, kind: "episode" as const, rec: null as SavedRecord | null, item,
      title: item.title, channelId: item.channelId, date: item.date, time: item.time,
      lane: episodeLane(item), platform: "core5", img: item.img,
    })),
  ].sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  const move = async (entry: (typeof items)[number], lane: string) => {
    setBusyLocal(entry.key);
    try {
      if (entry.kind === "draft" && entry.rec) {
        await api("records.replace", { collection: "drafts", id: entry.rec.id, value: { ...entry.rec.value, status: lane, updatedAt: new Date().toISOString() } });
      } else if (entry.item) {
        await upsertByField("episodes", "episodeId", { ...entry.item.rawValue, episodeId: entry.item.episodeId, pipelineLane: lane, manualPosted: lane === "posted" });
      }
      await ws.refresh();
      ws.setNotice(lane === "posted"
        ? `✓ “${entry.title}” marked as manually posted. This is your manual mark — separate from API publishing, which is still awaiting connection.`
        : `“${entry.title}” moved to ${PIPELINE_LANES.find((l) => l.id === lane)?.label}.`);
    } catch (e) {
      ws.setNotice(`Could not move item: ${e instanceof Error ? e.message : String(e)} — storage may be unavailable.`);
    } finally { setBusyLocal(""); }
  };
  return (
    <div className="popin text-white">
      <WsHead title={<>Content <span className="sh2-logo">pipeline</span></>}
        sub="Drafts and episodes by status and publish date/time. “Manually marked as posted” is your own mark after posting by hand — it never claims API publishing happened."
        right={<button onClick={() => ws.go("drafts")} className={wsPrimary}><PenLine size={15} /> New draft</button>} />
      <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-4">
        {PIPELINE_LANES.map((lane) => {
          const laneItems = items.filter((i) => i.lane === lane.id);
          return (
            <section key={lane.id} className="min-w-0 rounded-3xl border border-[#26262f] bg-[#15151a] p-3.5" style={{ borderTop: `4px solid ${lane.color}` }}>
              <h2 className="flex items-center gap-2 text-sm font-black [overflow-wrap:anywhere]">{lane.label}
                <span className="rounded-full px-2 py-0.5 text-[11px] font-black text-black" style={{ background: lane.color }}>{laneItems.length}</span>
              </h2>
              <p className="mt-0.5 text-[11.5px] text-[#a0a0a0]">{lane.desc}</p>
              <ul className="mt-3 space-y-2.5">
                {laneItems.map((entry) => (
                  <li key={entry.key} className="rounded-2xl bg-black/30 p-3">
                    <div className="flex items-start gap-2.5">
                      <img src={entry.img} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-black leading-snug [overflow-wrap:anywhere]">{entry.title}</p>
                        <p className="mt-0.5 text-[11px] text-[#a0a0a0] [overflow-wrap:anywhere]">
                          {entry.kind === "draft" ? `Draft · ${PLATFORMS12.find((p) => p.id === entry.platform)?.label ?? entry.platform}` : "Episode · core 5 platforms"}
                          {" · "}{profileFor(entry.channelId).name.split(" /")[0]}
                        </p>
                        <p className="text-[11px] font-bold text-[#ffd84d]">{entry.date} {entry.time} IST</p>
                        {entry.kind === "episode" && lane.id !== "posted" && (
                          <span className="mt-1 inline-block rounded-full bg-[#ed4383] px-2 py-0.5 text-[10px] font-black text-white">awaiting API connection</span>
                        )}
                        {lane.id === "posted" && <span className="mt-1 inline-block rounded-full bg-[#1db954] px-2 py-0.5 text-[10px] font-black text-black">manual mark only</span>}
                      </div>
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-1">
                      {PIPELINE_LANES.filter((l) => l.id !== lane.id).map((l) => (
                        <button key={l.id} disabled={busyLocal === entry.key} onClick={() => move(entry, l.id)}
                          className="rounded-full border border-[#2a2a33] px-2.5 py-1 text-[11px] font-black text-[#c9c9d4] transition hover:border-[#b499ff] active:scale-95 disabled:opacity-50">
                          → {l.id === "posted" ? "Mark manually posted" : l.label}
                        </button>
                      ))}
                      {entry.kind === "episode" && entry.item && (
                        <CopyBtn text={entry.item.caption} label="Copy caption" k={`pipe-${entry.key}`} copied={ws.copied} setCopied={ws.setCopied} />
                      )}
                    </div>
                  </li>
                ))}
                {laneItems.length === 0 && <li className="rounded-2xl border border-dashed border-[#2a2a33] p-3 text-[12.5px] text-[#a0a0a0]">Nothing in this lane.</li>}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- 4) Platforms 12 ---------- */
function Platforms12({ ws }: { ws: any }) {
  const [episodeId, setEpisodeId] = useState("");
  const item: FeedItem | undefined = ws.feedItems.find((i: FeedItem) => i.episodeId === episodeId) ?? ws.feedItems[0];
  return (
    <div className="popin text-white">
      <WsHead title={<>Platforms <span className="sh2-logo">12</span></>}
        sub="Core 5 publish through n8n once connected. The other 7 are manual destinations — copy the adapted rendition and post by hand." />
      <section className="rounded-3xl border border-[#ed4383]/60 bg-[#ed4383]/10 p-4 text-sm leading-relaxed">
        <b>No connected accounts yet.</b> Gmail/Google login does not authorize Instagram, TikTok or any other platform — each platform needs its own
        authorization inside n8n. <b>No passwords or tokens in this app, ever</b> — real connectors run through the n8n vault with credentials stored there.
        Handles below are non-secret only.
      </section>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <label className="min-w-0 flex-1 sm:max-w-xl">
          <span className={wsLabel}>Episode for rendition copy</span>
          <select value={item?.episodeId ?? ""} onChange={(e) => setEpisodeId(e.target.value)} className={wsInput}>
            {ws.feedItems.map((i: FeedItem) => (
              <option key={i.episodeId} value={i.episodeId}>{i.date} {i.time} · {i.channelName.split(" /")[0]} — {i.title}</option>
            ))}
          </select>
        </label>
        {item && <img src={item.img} alt="" className="mt-4 h-12 w-12 shrink-0 rounded-2xl object-cover" />}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {PLATFORMS12.map((plat) => {
          const core = PLATFORMS.find((p) => p.id === plat.id);
          const text = item ? adaptedRendition(item, plat.id) : "";
          return (
            <article key={plat.id} className="min-w-0 rounded-3xl border border-[#26262f] bg-[#15151a] p-4" style={{ borderTop: `4px solid ${plat.color}` }}>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-black" style={{ color: plat.color }}>{plat.label}</h2>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${plat.core ? "bg-[#b499ff] text-black" : "bg-[#1c1c22] text-[#a0a0a0]"}`}>
                  {plat.core ? "CORE · n8n lane" : "MANUAL destination"}
                </span>
                <a href={plat.url} target="_blank" rel="noopener"
                  className="ml-auto inline-flex items-center gap-1 rounded-full border border-[#2a2a33] px-3 py-1.5 text-[11.5px] font-black text-white transition hover:border-[#b499ff] active:scale-95">
                  Open official site <ExternalLink size={12} />
                </a>
              </div>
              {core ? (
                <>
                  <ul className="mt-3 max-h-44 space-y-1 overflow-y-auto pr-1 text-[12px]">
                    {CHANNEL_PROFILES.map((profile) => {
                      const handle = (ws.configs[profile.id]?.[core.handleField] ?? "").trim();
                      return (
                        <li key={profile.id} className="flex flex-wrap items-center gap-1.5 rounded-xl bg-black/25 px-2.5 py-1.5">
                          <span className="min-w-0 flex-1 font-bold [overflow-wrap:anywhere]">{profile.name.split(" /")[0]}{profile.paused ? " (paused)" : ""}</span>
                          {handle
                            ? <span className="font-mono text-[#1db954] [overflow-wrap:anywhere]">{handle}</span>
                            : <span className="rounded-full bg-[#ffd200] px-1.5 py-0.5 text-[10px] font-black text-black">awaiting_handle</span>}
                        </li>
                      );
                    })}
                  </ul>
                  <button onClick={ws.openChannels} className={`${wsGhost} mt-3`}>Edit handles in Channels →</button>
                </>
              ) : (
                <p className="mt-2 text-[12.5px] text-[#a0a0a0]">Manual only — no connector claimed. Copy the adapted text below and post it yourself.</p>
              )}
              {item && (
                <div className="mt-3">
                  <p className="max-h-36 overflow-y-auto whitespace-pre-wrap rounded-2xl bg-black/30 p-3 text-[12.5px] leading-relaxed text-[#d6d6d6] [overflow-wrap:anywhere]">{text}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <CopyBtn text={text} label={`Copy ${plat.label} rendition`} k={`plat12-${plat.id}`} copied={ws.copied} setCopied={ws.setCopied} />
                    {plat.id === "x" && <span className={`text-[11px] font-black ${text.length <= 280 ? "text-[#1db954]" : "text-[#ff4757]"}`}>{text.length}/280</span>}
                    {plat.id === "threads" && <span className="text-[11px] font-black text-[#a0a0a0]">{text.length}/500</span>}
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- 5) AI & Video Factory (local analysis) ---------- */
const STOPWORDS = new Set("the a an and or of to in is it for on with as at by from this that be are was were will would can could should i you he she we they my your our their me him her us them do does did not no yes if but so than then there here what when where who how all any each more most other some such only own same too very just".split(" "));
function analyzeScript(script:string) {
  const docs=script.slice(0,50000).split(/(?<=[.!?।])\s+|\n+/u).map(s=>s.trim()).filter(Boolean).slice(0,100);
  const docTokens=docs.map(s=>s.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu)?.filter(w=>w.length>2&&!STOPWORDS.has(w))??[]);
  const df=new Map<string,number>();for(const tokens of docTokens)for(const t of new Set(tokens))df.set(t,(df.get(t)??0)+1);
  const vectors=docTokens.map(tokens=>{const v=new Map<string,number>();for(const t of tokens)v.set(t,(v.get(t)??0)+1);for(const [t,n] of v)v.set(t,(1+Math.log(n))*Math.log(1+docs.length/(df.get(t)??1)));return v});
  const norms=vectors.map(v=>Math.sqrt([...v.values()].reduce((s,n)=>s+n*n,0)));
  const edges=vectors.map((v,i)=>vectors.map((w,j)=>i===j||!norms[i]||!norms[j]?0:[...v].reduce((s,[t,n])=>s+n*(w.get(t)??0),0)/(norms[i]*norms[j])));
  const sums=edges.map(w=>w.reduce((a,b)=>a+b,0));let rank=docs.map(()=>1);
  for(let k=0;k<25;k++)rank=rank.map((_,i)=>.15+.85*rank.reduce((sum,r,j)=>sum+(sums[j]?r*edges[j][i]/sums[j]:0),0));
  const scores=new Map<string,number>();vectors.forEach((v,i)=>v.forEach((n,t)=>scores.set(t,(scores.get(t)??0)+n*rank[i])));
  const keywords=[...scores].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,12).map(([word,score])=>({word,score:Math.round(score*100)/100}));
  const keyLines=docs.map((text,index)=>({text,index,score:Math.round(rank[index]*100)/100,keywords:[...vectors[index].keys()].sort((a,b)=>(scores.get(b)??0)-(scores.get(a)??0)).slice(0,3)})).sort((a,b)=>b.score-a.score||a.index-b.index).slice(0,8).sort((a,b)=>a.index-b.index);
  return {sentences:docs.length,words:script.trim()?script.trim().split(/\s+/).length:0,keywords,keyLines};
}
function AiVideoFactory({ ws }: { ws: any }) {
  const [title, setTitle] = useState("My script breakdown");
  const [script, setScript] = useState("");
  const [ratio, setRatio] = useState("9:16");
  const [sceneDur, setSceneDur] = useState(5);
  const [episodeId, setEpisodeId] = useState("");
  const [result, setResult] = useState<ReturnType<typeof analyzeScript> | null>(null);
  const [provider,setProvider]=useState("openai"),[caps,setCaps]=useState<any>(null),[consent,setConsent]=useState(false),[brief,setBrief]=useState(""),[generating,setGenerating]=useState(false);
  useEffect(()=>{if(!OFFLINE)fetch("/factory/api/capabilities",{credentials:"same-origin",signal:AbortSignal.timeout(15000)}).then(r=>r.ok?r.json():null).then(setCaps).catch(()=>setCaps(null))},[]);
  const ready=provider==="openai"?caps?.externalAI:!!caps?.localModel;
  const generate=async()=>{if(OFFLINE||!ready||!consent||brief.trim().length<10||generating)return;setGenerating(true);try{
    const r=await fetch("/factory/api/generate",{method:"POST",credentials:"same-origin",headers:{"content-type":"application/json","x-factory-request":"1"},body:JSON.stringify({prompt:brief.trim(),provider,consent:true}),signal:AbortSignal.timeout(120000)});const data=await r.json();if(!r.ok||typeof data.script!=="string"||!data.script.trim())throw Error(data.error||"Provider returned no script");setScript(data.script.slice(0,50000));setResult(null);ws.setNotice("Real model response received: "+String(data.engine));}catch(e){ws.setNotice("AI generation failed; no substitute generated: "+String(e))}finally{setGenerating(false)}};

  const loadEpisode = () => {
    const item: FeedItem | undefined = ws.feedItems.find((i: FeedItem) => i.episodeId === episodeId) ?? ws.feedItems[0];
    if (!item) { ws.setNotice("No episode available to load."); return; }
    setTitle(item.title);
    setScript(item.scenes.map((s) => s.dialogue).join("\n") || item.caption);
    setResult(null);
    ws.setNotice(`Loaded script from ${item.episodeId} — press Analyze.`);
  };
  const analyze = () => {
    if (script.trim().length < 40) { ws.setNotice("Paste a longer script/transcript first (at least a few lines), or load an episode script."); return; }
    const r = analyzeScript(script);
    setResult(r);
    ws.setNotice(`Local analysis done: ${r.sentences} lines, ${r.words} words, ${r.keyLines.length} key lines. Computed in your browser — no online AI was called.`);
  };
  const buildStoryboard = () => {
    if (!result || result.keyLines.length === 0) { ws.setNotice("Analyze the script first, then build the storyboard."); return; }
    const themes = ["violet", "ocean", "forest", "amber"];
    const scenes = result.keyLines.slice(0,Math.floor(60/sceneDur)).map((line, i) => ({
      heading: (line.keywords[0] ? line.keywords[0].replace(/\b\w/g, (c) => c.toUpperCase()) : `Scene ${i + 1}`),
      body: line.text.slice(0, 160), seconds: sceneDur, theme: themes[i % themes.length],
      layout: i % 2 === 0 ? "image" : "card", motion: i % 2 === 0 ? "zoom" : "still",
      caption: line.keywords.join(" · "), imageId: MEDIA_LIBRARY[i % MEDIA_LIBRARY.length].imageId,
    }));
    ws.setCodeoSeed({ nonce: Date.now(), project: { title: title.trim() || "Script storyboard", ratio, scenes } });
    ws.go("codeo");
    ws.setNotice(`Storyboard built: ${scenes.length} CODEO scenes (${ratio}, ${sceneDur}s each) — review, compile and render in CODEO Studio.`);
  };
  return (
    <div className="popin text-white">
      <WsHead title={<>AI &amp; Video <span className="sh2-logo">Factory</span></>}
        sub="Local extractive script analysis — TF-IDF/TextRank-style scoring runs entirely in your browser. Honest label: this is local analysis, not an online AI model, and no script leaves the page. Paste text only; uploads are not available." />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className={wsCard}>
          {!OFFLINE&&<div className="mb-4 rounded-2xl border border-[#26262f] p-3"><h2 className="text-sm font-bold">Server AI script generation</h2><label className="block mt-2"><span className={wsLabel}>Provider</span><select className={wsInput} value={provider} onChange={e=>{setProvider(e.target.value);setConsent(false)}}><option value="openai">OpenAI</option><option value="ollama">Ollama (private server)</option></select></label><p className="my-2 text-xs text-[#a0a0a0]">{ready?"Configured; live response still required.":"Not configured. Local analysis remains available."}</p><textarea className={wsInput} value={brief} maxLength={5000} placeholder="Creative brief for selected provider" onChange={e=>{setBrief(e.target.value);setConsent(false)}}/><label className="flex gap-2 items-center text-xs my-2"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> Send this brief to the selected provider</label><button className={wsPrimary} disabled={!ready||!consent||brief.trim().length<10||generating} onClick={generate}>{generating?"Generating…":"Generate with configured AI"}</button></div>}
          <label className="block"><span className={wsLabel}>Project title</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className={wsInput} /></label>
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <label className="min-w-0 flex-1">
              <span className={wsLabel}>Load script from saved episode</span>
              <select value={episodeId} onChange={(e) => setEpisodeId(e.target.value)} className={wsInput}>
                <option value="">Latest episode</option>
                {ws.feedItems.map((i: FeedItem) => <option key={i.episodeId} value={i.episodeId}>{i.date} · {i.title}</option>)}
              </select>
            </label>
            <button onClick={loadEpisode} className={wsGhost}>Load script</button>
          </div>
          <label className="mt-3 block">
            <span className={wsLabel}>Paste script / transcript · {script.trim() ? script.trim().split(/\s+/).length : 0} words</span>
            <textarea value={script} maxLength={50000} onChange={(e) => {setScript(e.target.value);setResult(null)}} rows={10}
              placeholder="Paste your script or transcript here…" className={wsInput} />
          </label>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <span className={wsLabel}>Output ratio</span>
              <div className="flex gap-1.5">
                {["9:16", "16:9", "1:1"].map((r) => (
                  <button key={r} onClick={() => setRatio(r)}
                    className={`rounded-full px-3.5 py-2 text-[12.5px] font-black transition active:scale-95 ${ratio === r ? "sh2-grad text-white" : "border border-[#2a2a33] text-[#a0a0a0]"}`}>{r}</button>
                ))}
              </div>
            </div>
            <div>
              <span className={wsLabel}>Scene duration</span>
              <div className="flex gap-1.5">
                {[3, 5, 8].map((d) => (
                  <button key={d} onClick={() => setSceneDur(d)}
                    className={`rounded-full px-3.5 py-2 text-[12.5px] font-black transition active:scale-95 ${sceneDur === d ? "sh2-grad text-white" : "border border-[#2a2a33] text-[#a0a0a0]"}`}>{d}s</button>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={analyze} className={wsPrimary}><Sparkles size={15} /> Analyze locally</button>
            <button onClick={() => {
              if (!script.trim()) { ws.setNotice("Paste a script first, then send it to AI Studio Pro."); return; }
              ws.seedStudio({ idea: `${title.trim() || "Script idea"} — ${script.trim().slice(0, 300)}`, storyType: "Drama", target: "all-stories", platform: "All platforms" });
            }} className={wsGhost}>Send script to AI Studio Pro →</button>
          </div>
        </section>
        <section className={wsCard}>
          <h2 className="text-base font-black">Key lines &amp; keywords</h2>
          {!result && <p className="mt-2 text-sm text-[#a0a0a0]">Paste a script and press Analyze — Key lines are ranked by a TF-IDF cosine similarity graph and 25 TextRank iterations (first 100 sentences).</p>}
          {result && (
            <>
              <p className="mt-2 flex flex-wrap gap-1.5 text-[11.5px] font-bold">
                <span className="rounded-full bg-[#1c1c22] px-2.5 py-1 text-[#b499ff]">{result.sentences} lines</span>
                <span className="rounded-full bg-[#1c1c22] px-2.5 py-1 text-[#b499ff]">{result.words} words</span>
                <span className="rounded-full bg-[#1c1c22] px-2.5 py-1 text-[#ffd84d]">local analysis · no online AI</span>
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {result.keywords.map((k) => (
                  <span key={k.word} className="rounded-full border border-[#b499ff]/50 px-2.5 py-1 text-[12px] font-black text-[#b499ff] [overflow-wrap:anywhere]">{k.word} · {k.score}</span>
                ))}
              </div>
              <ol className="mt-3 space-y-2">
                {result.keyLines.map((line, i) => (
                  <li key={line.index} className="rounded-2xl bg-black/25 p-3 text-[13px]">
                    <span className="rounded-md bg-[#b499ff] px-1.5 py-0.5 text-[11px] font-black text-black">#{i + 1} · score {line.score}</span>
                    <span className="ml-2 text-[11px] font-bold text-[#a0a0a0]">{line.keywords.join(" · ")}</span>
                    <span className="mt-1 block leading-relaxed [overflow-wrap:anywhere]">{line.text}</span>
                  </li>
                ))}
              </ol>
              <button onClick={buildStoryboard} className={`${wsPrimary} mt-4`}><Code size={15} /> Build storyboard in CODEO Studio</button>
              <p className="mt-2 text-[12px] text-[#a0a0a0]">{Math.min(result.keyLines.length,Math.floor(60/sceneDur))} scenes × {sceneDur}s = {Math.min(result.keyLines.length,Math.floor(60/sceneDur))*sceneDur}s at {ratio} (CODEO limit: 8 scenes, 60s).</p>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

/* ---------- 6) CODEO Studio / Code2Video ---------- */
interface CodeoScene { heading: string; body: string; seconds: number; theme: string; layout: string; motion: string; caption?: string; imageId?: string }
interface CodeoProject { title: string; ratio: string; scenes: CodeoScene[] }
const CODEO_THEMES: Record<string, { bg: [string, string]; accent: string }> = {
  violet: { bg: ["#2a1650", "#120826"], accent: "#b499ff" },
  ocean: { bg: ["#06304d", "#041826"], accent: "#38bdf8" },
  forest: { bg: ["#0d3b26", "#061f14"], accent: "#34d399" },
  amber: { bg: ["#4d2e06", "#241503"], accent: "#fbbf24" },
};
const CODEO_TEMPLATES: Record<string, CodeoProject> = {
  "Code walkthrough": { title: "Code walkthrough", ratio: "9:16", scenes: [
    { heading: "The problem", body: "Every episode needs the same locked character, every single day.", seconds: 4, theme: "violet", layout: "title", motion: "zoom", caption: "character lock", imageId: "kids-appu" },
    { heading: "seed = channel + date", body: "const seed = hash(channelId + date + episodeNo)\n// deterministic: same day, same story", seconds: 5, theme: "ocean", layout: "code", motion: "still", caption: "deterministic seed" },
    { heading: "Fingerprint check", body: "hash(title + hook + core) — collision? regenerate with salt+1.", seconds: 4, theme: "forest", layout: "card", motion: "zoom", caption: "no duplicates" },
    { heading: "1,825 episodes", body: "365 days × 5 channels, zero duplicates.", seconds: 4, theme: "amber", layout: "metric", motion: "zoom", caption: "365-day ledger" },
  ] },
  "Showcase": { title: "Channel showcase", ratio: "9:16", scenes: [
    { heading: "Mind Dopamine", body: "06:00 IST — brain tricks and focus habits.", seconds: 3, theme: "violet", layout: "image", motion: "zoom", caption: "06:00 IST", imageId: "mind-brain" },
    { heading: "Kids Story", body: "07:30 IST — Appu and Mithu, gentle moral stories.", seconds: 3, theme: "amber", layout: "image", motion: "zoom", caption: "07:30 IST · madeForKids", imageId: "kids-appu" },
    { heading: "Daily Humour", body: "13:00 IST — one chai, five advices.", seconds: 3, theme: "forest", layout: "image", motion: "zoom", caption: "13:00 IST", imageId: "humour-tea" },
    { heading: "Betta Daily", body: "18:30 IST — calm water, happy betta.", seconds: 3, theme: "ocean", layout: "image", motion: "zoom", caption: "18:30 IST", imageId: "betta" },
    { heading: "Horror Comedy", body: "20:30 IST — the ghost is scared too.", seconds: 3, theme: "violet", layout: "image", motion: "zoom", caption: "20:30 IST", imageId: "horror-ghost" },
  ] },
  "Data explainer": { title: "Data explainer", ratio: "16:9", scenes: [
    { heading: "5 channels", body: "Five locked characters, five staggered IST slots.", seconds: 4, theme: "ocean", layout: "metric", motion: "zoom", caption: "daily" },
    { heading: "25 renditions a day", body: "Each episode becomes YouTube, Instagram, Facebook, X and Telegram versions.", seconds: 5, theme: "violet", layout: "card", motion: "still", caption: "core 5" },
    { heading: "12 destinations", body: "Plus 7 manual platforms with adapted copy.", seconds: 4, theme: "forest", layout: "metric", motion: "zoom", caption: "manual lanes" },
    { heading: "0 fake publishes", body: "Nothing is marked Published until APIs connect or you mark it manually.", seconds: 4, theme: "amber", layout: "title", motion: "still", caption: "honest queue" },
  ] },
};
function validateCodeo(obj: any): { project: CodeoProject | null; errors: string[] } {
  const errors: string[] = [];
  if (!obj || typeof obj !== "object") return { project: null, errors: ["JSON must be an object with title, ratio and scenes."] };
  const title = typeof obj.title === "string" && obj.title.trim() ? obj.title.trim() : "";
  if (!title || title.length>100) errors.push("title is required (1–100 characters).");
  const ratio = ["9:16", "16:9", "1:1"].includes(obj.ratio) ? obj.ratio : "";
  if (!ratio) errors.push('ratio must be "9:16", "16:9" or "1:1".');
  if (!Array.isArray(obj.scenes) || obj.scenes.length === 0) errors.push("scenes must be a non-empty array.");
  const scenes: CodeoScene[] = [];
  let total = 0;
  (Array.isArray(obj.scenes) ? obj.scenes : []).forEach((s: any, i: number) => {
    const n = i + 1;
    if (!s || typeof s !== "object") { errors.push(`Scene ${n}: must be an object.`); return; }
    if (typeof s.heading !== "string" || !s.heading.trim() || s.heading.length>100) errors.push(`Scene ${n}: heading is required.`);
    if (typeof s.body !== "string" || !s.body.trim() || s.body.length>1000) errors.push(`Scene ${n}: body is required.`);
    const seconds = Number(s.seconds);
    if (!Number.isFinite(seconds) || seconds < 1 || seconds > 15) errors.push(`Scene ${n}: seconds must be 1–15.`);
    if (!CODEO_THEMES[s.theme]) errors.push(`Scene ${n}: theme must be violet, ocean, forest or amber.`);
    if (!["card", "title", "code", "metric", "image"].includes(s.layout)) errors.push(`Scene ${n}: layout must be card, title, code, metric or image.`);
    if (!["zoom", "still"].includes(s.motion)) errors.push(`Scene ${n}: motion must be zoom or still.`);
    if (s.imageId !== undefined && s.imageId !== "" && !mediaById(String(s.imageId))) errors.push(`Scene ${n}: imageId "${String(s.imageId)}" is not in the media library.`);
    if (s.caption !== undefined && (typeof s.caption !== "string" || s.caption.length>200)) errors.push(`Scene ${n}: caption must be text.`);
    total += Number.isFinite(seconds) ? seconds : 0;
    scenes.push({ heading: String(s.heading ?? ""), body: String(s.body ?? ""), seconds: Number.isFinite(seconds) ? seconds : 3,
      theme: String(s.theme ?? "violet"), layout: String(s.layout ?? "card"), motion: String(s.motion ?? "still"),
      caption: s.caption ? String(s.caption) : undefined, imageId: s.imageId ? String(s.imageId) : undefined });
  });
  if (scenes.length > 8) errors.push(`Too many scenes: ${scenes.length} (max 8).`);
  if (total > 60) errors.push(`Total duration ${total}s exceeds the 60s limit.`);
  return { project: errors.length ? null : { title, ratio, scenes }, errors };
}
const codeoTotal = (p: CodeoProject) => p.scenes.reduce((s, x) => s + x.seconds, 0);
function supportedVideoMime(): { mime: string; format: string } | null {
  if (typeof MediaRecorder === "undefined") return null;
  const candidates: [string, string][] = [
    ["video/mp4;codecs=avc1.420020", "MP4"], ["video/mp4", "MP4"],
    ["video/webm;codecs=vp9", "WebM"], ["video/webm;codecs=vp8", "WebM"], ["video/webm", "WebM"],
  ];
  for (const [mime, format] of candidates) {
    try { if (MediaRecorder.isTypeSupported(mime)) return { mime, format }; } catch { /* keep looking */ }
  }
  return null;
}
function wrapCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  text.split("\n").forEach((para) => {
    let line = "";
    para.split(/\s+/).forEach((word) => {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = word; } else line = test;
    });
    if (line) lines.push(line);
  });
  return lines.slice(0, 8);
}
function drawCodeoFrame(ctx: CanvasRenderingContext2D, w: number, h: number, scene: CodeoScene,
  img: HTMLImageElement | null, sceneProgress: number, overall: number, projectTitle: string) {
  const theme = CODEO_THEMES[scene.theme] ?? CODEO_THEMES.violet;
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, theme.bg[0]); grad.addColorStop(1, theme.bg[1]);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
  const zoom = scene.motion === "zoom" ? 1 + sceneProgress * 0.1 : 1;
  if (img && (scene.layout === "image" || scene.imageId)) {
    const scale = Math.max(w / img.width, h / img.height) * zoom;
    ctx.save();
    ctx.globalAlpha = scene.layout === "image" ? 0.92 : 0.45;
    ctx.drawImage(img, (w - img.width * scale) / 2, (h - img.height * scale) / 2, img.width * scale, img.height * scale);
    ctx.restore();
    const shade = ctx.createLinearGradient(0, h * 0.35, 0, h);
    shade.addColorStop(0, "rgba(0,0,0,0)"); shade.addColorStop(1, "rgba(0,0,0,0.88)");
    ctx.fillStyle = shade; ctx.fillRect(0, 0, w, h);
  }
  ctx.textAlign = "center";
  ctx.fillStyle = theme.accent;
  ctx.font = `700 ${Math.round(w * 0.032)}px 'Space Grotesk',sans-serif`;
  ctx.fillText(projectTitle.toUpperCase().slice(0, 42), w / 2, h * 0.09);
  const headingSize = scene.layout === "title" || scene.layout === "metric" ? w * 0.11 : w * 0.075;
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 ${Math.round(headingSize)}px 'Archivo Black','Noto Sans Malayalam',sans-serif`;
  const headingLines = wrapCanvasText(ctx, scene.heading, w * 0.86);
  let y = scene.layout === "image" ? h * 0.62 : h * 0.34;
  headingLines.forEach((line) => { ctx.fillText(line, w / 2, y); y += headingSize * 1.18; });
  ctx.font = scene.layout === "code"
    ? `${Math.round(w * 0.036)}px monospace`
    : `500 ${Math.round(w * 0.042)}px 'Space Grotesk','Noto Sans Malayalam',sans-serif`;
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  wrapCanvasText(ctx, scene.body, w * 0.82).forEach((line) => { y += w * 0.055; ctx.fillText(line, w / 2, y); });
  if (scene.caption) {
    ctx.font = `700 ${Math.round(w * 0.034)}px 'Space Grotesk',sans-serif`;
    ctx.fillStyle = theme.accent;
    ctx.fillText(scene.caption.toUpperCase().slice(0, 48), w / 2, h * 0.9);
  }
  ctx.fillStyle = "rgba(255,255,255,0.25)"; ctx.fillRect(0, h - 8, w, 8);
  ctx.fillStyle = theme.accent; ctx.fillRect(0, h - 8, w * Math.min(1, overall), 8);
}
function CodeoStudio({ ws }: { ws: any }) {
  const initial = CODEO_TEMPLATES["Showcase"];
  const [jsonText, setJsonText] = useState(() => JSON.stringify(initial, null, 2));
  const [compiled, setCompiled] = useState<CodeoProject>(initial);
  const [errors, setErrors] = useState<string[]>([]);
  const [importText, setImportText] = useState("");
  const [episodeId, setEpisodeId] = useState("");
  const [sceneImage, setSceneImage] = useState("monopoly-hero");
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [rendering, setRendering] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [lastRender, setLastRender] = useState<any>(null);
  const [busyLocal, setBusyLocal] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState("");
  const stopRenderRef = useRef(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const total = codeoTotal(compiled);
  const mimeInfo = useMemo(() => supportedVideoMime(), []);
  const canvasSupported = typeof document !== "undefined" && typeof HTMLCanvasElement !== "undefined" &&
    typeof HTMLCanvasElement.prototype.captureStream === "function";

  const loadProject = (project: CodeoProject, message: string) => {
    setJsonText(JSON.stringify(project, null, 2));
    setCompiled(project); setErrors([]); setElapsed(0); setPlaying(false);
    ws.setNotice(message);
  };
  useEffect(() => {
    if (ws.codeoSeed?.project) {
      const { project, errors: errs } = validateCodeo(ws.codeoSeed.project);
      if (project) loadProject(project, `🎬 CODEO project loaded: “${project.title}” (${project.scenes.length} scenes, ${codeoTotal(project)}s). Press Compile or Render video.`);
      else { setJsonText(JSON.stringify(ws.codeoSeed.project, null, 2)); setErrors(errs); }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ws.codeoSeed?.nonce]);
  useEffect(() => {
    if (!playing) return;
    const t = window.setInterval(() => setElapsed((e) => {
      const next = e + 0.1;
      if (next >= total) { setPlaying(false); return total; }
      return next;
    }), 100);
    return () => window.clearInterval(t);
  }, [playing, total]);

  let sceneStart = 0; let curIdx = compiled.scenes.length - 1; let curProgress = 1;
  for (let i = 0; i < compiled.scenes.length; i++) {
    if (elapsed < sceneStart + compiled.scenes[i].seconds) {
      curIdx = i; curProgress = (elapsed - sceneStart) / compiled.scenes[i].seconds; break;
    }
    sceneStart += compiled.scenes[i].seconds;
  }
  const curScene = compiled.scenes[curIdx];
  const curTheme = CODEO_THEMES[curScene.theme] ?? CODEO_THEMES.violet;

  const compile = (text = jsonText) => {
    let parsed: any;
    try { parsed = JSON.parse(text); } catch (e) {
      setErrors([`JSON parse error: ${e instanceof Error ? e.message : String(e)}`]);
      ws.setNotice("Compile failed — fix the JSON error shown below. The program is displayed as text only, never executed.");
      return null;
    }
    const { project, errors: errs } = validateCodeo(parsed);
    setErrors(errs);
    if (!project) { ws.setNotice(`Compile failed with ${errs.length} error(s) — see the list below the editor.`); return null; }
    setCompiled(project); setElapsed(0); setPlaying(false);
    ws.setNotice(`✓ Compiled “${project.title}”: ${project.scenes.length} scenes, ${codeoTotal(project)}s, ${project.ratio}. Timeline and preview updated.`);
    return project;
  };
  const teaserFromEpisode = () => {
    const item: FeedItem | undefined = ws.feedItems.find((i: FeedItem) => i.episodeId === episodeId) ?? ws.feedItems[0];
    if (!item) { ws.setNotice("No saved episode available for a teaser."); return; }
    const imageByChannel: Record<string, string> = {
      "mind-dopamine": "mind-brain", "kids-story": "kids-appu", "daily-humour": "humour-tea",
      "betta-daily": "betta", "horror-comedy": "horror-ghost", "all-stories": "thriller-mystery", "monopoly-test": "monopoly-hero",
    };
    const source = item.scenes.slice(0, 8);
    const per = Math.max(2, Math.min(8, Math.floor(40 / Math.max(1, source.length))));
    const project: CodeoProject = {
      title: `Teaser — ${item.title}`.slice(0, 70), ratio: item.mode === "long" ? "9:16" : "9:16",
      scenes: (source.length ? source : [{ label: "HOOK", dialogue: item.hook, caption: item.thumbnailText } as any]).map((s: any, i: number) => ({
        heading: i === 0 ? item.thumbnailText : String(s.label ?? `Scene ${i + 1}`),
        body: String(s.dialogue ?? item.hook).slice(0, 160), seconds: per,
        theme: ["violet", "ocean", "forest", "amber"][i % 4],
        layout: i === 0 ? "image" : "card", motion: i % 2 === 0 ? "zoom" : "still",
        caption: String(s.caption ?? item.channelName).slice(0, 48), imageId: imageByChannel[item.channelId] ?? "monopoly-hero",
      })),
    };
    loadProject(project, `🎬 Episode teaser template built from ${item.episodeId} (${project.scenes.length} scenes). Compile or render it below.`);
  };
  const mutateScenes = (fn: (scenes: any[]) => any[]) => {
    try {
      const parsed = JSON.parse(jsonText);
      parsed.scenes = fn(Array.isArray(parsed.scenes) ? parsed.scenes : []);
      const text = JSON.stringify(parsed, null, 2);
      setJsonText(text); compile(text);
    } catch { ws.setNotice("Fix the JSON first — scene buttons need valid JSON."); }
  };
  const saveProject = async () => {
    const project = compile();
    if (!project) return;
    setBusyLocal(true);
    const projectId = `codeo-${hashSeed(project.title + JSON.stringify(project.scenes)).toString(16)}`;
    try {
      await upsertByField("projects", "projectId", { projectId, title: project.title, ratio: project.ratio, scenes: project.scenes, updatedAt: new Date().toISOString() });
      await ws.refresh();
      ws.setNotice(`Saved ✓ CODEO project ${projectId} (“${project.title}”) to the projects collection.`);
    } catch (e) {
      ws.setNotice(`Could not save project: ${e instanceof Error ? e.message : String(e)} — storage may be unavailable.`);
    } finally { setBusyLocal(false); }
  };
  const deleteProject = async (rec: SavedRecord) => {
    try {
      await api("records.delete", { collection: "projects", id: rec.id });
      await ws.refresh(); setConfirmDelete("");
      ws.setNotice(`Deleted CODEO project “${String(rec.value?.title ?? "")}”.`);
    } catch { ws.setNotice("Could not delete project — storage request failed."); }
  };
  useEffect(()=>()=>{stopRenderRef.current=true;const r=recorderRef.current;if(r&&r.state!=="inactive")r.stop()},[]);
  const renderLock=useRef(false);
  const renderVideo = async () => {
    if(renderLock.current)return;
    const project=compile(); if(!project)return;
    if(!canvasSupported||!mimeInfo||!crypto.subtle){ws.setNotice("Native video encoding or SHA-256 is unavailable. Use a recent Chrome/Edge browser.");return}
    renderLock.current=true; stopRenderRef.current=false;setRendering(true); setRenderProgress(0);setLastRender(null);
    let stream:MediaStream|undefined, recorder:MediaRecorder|undefined, anim=0, watchdog:number|undefined;
    const cancel=()=>{stopRenderRef.current=true;if(recorder&&recorder.state!=="inactive")recorder.stop()};
    const onVisibility=()=>{if(document.hidden)cancel()};
    try{
      const dims=project.ratio==="16:9"?[1280,720]:project.ratio==="1:1"?[720,720]:[720,1280];
      const canvas=document.createElement("canvas");canvas.width=dims[0];canvas.height=dims[1];
      const ctx=canvas.getContext("2d");if(!ctx)throw Error("Canvas unavailable");
      const images=new Map<string,HTMLImageElement>();
      await Promise.all([...new Set(project.scenes.map(s=>s.imageId).filter(Boolean) as string[])].map(id=>new Promise<void>((resolve,reject)=>{
        const img=new Image();img.onload=()=>{images.set(id,img);resolve()};img.onerror=()=>reject(Error("Image could not be loaded: "+id));img.src=mediaById(id)?.img??"";
      })));
      if(stopRenderRef.current||document.hidden)throw Error("Rendering cancelled");
      const totalSec=codeoTotal(project);
      const paint=(t:number)=>{let acc=0;let scene=project.scenes[project.scenes.length-1];let progress=1;for(const sc of project.scenes){if(t<acc+sc.seconds){scene=sc;progress=(t-acc)/sc.seconds;break}acc+=sc.seconds}drawCodeoFrame(ctx,dims[0],dims[1],scene,scene.imageId?images.get(scene.imageId)??null:null,progress,t/totalSec,project.title)};
      paint(0);stream=canvas.captureStream(30);recorder=new MediaRecorder(stream,{mimeType:mimeInfo.mime,videoBitsPerSecond:2500000});recorderRef.current=recorder;
      const r=recorder,chunks:Blob[]=[];let t0=0,elapsed=0;
      const result=new Promise<Blob>((resolve,reject)=>{
        r.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
        r.onerror=()=>reject(Error("Native encoder failed"));
        r.onstop=()=>resolve(new Blob(chunks,{type:r.mimeType||mimeInfo.mime}));
        r.onstart=()=>{t0=performance.now();const tick=(now:number)=>{if(r.state==="inactive")return;if(stopRenderRef.current){cancel();return}elapsed=Math.min(totalSec,(now-t0)/1000);paint(elapsed);setRenderProgress(Math.round(elapsed/totalSec*100));if(elapsed>=totalSec){r.stop();return}anim=requestAnimationFrame(tick)};anim=requestAnimationFrame(tick)};
      });
      document.addEventListener("visibilitychange",onVisibility);watchdog=window.setTimeout(cancel,(totalSec+15)*1000);r.start(250);
      ws.setNotice("Recording native silent video. Keep this tab visible.");
      const blob=await result;if(stopRenderRef.current)throw Error("Rendering cancelled; no partial video saved.");
      if(blob.size<1000||elapsed<totalSec-.1)throw Error("Incomplete native video");
      const header=new Uint8Array(await blob.slice(0,12).arrayBuffer());
      const mp4=String.fromCharCode(...header.slice(4,8))==="ftyp";
      const webm=header[0]===26&&header[1]===69&&header[2]===223&&header[3]===163;
      if(!mp4&&!webm)throw Error("Encoder returned an invalid video container");
      const sha256=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await blob.arrayBuffer()))).map(x=>x.toString(16).padStart(2,"0")).join("");
      const meta={renderId:"render-"+crypto.randomUUID(),title:project.title,format:mp4?"MP4":"WebM",seconds:Math.round(elapsed*1000)/1000,date:new Date().toISOString(),projectId:"codeo-"+hashSeed(project.title+JSON.stringify(project.scenes)).toString(16),ratio:project.ratio,sha256,bytes:blob.size,width:dims[0],height:dims[1],mime:blob.type,plannedSeconds:totalSec,engine:"Canvas 2D + MediaRecorder",audio:false};
      const url=URL.createObjectURL(blob);setLastRender({...meta,url});ws.setSessionRenders((prev:any[])=>[{...meta,url},...prev]);
      try{await saveVideo(meta,blob);await api("records.create",{collection:"renders",value:meta,idempotency_key:meta.renderId});await ws.refresh();ws.setNotice("Native "+meta.format+" rendered, SHA-256 recorded. "+(OFFLINE?"Video saved to IndexedDB.":"Download video before leaving this session."))}
      catch(e){ws.setNotice("Video rendered and downloadable; storage failed: "+(e instanceof Error?e.message:String(e)))}
      setRenderProgress(100);
    }catch(e){ws.setNotice(e instanceof Error?e.message:String(e))}
    finally{cancelAnimationFrame(anim);if(watchdog)clearTimeout(watchdog);document.removeEventListener("visibilitychange",onVisibility);if(recorder&&recorder.state!=="inactive")recorder.stop();stream?.getTracks().forEach(t=>t.stop());recorderRef.current=null;renderLock.current=false;setRendering(false)}
  };

  return (
    <div className="popin text-white">
      <WsHead title={<>CODEO Studio <span className="sh2-logo">/ Code2Video</span></>}
        sub="Safe JSON scene programs — text is displayed and validated, never executed. Max 8 scenes, 60 seconds total. Render is a real silent browser Canvas + MediaRecorder export when supported." />
      <div className="mb-4 flex flex-wrap gap-2">
        {Object.keys(CODEO_TEMPLATES).map((name) => (
          <button key={name} onClick={() => loadProject(CODEO_TEMPLATES[name], `Template loaded: ${name}. Edit the JSON or press Render video.`)} className={wsGhost}>{name} template</button>
        ))}
        <span className="flex min-w-0 flex-wrap items-center gap-2">
          <select value={episodeId} onChange={(e) => setEpisodeId(e.target.value)} aria-label="Episode for teaser template"
            className="max-w-[260px] rounded-full border border-[#2a2a33] bg-black/30 px-3 py-2 text-[12.5px] font-bold text-white outline-none">
            <option value="">Latest episode</option>
            {ws.feedItems.map((i: FeedItem) => <option key={i.episodeId} value={i.episodeId}>{i.date} · {i.title}</option>)}
          </select>
          <button onClick={teaserFromEpisode} className={wsGhost}>Episode teaser template</button>
        </span>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className={wsCard}>
          <h2 className="text-base font-black">Scene program (JSON)</h2>
          <p className="mt-1 text-[12.5px] leading-relaxed text-[#a0a0a0]">
            Schema: title, ratio 9:16/16:9/1:1, scenes[] with heading, body, seconds 1–15, theme violet/ocean/forest/amber,
            layout card/title/code/metric/image, motion zoom/still, optional caption, optional imageId from the media library.
          </p>
          <textarea value={jsonText} onChange={(e) => setJsonText(e.target.value)} rows={16} spellCheck={false}
            aria-label="CODEO JSON scene program"
            className="mt-3 w-full rounded-2xl border border-[#2a2a33] bg-black/40 px-3.5 py-3 font-mono text-[12px] leading-relaxed text-[#d6f5d6] outline-none focus:border-[#b499ff] [overflow-wrap:anywhere]" />
          {errors.length > 0 && (
            <ul className="popin mt-3 space-y-1 rounded-2xl border border-[#ff4757]/60 bg-[#ff4757]/10 p-3 text-[13px]" role="alert">
              {errors.map((e) => <li key={e} className="[overflow-wrap:anywhere]">⛔ {e}</li>)}
            </ul>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => compile()} className={wsPrimary}><Check size={15} /> Compile</button>
            <button onClick={() => mutateScenes((scenes) => [...scenes, { heading: "New scene", body: "Write the line here.", seconds: 3, theme: "violet", layout: "card", motion: "still", caption: "", imageId: sceneImage }])} className={wsGhost}>+ Add scene</button>
            <button onClick={() => mutateScenes((scenes) => scenes.slice(0, -1))} className={wsGhost}>Remove last scene</button>
            <span className="flex items-center gap-1.5">
              <select value={sceneImage} onChange={(e) => setSceneImage(e.target.value)} aria-label="Media image for scene 1"
                className="max-w-[180px] rounded-full border border-[#2a2a33] bg-black/30 px-3 py-2 text-[12px] font-bold text-white outline-none">
                {MEDIA_LIBRARY.map((m) => <option key={m.imageId} value={m.imageId}>{m.imageId}</option>)}
              </select>
              <button onClick={() => mutateScenes((scenes) => scenes.map((s, i) => i === 0 ? { ...s, imageId: sceneImage, layout: "image" } : s))} className={wsGhost}>Use in scene 1</button>
            </span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <CopyBtn text={jsonText} label="Copy JSON" k="codeo-json" copied={ws.copied} setCopied={ws.setCopied} />
            <button onClick={() => { download(`${compiled.title.replace(/[^\w-]+/g, "-").slice(0, 48) || "codeo-project"}.json`, jsonText, "application/json"); ws.setNotice("CODEO JSON downloaded."); }} className={wsGhost}><Download size={13} /> Download JSON</button>
            <button onClick={saveProject} disabled={busyLocal} className={wsGhost}><Save size={13} /> {busyLocal ? "Saving…" : "Save project"}</button>
          </div>
          <label className="mt-4 block">
            <span className={wsLabel}>Import JSON by paste</span>
            <textarea value={importText} onChange={(e) => setImportText(e.target.value)} rows={3}
              placeholder="Paste a CODEO project JSON here…" className={wsInput} />
          </label>
          <button onClick={() => {
            if (!importText.trim()) { ws.setNotice("Paste CODEO JSON into the import box first."); return; }
            setJsonText(importText);
            const project = compile(importText);
            if (project) ws.setNotice(`Imported ✓ “${project.title}” (${project.scenes.length} scenes).`);
          }} className={`${wsGhost} mt-2`}>Import pasted JSON</button>

          <h3 className="mb-2 mt-5 text-sm font-black">Saved projects ({ws.projects.length})</h3>
          {ws.projects.length === 0 && <p className="text-sm text-[#a0a0a0]">No saved CODEO projects yet — compile one and Save project.</p>}
          <ul className="space-y-2">
            {ws.projects.map((rec: SavedRecord) => (
              <li key={rec.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-black/25 px-3 py-2.5 text-[13px]">
                <span className="min-w-0 flex-1">
                  <span className="block font-bold [overflow-wrap:anywhere]">{String(rec.value?.title ?? "Untitled")}</span>
                  <span className="block font-mono text-[10.5px] text-[#666] [overflow-wrap:anywhere]">{String(rec.value?.projectId ?? rec.id)} · {String(rec.value?.ratio ?? "")} · {Array.isArray(rec.value?.scenes) ? rec.value.scenes.length : 0} scenes</span>
                </span>
                <button onClick={() => {
                  const { project, errors: errs } = validateCodeo(rec.value);
                  if (project) loadProject(project, `Loaded saved project “${project.title}”.`);
                  else ws.setNotice(`Saved project failed validation: ${errs.join(" ")}`);
                }} className={wsGhost}>Load</button>
                {confirmDelete === rec.id
                  ? <button onClick={() => deleteProject(rec)} className="rounded-full bg-[#ff4757] px-3.5 py-2 text-[12.5px] font-black text-white active:scale-95">Confirm delete</button>
                  : <button onClick={() => setConfirmDelete(rec.id)} className={wsGhost}><Trash2 size={13} /> Delete</button>}
              </li>
            ))}
          </ul>
        </section>

        <div className="min-w-0 space-y-4">
          <section className={wsCard}>
            <h2 className="text-base font-black">Live preview — {compiled.title}</h2>
            <p className="mt-0.5 text-[12.5px] text-[#a0a0a0]">{compiled.ratio} · {compiled.scenes.length} scenes · {total}s · scene {curIdx + 1}/{compiled.scenes.length} · {elapsed.toFixed(1)}s</p>
            <div className="relative mx-auto mt-3 w-full overflow-hidden rounded-[1.6rem] border-4 border-black"
              style={{ aspectRatio: compiled.ratio.replace(":", " / "), maxWidth: compiled.ratio === "9:16" ? 300 : compiled.ratio === "1:1" ? 380 : 560,
                background: `linear-gradient(135deg, ${curTheme.bg[0]}, ${curTheme.bg[1]})` }}>
              {curScene.imageId && mediaById(curScene.imageId) && (
                <img src={mediaById(curScene.imageId)!.img} alt=""
                  className="absolute inset-0 h-full w-full object-cover"
                  style={{ opacity: curScene.layout === "image" ? 0.92 : 0.45,
                    transform: curScene.motion === "zoom" ? `scale(${1 + curProgress * 0.1})` : undefined }} />
              )}
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-t from-black/80 via-transparent to-black/30 p-5 text-center">
                <p className="text-[10px] font-black tracking-[0.2em]" style={{ color: curTheme.accent }}>{compiled.title.toUpperCase().slice(0, 42)}</p>
                <p className={`font-display mt-2 leading-tight text-white [overflow-wrap:anywhere] ${curScene.layout === "title" || curScene.layout === "metric" ? "text-[clamp(1.6rem,7vw,2.6rem)]" : "text-[clamp(1.2rem,5.5vw,1.9rem)]"}`}>{curScene.heading}</p>
                <p className={`mt-2 whitespace-pre-wrap text-[13.5px] leading-relaxed text-white/90 [overflow-wrap:anywhere] ${curScene.layout === "code" ? "rounded-xl bg-black/60 p-3 text-left font-mono text-[12px]" : ""}`}>{curScene.body}</p>
                {curScene.caption && <p className="mt-3 text-[11px] font-black uppercase tracking-widest" style={{ color: curTheme.accent }}>{curScene.caption}</p>}
              </div>
              <div className="absolute inset-x-0 bottom-0 h-1.5 bg-white/20">
                <div className="h-full transition-[width] duration-100" style={{ width: `${total ? (elapsed / total) * 100 : 0}%`, background: curTheme.accent }} />
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <button onClick={() => { if (elapsed >= total) setElapsed(0); setPlaying((p) => !p); }} className={wsPrimary}>
                {playing ? <Pause size={15} /> : <Play size={15} />} {playing ? "Pause preview" : elapsed > 0 && elapsed < total ? "Resume preview" : "Play preview"}
              </button>
              <button onClick={() => { setPlaying(false); setElapsed(0); }} className={wsGhost}><RotateCcw size={13} /> Restart</button>
            </div>
            <div className="mt-4">
              <p className={wsLabel}>Timeline · {total}s</p>
              <div className="flex h-9 w-full overflow-hidden rounded-xl border border-[#2a2a33]">
                {compiled.scenes.map((s, i) => (
                  <button key={i} onClick={() => { setPlaying(false); setElapsed(compiled.scenes.slice(0, i).reduce((a, x) => a + x.seconds, 0)); }}
                    aria-label={`Go to scene ${i + 1}: ${s.heading}`}
                    className="flex min-w-0 items-center justify-center px-1 text-[10px] font-black text-black transition active:scale-[.98]"
                    style={{ width: `${(s.seconds / total) * 100}%`, background: (CODEO_THEMES[s.theme] ?? CODEO_THEMES.violet).accent, opacity: i === curIdx ? 1 : 0.55 }}>
                    <span className="truncate">{i + 1} · {s.seconds}s</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {compiled.scenes.map((s, i) => (
                <button key={i} onClick={() => { setPlaying(false); setElapsed(compiled.scenes.slice(0, i).reduce((a, x) => a + x.seconds, 0)); }}
                  className={`min-w-0 overflow-hidden rounded-2xl border-2 text-left transition active:scale-[.98] ${i === curIdx ? "border-[#ed4383]" : "border-[#26262f]"}`}>
                  {s.imageId && mediaById(s.imageId)
                    ? <img src={mediaById(s.imageId)!.img} alt="" className="aspect-video w-full object-cover" />
                    : <span className="block aspect-video w-full" style={{ background: `linear-gradient(135deg, ${(CODEO_THEMES[s.theme] ?? CODEO_THEMES.violet).bg[0]}, ${(CODEO_THEMES[s.theme] ?? CODEO_THEMES.violet).bg[1]})` }} />}
                  <span className="block bg-black/40 p-2">
                    <span className="block text-[11.5px] font-black leading-tight [overflow-wrap:anywhere]">{i + 1}. {s.heading}</span>
                    <span className="block text-[10.5px] text-[#a0a0a0]">{s.seconds}s · {s.theme} · {s.layout} · {s.motion}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section className={wsCard}>
            <h2 className="text-base font-black">Render video (browser)</h2>{!OFFLINE&&<a className={wsGhost} href="/factory/#codeo">Open authenticated FFmpeg CODEO renderer (server)</a>}
            <p className="mt-1 text-[13px] leading-relaxed text-[#a0a0a0]">
              {canvasSupported && mimeInfo
                ? <>This browser supports silent Canvas + MediaRecorder rendering as <b className="text-white">{mimeInfo.format}</b> ({mimeInfo.mime}). MP4 is offered only when the browser actually supports it; otherwise WebM.</>
                : <>This browser does not support Canvas captureStream + MediaRecorder video rendering. Export the JSON and render elsewhere — no fake video will be created.</>}
            </p>
            {rendering && (
              <div className="mt-3">
                <div className="h-2.5 overflow-hidden rounded-full bg-black/50">
                  <div className="sh2-grad h-full rounded-full transition-[width] duration-200" style={{ width: `${renderProgress}%` }} />
                </div>
                <p className="mt-1.5 text-[12.5px] font-bold text-[#b499ff]">Rendering… {renderProgress}%</p>
              </div>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={renderVideo} disabled={rendering} className={wsPrimary}><Film size={15} /> {rendering ? "Rendering…" : `Render video${mimeInfo ? ` (${mimeInfo.format})` : ""}`}</button>
              {rendering && (
                <button onClick={() => { stopRenderRef.current = true; if(recorderRef.current?.state!=="inactive")recorderRef.current?.stop(); ws.setNotice("Cancelling render — no partial video will be saved."); }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#ff4757] px-4 py-2.5 text-sm font-black text-white active:scale-95">Stop render</button>
              )}
              {lastRender && (
                <a href={lastRender.url} download={`${String(lastRender.title).replace(/[^\w-]+/g, "-").slice(0, 48)}.${String(lastRender.format).toLowerCase()}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#1db954] px-4 py-2.5 text-sm font-black text-black active:scale-95">
                  <Download size={15} /> Download {lastRender.format} ({lastRender.seconds}s)
                </a>
              )}
              <button onClick={() => ws.go("exports")} className={wsGhost}>Render exports →</button>
            </div>
            <p className="mt-2 text-[12px] text-[#a0a0a0]">Silent render (no audio track). SHA-256 receipt is saved. Offline video bytes persist in IndexedDB; hosted browser renders are session-local. Actual recorded duration can vary.</p>
          </section>
        </div>
      </div>
    </div>
  );
}

/* ---------- 7) Media library ---------- */
function MediaLibrary({ ws }: { ws: any }) {
  const [preview, setPreview] = useState<(typeof MEDIA_LIBRARY)[number] | null>(null);
  const useInCodeo = (m: (typeof MEDIA_LIBRARY)[number]) => {
    ws.setCodeoSeed({ nonce: Date.now(), project: { title: `${m.name} scene`, ratio: "9:16", scenes: [
      { heading: m.name, body: m.use, seconds: 4, theme: "violet", layout: "image", motion: "zoom", caption: m.imageId, imageId: m.imageId },
      { heading: "Next scene", body: "Edit this CODEO program — add your line here.", seconds: 4, theme: "ocean", layout: "card", motion: "still", caption: "edit me" },
    ] } });
    ws.go("codeo");
    ws.setNotice(`🎬 CODEO scene created with imageId ${m.imageId} — edit, compile and render.`);
  };
  const useAsThumb = (m: (typeof MEDIA_LIBRARY)[number]) => {
    ws.setDraftThumbSeed({ nonce: Date.now(), imageId: m.imageId });
    ws.go("drafts");
  };
  return (
    <div className="popin text-white">
      <WsHead title={<>Media <span className="sh2-logo">library</span></>}
        sub="The 12 supplied images only — no uploads and no external image links. Reference them anywhere by imageId." />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {MEDIA_LIBRARY.map((m) => (
          <article key={m.imageId} className="min-w-0 overflow-hidden rounded-3xl border border-[#26262f] bg-[#15151a]">
            <button onClick={() => setPreview(m)} className="block w-full active:scale-[.99]" aria-label={`Preview ${m.name}`}>
              <img src={m.img} alt={`${m.name} — ${m.use}`} className="aspect-[4/3] w-full object-cover" />
            </button>
            <div className="p-3">
              <p className="text-sm font-black [overflow-wrap:anywhere]">{m.name}</p>
              <p className="font-mono text-[11px] text-[#b499ff] [overflow-wrap:anywhere]">{m.imageId}</p>
              <p className="text-[11.5px] text-[#a0a0a0]">{m.use}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <CopyBtn text={m.imageId} label="Copy imageId" k={`media-${m.imageId}`} copied={ws.copied} setCopied={ws.setCopied} />
                <button onClick={() => useInCodeo(m)} className={wsGhost}>Use in CODEO scene</button>
                <button onClick={() => useAsThumb(m)} className={wsGhost}>Use as draft thumbnail</button>
              </div>
            </div>
          </article>
        ))}
      </div>
      {preview && (
        <div className="fixed inset-0 z-40 overflow-y-auto bg-black/85 px-3 pb-6 pt-[max(1rem,var(--safe-area-inset-top))]" role="dialog" aria-modal="true" aria-label={`Preview ${preview.name}`}>
          <div className="flex min-h-full items-center justify-center">
            <div className="popin w-full max-w-lg rounded-3xl border border-[#2a2a33] bg-[#15151a] p-4 text-white shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <h2 className="min-w-0 text-base font-black [overflow-wrap:anywhere]">{preview.name}</h2>
                <button onClick={() => setPreview(null)} aria-label="Close preview" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-black/40 text-[#a0a0a0] active:scale-95"><X size={16} /></button>
              </div>
              <img src={preview.img} alt={`${preview.name} — ${preview.use}`}
                className="mt-3 max-h-[calc(100dvh-var(--safe-area-inset-top)-14rem)] w-full rounded-2xl object-contain" />
              <p className="mt-2 font-mono text-[12px] text-[#b499ff]">{preview.imageId}</p>
              <p className="text-[13px] text-[#a0a0a0]">{preview.use}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <CopyBtn text={preview.imageId} label="Copy imageId" k="media-preview" copied={ws.copied} setCopied={ws.setCopied} />
                <button onClick={() => { setPreview(null); useInCodeo(preview); }} className={wsGhost}>Use in CODEO scene</button>
                <button onClick={() => { setPreview(null); useAsThumb(preview); }} className={wsGhost}>Use as draft thumbnail</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- 8) Render exports ---------- */
function RenderExports({ ws }: { ws: any }) {
  const [episodeId, setEpisodeId] = useState("");
  const [projectId, setProjectId] = useState("");
  const exportEpisode = () => {
    const item: FeedItem | undefined = ws.feedItems.find((i: FeedItem) => i.episodeId === episodeId) ?? ws.feedItems[0];
    if (!item) { ws.setNotice("No episode available to export."); return; }
    const pkg = {
      kind: "episode-render-package", episodeId: item.episodeId, channelId: item.channelId, date: item.date,
      publishTimeIST: item.time, title: item.title, hook: item.hook, thumbnailText: item.thumbnailText,
      durationSec: item.durationSec, fingerprint: item.fingerprint, status: item.status, platforms: item.platforms,
      scenes: item.scenes, renditions: Object.fromEntries(PLATFORMS12.map((p) => [p.id, adaptedRendition(item, p.id)])),
      note: "Package for n8n/manual posting. Nothing here claims the episode was published.",
    };
    download(`${item.episodeId}-render-package.json`, JSON.stringify(pkg, null, 2), "application/json");
    ws.setNotice(`💾 Render package exported for ${item.episodeId} (all 12 renditions included).`);
  };
  const exportProject = () => {
    const rec: SavedRecord | undefined = ws.projects.find((p: SavedRecord) => String(p.value?.projectId) === projectId) ?? ws.projects[0];
    if (!rec) { ws.setNotice("No saved CODEO project yet — save one in CODEO Studio first."); return; }
    download(`${String(rec.value?.projectId ?? "codeo-project")}-package.json`,
      JSON.stringify({ kind: "codeo-render-package", ...rec.value }, null, 2), "application/json");
    ws.setNotice(`💾 CODEO package exported: ${String(rec.value?.title ?? "")}.`);
  };
  return (
    <div className="popin text-white">
      <WsHead title={<>Render <span className="sh2-logo">exports</span></>}
        sub="SHA-256 receipts and native video downloads. Offline: saved on this device. Hosted: download before closing the session."
        right={<button onClick={() => ws.go("codeo")} className={wsPrimary}><Film size={15} /> Render another</button>} />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className={wsCard}>
          <h2 className="text-base font-black">Available video downloads ({ws.sessionRenders.length})</h2>
          {ws.sessionRenders.length === 0 && <p className="mt-2 text-sm text-[#a0a0a0]">No available video exports yet.</p>}
          <ul className="mt-3 space-y-2">
            {ws.sessionRenders.map((r: any) => (
              <li key={r.renderId} className="flex flex-wrap items-center gap-2 rounded-2xl bg-black/25 px-3 py-2.5 text-[13px]">
                <span className="min-w-0 flex-1">
                  <span className="block font-bold [overflow-wrap:anywhere]">{r.title}</span>
                  <span className="block text-[11.5px] text-[#a0a0a0]">{r.format} · {r.seconds}s · {r.ratio} · {String(r.date).slice(0, 10)}</span>
                </span>
                <a href={r.url} download={`${String(r.title).replace(/[^\w-]+/g, "-").slice(0, 48)}.${String(r.format).toLowerCase()}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#1db954] px-3.5 py-2 text-[12.5px] font-black text-black active:scale-95">
                  <Download size={13} /> Download {r.format}
                </a><button className={wsGhost} onClick={async()=>{try{await deleteVideo(r.renderId);URL.revokeObjectURL(r.url);ws.setSessionRenders((prev:any[])=>prev.filter(x=>x.renderId!==r.renderId));ws.setNotice("Video bytes removed from this device; receipt retained.")}catch(e){ws.setNotice("Delete failed: "+String(e))}}}>Remove video</button>
              </li>
            ))}
          </ul>
          <h2 className="mt-5 text-base font-black">Saved render metadata ({ws.renders.length})</h2>
          {ws.renders.length === 0 && <p className="mt-2 text-sm text-[#a0a0a0]">No render metadata saved yet — render a CODEO project and it is recorded here.</p>}
          <ul className="mt-3 space-y-2">
            {[...ws.renders].sort((a: SavedRecord, b: SavedRecord) => String(b.value?.date ?? "").localeCompare(String(a.value?.date ?? ""))).map((rec: SavedRecord) => (
              <li key={rec.id} className="rounded-2xl bg-black/25 px-3 py-2.5 text-[13px]">
                <span className="block font-bold [overflow-wrap:anywhere]">{String(rec.value?.title ?? "Untitled render")}</span>
                <span className="block text-[11.5px] text-[#a0a0a0] [overflow-wrap:anywhere]">
                  {String(rec.value?.format ?? "")} · {String(rec.value?.seconds ?? "")}s · {String(rec.value?.date ?? "").slice(0, 10)} · project {String(rec.value?.projectId ?? "—")}<br/>SHA-256: {String(rec.value?.sha256??"Unavailable")}<br/><button className={wsGhost} onClick={()=>download("render-"+rec.id+".json",JSON.stringify(rec.value,null,2),"application/json")}>Download receipt</button>
                </span>
              </li>
            ))}
          </ul>
        </section>
        <section className={wsCard}>
          <h2 className="text-base font-black">Export render package JSON</h2>
          <label className="mt-3 block"><span className={wsLabel}>Episode package (12 renditions + scenes)</span>
            <select value={episodeId} onChange={(e) => setEpisodeId(e.target.value)} className={wsInput}>
              <option value="">Latest episode</option>
              {ws.feedItems.map((i: FeedItem) => <option key={i.episodeId} value={i.episodeId}>{i.date} · {i.title}</option>)}
            </select></label>
          <button onClick={exportEpisode} className={`${wsPrimary} mt-2.5`}><Download size={15} /> Export episode package</button>
          <label className="mt-5 block"><span className={wsLabel}>CODEO project package</span>
            <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className={wsInput}>
              <option value="">Latest saved project</option>
              {ws.projects.map((p: SavedRecord) => <option key={p.id} value={String(p.value?.projectId ?? "")}>{String(p.value?.title ?? "Untitled")}</option>)}
            </select></label>
          <button onClick={exportProject} className={`${wsGhost} mt-2.5`}><Download size={13} /> Export project package</button>
          <p className="mt-4 text-[12.5px] leading-relaxed text-[#a0a0a0]">
            Packages contain text, scenes and rendition copy only — no secrets, no file bytes. Hand them to n8n or post manually from Platforms 12.
          </p>
        </section>
      </div>
    </div>
  );
}

/* ---------- 9) Settings & backup ---------- */
function SettingsBackup({ ws }: { ws: any }) {
  const [importText, setImportText] = useState("");
  const [result, setResult] = useState("");
  const [busyLocal, setBusyLocal] = useState(false);
  const mimeInfo = useMemo(() => supportedVideoMime(), []);
  const canvasSupported = typeof HTMLCanvasElement !== "undefined" && typeof HTMLCanvasElement.prototype.captureStream === "function";
  const checks: [string, boolean, string][] = [
    ["Records storage (app database)", ws.ledgerState === "ok", ws.ledgerState === "ok" ? `${ws.ledger.length} episodes · ${ws.drafts.length} drafts · ${ws.projects.length} projects · ${ws.renders.length} renders` : "storage unavailable — check account or browser storage"],
    ["Canvas captureStream", canvasSupported, canvasSupported ? "browser can capture canvas video" : "not supported in this browser"],
    ["MediaRecorder video", !!mimeInfo, mimeInfo ? `supported format: ${mimeInfo.format} (${mimeInfo.mime})` : "no supported video format in this browser"],
    ["SHA-256 (crypto.subtle)", typeof crypto !== "undefined" && !!crypto.subtle?.digest, "used only if available; fingerprints use a local hash"],
    ["Local script analysis", true, "TF-IDF/TextRank-style scoring in-browser (AI & Video Factory)"],
    ["Automatic external posting", false, "not connected — runs through n8n with credentials in its vault"],
    ["Online LLM", false, "not configured in this app — agent prompts run in n8n"],
    ["File / photo uploads", false, "not available — paste text or pick from the media library"],
  ];
  const workspaceJson = () => JSON.stringify({
    kind: "socialhub-ultimate-3-workspace-backup", exportedAt: new Date().toISOString(),
    episodes: ws.ledger.map((r: SavedRecord) => r.value),
    channels: ws.configRecords.map((r: SavedRecord) => r.value),
    drafts: ws.drafts.map((r: SavedRecord) => r.value),
    projects: ws.projects.map((r: SavedRecord) => r.value),
    renders: ws.renders.map((r: SavedRecord) => r.value),
    note: "Export excludes video bytes and authentication credentials. Do not put secrets in user text.",
  }, null, 2);
  const importBackup = async () => {
    let parsed: any;
    try { parsed = JSON.parse(importText); } catch (e) {
      setResult(`Import failed: JSON parse error — ${e instanceof Error ? e.message : String(e)}`);
      return;
    }
    if (!parsed || typeof parsed !== "object") { setResult("Import failed: backup must be a JSON object."); return; }
    const rows: { collection: string; field: string; value: any }[] = [];
    if(importText.length>25*1024*1024){setResult("Backup exceeds 25 MiB.");return;}
    let skipped = 0;
    (Array.isArray(parsed.drafts) ? parsed.drafts : []).forEach((d: any) => {
      if (d && typeof d === "object" && d.title && d.caption) {
        rows.push({ collection: "drafts", field: "draftId", value: { ...d, draftId: String(d.draftId ?? `draft-import-${hashSeed(JSON.stringify(d)).toString(16)}`) } });
      } else skipped++;
    });
    (Array.isArray(parsed.projects) ? parsed.projects : []).forEach((p: any) => {
      const { project } = validateCodeo(p);
      if (project) {
        rows.push({ collection: "projects", field: "projectId", value: { ...p, title: project.title, ratio: project.ratio, scenes: project.scenes,
          projectId: String(p.projectId ?? `codeo-${hashSeed(project.title + JSON.stringify(project.scenes)).toString(16)}`) } });
      } else skipped++;
    });
    for(const [collection,field] of [["episodes","episodeId"],["channels","channelId"],["renders","renderId"]]){
      for(const value of Array.isArray(parsed[collection])?parsed[collection]:[]){try{rows.push({collection,field,value:validateValue(collectionOf(collection),value)})}catch{skipped++}}
    }
    const accepted=rows.filter(row=>{try{row.value=validateValue(collectionOf(row.collection),row.value);return true}catch{skipped++;return false}});
    rows.splice(0,rows.length,...accepted);
    if (rows.length === 0) {
      setResult(`Nothing imported: no valid records found (${skipped} invalid item(s) skipped). Video binary files must be downloaded separately.`);
      return;
    }
    setBusyLocal(true);
    let saved = 0; let error: string | null = null;
    try {
      for (const row of rows) {
        await upsertByField(row.collection, row.field, row.value);
        saved++;
      }
    } catch (e) { error = e instanceof Error ? e.message : String(e); }
    let reloadError: string | null = null;
    try { await ws.refresh(); } catch (e) { reloadError = e instanceof Error ? e.message : String(e); }
    setBusyLocal(false);
    const remaining = rows.length - saved;
    setResult(error
      ? `Import stopped: ${saved} saved, ${remaining} remaining (including the rejected row). ${error}${reloadError ? ` Reload issue: ${reloadError}` : ""} ${skipped} invalid item(s) were skipped before import.`
      : `Import complete ✓ ${saved} saved, 0 remaining. ${skipped} invalid item(s) skipped. Records merged by stable id — re-importing never duplicates.`);
    ws.setNotice(error ? "Backup import partially failed — see Settings result." : `Backup import complete: ${saved} workspace record(s) merged.`);
  };
  return (
    <div className="popin text-white">
      <WsHead title={<>Settings <span className="sh2-logo">&amp; backup</span></>}
        sub="Runtime capability checks computed in this browser. Data is saved in the app database; secrets stay in the n8n vault." />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className={wsCard}>
          <h2 className="text-base font-black">Runtime capabilities</h2>
          <ul className="mt-3 space-y-2">
            {checks.map(([label, ok, detail]) => (
              <li key={label} className="flex items-start gap-2.5 rounded-2xl bg-black/25 px-3 py-2.5 text-[13px]">
                {ok ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[#1db954]" /> : <Ban size={16} className="mt-0.5 shrink-0 text-[#ed4383]" />}
                <span className="min-w-0 [overflow-wrap:anywhere]"><b>{label}:</b> <span className="text-[#a0a0a0]">{detail}</span></span>
              </li>
            ))}
          </ul>
          <button onClick={() => {void ws.refresh().catch(()=>{})}} className={`${wsGhost} mt-3`}><RefreshCw size={13} /> Re-check records storage</button>
        </section>
        <section className={wsCard}>
          <h2 className="text-base font-black">Export workspace backup</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-[#a0a0a0]">
            Contains episodes ({ws.ledger.length}), channels ({ws.configRecords.length}), drafts ({ws.drafts.length}),
            projects ({ws.projects.length}) and render metadata ({ws.renders.length}). No secrets or file bytes.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => { download(`socialhub3-workspace-${ws.today}.json`, workspaceJson(), "application/json"); ws.setNotice("💾 Workspace backup JSON downloaded."); }} className={wsPrimary}>
              <Download size={15} /> Download workspace JSON
            </button>
            <CopyBtn text={workspaceJson()} label="Copy workspace JSON" k="workspace-json" copied={ws.copied} setCopied={ws.setCopied} />
          </div>
          <label className="mt-5 block">
            <span className={wsLabel}>Import backup by pasting JSON (merges validated records by ID)</span>
            <textarea value={importText} onChange={(e) => setImportText(e.target.value)} rows={6}
              placeholder="Paste a workspace backup JSON here…" className={wsInput} />
          </label>
          <button onClick={importBackup} disabled={busyLocal} className={`${wsGhost} mt-2.5`}>
            <Save size={13} /> {busyLocal ? "Importing…" : "Import workspace records"}
          </button>
          {result && <p className="popin mt-3 rounded-2xl border border-[#b499ff]/50 bg-[#b499ff]/10 p-3 text-[13px] [overflow-wrap:anywhere]" role="status">{result}</p>}
          <p className="mt-4 text-[12.5px] leading-relaxed text-[#a0a0a0]">
            Records are private to your signed-in account in the hosted edition, or to this browser profile in the offline edition. Never paste passwords, tokens or private keys into any field.
            Platform credentials belong only in the n8n vault.
          </p>
        </section>
      </div>
    </div>
  );
}

/* ================= App ================= */
export default function App() {
  const today = useMemo(() => todayIST(), []);
  const [tab, setTab] = useState<TabId>("overview");
  const [menuOpen, setMenuOpen] = useState(false);
  const [draftRecords, setDraftRecords] = useState<SavedRecord[]>([]);
  const [projectRecords, setProjectRecords] = useState<SavedRecord[]>([]);
  const [renderRecords, setRenderRecords] = useState<SavedRecord[]>([]);
  const [sessionRenders, setSessionRenders] = useState<any[]>([]);
  const [codeoSeed, setCodeoSeed] = useState<any>(null);
  const [draftThumbSeed, setDraftThumbSeed] = useState<any>(null);
  const [socialView, setSocialView] = useState<SocialView>("feed");
  const [createOpen, setCreateOpen] = useState(false);
  const [createChannel, setCreateChannel] = useState("kids-story");
  const [createPlatform, setCreatePlatform] = useState("Instagram");
  const [studioPreset, setStudioPreset] = useState<StudioPreset | null>(null);
  const [approved, setApproved] = useState<Set<string>>(new Set());
  const [bookmarked, setBookmarked] = useState<Set<string>>(new Set());
  const [date, setDate] = useState(today);
  const [variants, setVariants] = useState<Record<string, number>>({});
  const [selectedId, setSelectedId] = useState("kids-story");
  const [copied, setCopied] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [ledger, setLedger] = useState<SavedRecord[]>([]);
  const [ledgerState, setLedgerState] = useState<"loading" | "ok" | "unavailable">("loading");
  const [configs, setConfigs] = useState<Record<string, ChanConfig>>(() => Object.fromEntries(CHANNEL_PROFILES.map((c) => [c.id, emptyConfig()])));
  const [configRecords, setConfigRecords] = useState<SavedRecord[]>([]);
  const [queued, setQueued] = useState<{ episodeId: string; channel: string; attempt: number; status: string }[]>([]);
  const [nodeIdx, setNodeIdx] = useState(9);
  const [n8nStoryType, setN8nStoryType] = useState("Mystery");
  const [planFilter, setPlanFilter] = useState("all");
  const [planMonth, setPlanMonth] = useState("all");
  const [planPage, setPlanPage] = useState(0);
  const [plan, setPlan] = useState<{ rows: Episode[]; collisionsBlocked: number; duplicates: number } | null>(null);

  const ledgerFps = useMemo(() => new Set(ledger.map((x) => String(x.value?.fingerprint ?? ""))), [ledger]);
  const ledgerTitles = useMemo(() => new Set(ledger.map((x) => String(x.value?.title ?? "").toLowerCase())), [ledger]);

  /* Today's 5 with ledger collision auto-regenerate (salt+1) */
  const { episodes, collisionsBlocked } = useMemo(() => {
    let blocked = 0;
    const eps = CHANNELS.map((ch) => {
      let v = variants[ch.id] ?? 0;
      let ep = generateEpisode(ch, date, v, today);
      let guard = 0;
      while ((ledgerFps.has(ep.fingerprint) || ledgerTitles.has(ep.title.toLowerCase())) &&
             !ledger.some((x) => x.value?.episodeId === ep.episodeId && x.value?.fingerprint === ep.fingerprint) && guard < 20) {
        blocked++; v++; guard++; ep = generateEpisode(ch, date, v, today);
      }
      return ep;
    });
    return { episodes: eps, collisionsBlocked: blocked };
  }, [date, variants, today, ledgerFps, ledgerTitles, ledger]);

  const selCh = CHANNELS.find((c) => c.id === selectedId) ?? CHANNELS[1];
  const selEp = episodes.find((e) => e.channelId === selectedId) ?? episodes[1];
  const selCfg = configs[selCh.id] ?? emptyConfig();
  const connectedCount = CHANNELS.filter((c) => configs[c.id]?.connection === "connected-n8n").length;
  const qaPassCount = episodes.filter((ep) => {
    const ch = CHANNELS.find((c) => c.id === ep.channelId)!;
    return qaGates(ch, ep, configs[ch.id] ?? emptyConfig(), new Set()).every((g) => g.pass);
  }).length;

  /* player */
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const timerRef = useRef<number | null>(null);
  const sceneIdx = Math.max(0, selEp.scenes.findIndex((s) => elapsed < s.end));
  const curScene = elapsed >= selEp.durationSec ? selEp.scenes.length - 1 : sceneIdx;
  const stopTimer = () => { if (timerRef.current) { window.clearInterval(timerRef.current); timerRef.current = null; } };
  const stopAll = (reset = false) => { stopTimer(); setPlaying(false); try { window.speechSynthesis?.cancel(); } catch { /* noop */ } if (reset) setElapsed(0); };
  useEffect(() => { stopAll(true); /* eslint-disable-next-line */ }, [selEp.episodeId, selEp.variant, selEp.title]);
  useEffect(() => () => stopAll(), []);
  const togglePlay = () => {
    if (playing) { stopAll(); return; }
    const startAt = elapsed >= selEp.durationSec - 0.1 ? 0 : elapsed;
    if (startAt === 0) setElapsed(0);
    try {
      const synth = window.speechSynthesis;
      if (synth) {
        synth.cancel();
        const from = Math.max(0, selEp.scenes.findIndex((s) => startAt < s.end));
        const u = new SpeechSynthesisUtterance(selEp.scenes.slice(from).map((s) => s.dialogue).join(" "));
        const voices = synth.getVoices();
        const v = voices.find((x) => x.lang.toLowerCase().startsWith(selCh.lang.slice(0, 2))) || voices.find((x) => /^en/i.test(x.lang));
        if (v) u.voice = v;
        u.lang = v?.lang || selCh.lang; u.rate = selCh.id === "kids-story" ? 0.92 : 1.02;
        synth.speak(u);
      }
    } catch { /* timer still runs */ }
    setPlaying(true); stopTimer();
    const t0 = Date.now() - startAt * 1000;
    timerRef.current = window.setInterval(() => {
      const e = (Date.now() - t0) / 1000;
      if (e >= selEp.durationSec) { setElapsed(selEp.durationSec); stopAll(); setElapsed(selEp.durationSec); }
      else setElapsed(e);
    }, 100);
  };

  /* load ledger + channel configs */
  const refresh = async () => {
    try {
      const [eps, chans, dr, pr, rn] = await Promise.all([
        listRecords("episodes"), listRecords("channels"),
        listRecords("drafts"),
        listRecords("projects"),
        listRecords("renders"),
      ]);
      setLedger(eps); setApproved(new Set(eps.filter(r=>r.value.status==="qa_approved").map(r=>String(r.value.episodeId)))); setBookmarked(new Set(eps.filter(r=>r.value.bookmarked).map(r=>String(r.value.episodeId)))); setLedgerState("ok"); setConfigRecords(chans);
      setDraftRecords(dr); setProjectRecords(pr); setRenderRecords(rn);
      setConfigs((prev) => {
        const next = { ...prev };
        chans.forEach((rec) => {
          const cid = String(rec.value?.channelId ?? "");
          if (next[cid]) next[cid] = {
            youtubeId: String(rec.value?.youtubeId ?? ""), instagramId: String(rec.value?.instagramId ?? ""),
            facebookPageId: String(rec.value?.facebookPageId ?? ""), xHandle: String(rec.value?.xHandle ?? ""),
            telegramHandle: String(rec.value?.telegramHandle ?? ""), connection: String(rec.value?.connection ?? "not-connected"),
          };
        });
        return next;
      });
    } catch (e) { setLedgerState("unavailable"); setNotice("Storage refresh failed: "+(e instanceof Error?e.message:String(e))); throw e; }
  };
  useEffect(() => { void refresh().catch(()=>{}); void loadVideos().then(setSessionRenders).catch(e=>setNotice("Video library unavailable: "+e.message)); /* eslint-disable-next-line */ }, []);

  const platformsFor = (ch: Channel) => {
    const st = "awaiting_api_connection";
    return { youtube: { status: st }, instagram: { status: st }, facebook: { status: st }, x: { status: st }, telegram: { status: st } };
  };
  const saveAll5 = async () => {
    setBusy(true); setNotice("");
    let saved = 0; let error: string | null = null;
    try {
      const existing = await listRecords("episodes");
      for (const ep of episodes) {
        const ch = CHANNELS.find((c) => c.id === ep.channelId)!;
        const value = episodeValue(ep, platformsFor(ch));
        const found = existing.find((x) => x.value?.episodeId === ep.episodeId);
        if (found) await api("records.replace", { collection: "episodes", id: found.id, value });
        else await api("records.create", { collection: "episodes", value, idempotency_key: ep.episodeId });
        saved++;
      }
    } catch (e) { error = e instanceof Error ? e.message : String(e); }
    let reloadError: string | null = null;
    try { await refresh(); } catch (e) { reloadError = e instanceof Error ? e.message : String(e); }
    setBusy(false);
    if (error) { setLedgerState("unavailable"); setNotice(`Save stopped: ${saved}/5 saved, ${5 - saved} remaining. ${error} — storage may be unavailable; episodes stay loaded, retry after resolving storage access. No duplicates created (upsert by episodeId).`); }
    else setNotice(`Saved ✓ ${saved}/5 episodes to ledger (0 remaining)${reloadError ? ` · reload issue: ${reloadError}` : " · read back below"}. Upsert by episodeId — retries never duplicate.`);
  };
  const upsertChannelConfig = async (channelId: string, cfg: ChanConfig) => {
    const existing = await listRecords("channels").catch(() => configRecords);
    const found = existing.find((x) => x.value?.channelId === channelId);
    const value = { ...(found?.value ?? {}), channelId, ...cfg };
    if (found) await api("records.replace", { collection: "channels", id: found.id, value });
    else await api("records.create", { collection: "channels", value, idempotency_key: `channel-${channelId}` });
  };
  const saveConfig = async (ch: { id: string; name: string }) => {
    setBusy(true);
    try {
      await upsertChannelConfig(ch.id, configs[ch.id] ?? emptyConfig());
      await refresh();
      setNotice(`Saved ✓ ${ch.name} IDs/handles (non-secret only). Tokens stay in n8n credentials / env vars.`);
    } catch { setNotice("Could not save channel IDs — storage request failed. Values stay in the form; retry after resolving storage access."); }
    finally { setBusy(false); }
  };
  const saveHandles = async (profile: ChannelProfile, draft: ChanConfig) => {
    setConfigs((prev) => ({ ...prev, [profile.id]: draft }));
    setBusy(true);
    try {
      await upsertChannelConfig(profile.id, draft);
      await refresh();
      const missing = HANDLE_FIELDS.filter(([f]) => !draft[f].trim()).map(([, label]) => label);
      setNotice(`Saved ✓ ${profile.name} handles to channels collection${missing.length ? ` — still awaiting_handle: ${missing.join(", ")}` : " — all 5 handles set"}.`);
    } catch {
      setNotice(`Could not save ${profile.name} handles — storage request failed. Values stay in the form; retry after resolving storage access.`);
    } finally { setBusy(false); }
  };

  /* 365 plan */
  const buildPlan = () => {
    const year = parseDate(date).getFullYear();
    const seenFp = new Set<string>(); const seenTitle = new Set<string>();
    const rows: Episode[] = []; let blocked = 0;
    for (let d = 0; d < 365; d++) {
      const dt = new Date(year, 0, 1 + d); const ds = isoDate(dt);
      for (const ch of CHANNELS) {
        let v = 0; let ep = generateEpisode(ch, ds, v, today); let guard = 0;
        while ((seenFp.has(ep.fingerprint) || seenTitle.has(ep.title.toLowerCase())) && guard < 30) {
          blocked++; v++; guard++; ep = generateEpisode(ch, ds, v, today);
        }
        seenFp.add(ep.fingerprint); seenTitle.add(ep.title.toLowerCase()); rows.push(ep);
      }
    }
    const duplicates = rows.length - new Set(rows.map((r) => r.fingerprint)).size;
    const result = { rows, collisionsBlocked: blocked, duplicates };
    setPlan(result); return result;
  };
  useEffect(() => { if (tab === "plan" && !plan) buildPlan(); /* eslint-disable-next-line */ }, [tab]);
  const planRows = (plan?.rows ?? []).filter((r) =>
    (planFilter === "all" || r.channelId === planFilter) && (planMonth === "all" || r.date.slice(5, 7) === planMonth));
  const PAGE = 25;
  const pageRows = planRows.slice(planPage * PAGE, planPage * PAGE + PAGE);
  const downloadPlan = (fmt: "csv" | "json") => {
    const p = plan ?? buildPlan();
    if (fmt === "json") download(`365-plan-${parseDate(date).getFullYear()}.json`, JSON.stringify(p.rows.map((r) => ({
      episodeId: r.episodeId, channelId: r.channelId, date: r.date, dayOfYear: r.dayOfYear, title: r.title, hook: r.hook,
      thumbnailText: r.thumbnailText, durationSec: r.durationSec, publishTimeIST: r.publishTimeIST, fingerprint: r.fingerprint, status: r.status,
    })), null, 2), "application/json");
    else {
      const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
      const csv = ["episodeId,channelId,date,dayOfYear,title,hook,thumbnailText,durationSec,publishTimeIST,fingerprint,status",
        ...p.rows.map((r) => [r.episodeId, r.channelId, r.date, r.dayOfYear, esc(r.title), esc(r.hook), esc(r.thumbnailText), r.durationSec, r.publishTimeIST, r.fingerprint, r.status].join(","))].join("\n");
      download(`365-plan-${parseDate(date).getFullYear()}.csv`, csv, "text/csv");
    }
    setNotice(`365 plan downloaded (${fmt.toUpperCase()}): 1,825 episodes · ${p.duplicates} duplicates · ${p.collisionsBlocked} collisions blocked & regenerated.`);
  };

  const downloadThumbnail = async () => {
    const canvas = document.createElement("canvas"); canvas.width = 1080; canvas.height = 1920;
    const ctx = canvas.getContext("2d"); if (!ctx) return;
    const img = new Image();
    await new Promise<void>((res) => { img.onload = () => res(); img.onerror = () => res(); img.src = selCh.img; });
    const scale = Math.max(1080 / img.width, 1920 / img.height);
    ctx.drawImage(img, (1080 - img.width * scale) / 2, (1920 - img.height * scale) / 2, img.width * scale, img.height * scale);
    const grad = ctx.createLinearGradient(0, 1050, 0, 1920);
    grad.addColorStop(0, "rgba(0,0,0,0)"); grad.addColorStop(1, "rgba(0,0,0,0.9)");
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 1080, 1920);
    ctx.textAlign = "center"; ctx.font = "900 145px 'Archivo Black','Noto Sans Malayalam',sans-serif";
    selEp.thumbnailText.split(" ").forEach((line, i) => {
      const y = 1520 + i * 155;
      ctx.lineWidth = 22; ctx.strokeStyle = "#000"; ctx.strokeText(line, 540, y);
      ctx.fillStyle = i === 0 ? "#ffd84d" : "#fff"; ctx.fillText(line, 540, y);
    });
    ctx.font = "700 50px 'Space Grotesk',sans-serif"; ctx.fillStyle = selCh.accent;
    ctx.fillText(`${selCh.name.toUpperCase().slice(0, 34)} · ${selCh.time} IST`, 540, 115);
    canvas.toBlob((b) => { if (b) download(`${selEp.episodeId}-thumbnail.png`, b); }, "image/png");
    setNotice(`Thumbnail PNG downloaded for ${selEp.episodeId} (1080×1920).`);
  };

  const queueForN8n = (ep: Episode) => {
    setQueued((q) => q.some((x) => x.episodeId === ep.episodeId) ? q : [...q, { episodeId: ep.episodeId, channel: ep.channelId, attempt: 0, status: configs[ep.channelId]?.connection === "connected-n8n" ? "Local handoff prepared — no workflow sent" : "BLOCKED — connect in n8n first" }]);
    setNotice(configs[ep.channelId]?.connection === "connected-n8n"
      ? `${ep.episodeId} recorded in this local handoff list. Export the package and configure your external workflow; nothing was transmitted.`
      : `BLOCKED: ${ep.episodeId} cannot publish — APIs not marked connected. Queued for n8n once you connect credentials there. Nothing was faked as Published.`);
  };

  /* SocialHub feed data: saved records, seed fallback = six example (2026-12-20) */
  const seedItems = useMemo(() => seedFeedItems(), []);
  const feedItems = useMemo(() => ledger.length > 0
    ? [...ledger].sort((a, b) => String(b.value?.date ?? "").localeCompare(String(a.value?.date ?? "")) ||
        String(a.value?.publishTimeIST ?? "").localeCompare(String(b.value?.publishTimeIST ?? ""))).map(feedFromRecord)
    : seedItems, [ledger, seedItems]);
  const latestFeedDate = feedItems[0]?.date ?? "";
  const latestQueueItems = feedItems.filter((i) => i.date === latestFeedDate);
  const seedStudio = (preset: StudioPreset) => {
    setStudioPreset(preset); setTab("studio");
    setNotice(`🎬 Template Studio preset: ${profileFor(preset.target).name} · ${preset.platform} · ${preset.storyType}. Idea pre-filled — Generate, then Save to Ledger.`);
  };
  const approveFeedItem = async (item: FeedItem) => {
    const nextApproved = !approved.has(item.episodeId);
    setApproved((s) => { const n = new Set(s); if (nextApproved) n.add(item.episodeId); else n.delete(item.episodeId); return n; });
    const nextStatus = nextApproved ? "qa_approved" : "ready_awaiting_api_connection";
    try {
      const existing = await listRecords("episodes");
      const found = existing.find((x) => x.value?.episodeId === item.episodeId);
      const value = { ...(found?.value ?? item.rawValue), episodeId: item.episodeId, status: nextStatus,
        xPost: (found?.value?.xPost as string) ?? item.xPost, telegramPost: (found?.value?.telegramPost as string) ?? item.telegramPost,
        platforms: found?.value?.platforms ?? item.platforms };
      if (found) await api("records.replace", { collection: "episodes", id: found.id, value });
      else await api("records.create", { collection: "episodes", value, idempotency_key: item.episodeId });
      await refresh();
      setNotice(nextApproved
        ? `✓ QA approved & saved: ${item.episodeId} status=qa_approved (all other fields preserved). Still awaiting API connection — not Published.`
        : `QA approval removed & saved: ${item.episodeId} back to ready_awaiting_api_connection.`);
    } catch {
      setNotice(`${nextApproved ? "✓ QA approved" : "QA approval removed"} locally for ${item.episodeId} — storage request failed, so the status was not saved yet. Retry after publishing.`);
    }
  };
  const bookmarkFeedItem = async (item: FeedItem) => {
    const next = !bookmarked.has(item.episodeId);
    setBookmarked((s) => { const n = new Set(s); if (next) n.add(item.episodeId); else n.delete(item.episodeId); return n; });
    const found = ledger.find((x) => x.value?.episodeId === item.episodeId);
    if (found) {
      try {
        await api("records.replace", { collection: "episodes", id: found.id, value: { ...found.value, bookmarked: next } });
        await refresh();
        setNotice(next ? `🔖 Bookmarked & saved: ${item.episodeId}` : `Bookmark removed & saved: ${item.episodeId}`);
        return;
      } catch { /* fall through to local notice */ }
    }
    setNotice(next ? `🔖 Bookmarked: “${item.title}”` : `Bookmark removed: “${item.title}”`);
  };
  const queueFeedItem = (item: FeedItem) => {
    const connected = configs[item.channelId]?.connection === "connected-n8n";
    setQueued((q) => q.some((x) => x.episodeId === item.episodeId) ? q
      : [...q, { episodeId: item.episodeId, channel: item.channelId, attempt: 0, status: connected ? "Local handoff prepared — no workflow sent" : "BLOCKED — awaiting_api_connection" }]);
    setNotice(connected
      ? `${item.episodeId} recorded in the local handoff list; no external workflow was invoked.`
      : `Queue status: ${item.episodeId} is awaiting_api_connection on all 5 platforms. Queued for n8n once credentials connect there — nothing was faked as Published.`);
  };

  const payloads = {
    youtube: {
      oauth2Scope: "https://www.googleapis.com/auth/youtube.upload",
      request: "POST https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status  → then PUT file bytes to returned Location → POST thumbnails.set",
      headers: { Authorization: "Bearer $YT_ACCESS_TOKEN", "Content-Type": "application/json" },
      body: {
        snippet: { title: selEp.title, description: selEp.seo.description, tags: selEp.seo.tags.split(", "), categoryId: selCh.categoryId, defaultLanguage: selCh.lang },
        status: { privacyStatus: "public", madeForKids: selCh.madeForKids, selfDeclaredMadeForKids: selCh.madeForKids },
      },
      idempotency: `episodeId ${selEp.episodeId} in ledger — if youtubeVideoId already stored, skip upload`,
    },
    instagram: {
      step1: `POST https://graph.facebook.com/v21.0/${selCfg.instagramId || "{ig-user-id}"}/media`,
      step1Body: { media_type: "REELS", video_url: `https://{public-storage}/${selEp.episodeId}.mp4`, caption: selEp.seo.caption, cover_url: `https://{public-storage}/${selEp.episodeId}-thumb.png`, access_token: "$IG_ACCESS_TOKEN" },
      step2: "GET https://graph.facebook.com/v21.0/{container-id}?fields=status_code  (poll until FINISHED)",
      step3: `POST https://graph.facebook.com/v21.0/${selCfg.instagramId || "{ig-user-id}"}/media_publish`,
      step3Body: { creation_id: "{container-id}", access_token: "$IG_ACCESS_TOKEN" },
    },
    facebook: {
      phase1: `POST https://graph.facebook.com/v21.0/${selCfg.facebookPageId || "{page-id}"}/video_reels  { upload_phase: "start", access_token: "$META_PAGE_TOKEN" } → { video_id, upload_url }`,
      phase2: "POST {upload_url} (rupload.facebook.com)  headers { Authorization: 'OAuth $META_PAGE_TOKEN', offset: 0, file_size } + MP4 bytes",
      phase3: `POST https://graph.facebook.com/v21.0/${selCfg.facebookPageId || "{page-id}"}/video_reels`,
      phase3Body: { upload_phase: "finish", video_id: "{video_id}", video_state: "PUBLISHED", description: selEp.seo.caption, access_token: "$META_PAGE_TOKEN" },
      spec: "Pages only · 9:16 · 3–90s",
    },
    x: {
      note: "X API access required on the channel's X account. Handle is non-secret; keys/tokens only in n8n vault.",
      handle: selCfg.xHandle || "{@x-handle} — awaiting_handle",
      mediaUpload: "POST https://upload.twitter.com/1.1/media/upload.json (INIT → APPEND chunks → FINALIZE) with the MP4",
      request: "POST https://api.x.com/2/tweets",
      headers: { Authorization: "Bearer $X_ACCESS_TOKEN", "Content-Type": "application/json" },
      body: { text: selEp.seo.xPost, media: { media_ids: ["{media_id}"] } },
      charCount: `${selEp.seo.xPost.length}/280`,
      idempotency: `episodeId+platform = ${selEp.episodeId}+x`,
    },
    telegram: {
      note: "Bot must be an admin of the Telegram channel. Bot token only in the n8n vault — never in this app.",
      channel: selCfg.telegramHandle || "{@channelusername} — awaiting_handle",
      request: "POST https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/sendVideo",
      body: { chat_id: selCfg.telegramHandle || "@channelusername", video: `https://{public-storage}/${selEp.episodeId}.mp4`, caption: selEp.seo.telegramPost },
      idempotency: `episodeId+platform = ${selEp.episodeId}+telegram`,
    },
  };

  const go = (nextTab: TabId, view?: SocialView) => {
    setTab(nextTab); if (view) setSocialView(view); setMenuOpen(false);
    window.setTimeout(() => window.scrollTo({ top: 0 }), 30);
  };
  const ws: any = {
    ledger, ledgerState, feedItems, latestQueueItems, latestFeedDate, configs, configRecords,
    drafts: draftRecords, projects: projectRecords, renders: renderRecords,
    sessionRenders, setSessionRenders, codeoSeed, setCodeoSeed, draftThumbSeed, setDraftThumbSeed,
    copied, setCopied, setNotice, refresh, go, seedStudio, today, date, busy,
    openCreate: () => setCreateOpen(true),
    openChannels: () => go("social", "channels"),
  };
  const NAV_SECTIONS: { section: string; items: { label: string; tab: TabId; view?: SocialView; icon: any; badge?: string }[] }[] = [
    { section: "WORKSPACE", items: [
      { label: "Overview", tab: "overview", icon: LayoutDashboard },
      { label: "Operations Studio", tab: "operations", icon: Workflow },
      { label: "SocialHub Feed", tab: "social", view: "feed", icon: LayoutGrid },
      { label: "Social drafts", tab: "drafts", icon: PenLine, badge: draftRecords.length ? String(draftRecords.length) : undefined },
      { label: "Content pipeline", tab: "pipeline", icon: Layers },
      { label: "Platforms 12", tab: "platforms12", icon: Globe, badge: "12" },
    ] },
    { section: "CONTENT FACTORY", items: [
      { label: "Factory Channels", tab: "today", icon: Clapperboard },
      { label: "Story Template Studio", tab: "studio", icon: Sparkles },
      { label: "AI & Video Factory", tab: "aifactory", icon: Film },
      { label: "Video Automation", tab: "automation", icon: Workflow },
      { label: "CODEO Studio", tab: "codeo", icon: Code, badge: projectRecords.length ? String(projectRecords.length) : undefined },
      { label: "Media library", tab: "media", icon: ImageIcon, badge: "12" },
      { label: "Render exports", tab: "exports", icon: FolderOpen, badge: renderRecords.length ? String(renderRecords.length) : undefined },
    ] },
    { section: "SYSTEM", items: [
      { label: "Ledger 365", tab: "plan", icon: CalendarDays },
      { label: "API + n8n blueprint", tab: "api", icon: PlugZap },
      { label: "Settings & backup", tab: "settings", icon: Settings },
    ] },
  ];
  const doy = dayOfYear(date);
  const health = `${connectedCount}/5 external setups declared (not verified)`;

  return (
    <div data-safe-area-inset-root className="min-h-screen overflow-x-clip bg-[#0a0a0d]" style={{ boxSizing: "border-box", paddingTop: "var(--safe-area-inset-top)" }}>
      <div className="flex min-h-[calc(100dvh-var(--safe-area-inset-top))] w-full items-stretch">
        {/* ===== SocialHub Ultimate 5.0 sidebar ===== */}
        <aside className="sticky top-[var(--safe-area-inset-top)] hidden h-[calc(100dvh-var(--safe-area-inset-top))] w-64 shrink-0 flex-col overflow-y-auto border-r border-[#26262f] bg-[#0a0a0d] p-4 lg:flex" aria-label="Workspace">
          <p className="sh2-logo text-[26px] font-black leading-none tracking-tight">SocialHub Ultimate 5.0</p>
          <p className="mt-1.5 text-[12px] leading-snug text-[#a0a0a0]">Monopoly First Shorts Factory · 5 daily channels + All-Stories + Channel 00 test</p>
          <button onClick={() => setCreateOpen(true)} className="sh2-grad mt-4 inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-black text-white transition hover:brightness-110 active:scale-95">
            <Plus size={16} /> Create episode
          </button>
          <nav className="mt-2 flex-1">
            {NAV_SECTIONS.map((group) => (
              <div key={group.section} className="mt-5">
                <p className="px-2 text-[10px] font-black tracking-[0.18em] text-[#666]">{group.section}</p>
                <div className="mt-1.5 space-y-0.5">
                  {group.items.map((item) => {
                    const active = tab === item.tab && (item.tab !== "social" || socialView === "feed");
                    return (
                      <button key={item.label} onClick={() => go(item.tab, item.view)}
                        className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13.5px] font-bold transition active:scale-[.98] ${active ? "sh2-grad text-white" : "text-[#c9c9d4] hover:bg-[#15151a] hover:text-white"}`}>
                        <item.icon size={16} className="shrink-0" />
                        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{item.label}</span>
                        {item.badge && <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-black ${active ? "bg-black/30 text-white" : "bg-[#1c1c22] text-[#b499ff]"}`}>{item.badge}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
          <p className="mt-5 rounded-2xl border border-[#26262f] bg-[#15151a] p-3 text-[11.5px] leading-relaxed text-[#a0a0a0]">
            Honest queue: nothing is Published until real APIs connect in n8n, or you mark it manually posted. Secrets stay in the n8n vault.
          </p>
        </aside>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 border-b border-[#26262f] p-3 text-xs text-[#c9c9d4]"><strong>CodesbyFebin · {OFFLINE?"Offline / IndexedDB":"Private hosted workspace / SQLite"}</strong>{!OFFLINE&&<><a href="/" className={wsGhost}>SocialHub accounts &amp; publishing</a><a href="/factory/" className={wsGhost}>Real AI &amp; FFmpeg Factory</a><a href="/factory/#codeo" className={wsGhost}>Server CODEO</a></>}<span>Template stories and extractive analysis; no automatic posting from this view.</span></div>
          {/* Mobile top bar + collapsible menu */}
          <div className="sticky top-[var(--safe-area-inset-top)] z-30 border-b border-[#26262f] bg-[#0a0a0d]/95 px-3 py-2.5 backdrop-blur lg:hidden" data-safe-area-sticky-top>
            <div className="flex items-center gap-2">
              <span className="sh2-logo text-xl font-black leading-none">SocialHub Ultimate 5.0</span>
              <span className="hidden min-[420px]:inline rounded-full bg-[#15151a] px-2 py-0.5 text-[10px] font-bold text-[#b499ff]">Shorts Factory</span>
              <button onClick={() => setMenuOpen((o) => !o)} aria-expanded={menuOpen} aria-label="Toggle workspace menu"
                className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-[#2a2a33] bg-[#15151a] px-3.5 py-2 text-[12.5px] font-black text-white active:scale-95">
                {menuOpen ? <X size={15} /> : <Menu size={15} />} {menuOpen ? "Close" : "Menu"}
              </button>
            </div>
            {menuOpen && (
              <nav className="popin mt-2.5 max-h-[65dvh] overflow-y-auto pb-1" aria-label="Workspace menu">
                {NAV_SECTIONS.map((group) => (
                  <div key={group.section} className="mt-3">
                    <p className="px-1 text-[10px] font-black tracking-[0.18em] text-[#666]">{group.section}</p>
                    <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                      {group.items.map((item) => {
                        const active = tab === item.tab && (item.tab !== "social" || socialView === "feed");
                        return (
                          <button key={item.label} onClick={() => go(item.tab, item.view)}
                            className={`flex min-w-0 items-center gap-2 rounded-xl px-3 py-2.5 text-left text-[12.5px] font-bold transition active:scale-[.98] ${active ? "sh2-grad text-white" : "border border-[#26262f] bg-[#15151a] text-[#c9c9d4]"}`}>
                            <item.icon size={15} className="shrink-0" />
                            <span className="min-w-0 flex-1 leading-tight [overflow-wrap:anywhere]">{item.label}</span>
                            {item.badge && <span className="shrink-0 rounded-full bg-black/30 px-1.5 py-0.5 text-[10px] font-black text-[#b499ff]">{item.badge}</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </nav>
            )}
          </div>
      <div className="mx-auto w-full max-w-6xl px-3 pb-28 sm:px-5 lg:pb-16">
        {/* ===== A) Control center header (factory tabs) ===== */}
        {["today", "studio", "plan", "api", "qa"].includes(tab) && (
        <header className="pt-4">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold tracking-widest text-[var(--muted)]">
            <span className="rounded-full bg-[var(--gold)] px-2.5 py-1 text-black">5-CHANNEL CONTROL CENTER</span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] px-2.5 py-1 text-[var(--green)]">
              <span className="blink h-2 w-2 rounded-full bg-[var(--green)]" /> AUTO DAILY: ON
            </span>
            <span className="rounded-full border border-[var(--line)] px-2.5 py-1">5 videos/day · 25 renditions/day + Sunday long-form</span>
            <span className="rounded-full border border-[var(--line)] px-2.5 py-1">1,825 videos · 9,125 renditions / 365 days</span>
          </div>
          <h1 className="font-display mt-3 text-[clamp(1.6rem,5.5vw,3rem)] leading-[1.05] text-[var(--cream)]">
            ഇന്നത്തെ 5 വീഡിയോ <span className="text-[var(--gold2)]">· Day {Math.min(doy, 365)}/365</span>
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <label className="inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-black/25 px-3 py-2 font-bold">
              <CalendarDays size={15} className="text-[var(--gold2)]" />
              <input type="date" value={date} aria-label="Episode date"
                onChange={(e) => { if (e.target.value) { setDate(e.target.value); setVariants({}); setPlan(null); } }}
                className="bg-transparent font-bold outline-none" />
            </label>
            <span className="rounded-full bg-[var(--green)] px-3 py-2 font-black text-black">Today 5/5 ready</span>
            <span className="rounded-full border border-[var(--line)] px-3 py-2 font-bold">{latestQueueItems.length * 5} renditions in latest queue ({latestQueueItems.length} packages × 5 platforms{latestFeedDate ? ` · ${latestFeedDate}` : ""})</span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] px-3 py-2 font-bold">
              <Gauge size={14} className="text-[var(--gold2)]" /> Health: QA {qaPassCount}/5 pass · {health}
            </span>
            {collisionsBlocked > 0 && <span className="rounded-full bg-[var(--red)] px-3 py-2 font-black text-white">{collisionsBlocked} collision(s) blocked &amp; regenerated</span>}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => { setVariants((v) => Object.fromEntries(CHANNELS.map((c) => [c.id, (v[c.id] ?? 0) + 1]))); setNotice("Generated 5 fresh stories — same locked characters, new kadha each. Fingerprints re-checked against the ledger."); }}
              className="inline-flex items-center gap-2 rounded-full bg-[var(--gold)] px-4 py-2.5 text-sm font-black text-black transition hover:bg-[var(--gold2)] active:scale-95">
              <Sparkles size={16} /> Generate All 5
            </button>
            <button onClick={saveAll5} disabled={busy}
              className="inline-flex items-center gap-2 rounded-full bg-[var(--green)] px-4 py-2.5 text-sm font-black text-black transition hover:brightness-110 active:scale-95 disabled:opacity-50">
              <Save size={16} /> {busy ? "Saving…" : "Save All 5 to Ledger"}
            </button>
            <button onClick={() => setTab("studio")}
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-violet-500 to-emerald-500 px-4 py-2.5 text-sm font-black text-white transition hover:brightness-110 active:scale-95">
              <Sparkles size={16} /> Template Studio Pro · All Stories
            </button>
            <button onClick={() => downloadPlan("csv")}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--gold)] px-4 py-2.5 text-sm font-black text-[var(--gold2)] transition hover:bg-[var(--gold)] hover:text-black active:scale-95">
              <Download size={16} /> Download 365 Plan
            </button>
            <button onClick={() => { download("5-channel-n8n-blueprint.json", JSON.stringify(buildWorkflow(), null, 2), "application/json"); setNotice("Inactive n8n blueprint downloaded — configure and independently verify all nodes before any use."); }}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--line)] px-4 py-2.5 text-sm font-black text-[var(--ink)] transition hover:border-[var(--gold)] active:scale-95">
              <Workflow size={16} /> Download n8n planning blueprint
            </button>
            <button onClick={() => setTab("qa")}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--line)] px-4 py-2.5 text-sm font-black text-[var(--ink)] transition hover:border-[var(--gold)] active:scale-95">
              <ShieldCheck size={16} /> QA Gates &amp; Retry
            </button>
            <button onClick={() => { setTab("social"); setSocialView("feed"); }}
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#667eea] to-[#f093fb] px-4 py-2.5 text-sm font-black text-white transition hover:brightness-110 active:scale-95">
              <LayoutGrid size={16} /> SocialHub Feed
            </button>
          </div>


          {/* staggered timeline */}
          <div className="mt-4 flex flex-wrap items-center gap-y-2 rounded-3xl border border-[var(--line)] bg-black/20 px-3 py-2.5" aria-label="Publish timeline IST">
            {CHANNELS.map((c, i) => (
              <React.Fragment key={c.id}>
                <button onClick={() => { setSelectedId(c.id); setTab("today"); }} className="flex items-center gap-2 rounded-full px-2 py-1 text-left transition hover:bg-white/5 active:scale-95">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c.accent }} />
                  <span className="text-[13px] font-black">{c.time}</span>
                  <span className="hidden text-xs text-[var(--muted)] sm:inline">{c.name.split(" /")[0]}</span>
                </button>
                {i < CHANNELS.length - 1 && <span className="mx-1 hidden h-px w-6 bg-[var(--line)] sm:block" aria-hidden />}
              </React.Fragment>
            ))}
            <span className="ml-auto text-[11px] font-bold tracking-widest text-[var(--muted)]">IST · STAGGERED</span>
          </div>
        </header>
        )}

        {["today", "studio", "plan", "api", "qa"].includes(tab) && (
        <nav className="no-scrollbar mt-4 flex gap-1.5 overflow-x-auto py-1" aria-label="Factory sections">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-bold transition active:scale-95 ${tab === t.id ? "bg-[var(--gold)] text-black" : "border border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)]"}`}>
              <t.icon size={14} /> {t.label}
            </button>
          ))}
          <button onClick={() => setTab("qa")}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-bold transition active:scale-95 ${tab === "qa" ? "bg-[var(--gold)] text-black" : "border border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)]"}`}>
            <ShieldCheck size={14} /> QA Gates
          </button>
        </nav>
        )}
        {notice && <p className="popin mt-3 rounded-2xl border border-[var(--line)] bg-black/40 px-4 py-2.5 text-sm text-[var(--gold2)] [overflow-wrap:anywhere]" role="status">{notice}</p>}

        {/* ===== SOCIALHUB (default landing) ===== */}
        {tab === "overview" && <Overview ws={ws} />}
        {tab === "operations" && <Operations go={go} />}
        {tab === "drafts" && <SocialDrafts ws={ws} />}
        {tab === "pipeline" && <ContentPipeline ws={ws} />}
        {tab === "platforms12" && <Platforms12 ws={ws} />}
        {tab === "aifactory" && <AiVideoFactory ws={ws} />}
        {tab === "automation" && <Automation go={go} />}
        {tab === "codeo" && <CodeoStudio ws={ws} />}
        {tab === "media" && <MediaLibrary ws={ws} />}
        {tab === "exports" && <RenderExports ws={ws} />}
        {tab === "settings" && <SettingsBackup ws={ws} />}
        {tab === "social" && (
          <SocialHub items={feedItems} queueItems={latestQueueItems} ledger={ledger} configs={configs}
            view={socialView} setView={setSocialView} copied={copied} setCopied={setCopied} setNotice={setNotice}
            approved={approved} bookmarked={bookmarked} queuedIds={new Set(queued.map((q) => q.episodeId))}
            onApprove={approveFeedItem} onBookmark={bookmarkFeedItem} onQueue={queueFeedItem}
            onOpenFactory={(channelId) => { setSelectedId(channelId); setTab("today"); }}
            onCreate={() => setCreateOpen(true)} onSeedStudio={seedStudio}
            saveHandles={saveHandles} busy={busy} />
        )}

        {/* ===== B + C) Cards + Studio ===== */}
        {tab === "today" && (
          <div className="popin mt-3">
            <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-5">
              {CHANNELS.map((ch) => {
                const ep = episodes.find((e) => e.channelId === ch.id)!;
                const cfg = configs[ch.id] ?? emptyConfig();
                const connected = cfg.connection === "connected-n8n";
                const saved = ledger.some((x) => x.value?.episodeId === ep.episodeId);
                const active = ch.id === selectedId;
                return (
                  <button key={ch.id} onClick={() => setSelectedId(ch.id)}
                    className={`min-w-0 overflow-hidden rounded-3xl border-2 text-left transition active:scale-[.98] ${active ? "bg-[var(--surface2)]" : "border-[var(--line)] bg-[var(--surface)] hover:border-white/40"}`}
                    style={active ? { borderColor: ch.accent } : undefined}>
                    <span className="relative block aspect-[16/10] w-full overflow-hidden bg-black">
                      <img src={ch.img} alt={`${ch.name} locked character`} className="h-full w-full object-cover" />
                      <span className="absolute left-2 top-2 rounded-md px-2 py-0.5 text-[11px] font-black text-black" style={{ background: ch.accent }}>{ch.time} IST</span>
                      <span className="absolute bottom-2 right-2 rounded-md bg-black/70 px-2 py-0.5 text-[11px] font-black text-white">{ep.durationSec}s</span>
                    </span>
                    <span className="block p-3">
                      <span className="flex items-center justify-between gap-1">
                        <span className="min-w-0 text-[13px] font-black leading-tight [overflow-wrap:anywhere]">{ch.name}</span>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-black/40 px-1.5 py-0.5 text-[10px] font-black text-[var(--gold2)]"><Lock size={9} />{ch.seed}</span>
                      </span>
                      <span className="mt-1.5 block text-[13px] font-bold leading-snug [overflow-wrap:anywhere]">{ep.title}</span>
                      <span className="font-mal mt-0.5 block text-xs text-[var(--muted)] [overflow-wrap:anywhere]">{ep.hook}</span>
                      <span className="mt-2 flex flex-wrap gap-1" aria-label="Pipeline status">
                        {["Script", "Voice", "Render", "Captions", "Thumb", "SEO"].map((s) => (
                          <span key={s} className="inline-flex items-center gap-1 rounded-full bg-black/35 px-1.5 py-0.5 text-[10px] font-bold text-[var(--muted)]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[var(--green)]" />{s}
                          </span>
                        ))}
                      </span>
                      <span className="mt-1.5 flex flex-wrap items-center gap-1" aria-label="Platform status">
                        {[["YT", Youtube], ["IG", Instagram], ["FB", Facebook], ["X", AtSign], ["TG", Send]].map(([label, Icon]: any) => (
                          <span key={label} className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-black ${connected ? "bg-[var(--green)] text-black" : "bg-black/40 text-[var(--muted)]"}`}>
                            <Icon size={10} />{label} {connected ? "queued" : "blocked"}
                          </span>
                        ))}
                        {saved && <span className="rounded-full bg-[var(--gold)] px-1.5 py-0.5 text-[10px] font-black text-black">In ledger ✓</span>}
                      </span>
                      <span className="mt-1.5 block font-mono text-[10px] text-[var(--muted)] [overflow-wrap:anywhere]">fp {ep.fingerprint} · {ep.episodeId}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Monopoly test strip */}
            <div className="mt-3 flex flex-wrap items-center gap-3 rounded-3xl border border-dashed border-[var(--line)] bg-black/20 px-3.5 py-2.5">
              <img src={MONO.img} alt="Mono Chettan — Monopoly First test channel" className="h-11 w-11 shrink-0 rounded-xl object-cover" />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-black">Channel 00 · TEST — {MONO.name} <span className="ml-1 rounded-full bg-black/50 px-2 py-0.5 text-[10px] font-black text-[var(--muted)]">PAUSED · not in daily 5</span></p>
                <p className="text-xs text-[var(--muted)]">Seed {MONO.seed} · kept for testing the pipeline before a channel goes live.</p>
              </div>
              <button onClick={() => setNotice("Channel 00 (Monopoly / Mono Chettan) is paused as a test channel — it does not count toward the daily 5 and nothing is queued for it.")}
                className="rounded-full border border-[var(--line)] px-3.5 py-2 text-xs font-bold text-[var(--muted)] transition hover:text-[var(--ink)] active:scale-95">Test status</button>
            </div>

            {/* Studio */}
            <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,400px)_1fr]">
              <div className="mx-auto w-full max-w-[380px]">
                <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[2rem] border-4 border-black bg-black shadow-[0_30px_60px_rgba(0,0,0,.6)]" style={{ outline: `2px solid ${selCh.accent}` }}>
                  <img key={`${selEp.episodeId}-${curScene}`} src={selCh.img} alt={`${selCh.name} — ${SCENE_LABELS[curScene]} scene`} className="kenburns absolute inset-0 h-full w-full object-cover" />
                  <div className="absolute inset-x-0 top-0 bg-gradient-to-b from-black/75 to-transparent p-4 pb-10">
                    <div className="flex items-center justify-between text-[11px] font-black tracking-widest">
                      <span className="rounded-md px-2 py-1 text-black" style={{ background: selCh.accent }}>{SCENE_LABELS[curScene]}</span>
                      <span className="rounded-md bg-black/60 px-2 py-1 text-white">{elapsed.toFixed(0)}s / {selEp.durationSec}s</span>
                    </div>
                    {elapsed < 3 && <p className="font-display caption-outline popin mt-3 text-center text-[clamp(1.25rem,6vw,1.8rem)] leading-tight text-[var(--gold2)] [overflow-wrap:anywhere]">{selEp.hook}</p>}
                  </div>
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-4 pt-14">
                    <p key={curScene} className="font-display caption-outline popin text-center text-[clamp(1.15rem,5.5vw,1.65rem)] leading-tight text-white [overflow-wrap:anywhere]">{selEp.scenes[curScene].caption}</p>
                    <p className="mt-2 text-center text-[13px] font-semibold text-[var(--cream)]/90 [overflow-wrap:anywhere]">{selEp.scenes[curScene].dialogue}</p>
                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/25">
                      <div className="h-full rounded-full transition-[width] duration-100" style={{ width: `${(elapsed / selEp.durationSec) * 100}%`, background: selCh.accent }} />
                    </div>
                    <div className="mt-2.5 flex items-center justify-center gap-1.5">
                      {selEp.scenes.map((s, i) => (
                        <button key={s.label} onClick={() => { stopAll(); setElapsed(s.start); }} aria-label={`Go to ${s.label} scene`}
                          className={`h-2.5 rounded-full transition-all ${i === curScene ? "w-7" : "w-2.5 bg-white/40 hover:bg-white/80"}`}
                          style={i === curScene ? { background: selCh.accent } : undefined} />
                      ))}
                    </div>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                  <button onClick={togglePlay} className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-black text-black shadow-lg transition hover:brightness-110 active:scale-95" style={{ background: selCh.accent }}>
                    {playing ? <Pause size={18} /> : <Play size={18} />} {playing ? "Pause" : elapsed > 0 && elapsed < selEp.durationSec ? "Resume with Voice" : "Play with Voice"}
                  </button>
                  <button onClick={() => stopAll(true)} className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] px-4 py-3 text-sm font-bold text-[var(--muted)] transition hover:text-[var(--ink)] active:scale-95">
                    <RotateCcw size={15} /> Restart
                  </button>
                </div>
                <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-xs text-[var(--muted)]">
                  <Volume2 size={13} /> Browser voice preview ({selCh.lang}) · {selCh.voice}
                </p>
                <button onClick={() => { setVariants((v) => ({ ...v, [selCh.id]: (v[selCh.id] ?? 0) + 1 })); setNotice(`New story for ${selCh.name} only — other 4 channels untouched.`); }}
                  className="mx-auto mt-3 flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-black transition active:scale-95"
                  style={{ borderColor: selCh.accent, color: selCh.accent }}>
                  <Sparkles size={15} /> Generate New Story — {selCh.name.split(" /")[0]} only
                </button>
              </div>

              <div className="min-w-0 space-y-5">
                <section className={card}>
                  <SectionTitle right={<span className="rounded-full px-2.5 py-1 text-xs font-black text-black" style={{ background: selCh.accent }}>{selCh.time} IST · {selEp.durationSec}s</span>}>
                    <span className="font-mal">{selCh.mal}</span> · {selCh.name}
                  </SectionTitle>
                  <p className="text-lg font-black leading-snug [overflow-wrap:anywhere]">{selEp.title}</p>
                  <p className="font-mal mt-1 text-[var(--gold2)] [overflow-wrap:anywhere]">{selEp.hook}</p>
                  <dl className="mt-3 grid grid-cols-2 gap-2.5 text-sm sm:grid-cols-4">
                    {[["Episode ID", selEp.episodeId], ["Fingerprint", selEp.fingerprint], ["Character lock", selCh.seed], ["Combinations", comboCount(selCh).toLocaleString("en-IN")]].map(([k, v]) => (
                      <div key={k} className="min-w-0 rounded-2xl bg-black/25 p-2.5">
                        <dt className="text-[10px] font-bold uppercase tracking-widest text-[var(--muted)]">{k}</dt>
                        <dd className="mt-0.5 font-mono text-[12px] font-bold [overflow-wrap:anywhere]">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="mt-2.5 text-xs text-[var(--muted)]">Seed = channelId + date + episodeNo (Day {selEp.dayOfYear}) · {comboCount(selCh).toLocaleString("en-IN")} story combinations ≫ 365 needed · core: <span className="[overflow-wrap:anywhere]">{selEp.core}</span></p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button onClick={() => queueForN8n(selEp)}
                      className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-black transition active:scale-95 ${selCfg.connection === "connected-n8n" ? "bg-[var(--green)] text-black" : "bg-[var(--red)] text-white"}`}>
                      {selCfg.connection === "connected-n8n" ? <Send size={15} /> : <Ban size={15} />}
                      {selCfg.connection === "connected-n8n" ? "Prepare local n8n handoff (5 platforms)" : "BLOCKED: Connect in n8n — Queue anyway"}
                    </button>
                    <button onClick={() => setTab("api")} className="inline-flex items-center gap-2 rounded-full border border-[var(--line)] px-4 py-2.5 text-sm font-bold text-[var(--muted)] transition hover:text-[var(--ink)] active:scale-95">
                      <PlugZap size={15} /> API + n8n blueprint
                    </button>
                  </div>
                </section>

                <section className={card}>
                  <SectionTitle right={<CopyBtn text={selEp.scenes.map((s) => `[${s.time} ${s.label}] ${s.dialogue}`).join("\n")} label="Copy Script" k="script" copied={copied} setCopied={setCopied} />}>
                    <span className="inline-flex items-center gap-2"><FileText size={16} /> Script — {selEp.durationSec}s, 5 scenes</span>
                  </SectionTitle>
                  <ol className="space-y-2.5">
                    {selEp.scenes.map((s, i) => (
                      <li key={s.label} className="rounded-2xl border border-[var(--line)] bg-black/20 p-3.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-lg px-2 py-0.5 text-[11px] font-black text-black" style={{ background: selCh.accent }}>{s.time}</span>
                          <span className="font-display text-[13px]">{s.label}</span>
                          <button onClick={() => { stopAll(); setElapsed(s.start); }} className="ml-auto text-xs font-bold text-[var(--gold2)] hover:underline">Preview</button>
                        </div>
                        <p className="mt-1.5 text-sm font-semibold leading-relaxed [overflow-wrap:anywhere]">“{s.dialogue}”</p>
                        <p className="mt-1 text-[13px] text-[var(--muted)]">Caption: <span className="font-display text-[12px] text-[var(--gold2)] [overflow-wrap:anywhere]">{s.caption}</span></p>
                        <details className="mt-2">
                          <summary className="cursor-pointer text-xs font-bold text-[var(--muted)]">Visual prompt (lock {selCh.seed}) · 🎥 {s.camera} · 🔊 {s.sfx}</summary>
                          <p className="mt-1.5 rounded-xl bg-black/30 p-2.5 text-[12.5px] leading-relaxed text-[var(--cream)]/85 [overflow-wrap:anywhere]">{s.visual}</p>
                          <div className="mt-1.5"><CopyBtn text={s.visual} label="Copy prompt" k={`vis-${i}`} copied={copied} setCopied={setCopied} /></div>
                        </details>
                      </li>
                    ))}
                  </ol>
                </section>

                <div className="grid gap-5 xl:grid-cols-2">
                  <section className={card}>
                    <SectionTitle right={<span className="text-xs font-black text-[var(--gold2)]">Score {selEp.seo.score}/100</span>}>
                      <span className="inline-flex items-center gap-2"><TrendingUp size={16} /> SEO Pack</span>
                    </SectionTitle>
                    <div className="space-y-2">
                      {selEp.titles.map((t, i) => (
                        <div key={i} className="flex items-center gap-2 rounded-2xl bg-black/25 px-3 py-2">
                          <span className="min-w-0 flex-1 text-sm font-bold [overflow-wrap:anywhere]">{t} <span className="text-xs font-medium text-[var(--muted)]">({t.length})</span></span>
                          <CopyBtn text={t} k={`t-${i}`} copied={copied} setCopied={setCopied} />
                        </div>
                      ))}
                      {[["Caption", selEp.seo.caption], ["Description", selEp.seo.description], ["Hashtags (15)", selEp.seo.hashtags.join(" ")],
                        ["Tags", selEp.seo.tags], ["Keywords", [selEp.seo.primaryKeyword, ...selEp.seo.secondaryKeywords].join(" · ")],
                        ["Pinned comment", selEp.seo.pinnedComment],
                        [`X post (${selEp.seo.xPost.length}/280)`, selEp.seo.xPost], ["Telegram post", selEp.seo.telegramPost]].map(([label, value]) => (
                        <div key={label} className="rounded-2xl bg-black/25 p-3">
                          <div className="mb-1 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--muted)]">{label}</span>
                            <CopyBtn text={value} k={label} copied={copied} setCopied={setCopied} />
                          </div>
                          <p className="whitespace-pre-wrap text-[13px] leading-relaxed [overflow-wrap:anywhere]">{value}</p>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className={card}>
                    <SectionTitle right={<span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--muted)]"><ImageIcon size={13} /> 1080×1920</span>}>
                      Thumbnail
                    </SectionTitle>
                    <div className="relative mx-auto aspect-[9/16] w-full max-w-[260px] overflow-hidden rounded-[1.4rem] border-4 border-black bg-black">
                      <img src={selCh.img} alt={`${selCh.name} thumbnail`} className="absolute inset-0 h-full w-full object-cover" />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-3 pt-14">
                        <p className="font-display thumb-outline text-center text-[clamp(1.5rem,7vw,2.2rem)] leading-[1.05] [overflow-wrap:anywhere]">
                          {selEp.thumbnailText.split(" ").map((w, i) => <span key={i} className="block" style={{ color: i === 0 ? "#ffd84d" : "#fff" }}>{w}</span>)}
                        </p>
                      </div>
                      <span className="absolute left-2.5 top-2.5 rounded-md bg-black/60 px-2 py-1 text-[10px] font-black tracking-widest" style={{ color: selCh.accent }}>{selCh.name.toUpperCase().slice(0, 26)} · {selCh.time}</span>
                    </div>
                    <button onClick={downloadThumbnail} className="mx-auto mt-4 flex items-center gap-2 rounded-full bg-[var(--gold)] px-5 py-2.5 text-sm font-black text-black transition hover:bg-[var(--gold2)] active:scale-95">
                      <Download size={15} /> Download Thumbnail PNG
                    </button>
                    <div className="mt-4 rounded-2xl bg-black/25 p-3">
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-widest text-[var(--muted)]"><Lock size={11} /> Character lock {selCh.seed}</span>
                        <CopyBtn text={`${selCh.lock}\nNegative: ${NEG}\nVoice: ${selCh.voice}`} k="lock" copied={copied} setCopied={setCopied} />
                      </div>
                      <p className="text-[12.5px] leading-relaxed text-[var(--cream)]/85 [overflow-wrap:anywhere]">{selCh.lock}</p>
                      <p className="mt-1.5 text-[12.5px] text-[var(--muted)] [overflow-wrap:anywhere]">Voice: {selCh.voice} · {selCh.disclaimer}</p>
                    </div>
                  </section>
                </div>
              </div>
            </div>

            {/* Ledger read-back */}
            <section className={`${card} mt-5`}>
              <SectionTitle right={<button onClick={refresh} className="inline-flex items-center gap-1 text-xs font-bold text-[var(--gold2)] hover:underline"><RefreshCw size={12} /> Refresh</button>}>
                <span className="inline-flex items-center gap-2"><Library size={16} /> Ledger — Saved Episodes ({ledger.length})</span>
              </SectionTitle>
              {ledgerState === "loading" && <p className="text-sm text-[var(--muted)]">Loading ledger…</p>}
              {ledgerState === "unavailable" && <p className="text-sm text-[var(--muted)]">Records API unavailable in this preview — saved episodes list here after publishing. Generation, QA and exports work in-studio.</p>}
              {ledgerState === "ok" && ledger.length === 0 && <p className="text-sm text-[var(--muted)]">No episodes saved yet — hit “Save All 5 to Ledger”.</p>}
              {ledgerState === "ok" && ledger.length > 0 && (
                <div className="space-y-3">
                  {[...new Set([...ledger].sort((a, b) => String(b.value?.date ?? "").localeCompare(String(a.value?.date ?? ""))).map((r) => String(r.value?.date ?? "No date")))].map((groupDate) => (
                    <div key={groupDate}>
                      <h3 className="mb-1.5 text-[13px] font-black text-[var(--gold2)]">📅 {groupDate} · {ledger.filter((r) => String(r.value?.date ?? "No date") === groupDate).length} episode(s) · latest date first</h3>
                      <ul className="space-y-1.5">
                        {ledger.filter((r) => String(r.value?.date ?? "No date") === groupDate)
                          .sort((a, b) => String(a.value?.publishTimeIST ?? "").localeCompare(String(b.value?.publishTimeIST ?? "")))
                          .map((rec) => (
                            <li key={rec.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-black/25 px-3 py-2 text-[13px]">
                              <span className="font-black text-[var(--gold2)]">{String(rec.value?.publishTimeIST ?? "")}</span>
                              <span className="font-mono font-bold [overflow-wrap:anywhere]">{String(rec.value?.episodeId ?? "")}</span>
                              <span className="min-w-0 flex-1 font-semibold [overflow-wrap:anywhere]">{String(rec.value?.title ?? "")}</span>
                              <span className="font-mono text-[11px] text-[var(--muted)]">fp {String(rec.value?.fingerprint ?? "")}</span>
                              <span className="rounded-full bg-[var(--green)] px-2 py-0.5 text-[11px] font-black text-black [overflow-wrap:anywhere]">{String(rec.value?.status ?? "Ready")}</span>
                            </li>
                          ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ===== AI STUDIO PRO — ALL STORIES ===== */}
        {tab === "studio" && (
          <StoryStudio date={date} ledger={ledger} copied={copied} setCopied={setCopied} setNotice={setNotice} refresh={refresh} preset={studioPreset} />
        )}

        {/* ===== D) 365 Plan ===== */}
        {tab === "plan" && (
          <div className="popin mt-3 space-y-5">
            <section className={card}>
              <SectionTitle>🧬 No-Duplication Engine</SectionTitle>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                {CHANNELS.map((ch) => (
                  <div key={ch.id} className="min-w-0 rounded-2xl bg-black/25 p-3" style={{ borderTop: `3px solid ${ch.accent}` }}>
                    <p className="text-[13px] font-black leading-tight [overflow-wrap:anywhere]">{ch.name}</p>
                    <p className="mt-1 font-mono text-[11px] text-[var(--muted)] [overflow-wrap:anywhere]">
                      {ch.settings.length} settings × {ch.problems.length} problems × {ch.twists.length} twists × {ch.objects.length} objects × {ch.morals.length} morals
                    </p>
                    <p className="mt-1 text-lg font-black" style={{ color: ch.accent }}>{comboCount(ch).toLocaleString("en-IN")} combos</p>
                    <p className="text-[11px] text-[var(--muted)]">≫ 365 unique episodes needed</p>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-sm text-[var(--muted)]">
                Deterministic seed = <code className="font-mono text-[var(--gold2)]">channelId + date + episodeNo</code> · fingerprint = hash(normalized title + hook + story core) ·
                ledger collision → auto-regenerate with salt+1 · episodeId <code className="font-mono text-[var(--gold2)]">{"{channelId}-{YYYY-MM-DD}"}</code> is the idempotency key —
                retries reuse it and only re-try the failed platform, never re-upload a published one.
              </p>
              {plan && (
                <div className="mt-3 flex flex-wrap gap-2 text-sm font-black">
                  <span className="rounded-full bg-[var(--green)] px-3 py-1.5 text-black">✓ {plan.rows.length.toLocaleString("en-IN")} episodes checked</span>
                  <span className="rounded-full bg-[var(--green)] px-3 py-1.5 text-black">✓ {plan.duplicates} duplicates</span>
                  <span className="rounded-full bg-black/40 px-3 py-1.5 text-[var(--gold2)]">{plan.collisionsBlocked} collisions blocked &amp; regenerated (salt+1)</span>
                  <span className="rounded-full bg-black/40 px-3 py-1.5 text-[var(--gold2)]">{(plan.rows.length * 5).toLocaleString("en-IN")} renditions (YT+IG+FB+X+TG)</span>
                </div>
              )}
            </section>

            <section className={card}>
              <SectionTitle right={
                <span className="flex gap-2">
                  <button onClick={() => downloadPlan("csv")} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold)] px-3.5 py-1.5 text-xs font-black text-black transition active:scale-95"><Download size={13} /> Export CSV</button>
                  <button onClick={() => downloadPlan("json")} className="inline-flex items-center gap-1.5 rounded-full border border-[var(--gold)] px-3.5 py-1.5 text-xs font-black text-[var(--gold2)] transition active:scale-95"><Download size={13} /> Export JSON</button>
                </span>
              }>📅 365-Day Plan — {parseDate(date).getFullYear()}</SectionTitle>
              <div className="mb-3 flex flex-wrap gap-2">
                <select value={planFilter} aria-label="Filter by channel" onChange={(e) => { setPlanFilter(e.target.value); setPlanPage(0); }}
                  className="rounded-full border border-[var(--line)] bg-black/30 px-3.5 py-2 text-[13px] font-bold outline-none">
                  <option value="all">All 5 channels</option>
                  {CHANNELS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select value={planMonth} aria-label="Filter by month" onChange={(e) => { setPlanMonth(e.target.value); setPlanPage(0); }}
                  className="rounded-full border border-[var(--line)] bg-black/30 px-3.5 py-2 text-[13px] font-bold outline-none">
                  <option value="all">All months</option>
                  {["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"].map((m) => (
                    <option key={m} value={m}>{new Date(2026, Number(m) - 1, 1).toLocaleString("en", { month: "long" })}</option>
                  ))}
                </select>
                <span className="inline-flex items-center rounded-full bg-black/30 px-3 py-2 text-[13px] font-bold text-[var(--muted)]">
                  {planRows.length.toLocaleString("en-IN")} rows · page {planPage + 1}/{Math.max(1, Math.ceil(planRows.length / PAGE))}
                </span>
                <span className="ml-auto flex gap-1.5">
                  <button disabled={planPage === 0} onClick={() => setPlanPage((p) => Math.max(0, p - 1))} className="rounded-full border border-[var(--line)] px-3.5 py-2 text-[13px] font-bold transition active:scale-95 disabled:opacity-40">← Prev</button>
                  <button disabled={(planPage + 1) * PAGE >= planRows.length} onClick={() => setPlanPage((p) => p + 1)} className="rounded-full border border-[var(--line)] px-3.5 py-2 text-[13px] font-bold transition active:scale-95 disabled:opacity-40">Next →</button>
                </span>
              </div>
              {!plan && <p className="text-sm text-[var(--muted)]">Generating 1,825 episodes and checking duplicates…</p>}
              <ul className="space-y-1.5">
                {pageRows.map((r) => {
                  const ch = CHANNELS.find((c) => c.id === r.channelId)!;
                  return (
                    <li key={r.episodeId}>
                      <button onClick={() => { setDate(r.date); setVariants({}); setSelectedId(r.channelId); setTab("today"); setNotice(`Loaded ${r.episodeId} in the studio.`); }}
                        className="flex w-full flex-wrap items-center gap-x-2.5 gap-y-1 rounded-2xl bg-black/25 px-3 py-2 text-left text-[13px] transition hover:bg-black/40 active:scale-[.99]">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: ch.accent }} />
                        <span className="font-mono font-bold">{r.date}</span>
                        <span className="font-bold" style={{ color: ch.accent }}>{ch.time}</span>
                        <span className="min-w-0 flex-1 font-semibold [overflow-wrap:anywhere]">{r.title} <span className="font-normal text-[var(--muted)]">· {r.hook}</span></span>
                        <span className="text-[var(--muted)]">{r.durationSec}s</span>
                        <span className="font-mono text-[11px] text-[var(--muted)]">fp {r.fingerprint}</span>
                        <span className="rounded-full bg-black/50 px-2 py-0.5 text-[11px] font-black text-[var(--gold2)]">{r.status}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
        )}

        {/* ===== E) QA ===== */}
        {tab === "qa" && (
          <div className="popin mt-3 space-y-5">
            <div className="flex flex-wrap gap-2">
              {CHANNELS.map((ch) => (
                <button key={ch.id} onClick={() => setSelectedId(ch.id)}
                  className={`rounded-full px-3.5 py-2 text-[13px] font-bold transition active:scale-95 ${ch.id === selectedId ? "text-black" : "border border-[var(--line)] text-[var(--muted)]"}`}
                  style={ch.id === selectedId ? { background: ch.accent } : undefined}>{ch.name.split(" /")[0]}</button>
              ))}
            </div>
            <section className={card}>
              {(() => {
                const gates = qaGates(selCh, selEp, selCfg, new Set([...ledgerFps].filter((fp) => fp !== selEp.fingerprint)));
                const failed = gates.filter((g) => !g.pass);
                return (
                  <>
                    <SectionTitle right={<span className={`rounded-full px-3 py-1 text-xs font-black ${failed.length ? "bg-[var(--red)] text-white" : "bg-[var(--green)] text-black"}`}>
                      {failed.length ? `HOLD — ${failed.length} gate(s) failed` : "ALL GATES PASS — ready for n8n"}</span>}>
                      <span className="inline-flex items-center gap-2"><ListChecks size={16} /> Pre-Publish QA — {selEp.episodeId}</span>
                    </SectionTitle>
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {gates.map((g) => (
                        <li key={g.label} className={`rounded-2xl border p-3 text-sm ${g.pass ? "border-[var(--line)] bg-black/20" : "border-[var(--red)] bg-[var(--red)]/10"}`}>
                          <span className="flex items-start gap-2">
                            {g.pass ? <Check size={16} className="mt-0.5 shrink-0 text-[var(--green)]" /> : <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[var(--red)]" />}
                            <span className="min-w-0 [overflow-wrap:anywhere]"><b>{g.label}</b>
                              {!g.pass && <span className="mt-0.5 block text-[13px] text-[var(--muted)]">Auto-fix: {g.fix}. Episode is HELD — never publish broken.</span>}
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button onClick={() => queueForN8n(selEp)} className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-black transition active:scale-95 ${failed.length ? "bg-[var(--red)] text-white" : "bg-[var(--green)] text-black"}`}>
                        {failed.length ? <Ban size={15} /> : <Send size={15} />}
                        {failed.length ? "HOLD — Queue for n8n after fix" : "Prepare local n8n handoff"}
                      </button>
                      <button onClick={() => { setVariants((v) => ({ ...v, [selCh.id]: (v[selCh.id] ?? 0) + 1 })); setNotice(`Regenerated ${selCh.name} with salt+1 — QA re-run automatically.`); }}
                        className="inline-flex items-center gap-2 rounded-full border border-[var(--gold)] px-4 py-2.5 text-sm font-black text-[var(--gold2)] transition active:scale-95">
                        <RefreshCw size={15} /> Auto-Fix: Regenerate (salt+1)
                      </button>
                    </div>
                  </>
                );
              })()}
            </section>

            <div className="grid gap-5 lg:grid-cols-2">
              <section className={card}>
                <SectionTitle>🔁 Retry Policy &amp; Dead-Letter Queue</SectionTitle>
                <ol className="space-y-2 text-sm">
                  {["Attempt 1 fails → retry after 1 minute", "Attempt 2 fails → retry after 5 minutes", "Attempt 3 fails → retry after 15 minutes", "Attempt 4 fails → retry after 1 hour", "Still failing → dead-letter queue + alert; evergreen backup episode publishes instead so the day is never missed"].map((s, i) => (
                    <li key={s} className="flex gap-2.5 rounded-2xl bg-black/25 px-3.5 py-2.5">
                      <span className="font-display shrink-0 text-[var(--gold2)]">{i + 1}</span><span className="[overflow-wrap:anywhere]">{s}</span>
                    </li>
                  ))}
                </ol>
                <p className="mt-3 text-[13px] text-[var(--muted)]">Retries reuse episodeId and only re-try the failed platform — a platform already marked published is never re-uploaded.</p>
                <h3 className="mb-2 mt-4 text-sm font-black">Queue / DLQ ({queued.length})</h3>
                {queued.length === 0 && <p className="text-sm text-[var(--muted)]">Queue is empty — queue an episode from the studio or QA panel.</p>}
                <ul className="space-y-1.5">
                  {queued.map((q) => (
                    <li key={q.episodeId} className="flex flex-wrap items-center gap-2 rounded-2xl bg-black/25 px-3 py-2 text-[13px]">
                      <span className="font-mono font-bold [overflow-wrap:anywhere]">{q.episodeId}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-black ${q.status.startsWith("BLOCKED") ? "bg-[var(--red)] text-white" : q.attempt >= 4 ? "bg-[var(--red)] text-white" : "bg-[var(--gold)] text-black"}`}>
                        {q.attempt >= 4 ? "DLQ — backup episode takes the slot" : q.status}
                      </span>
                      <span className="text-[var(--muted)]">attempt {q.attempt}/4{q.attempt > 0 && q.attempt < 4 ? ` · next backoff ${["1m", "5m", "15m", "1h"][q.attempt]}` : ""}</span>
                      <button onClick={() => setQueued((all) => all.map((x) => x.episodeId === q.episodeId ? { ...x, attempt: Math.min(4, x.attempt + 1), status: "Retry queued for n8n" } : x))}
                        className="ml-auto inline-flex items-center gap-1 text-xs font-bold text-[var(--gold2)] hover:underline"><RefreshCw size={12} /> Simulate retry</button>
                      <button onClick={() => setQueued((all) => all.filter((x) => x.episodeId !== q.episodeId))} className="text-xs font-bold text-[var(--muted)] hover:underline">Clear</button>
                    </li>
                  ))}
                </ul>
              </section>

              <section className={card}>
                <SectionTitle>🛟 Evergreen Backups — {selCh.name.split(" /")[0]} (7)</SectionTitle>
                <p className="mb-3 text-[13px] text-[var(--muted)]">Pre-rendered timeless episodes. If today's render fails all retries, n8n publishes the next backup — the streak never breaks.</p>
                <ul className="space-y-1.5">
                  {Array.from({ length: 7 }, (_, i) => {
                    const ep = generateEpisode(selCh, isoDate(new Date(2026, 0, 5 + i * 37)), 900 + i, today);
                    return (
                      <li key={i} className="flex flex-wrap items-center gap-2 rounded-2xl bg-black/25 px-3 py-2 text-[13px]">
                        <span className="font-display shrink-0" style={{ color: selCh.accent }}>B{i + 1}</span>
                        <span className="min-w-0 flex-1 font-semibold [overflow-wrap:anywhere]">{ep.title}</span>
                        <span className="text-[var(--muted)]">{ep.durationSec}s</span>
                        <span className="rounded-full bg-[var(--green)] px-2 py-0.5 text-[11px] font-black text-black">Backup ready</span>
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-3 text-[13px] text-[var(--muted)]">Every channel keeps its own 7 — 35 backups total across the system.</p>
              </section>
            </div>
          </div>
        )}

        {/* ===== F) API Wiring ===== */}
        {tab === "api" && (
          <div className="popin mt-3 space-y-5">
            <section className="rounded-3xl border border-[var(--red)] bg-[var(--red)]/10 p-4 sm:p-5">
              <h2 className="font-display flex items-center gap-2 text-base text-[var(--cream)]"><KeyRound size={17} className="text-[var(--red)]" /> Secrets never go in this app</h2>
              <p className="mt-1.5 text-sm leading-relaxed">
                This app link is <b>shared</b> — anyone with the link can read saved records. So there are <b>no token / secret / password fields here, ever</b>.
                Only non-secret IDs (channel / user / page IDs) may be saved below. Real tokens live <b>only</b> in n8n credentials / server env vars,
                and n8n does the actual uploading. This browser app never publishes and never claims a video was published.
              </p>
            </section>

            <div className="grid gap-4 lg:grid-cols-2">
              {CHANNELS.map((ch) => {
                const cfg = configs[ch.id] ?? emptyConfig();
                const set = (patch: Partial<ChanConfig>) => setConfigs((prev) => ({ ...prev, [ch.id]: { ...prev[ch.id], ...patch } }));
                const sfx = envSuffix(ch.id);
                return (
                  <section key={ch.id} className={card} style={{ borderTop: `4px solid ${ch.accent}` }}>
                    <div className="mb-3 flex items-center gap-3">
                      <img src={ch.img} alt={`${ch.name} locked character`} className="h-12 w-12 shrink-0 rounded-2xl object-cover" />
                      <div className="min-w-0">
                        <h3 className="text-sm font-black leading-tight [overflow-wrap:anywhere]">{ch.name}</h3>
                        <p className="text-xs text-[var(--muted)]">{ch.time} IST · {ch.seed} · {ch.durMin}–{ch.durMax}s{ch.madeForKids ? " · madeForKids" : ""}</p>
                      </div>
                      <span className={`ml-auto shrink-0 rounded-full px-2.5 py-1 text-[11px] font-black ${cfg.connection === "connected-n8n" ? "bg-[var(--green)] text-black" : "bg-[var(--red)] text-white"}`}>
                        {cfg.connection === "connected-n8n" ? "External setup declared (unverified)" : "Not connected"}
                      </span>
                    </div>
                    <div className="space-y-2 text-sm">
                      {([["youtubeId", "YouTube channel ID / handle", "UC… or @handle"], ["instagramId", "Instagram user ID", "178414…"], ["facebookPageId", "Facebook Page ID", "1000…"], ["xHandle", "X handle (X API access needed)", "@handle"], ["telegramHandle", "Telegram channel username (bot must be admin)", "@channelusername"]] as const).map(([field, label, ph]) => (
                        <label key={field} className="block">
                          <span className="mb-1 block text-[11px] font-bold uppercase tracking-widest text-[var(--muted)]">{label} (non-secret)</span>
                          <input value={cfg[field]} placeholder={ph} onChange={(e) => set({ [field]: e.target.value } as Partial<ChanConfig>)}
                            className="w-full rounded-xl border border-[var(--line)] bg-black/30 px-3 py-2 font-mono text-[13px] outline-none focus:border-[var(--gold)]" />
                        </label>
                      ))}
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-bold uppercase tracking-widest text-[var(--muted)]">Connection status</span>
                        <select value={cfg.connection} onChange={(e) => set({ connection: e.target.value })}
                          className="w-full rounded-xl border border-[var(--line)] bg-black/30 px-3 py-2 text-[13px] font-bold outline-none">
                          <option value="not-connected">Not connected</option>
                          <option value="connected-n8n">External setup declared (unverified)</option>
                        </select>
                      </label>
                    </div>
                    <div className="mt-3 rounded-2xl bg-black/35 p-3 font-mono text-[11.5px] leading-relaxed text-[var(--gold2)] [overflow-wrap:anywhere]">
                      <p className="mb-1 font-sans text-[11px] font-bold uppercase tracking-widest text-[var(--muted)]">Set these in n8n env / credentials only</p>
                      YT_REFRESH_TOKEN_{sfx}<br />IG_ACCESS_TOKEN_{sfx}<br />META_PAGE_TOKEN_{sfx}<br />X_ACCESS_TOKEN_{sfx} (X API access)<br />TELEGRAM_BOT_TOKEN (n8n vault only, bot = channel admin)
                    </div>
                    <button onClick={() => saveConfig(ch)} disabled={busy}
                      className="mt-3 inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-black text-black transition active:scale-95 disabled:opacity-50" style={{ background: ch.accent }}>
                      <Save size={14} /> Save IDs
                    </button>
                  </section>
                );
              })}
            </div>

            <section className={card}>
              <SectionTitle>🔌 Real API Reference (what n8n calls)</SectionTitle>
              <div className="grid gap-4 text-sm leading-relaxed md:grid-cols-2 xl:grid-cols-3">
                <div className="rounded-2xl bg-black/25 p-3.5">
                  <h3 className="mb-1.5 flex items-center gap-1.5 font-black"><Youtube size={16} className="text-[var(--red)]" /> YouTube Data API v3</h3>
                  <ul className="list-disc space-y-1 pl-4 text-[13px] text-[var(--muted)]">
                    <li>OAuth2 scope: <code className="font-mono text-[var(--gold2)] [overflow-wrap:anywhere]">https://www.googleapis.com/auth/youtube.upload</code> + <code className="font-mono text-[var(--gold2)] [overflow-wrap:anywhere]">https://www.googleapis.com/auth/youtube.force-ssl</code> (captions/thumbnail)</li>
                    <li>Resumable: <code className="font-mono text-[var(--gold2)] [overflow-wrap:anywhere]">POST googleapis.com/upload/youtube/v3/videos?uploadType=resumable&amp;part=snippet,status</code> → PUT file bytes</li>
                    <li>snippet {"{title, description, tags, categoryId, defaultLanguage}"} · status {"{privacyStatus, madeForKids, selfDeclaredMadeForKids}"}</li>
                    <li>Then <code className="font-mono text-[var(--gold2)]">thumbnails.set</code> + captions insert (SRT)</li>
                    <li>5 uploads/day across channels — check your Google Cloud project quota</li>
                    <li>One OAuth consent per YouTube channel / brand account</li>
                  </ul>
                </div>
                <div className="rounded-2xl bg-black/25 p-3.5">
                  <h3 className="mb-1.5 flex items-center gap-1.5 font-black"><Instagram size={16} className="text-pink-400" /> Instagram Graph API</h3>
                  <ul className="list-disc space-y-1 pl-4 text-[13px] text-[var(--muted)]">
                    <li>Professional (Business/Creator) account required</li>
                    <li>Instagram Login: <code className="font-mono text-[var(--gold2)] [overflow-wrap:anywhere]">instagram_business_basic</code> + <code className="font-mono text-[var(--gold2)] [overflow-wrap:anywhere]">instagram_business_content_publish</code></li>
                    <li>Facebook Login: <code className="font-mono text-[var(--gold2)] [overflow-wrap:anywhere]">instagram_basic</code> + <code className="font-mono text-[var(--gold2)] [overflow-wrap:anywhere]">instagram_content_publish</code> + <code className="font-mono text-[var(--gold2)] [overflow-wrap:anywhere]">pages_read_engagement</code></li>
                    <li><code className="font-mono text-[var(--gold2)] [overflow-wrap:anywhere]">POST /{"{ig-user-id}"}/media</code> media_type=REELS, video_url, caption, cover_url → container id</li>
                    <li>Poll <code className="font-mono text-[var(--gold2)] [overflow-wrap:anywhere]">GET /{"{container-id}"}?fields=status_code</code> until FINISHED</li>
                    <li><code className="font-mono text-[var(--gold2)] [overflow-wrap:anywhere]">POST /{"{ig-user-id}"}/media_publish</code> creation_id</li>
                    <li><b className="text-[var(--ink)]">video_url must be public</b> — host the rendered MP4 on public storage/CDN first</li>
                  </ul>
                </div>
                <div className="rounded-2xl bg-black/25 p-3.5">
                  <h3 className="mb-1.5 flex items-center gap-1.5 font-black"><Facebook size={16} className="text-sky-400" /> Facebook Reels API</h3>
                  <ul className="list-disc space-y-1 pl-4 text-[13px] text-[var(--muted)]">
                    <li>Pages only (not personal profiles)</li>
                    <li>Permissions: <code className="font-mono text-[var(--gold2)] [overflow-wrap:anywhere]">pages_show_list</code>, <code className="font-mono text-[var(--gold2)] [overflow-wrap:anywhere]">pages_read_engagement</code>, <code className="font-mono text-[var(--gold2)] [overflow-wrap:anywhere]">pages_manage_posts</code> + Page access token</li>
                    <li>Phase 1: <code className="font-mono text-[var(--gold2)] [overflow-wrap:anywhere]">POST /{"{page-id}"}/video_reels</code> upload_phase=start → video_id + upload_url</li>
                    <li>Phase 2: upload bytes to <code className="font-mono text-[var(--gold2)] [overflow-wrap:anywhere]">rupload.facebook.com</code> with <code className="font-mono text-[var(--gold2)] [overflow-wrap:anywhere]">Authorization: OAuth {"{page-token}"}</code></li>
                    <li>Phase 3: upload_phase=finish, video_id, video_state=PUBLISHED, description</li>
                    <li>Spec: 9:16, 3–90s</li>
                  </ul>
                </div>
                <div className="rounded-2xl bg-black/25 p-3.5">
                  <h3 className="mb-1.5 flex items-center gap-1.5 font-black"><AtSign size={16} /> X (Twitter) API</h3>
                  <ul className="list-disc space-y-1 pl-4 text-[13px] text-[var(--muted)]">
                    <li>Handle saved here (non-secret); <b className="text-[var(--ink)]">X API access needed</b> on that account — keys/tokens only in n8n vault</li>
                    <li>Post text = <code className="font-mono text-[var(--gold2)]">xPost</code> (hook + hashtags, ≤280 chars, live count in SocialHub)</li>
                    <li>Video: chunked media upload (INIT/APPEND/FINALIZE), then <code className="font-mono text-[var(--gold2)] [overflow-wrap:anywhere]">POST https://api.x.com/2/tweets</code> with media_ids</li>
                    <li>Long-form: X gets the teaser rendition, linking the YouTube long video</li>
                    <li>Idempotency key: <code className="font-mono text-[var(--gold2)]">episodeId+x</code></li>
                  </ul>
                </div>
                <div className="rounded-2xl bg-black/25 p-3.5">
                  <h3 className="mb-1.5 flex items-center gap-1.5 font-black"><Send size={16} className="text-sky-400" /> Telegram Bot API</h3>
                  <ul className="list-disc space-y-1 pl-4 text-[13px] text-[var(--muted)]">
                    <li>Channel username saved here (non-secret, e.g. <code className="font-mono text-[var(--gold2)]">@channelusername</code>)</li>
                    <li><b className="text-[var(--ink)]">Bot must be a channel admin</b> with post permission</li>
                    <li><b className="text-[var(--ink)]">Bot token only in the n8n vault</b> — never stored in this shared app</li>
                    <li><code className="font-mono text-[var(--gold2)] [overflow-wrap:anywhere]">POST /bot{"{token}"}/sendVideo</code> chat_id=@channel, caption=<code className="font-mono text-[var(--gold2)]">telegramPost</code></li>
                    <li>Idempotency key: <code className="font-mono text-[var(--gold2)]">episodeId+telegram</code></li>
                  </ul>
                </div>
                <div className="rounded-2xl bg-black/25 p-3.5">
                  <h3 className="mb-1.5 flex items-center gap-1.5 font-black"><Workflow size={16} className="text-[var(--gold2)]" /> Per-Platform Isolation</h3>
                  <ul className="list-disc space-y-1 pl-4 text-[13px] text-[var(--muted)]">
                    <li>5 branches (YT, IG, FB, X, Telegram) run Continue On Fail — one failing never blocks the others</li>
                    <li>Retry per platform with backoff 1m/5m/15m/1h, then DLQ + alert</li>
                    <li>Status callback writes <code className="font-mono text-[var(--gold2)] [overflow-wrap:anywhere]">platforms.{"{platform}"}.status</code> after every attempt</li>
                    <li>Payload carries <code className="font-mono text-[var(--gold2)]">xPost</code> + <code className="font-mono text-[var(--gold2)]">telegramPost</code> alongside caption/hashtags</li>
                  </ul>
                </div>
              </div>
            </section>

            <section className={card}>
              <SectionTitle right={
                <span className="flex flex-wrap gap-2">
                  {CHANNELS.map((ch) => (
                    <button key={ch.id} onClick={() => setSelectedId(ch.id)}
                      className={`rounded-full px-3 py-1.5 text-xs font-bold transition active:scale-95 ${ch.id === selectedId ? "text-black" : "border border-[var(--line)] text-[var(--muted)]"}`}
                      style={ch.id === selectedId ? { background: ch.accent } : undefined}>{ch.name.split(" /")[0]}</button>
                  ))}
                </span>
              }>📦 Request Payload Previews — {selEp.episodeId}</SectionTitle>
              <p className="mb-3 text-[13px] text-[var(--muted)]">Placeholders like <code className="font-mono text-[var(--gold2)]">$YT_ACCESS_TOKEN</code> only — n8n substitutes real credentials at run time.</p>
              <div className="grid gap-4 lg:grid-cols-3">
                {(Object.entries(payloads) as [string, unknown][]).map(([name, payload]) => (
                  <div key={name} className="min-w-0 rounded-2xl bg-black/35 p-3">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-black uppercase tracking-widest text-[var(--gold2)]">{name}</span>
                      <CopyBtn text={JSON.stringify(payload, null, 2)} k={`payload-${name}`} copied={copied} setCopied={setCopied} />
                    </div>
                    <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-[var(--cream)]/90 [overflow-wrap:anywhere]">{JSON.stringify(payload, null, 2)}</pre>
                  </div>
                ))}
              </div>
              <button onClick={() => queueForN8n(selEp)}
                className={`mt-4 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-black transition active:scale-95 ${selCfg.connection === "connected-n8n" ? "bg-[var(--green)] text-black" : "bg-[var(--red)] text-white"}`}>
                {selCfg.connection === "connected-n8n" ? <Send size={15} /> : <Ban size={15} />}
                {selCfg.connection === "connected-n8n" ? "Prepare local n8n handoff" : "BLOCKED: Connect in n8n — Queue for n8n instead"}
              </button>
            </section>
          </div>
        )}

        {/* ===== G) Master n8n (same API + n8n blueprint tab) ===== */}
        {tab === "api" && (
          <div className="popin mt-3 space-y-5">
            <section className={card}>
              <SectionTitle right={
                <button onClick={() => { download("5-channel-n8n-blueprint.json", JSON.stringify(buildWorkflow(), null, 2), "application/json"); setNotice("Inactive n8n blueprint downloaded — not a runnable workflow."); }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold)] px-3.5 py-1.5 text-xs font-black text-black transition active:scale-95">
                  <Download size={13} /> Download Master Workflow JSON
                </button>
              }>🤖 Master n8n Pipeline — 5 channels, 365 days</SectionTitle>
              <p className="mb-4 text-sm text-[var(--muted)]">
                Scheduling, rendering and real API publishing run in <b className="text-[var(--ink)]">n8n</b> with credentials stored there.
                This studio generates stories, QA, SEO, thumbnails, payloads and the ledger. Tap any node for its config.
              </p>
              <div className="flex flex-wrap items-center gap-y-2.5">
                {N8N_NODES.map((n, i) => (
                  <React.Fragment key={n.name}>
                    <button onClick={() => setNodeIdx(i)}
                      className={`min-w-0 rounded-2xl border px-3 py-2.5 text-left transition active:scale-95 ${i === nodeIdx ? "border-[var(--gold)] bg-[var(--gold)] text-black" : "border-[var(--line)] bg-black/25 hover:border-[var(--gold)]/60"}`}>
                      <span className="block text-[10px] font-black tracking-widest opacity-70">STEP {i + 1}</span>
                      <span className="block max-w-[190px] text-[13px] font-bold leading-tight [overflow-wrap:anywhere]">{n.name}</span>
                    </button>
                    {i < N8N_NODES.length - 1 && <ChevronRight size={16} className="shrink-0 text-[var(--gold)]" />}
                  </React.Fragment>
                ))}
              </div>
              <div key={N8N_NODES[nodeIdx].name} className="popin mt-5 rounded-3xl border border-[var(--gold)]/50 bg-black/30 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-base">{N8N_NODES[nodeIdx].name}</h3>
                  <span className="rounded-full bg-black/50 px-2.5 py-1 font-mono text-[11px] text-[var(--gold2)] [overflow-wrap:anywhere]">{N8N_NODES[nodeIdx].type}</span>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed">{N8N_NODES[nodeIdx].purpose}</p>
                <div className="mt-3 rounded-2xl bg-black/50 p-3">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--muted)]">Node settings</span>
                    <CopyBtn text={N8N_NODES[nodeIdx].config} k={`node-${nodeIdx}`} copied={copied} setCopied={setCopied} />
                  </div>
                  <p className="whitespace-pre-wrap font-mono text-[12.5px] leading-relaxed text-[var(--cream)]/90 [overflow-wrap:anywhere]">{N8N_NODES[nodeIdx].config}</p>
                </div>
              </div>
            </section>

            <section className={card}>
              <SectionTitle>🎬 AI Studio Pro Branch — Shorts vs Long</SectionTitle>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="min-w-0 rounded-3xl border border-[var(--line)] bg-black/25 p-3.5 text-[13px] leading-relaxed">
                  <p className="font-black text-[var(--gold2)]">ELSE mode=shorts (30–90s, 9:16)</p>
                  <p className="mt-1 text-[var(--muted)] [overflow-wrap:anywhere]">Render → public storage → YouTube Shorts + Instagram Reels + Facebook Reels. Feeds the 5 daily channels.</p>
                </div>
                <div className="min-w-0 rounded-3xl border border-violet-400/60 bg-violet-500/10 p-3.5 text-[13px] leading-relaxed">
                  <p className="font-black text-violet-200">IF mode=long (5–50 min, 16:9 option)</p>
                  <p className="mt-1 text-[var(--muted)] [overflow-wrap:anywhere]">5-min chunk loop with checkpoint/resume → stitch → chapters every ~5 min → YouTube long-form only → auto teaser Short/Reel (30–90s) branch to Shorts/Reels.</p>
                </div>
              </div>
              <p className="mt-3 font-mono text-[11.5px] text-[var(--gold2)] [overflow-wrap:anywhere]">Payload: storyType · visualStyle · mode · language · idea · durationSec · teaserDurationSec · fingerprint · episodeId</p>
              <h3 className="mb-2 mt-4 text-sm font-black">🧠 Per-Story-Type Agent Prompt</h3>
              <div className="flex flex-wrap gap-1.5">
                {STORY_TYPES.map((t) => (
                  <button key={t.name} onClick={() => setN8nStoryType(t.name)}
                    className={`rounded-full px-3 py-1.5 text-[12.5px] font-bold transition active:scale-95 ${n8nStoryType === t.name ? "bg-gradient-to-r from-violet-500 to-emerald-500 text-white" : "border border-[var(--line)] text-[var(--muted)]"}`}>
                    {t.icon} {t.name}
                  </button>
                ))}
              </div>
              <div className="mt-3 rounded-2xl bg-black/30 p-3.5">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-[13px] font-black">{n8nStoryType} agent prompt</span>
                  <CopyBtn text={storyAgentPrompt(n8nStoryType)} label="Copy prompt" k={`n8n-story-${n8nStoryType}`} copied={copied} setCopied={setCopied} />
                </div>
                <pre className="max-h-52 overflow-y-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-[var(--cream)]/85 [overflow-wrap:anywhere]">{storyAgentPrompt(n8nStoryType)}</pre>
              </div>
            </section>

            <section className={card}>
              <SectionTitle>🧠 Per-Channel Agent System Prompts</SectionTitle>
              <div className="grid gap-3 lg:grid-cols-2">
                {CHANNELS.map((ch) => (
                  <div key={ch.id} className="min-w-0 rounded-2xl bg-black/30 p-3.5" style={{ borderTop: `3px solid ${ch.accent}` }}>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="text-[13px] font-black [overflow-wrap:anywhere]">{ch.name} · {ch.seed}</span>
                      <CopyBtn text={agentPrompt(ch)} label="Copy prompt" k={`agent-${ch.id}`} copied={copied} setCopied={setCopied} />
                    </div>
                    <pre className="max-h-44 overflow-y-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-[var(--cream)]/85 [overflow-wrap:anywhere]">{agentPrompt(ch)}</pre>
                  </div>
                ))}
                <div className="min-w-0 rounded-2xl bg-black/30 p-3.5">
                  <h3 className="mb-1.5 flex items-center gap-1.5 text-[13px] font-black"><KeyRound size={14} className="text-[var(--gold2)]" /> Env / Credential Checklist (n8n only)</h3>
                  <ul className="space-y-1 font-mono text-[11.5px] leading-relaxed text-[var(--gold2)] [overflow-wrap:anywhere]">
                    {CHANNELS.flatMap((ch) => [`YT_REFRESH_TOKEN_${envSuffix(ch.id)}`, `IG_ACCESS_TOKEN_${envSuffix(ch.id)}`, `META_PAGE_TOKEN_${envSuffix(ch.id)}`, `X_ACCESS_TOKEN_${envSuffix(ch.id)}`]).map((k) => <li key={k}>{k}</li>)}
                    <li>TELEGRAM_BOT_TOKEN (vault only · bot must be channel admin)</li>
                    <li>LLM_API_KEY · TTS_ENDPOINT · FLUX_API_KEY</li>
                    <li>STORAGE_BUCKET (public MP4 host for IG video_url)</li>
                    <li>ALERT_WEBHOOK_URL (DLQ alerts)</li>
                  </ul>
                  <p className="mt-2 text-xs text-[var(--muted)]">No real secrets in this studio — credentials live only in your n8n instance.</p>
                </div>
              </div>
            </section>
          </div>
        )}

        <footer className="mt-10 border-t border-[var(--line)] pt-4 text-center text-xs text-[var(--muted)]">
          5 channels · 06:00 / 07:30 / 13:00 / 18:30 / 20:30 IST + All-Stories Sunday 21:00 · YouTube + Instagram + Facebook + X + Telegram ·
          publishing runs in n8n with credentials stored there — this studio never publishes directly.
        </footer>
      </div>
        </div>
      </div>

      {/* Mobile bottom nav: Feed, Pipeline, Create, CODEO, Channels */}
      <nav aria-label="Workspace" className="fixed inset-x-0 bottom-0 z-30 border-t border-[#26262f] bg-[#0a0a0d]/95 backdrop-blur lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div className="mx-auto flex max-w-lg items-end justify-around px-2 py-2">
          {([
            { label: "Feed", icon: Home, active: tab === "social" && socialView === "feed", action: () => go("social", "feed") },
            { label: "Pipeline", icon: Layers, active: tab === "pipeline", action: () => go("pipeline") },
          ]).map((item) => (
            <button key={item.label} onClick={item.action} className="flex min-w-[60px] flex-col items-center gap-1 active:scale-95">
              <span className={`flex h-11 w-11 items-center justify-center rounded-xl transition ${item.active ? "sh2-grad -translate-y-1.5 text-white shadow-lg" : "bg-[#15151a] text-[#a0a0a0]"}`}><item.icon size={20} /></span>
              <span className={`text-[11px] font-bold ${item.active ? "text-white" : "text-[#666]"}`}>{item.label}</span>
            </button>
          ))}
          <button onClick={() => setCreateOpen(true)} aria-label="Create — pick channel and platform"
            className="sh2-grad -translate-y-3 flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-white shadow-[0_8px_32px_rgba(237,67,131,.45)] transition active:scale-95">
            <Plus size={28} />
          </button>
          {([
            { label: "CODEO", icon: Code, active: tab === "codeo", action: () => go("codeo") },
            { label: "Channels", icon: LayoutGrid, active: tab === "social" && socialView === "channels", action: () => go("social", "channels") },
          ]).map((item) => (
            <button key={item.label} onClick={item.action} className="flex min-w-[60px] flex-col items-center gap-1 active:scale-95">
              <span className={`flex h-11 w-11 items-center justify-center rounded-xl transition ${item.active ? "sh2-grad -translate-y-1.5 text-white shadow-lg" : "bg-[#15151a] text-[#a0a0a0]"}`}><item.icon size={20} /></span>
              <span className={`text-[11px] font-bold ${item.active ? "text-white" : "text-[#666]"}`}>{item.label}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* Create modal: channel + platform → Template Studio preset */}
      {createOpen && (
        <div className="fixed inset-0 z-40 overflow-y-auto bg-black/80 px-3 pb-6 pt-[max(1rem,var(--safe-area-inset-top))]" role="dialog" aria-modal="true" aria-label="Create episode">
          <div className="flex min-h-full items-center justify-center">
            <div className="popin w-full max-w-lg rounded-3xl border border-[#2a2a2a] bg-[#111] p-5 text-white shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-black">Create — pick channel + platform</h2>
                <button onClick={() => setCreateOpen(false)} aria-label="Close create dialog"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1c1c1c] text-[#a0a0a0] active:scale-95"><X size={17} /></button>
              </div>
              <p className="mt-1 text-[13px] text-[#a0a0a0]">Jumps to AI Studio Pro with this preset. The package then appears in the SocialHub feed with all 5 renditions.</p>
              <p className="mb-2 mt-4 text-[11px] font-black uppercase tracking-widest text-[#666]">Channel</p>
              <div className="grid grid-cols-2 gap-2">
                {CHANNEL_PROFILES.map((p) => (
                  <button key={p.id} onClick={() => setCreateChannel(p.id)}
                    className={`flex min-w-0 items-center gap-2.5 rounded-2xl border-2 p-2.5 text-left transition active:scale-[.98] ${createChannel === p.id ? "border-[#667eea] bg-[#667eea]/15" : "border-[#222] bg-[#161616]"}`}>
                    <img src={p.img} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" style={{ border: `2px solid ${p.accent}` }} />
                    <span className="min-w-0">
                      <span className="block text-[12.5px] font-black leading-tight [overflow-wrap:anywhere]">{p.name.split(" /")[0]}{p.paused ? " (paused)" : ""}</span>
                      <span className="block text-[11px] text-[#a0a0a0]">{p.time} IST</span>
                    </span>
                  </button>
                ))}
              </div>
              <p className="mb-2 mt-4 text-[11px] font-black uppercase tracking-widest text-[#666]">Platform focus</p>
              <div className="flex flex-wrap gap-1.5">
                {["All platforms", ...PLATFORMS12.map((p) => p.label)].map((label) => {
                  const plat = PLATFORMS.find((p) => p.label === label);
                  return (
                    <button key={label} onClick={() => setCreatePlatform(label)}
                      className={`rounded-full px-3.5 py-2 text-[12.5px] font-black text-white transition active:scale-95 ${createPlatform === label ? "" : "border border-[#2a2a2a] bg-[#161616] !text-[#a0a0a0]"}`}
                      style={createPlatform === label ? { background: plat?.gradient ?? "linear-gradient(135deg,#667eea,#f093fb)" } : undefined}>
                      {label}
                    </button>
                  );
                })}
              </div>
              <button onClick={() => {
                const typeByChannel: Record<string, string> = {
                  "mind-dopamine": "Drama", "kids-story": "Fantasy", "daily-humour": "Comedy",
                  "betta-daily": "Drama", "horror-comedy": "Horror", "all-stories": "Mystery", "monopoly-test": "Comedy",
                };
                const profile = profileFor(createChannel);
                setCreateOpen(false);
                seedStudio({
                  idea: createChannel === "all-stories"
                    ? "Fort Kochi alley mein mila purana brass key, jo ek band darwaze ka raaz kholta hai"
                    : `${profile.name} — next episode idea for ${createPlatform} (${profile.niche})`,
                  storyType: typeByChannel[createChannel] ?? "Drama",
                  target: createChannel === "monopoly-test" ? "monopoly-test" : createChannel,
                  platform: createPlatform,
                });
              }} className="sh-brand-gradient mt-5 flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-[15px] font-black text-white transition active:scale-[.98]">
                <Sparkles size={17} /> Open AI Studio Pro — {profileFor(createChannel).name.split(" /")[0]} · {createPlatform}
              </button>
              <button onClick={() => setCreateOpen(false)} className="mt-2 w-full rounded-full border border-[#2a2a2a] px-6 py-2.5 text-sm font-bold text-[#a0a0a0] active:scale-[.98]">Cancel</button>
            </div>
          </div>
        </div>
      )}
      <div className="flex h-2.5 w-full" aria-hidden>
        {CHANNELS.map((c) => <div key={c.id} className="h-full flex-1" style={{ background: c.accent }} />)}
      </div>
    </div>
  );
}
