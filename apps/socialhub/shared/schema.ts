import {z} from 'zod';
export const platforms=['Instagram','YouTube','Facebook','Twitter','Telegram','TikTok','LinkedIn','Pinterest','Threads','Reddit','WhatsApp','Discord'] as const;
export type Platform=typeof platforms[number];
const platform=z.enum(platforms);
const id=z.string().regex(/^[a-zA-Z0-9_.-]{1,120}$/);
const short=z.string().max(160);
const text=z.string().max(5000);
const ids=z.array(id).max(1000);
const name=z.string().min(1).max(80);
const media=z.string().regex(/^(paris|phone|kerala|studio|media-[0-9a-f-]{36})$/);
export const commentSchema=z.object({id,author:name,handle:id,text,time:short,likes:z.number().int().min(0).max(1e9)}).strict();
export const postSchema=z.object({id,author:name,handle:id,platform,time:short,caption:text,image:media.optional(),videoSrc:media.optional(),gradient:z.number().int().min(0).max(5).optional(),video:z.boolean().optional(),duration:short.optional(),category:short,likes:z.number().int().min(0).max(1e9),shares:z.number().int().min(0).max(1e9),views:short,comments:z.array(commentSchema).max(200),mine:z.boolean().optional(),verified:z.boolean().optional()}).strict();
export const storySchema=z.object({id,name,handle:id,platform,image:media.optional(),gradient:z.number().int().min(0).max(5).optional(),caption:text.optional(),mine:z.boolean().optional(),createdAt:z.number().int().optional()}).strict();
export const msgSchema=z.object({id,from:name,text,time:short,mine:z.boolean().optional()}).strict();
export const chatSchema=z.object({id,name,handle:id,platform,group:z.boolean().optional(),members:z.array(name).max(50).optional(),unread:z.number().int().min(0).max(999),online:z.boolean().optional(),messages:z.array(msgSchema).max(200)}).strict();
export const persistSchema=z.object({
  liked:ids,saved:ids,reposted:ids,hidden:ids,reported:ids,follows:ids,joined:ids,deleted:ids,
  extraComments:z.record(id,z.array(commentSchema).max(200)),userPosts:z.array(postSchema).max(250),userStories:z.array(storySchema).max(100),
  extraMessages:z.record(id,z.array(msgSchema).max(250)),extraChats:z.array(chatSchema).max(100),
  profile:z.object({name,handle:id,bio:z.string().max(500),cover:media}).strict(),
  readNotifs:ids,clearedUnread:ids,reactions:z.record(id,z.string().max(16)),msgReactions:z.record(id,z.string().max(16)),storyLikes:ids,commentLikes:ids,onlyConnected:z.boolean(),welcomeDismissed:z.boolean()
}).strict();
export type Persist=z.infer<typeof persistSchema>;
export type Post=z.infer<typeof postSchema>;
export type Story=z.infer<typeof storySchema>;
export type CommentT=z.infer<typeof commentSchema>;
export type Msg=z.infer<typeof msgSchema>;
export type Chat=z.infer<typeof chatSchema>;
export interface Person { name:string; handle:string; platform:Platform; bio:string; followers:string }
export interface Notif { id:string; icon:string; text:string; time:string; kind:'post'|'chat'|'profile'; target:string }
export const initialState=(displayName='You',handle='you'):Persist=>({
  liked:[],saved:[],reposted:[],hidden:[],reported:[],follows:[],joined:[],deleted:[],extraComments:{},userPosts:[],userStories:[],extraMessages:{},extraChats:[],
  profile:{name:displayName,handle,bio:'',cover:'studio'},readNotifs:[],clearedUnread:[],reactions:{},msgReactions:{},storyLikes:[],commentLikes:[],onlyConnected:false,welcomeDismissed:false
});
export const credentials=z.object({email:z.email().max(254).transform(s=>s.toLowerCase()),password:z.string().min(12).max(128)}).strict();
export const registerSchema=credentials.extend({name:z.string().trim().min(1).max(80)}).strict();
