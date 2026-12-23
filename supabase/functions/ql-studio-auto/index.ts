// QL Studio's Codex route: private renderer (GitHub Actions) and publisher worker. Idle while ql_control.engine is 'claude'.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.93.2';

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void };

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const BOT_TOKEN = Deno.env.get('STUDIO_TELEGRAM_BOT_TOKEN') || '';
const STUDIO_TOKEN = Deno.env.get('STUDIO_TOKEN') || '';
const IG_BASE = `https://graph.instagram.com/${Deno.env.get('IG_API_VERSION') || 'v23.0'}`;
const FB_BASE = `https://graph.facebook.com/${Deno.env.get('FB_API_VERSION') || 'v23.0'}`;
const FB_PAGE_ID = Deno.env.get('FB_PAGE_ID') || '';
const FB_PAGE_TOKEN = Deno.env.get('FB_PAGE_ACCESS_TOKEN') || '';
const BUCKET = 'content-media';
// SHA-256 of the publisher worker's key (functions-secrets.env); unset = no publisher is accepted
const WORKER_HASH = Deno.env.get('QL_WORKER_HASH') || '-';
const KW_OFFSET_H = 3; // Kuwait is UTC+3 all year
const IG_PROCESSING_TIMEOUT_MS = 45 * 60e3;

interface Settings {
  paused: boolean;
  publisher: 'postora' | 'meta';
  reel_slots: string[];
  image_slots: string[];
  publish_instagram: boolean;
  publish_facebook: boolean;
  telegram_chat_id: number | null;
  telegram_webhook_url: string | null;
}

interface Item {
  id: string;
  kind: 'reel' | 'image';
  status: string;
  topic: string;
  hook?: string | null;
  angle?: string | null;
  script?: string | null;
  voice_description?: string | null;
  caption?: string | null;
  feedback?: string | null;
  revise_from?: string | null;
  media_url?: string | null;
  preview_url?: string | null;
  cover_url?: string | null;
  scheduled_at?: string | null;
  platforms?: string[] | null;
  ig_container_id?: string | null;
  ig_media_id?: string | null;
  ig_permalink?: string | null;
  ig_status?: string | null;
  fb_post_id?: string | null;
  fb_status?: string | null;
  publish_started_at?: string | null;
  error?: string | null;
}

// fields a studio session may set on an item
const EDITABLE = ['kind', 'status', 'topic', 'hook', 'angle', 'script', 'voice_description', 'caption', 'feedback', 'media_url', 'preview_url', 'cover_url', 'duration_sec', 'scheduled_at', 'error', 'platforms', 'postora_post_ids'];
// statuses that wait for the owner and are sent to Telegram when an item reaches them
const NEEDS_OWNER = ['idea', 'script_ready', 'media_ready'];

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));
const esc = (s?: string | null) => (s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const KIND_AR: Record<string, string> = { reel: 'ريل 🎬', image: 'بوست صورة 🖼️' };

async function loadSettings(): Promise<Settings> {
  const { data, error } = await supabase.from('content_settings').select('*').eq('id', 1).single();
  if (error) throw error;
  return data as Settings;
}

async function getItem(id: string): Promise<Item | null> {
  const { data } = await supabase.from('content_items').select('*').eq('id', id).maybeSingle();
  return data as Item | null;
}

async function patchItem(id: string, patch: Record<string, unknown>) {
  const { error } = await supabase.from('content_items').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id);
  if (error) throw error;
}

// ---------------- scheduling (Kuwait local slots) ----------------

function slotTime(dayOffset: number, hhmm: string, now = new Date()): Date {
  const kw = new Date(now.getTime() + KW_OFFSET_H * 3600e3);
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(Date.UTC(kw.getUTCFullYear(), kw.getUTCMonth(), kw.getUTCDate() + dayOffset, h - KW_OFFSET_H, m));
}

async function nextFreeSlot(kind: Item['kind'], s: Settings): Promise<Date> {
  const slots = [...(kind === 'reel' ? s.reel_slots : s.image_slots)].sort();
  const { data } = await supabase.from('content_items').select('scheduled_at')
    .in('status', ['approved', 'scheduled', 'publishing', 'published']).not('scheduled_at', 'is', null)
    .gte('scheduled_at', new Date(Date.now() - 3600e3).toISOString());
  const taken = new Set((data ?? []).map((r) => Math.round(Date.parse(r.scheduled_at) / 60e3)));
  const earliest = Date.now() + 20 * 60e3;
  for (let d = 0; d < 120; d++) {
    for (const hhmm of slots) {
      const t = slotTime(d, hhmm);
      if (t.getTime() >= earliest && !taken.has(Math.round(t.getTime() / 60e3))) return t;
    }
  }
  throw new Error('No free slot in the next 120 days');
}

const kwTime = (iso?: string | null) => iso
  ? new Date(iso).toLocaleString('ar-EG', { timeZone: 'Asia/Kuwait', weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })
  : '—';

// ---------------- Telegram ----------------

async function tg<T = any>(method: string, payload: Record<string, unknown>): Promise<T> {
  const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = await res.json();
  if (!body.ok) throw new Error(`Telegram ${method}: ${body.description ?? res.status}`);
  return body.result as T;
}

// Telegram only accepts A-Z a-z 0-9 _ - in the webhook secret; derive it from the bot token
async function webhookSecret() {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`content-studio:${BOT_TOKEN}`)));
  return Array.from(hash.slice(0, 24), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function ensureTelegramWebhook(s: Settings) {
  if (!BOT_TOKEN) return;
  const url = `${Deno.env.get('SUPABASE_URL')}/functions/v1/content-studio`;
  if (s.telegram_webhook_url === url) return;
  await tg('setWebhook', { url, secret_token: await webhookSecret(), allowed_updates: ['message', 'callback_query'] });
  await supabase.from('content_settings').update({ telegram_webhook_url: url }).eq('id', 1);
  s.telegram_webhook_url = url;
}

// Send to the owner; long texts are split (Telegram caps a message at 4096 chars), buttons go on the last part.
async function send(s: Settings, text: string, itemId: string | null, extra: Record<string, unknown> = {}) {
  if (!BOT_TOKEN || !s.telegram_chat_id) return;
  const parts: string[] = [];
  let rest = text;
  while (rest.length > 3900) {
    const cut = rest.lastIndexOf('\n', 3900) > 1000 ? rest.lastIndexOf('\n', 3900) : 3900;
    parts.push(rest.slice(0, cut)); rest = rest.slice(cut);
  }
  parts.push(rest);
  for (let i = 0; i < parts.length; i++) {
    const last = i === parts.length - 1;
    const m = await tg<{ message_id: number }>('sendMessage', {
      chat_id: s.telegram_chat_id, text: parts[i], parse_mode: 'HTML', disable_web_page_preview: true, ...(last ? extra : {}),
    });
    if (itemId) await supabase.from('content_tg_messages').upsert({ message_id: m.message_id, item_id: itemId });
  }
}


// Worker identity is either an ephemeral OIDC assertion from the single private
// renderer workflow, or the separate publisher's pre-provisioned credential.
const roleKey=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const hash=async (s:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
function decode64(s:string){return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))}
async function oidc(token:string){
 try{
 const [a,b,c]=token.split('.'),decode=(s:string)=>JSON.parse(new TextDecoder().decode(decode64(s)));
 const h=decode(a),p=decode(b),t=Date.now()/1000;
 if(h.alg!=='RS256'||p.iss!=='https://token.actions.githubusercontent.com'||p.aud!=='ql-studio-render'||String(p.repository_id)!=='1495965384'||String(p.repository_owner_id)!=='178015195'||p.repository_visibility!=='private'||p.workflow_ref!=='Handasa10/ql-studio-render/.github/workflows/render.yml@refs/heads/main'||p.ref!=='refs/heads/main'||!['schedule','workflow_dispatch'].includes(p.event_name)||!(p.exp>t&&p.iat>t-600&&p.iat<t+45))return false;
 const ks=await (await fetch('https://token.actions.githubusercontent.com/.well-known/jwks')).json();
 const k=ks.keys.find((k:any)=>k.kid===h.kid);
 return !!k&&await crypto.subtle.verify("RSASSA-PKCS1-v1_5",await crypto.subtle.importKey('jwk',k,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']),decode64(c),new TextEncoder().encode(a+'.'+b));
 }catch{return false}
}
async function ctl(){const {data,error}=await supabase.from('ql_control').select('*').eq('id',1).single();if(error)throw error;return data}
const when=()=>new Date().toISOString();
const later=(n:number)=>new Date(Date.now()+60000*n).toISOString();
async function getjob(id:string){return (await supabase.from('ql_jobs').select('*').eq('id',id).maybeSingle()).data}
async function move(j:any,phase:string,patch:any={}){
 const {data,error}=await supabase.from('ql_jobs').update({...patch,phase,updated_at:when()}).eq('id',j.id).eq('phase',j.phase).eq('token',j.token).select().maybeSingle();
 if(error)throw error;return data;
}
const draft=supabase.storage.from('ql-reel-drafts');
async function mediaReady(s:Settings,it:Item,j:any){
 const {data,error}=await draft.download(j.media);if(error||!data||!data.size||data.size>47000000)throw Error('video file');
 const fd=new FormData();fd.set('chat_id',String(s.telegram_chat_id));fd.set('caption','🎬 '+it.topic+' • معاينة فقط');fd.set('video',data,'Quality-Light.mp4');fd.set('width','1080');fd.set('height','1920');fd.set('supports_streaming','true');
 const result=await(await fetch('https://api.telegram.org/bot'+BOT_TOKEN+'/sendVideo',{method:'POST',body:fd})).json();
 if(!result.ok)throw Error('preview failed');
 await supabase.from('content_tg_messages').upsert({message_id:result.result.message_id,item_id:it.id});
 await send(s,'🎬 <b>'+esc(it.topic)+'</b>\n\n'+esc(it.caption||'')+'\n\nراجع الفيديو والكابشن. الموافقة هنا بتفتح اختيار الموعد فقط. للتعديل اعمل Reply.',it.id,{reply_markup:{inline_keyboard:[[{text:'✅ موافق على الفيديو',callback_data:'cv:'+j.token}],[{text:'❌ رفض',callback_data:'cx:'+j.token}]]}});
}
async function renderAPI(s:Settings,b:any){
 if(b.action==='probe')return json({ok:true});
 if((await ctl()).engine!=='codex'||s.paused)return json({});
 if(b.action==='claim'){
  const {data}=await supabase.from('ql_jobs').select('*').eq('phase','queued').order('updated_at').limit(1).maybeSingle();
  if(!data?.plan?.cuts?.length)return json({});
  const it=await getItem(data.id);
  const {data:v}=await supabase.from('content_voices').select('id,url,status,script').eq('id',data.voice_id).eq('item_id',data.id).eq('status','approved').single();
  if(!it||it.status!=='script_approved'||!v||it.script!==v.script||it.media_url||!v.url.startsWith(Deno.env.get('SUPABASE_URL')+'/storage/v1/object/public/content-media/voices/')){await move(data,'hold');return json({})}
  const lease=crypto.randomUUID(),prefix=it.id+'/'+lease;
  const video=prefix+'.mp4',cover=prefix+'.jpg';
  const urls=await Promise.all([video,cover].map(path=>draft.createSignedUploadUrl(path)));
  if(urls.some(x=>x.error))throw Error('draft upload');
  if(!await move(data,'rendering',{token:lease,started:when(),media:video,cover}))return json({});
  return json({id:it.id,lease,variant:Number(data.plan.variant||0),cuts:data.plan.cuts,voice:v.url,video:urls[0].data!.signedUrl,cover:urls[1].data!.signedUrl});
 }
 const j=await getjob(b.id);
 if(!j||j.token!==b.lease||j.phase!=='rendering')return json({ok:false},409);
 if(b.action==='error'){await move(j,'hold');await send(s,'تعذر الرندر. الصوت محفوظ من غير تشغيل أي قالب بديل.',null);return json({ok:true})}
 if(b.action!=='done'||!(b.duration>=6&&b.duration<=105))return json({},400);
 const it=await getItem(j.id);
 if(!it||it.status!=='script_approved'||it.media_url||!await move(j,'delivering'))return json({},409);
 const upd=await supabase.from('content_items').update({status:'media_ready',media_url:'private:'+j.media,cover_url:'private:'+j.cover,duration_sec:b.duration,updated_at:when()}).eq('id',j.id).eq('status','script_approved').is('media_url',null).select('id').maybeSingle();
 if(!upd.data)return json({},409);
 const r=await move({...j,phase:'delivering'},'review');
 try{await mediaReady(s,it,r)}catch{await send(s,'المعاينة محفوظة. اطلبها تاني من /pending.',null)}
 return json({ok:true})
}

async function publishAPI(s:Settings,b:any){
 if(b.action==='alive'){
  await supabase.from('ql_control').update({worker_seen:when()}).eq('id',1);
  return json({ok:true})
 }
 const c=await ctl();
 if(b.action==='dispatch'){
  if(c.engine!=='codex'||s.paused||s.publisher!=='postora')return json({});
  const {data:j}=await supabase.from('ql_jobs').select('*').eq('phase','confirmed').order('updated_at').limit(1).maybeSingle();
  if(!j)return json({});
  const it=await getItem(j.id);
  if(!it||it.status!=='media_ready'||it.media_url!=='private:'+j.media||!j.destination?.confirmed||!it.caption||j.destination.caption!==it.caption||!j.destination.platforms?.length|| (j.destination.at?Date.parse(j.destination.at)<Date.now()+60000:Date.parse(j.updated_at)<Date.now()-600000)){
   await move(j,'review',{token:crypto.randomUUID(),destination:null});await send(s,'تغيّر الموعد أو الملف. مفيش نشر. راجع /pending.',null);return json({});
  }
  const {data:url}=await draft.createSignedUrl(j.media,900);
  if(!url||!await move(j,'sending',{started:when()}))return json({});
  return json({id:j.id,lease:j.token,video:url.signedUrl,...j.destination});
 }
 const j=await getjob(b.id);
 if(b.action!=='report'||!j||b.lease!==j.token||!['sending','scheduled','check'].includes(j.phase))return json({},409);
 const results=b.results;
 if(!Array.isArray(results)||!results.length||results.some((r:any)=>!j.destination.platforms.includes(r.platform)))return json({},400);
 const phase=results.length!==j.destination.platforms.length||results.some((r:any)=>!r.id||r.state==='failed')?'check':results.every((r:any)=>r.state==='published')?'published':'scheduled';
 if(!await move(j,phase,{result:results}))return json({},409);
 const ids=Object.fromEntries(results.filter((r:any)=>r.id).map((r:any)=>[r.platform,r.id]));
 const fields:any={platforms:j.destination.platforms,postora_post_ids:ids,scheduled_at:j.destination.at||j.started,updated_at:when(),status:phase==='check'?'failed':phase};
 if(phase==='published')fields.published_at=when();
 if(phase==='check')fields.error='Manual verification needed. Do not auto retry.';
 const {error}=await supabase.from('content_items').update(fields).eq('id',j.id).in('status',['media_ready','scheduled','failed']);if(error)throw error;
 if(j.phase!==phase)await send(s,(phase==='published'?'✅ اتأكد النشر على كل المنصات':phase==='scheduled'?'🗓️ Postora استلم الطلب، في انتظار تأكيد النشر':'⚠️ محتاج مراجعة Postora. مفيش إعادة نشر تلقائية.')+'\n'+esc((await getItem(j.id))?.topic)+'\n'+results.map((r:any)=>esc(r.platform)+' · '+esc(r.state)).join('\n'),null);
 return json({ok:true});
}
Deno.serve(async req=>{
 try{
 if(req.method!=='POST')return json({},405);
 const pub=await hash(req.headers.get('x-ql-worker')||'')===WORKER_HASH;
 const internal=await hash(req.headers.get('x-ql-service')||'')===await hash(roleKey);
 if(!pub&&!internal&&!await oidc(req.headers.get('x-render-jwt')||''))return json({},403);
 const b=await req.json(),s=await loadSettings();
 if(internal){
  if(b.action==='init'){const {data,error}=await supabase.storage.createBucket('ql-reel-drafts',{public:false,fileSizeLimit:49000000,allowedMimeTypes:['video/mp4','image/jpeg']});return json({ok:!!data||!!(await supabase.storage.getBucket('ql-reel-drafts')).data})}
  if(b.action==='preview'){const j=await getjob(b.id),it=await getItem(b.id);if(!j||!it||it.status!=='media_ready'||j.phase!=='review')return json({},409);await mediaReady(s,it,j);return json({ok:true})}
  return json({},400)
 }
 return await (pub?publishAPI(s,b):renderAPI(s,b));
 }catch(e){console.error('ql worker stage failed',e instanceof Error?e.name:'unknown');return json({ok:false},500)}
});
