const express=require("express");
const http=require("http");
const {Server}=require("socket.io");
const {randomInt,randomBytes,createHash}=require("node:crypto");
const {Pool}=require("pg");
const path=require("node:path");
const {initializeAuthSchema,registerAuthRoutes}=require("./auth");
const {applyHttpSecurity,allowSocketOrigin}=require("./http-security");

const app=express();
app.set("trust proxy",1);
applyHttpSecurity(app);
const server=http.createServer(app);
const io=new Server(server,{maxHttpBufferSize:1e6,perMessageDeflate:false,connectTimeout:10000,allowRequest:(req,callback)=>allowSocketOrigin(req,(error,allowed)=>{
 if(!allowed&&typeof app.locals.securityAudit==="function")void app.locals.securityAudit(req,"security.socket_origin","blocked",{reason:"origin_rejected"});
 callback(error,allowed);
})});
app.set("io",io);
const PORT=process.env.PORT||3000;
const db=process.env.DATABASE_URL?new Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.DATABASE_SSL==="disable"?false:{rejectUnauthorized:false}}):null;
const rooms=new Map();
const rateBuckets=new Map();
const DICE=new Set([4,6,8,10,12,20,100]);
const RESUME_WINDOW_MS=30_000;
const MAX_ROOMS=200;
const MAX_PLAYERS_PER_ROOM=20;
const chars="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
let rateChecks=0;
let persistQueue=Promise.resolve();

// Bloqueio global de contas penalizadas: páginas, arquivos estáticos e APIs.
app.use(async(req,res,next)=>{
 const raw=(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("anitos_session="))?.slice("anitos_session=".length)||"";
 if(!raw||!db||req.path==="/suspended")return next();
 try{
  let token=raw;try{token=decodeURIComponent(raw)}catch{}
  if(!/^[a-f0-9]{64}$/.test(token))return next();
  const hash=createHash("sha256").update(token).digest("hex");
  const result=await db.query(
   "SELECT u.id,u.moderation_status,u.account_status,u.suspended_until FROM anitos_sessions s JOIN anitos_users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now()",
   [hash]
  );
  const account=result.rows[0];
  if(!account)return next();
  if(account.account_status==="deactivated"){
   res.setHeader("Cache-Control","no-store, no-cache, must-revalidate, private");
   if(req.path.startsWith("/api/"))return res.status(403).json({error:"Esta conta está desativada. Entre novamente para reativá-la."});
   return res.redirect(302,"/login.html");
  }
  if(account.moderation_status==="suspended"&&account.suspended_until&&new Date(account.suspended_until)<=new Date()){
   await db.query("UPDATE anitos_users SET moderation_status='active',suspended_until=NULL,moderation_reason=NULL WHERE id=$1",[account.id]);
   return next();
  }
  const blocked=account.moderation_status==="banned"||(account.moderation_status==="suspended"&&(!account.suspended_until||new Date(account.suspended_until)>new Date()));
  if(!blocked)return next();
  res.setHeader("Cache-Control","no-store, no-cache, must-revalidate, private");
  if(req.path.startsWith("/api/"))return res.status(403).json({error:account.moderation_status==="banned"?"Esta conta foi banida pela equipe de moderação.":"Esta conta está suspensa pela equipe de moderação."});
  return res.redirect(302,"/suspended");
 }catch(err){
  console.error("[moderation] Falha no bloqueio global:",err.message);
  return res.status(503).send("Não foi possível validar o status da conta. Tente novamente.");
 }
});

registerAuthRoutes(app,express,db);

// Página exclusiva para contas suspensas ou banidas.
const escapeModerationHtml=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
app.get("/suspended",async(req,res)=>{
 try{
  if(!db)return res.redirect(302,"/login.html");
  const raw=(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("anitos_session="))?.slice("anitos_session=".length)||"";
  let token=raw;try{token=decodeURIComponent(raw)}catch{}
  if(!/^[a-f0-9]{64}$/.test(token))return res.redirect(302,"/login.html");
  const hash=createHash("sha256").update(token).digest("hex");
  const found=await db.query(
   "SELECT u.id,u.moderation_status,u.suspended_until,u.moderation_reason FROM anitos_sessions s JOIN anitos_users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now()",
   [hash]
  );
  const account=found.rows[0];
  if(!account)return res.redirect(302,"/login.html");
  if(account.moderation_status==="suspended"&&account.suspended_until&&new Date(account.suspended_until)<=new Date()){
   await db.query("UPDATE anitos_users SET moderation_status='active',suspended_until=NULL,moderation_reason=NULL WHERE id=$1",[account.id]);
   return res.redirect(302,"/home");
  }
  const banned=account.moderation_status==="banned";
  const suspended=account.moderation_status==="suspended"&&(!account.suspended_until||new Date(account.suspended_until)>new Date());
  if(!banned&&!suspended)return res.redirect(302,"/home");
  const notice=await db.query("SELECT metadata,created_at FROM anitos_user_notices WHERE user_id=$1 AND notice_type IN ('moderation_warning','moderation_penalty') ORDER BY created_at DESC LIMIT 1",[account.id]);
  const metadata=notice.rows[0]?.metadata||{};
  const reviewedAt=metadata.reviewedAt||notice.rows[0]?.created_at||null;
  const reviewedText=reviewedAt?new Date(reviewedAt).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"}):"Não informado";
  const period=banned?"Permanente":metadata.suspensionDays?metadata.suspensionDays+" dias":account.suspended_until?Math.max(1,Math.ceil((new Date(account.suspended_until)-new Date(notice.rows[0]?.created_at||Date.now()))/86400000))+" dias":"Indeterminado";
  const note=metadata.moderatorNote||account.moderation_reason||"Não informada.";
  const reason=metadata.reportReason||"Não informada.";
  const transcript=metadata.reportDetails||"Não fornecida.";
  const heading=banned?"Conta Banida":"Conta Suspensa";
  const windowTitle=banned?"BANIMENTO":"SUSPENSÃO";
  const intro=banned?"Nossos moderadores determinaram que seu comportamento na Anitope Network violou nossos Termos de Uso.":"Nossos moderadores determinaram que seu comportamento na Anitope Network violou nossos Termos de Uso.";
  const footer=banned?"Esteja longe dos nossos serviços e comunidade para que RPGs possam ser divertidos para todos.":"Esteja por dentro dos nossos guias e comunidade para que RPGs possam ser divertidos para todos.";
  const finalText=banned?"Sua conta foi finalizada.":"Sua conta foi penalizada.";
  res.setHeader("Cache-Control","no-store, no-cache, must-revalidate, private");
  res.type("html").send(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${heading} — Anitope Network</title><style>
  @import url('https://fonts.googleapis.com/css2?family=VT323&display=swap');
  :root{--win:#c0c0c0;--light:#fff;--dark:#808080;--black:#000;--blue:#000080;--cyan:#05ffa1;--teal:#008080}
  *{box-sizing:border-box}html{min-height:100%;background:var(--teal)}
  body{margin:0;min-height:100vh;overflow-x:hidden;background:linear-gradient(180deg,var(--teal),#000033);font-family:'VT323',monospace;font-size:22px;color:#111;padding:20px;display:grid;place-items:center;position:relative}
  body:before,body:after{content:"";position:fixed;inset:0;pointer-events:none;background:linear-gradient(rgba(18,16,16,0) 50%,rgba(0,0,0,.25) 50%);background-size:100% 4px}
  body:before{z-index:10005;animation:scroll-lines 8s linear infinite}body:after{z-index:10004}
  @keyframes scroll-lines{0%{background-position:0 0}100%{background-position:0 100%}}
  @media(prefers-reduced-motion:reduce){body:before{animation:none}}
  main{position:relative;z-index:1;width:min(760px,100%);max-height:calc(100vh - 40px);overflow:auto;background:var(--win);border:3px solid;border-color:var(--light) var(--black) var(--black) var(--light);box-shadow:9px 9px 0 rgba(0,0,0,.4)}
  header{background:linear-gradient(90deg,var(--blue),#1084d0);color:#fff;padding:8px 14px;font:700 25px/1 "VT323",monospace;letter-spacing:.04em;text-shadow:1px 1px #000}
  article{padding:20px;line-height:1.35}h1{font-size:32px;color:var(--blue);margin:0 0 12px}p{margin:8px 0}.meta{font-size:18px;color:#333}.section{margin:16px 0}.section strong{display:block;margin-bottom:5px}.section p{white-space:pre-wrap;overflow-wrap:anywhere;margin:0}.rule{border:0;border-top:1px solid #777;border-bottom:1px solid #fff;margin:16px 0}.footer{margin-top:20px}
  </style></head><body><main><header>${windowTitle}</header><article><h1>${heading}</h1><p>${intro}</p><p class="meta">Revisão: ${escapeModerationHtml(reviewedText)} - Horário de Brasília</p><p class="meta">Período: ${escapeModerationHtml(period)}</p><hr class="rule"><div class="section"><strong>Nota do moderador:</strong><p>${escapeModerationHtml(note)}</p></div><div class="section"><strong>Razão:</strong><p>${escapeModerationHtml(reason)}</p></div><div class="section"><strong>Transcrição:</strong><p>${escapeModerationHtml(transcript)}</p></div><hr class="rule"><p class="footer">${footer}</p><p><strong>${finalText}</strong></p></article></main></body></html>`);
 }catch(err){console.error("[moderation] Falha ao exibir bloqueio:",err.message);return res.status(503).send("Não foi possível carregar a tela de moderação. Tente novamente.");}
});

// Recursos do lobby RGN legado.
app.use("/img",express.static(path.join(__dirname,"img")));

// ANITOPEBOARD: resolva a página principal antes do middleware estático.
// Isso evita que o redirect automático de diretório do express.static interfira
// na rota raiz do dashboard. Os arquivos de img/ e aud/ continuam estáticos.
const boardDir=path.join(__dirname,"AnitOS '89");
const sendAnitopeBoard=(_q,r)=>{
 r.setHeader("Cache-Control","no-store, no-cache, must-revalidate, private");
 r.sendFile(path.join(__dirname,"public","board.html"));
};
// Os dois caminhos servem o dashboard diretamente e preservam ?campaign=...
app.get("/anitopeboard",sendAnitopeBoard);
app.get("/anitopeboard/",sendAnitopeBoard);
app.use("/anitopeboard",express.static(boardDir));

app.get("/health",(_q,r)=>r.json({ok:true}));
app.get("/account",(_q,r)=>r.redirect(302,"/login.html"));
app.get("/login.html",(_q,r)=>r.sendFile(path.join(__dirname,"public","login.html")));
app.get("/home",(_q,r)=>{r.setHeader("Cache-Control","no-store, no-cache, must-revalidate, private");r.sendFile(path.join(__dirname,"public","home.html"));});
app.get("/mailbox",(_q,r)=>{r.setHeader("Cache-Control","no-store, no-cache, must-revalidate, private");r.setHeader("Pragma","no-cache");r.setHeader("Expires","0");r.sendFile(path.join(__dirname,"public","mail.html"));});
app.get("/notifications",(_q,r)=>r.redirect(302,"/mailbox"));
app.get("/campaigns",(_q,r)=>{r.setHeader("Cache-Control","no-store, no-cache, must-revalidate, private");r.sendFile(path.join(__dirname,"public","campaigns.html"));});
app.get("/chat",(_q,r)=>{r.setHeader("Cache-Control","no-store, no-cache, must-revalidate, private");r.redirect(302,"/home?openChat=1");});
app.get("/friends",(_q,r)=>r.sendFile(path.join(__dirname,"public","friends.html")));
app.get("/community",(_q,r)=>r.sendFile(path.join(__dirname,"public","community.html")));
app.get("/community/:id",(_q,r)=>r.sendFile(path.join(__dirname,"public","community.html")));
app.get("/home.html",(q,r)=>r.redirect(302,"/home"+(q.url.includes("?")?q.url.slice(q.url.indexOf("?")):"")));
app.get("/mail.html",(_q,r)=>r.redirect(302,"/mailbox"));
app.get("/profiles",(_q,r)=>r.sendFile(path.join(__dirname,"public","profiles.html")));
app.get("/settings",(_q,r)=>{r.setHeader("Cache-Control","no-store, no-cache, must-revalidate, private");r.sendFile(path.join(__dirname,"public","settings.html"));});
app.get("/profiles/:username",(_q,r)=>r.sendFile(path.join(__dirname,"public","profiles.html")));
app.get("/home_old.html",(_q,r)=>r.redirect(302,"/home"));
app.get("/blog.html",(_q,r)=>r.redirect(302,"/home"));
app.get("/board.html",(_q,r)=>r.sendFile(path.join(__dirname,"public","board.html")));
app.get("/room.html",async(q,r)=>{
 try{
  if(!db)return r.redirect(302,"/login.html");
  const raw=(q.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("anitos_session="))?.slice("anitos_session=".length)||"";
  let token="";try{token=decodeURIComponent(raw)}catch{}
  if(!/^[a-f0-9]{64}$/.test(token))return r.redirect(302,"/login.html");
  const hash=createHash("sha256").update(token).digest("hex");
  const session=await db.query("SELECT 1 FROM anitos_sessions WHERE token_hash=$1 AND expires_at>now()",[hash]);
  if(!session.rows[0])return r.redirect(302,"/login.html");
  return r.sendFile(path.join(__dirname,"public","room.html"));
 }catch(err){console.error("[auth] Falha ao proteger RGN:",err.message);return r.redirect(302,"/login.html")}
});
app.get("/tabletop.html",async(q,r)=>{
 try{
  if(!db)return r.redirect(302,"/login.html");
  const raw=(q.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("anitos_session="))?.slice("anitos_session=".length)||"";
  let token="";try{token=decodeURIComponent(raw)}catch{}
  if(!/^[a-f0-9]{64}$/.test(token))return r.redirect(302,"/login.html");
  const hash=createHash("sha256").update(token).digest("hex");
  const session=await db.query("SELECT u.id,u.account_status,u.moderation_status,u.suspended_until FROM anitos_sessions s JOIN anitos_users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now()",[hash]);
  const account=session.rows[0];
  if(!account||account.account_status!=="active"||account.moderation_status==="banned"||(account.moderation_status==="suspended"&&(!account.suspended_until||new Date(account.suspended_until)>new Date())))return r.redirect(302,"/login.html");
  const campaignId=String(q.query.campaign||"").trim();
  if(!/^[a-zA-Z0-9_-]{1,100}$/.test(campaignId))return r.redirect(302,"/campaigns?reason=select-campaign");
  const access=await db.query("SELECT c.id FROM anitos_campaigns c LEFT JOIN anitos_campaign_members m ON m.campaign_id=c.id AND m.user_id=$1 WHERE c.id=$2 AND (c.owner_id=$1 OR m.user_id=$1) LIMIT 1",[account.id,campaignId]);
  if(!access.rows[0])return r.redirect(302,"/campaigns?reason=no-access");
  r.setHeader("Cache-Control","no-store, no-cache, must-revalidate, private");
  return r.sendFile(path.join(__dirname,"public","tabletop.html"));
 }catch(err){console.error("[auth] Falha ao proteger Tabletop:",err.message);return r.redirect(302,"/campaigns?reason=tabletop-access")}
});
app.get("/rgn",(_q,r)=>r.redirect(302,"/room.html"));

// Sirva scripts, imagens, estilos e demais recursos públicos do diretório public/.
// As rotas explícitas das páginas acima mantêm prioridade sobre os arquivos estáticos.
app.use(express.static(path.join(__dirname,"public"),{index:false}));

app.get("/",(_q,r)=>r.redirect(302,"/home"));

function code(){
 let c;
 do{c=[...randomBytes(5)].map(b=>chars[b%chars.length]).join("")}while(rooms.has(c));
 return c;
}
function name(v,f="Jogador"){
 return String(v||"").trim().replace(/\s+/g," ").slice(0,24)||f;
}
function state(r){
 return {
  code:r.code,
  title:r.title,
  players:[...r.players.values()].map(p=>({
   id:p.id,name:p.name,admin:p.admin,connected:p.connected
  })),
  campaignId:r.campaignId||null,
  rolls:r.rolls.slice(0,100),
  chat:Array.isArray(r.chat)?r.chat.slice(-100):[]
 };
}
function sync(r){io.to(r.code).emit("room:state",state(r))}
function snapshot(){
 return [...rooms.values()].map(r=>({
  code:r.code,title:r.title,campaignId:r.campaignId||null,rolls:r.rolls,chat:Array.isArray(r.chat)?r.chat.slice(-100):[],bannedNames:[...(r.bannedNames||[])],
  players:[...r.players.values()].map(p=>({
   id:p.id,recoveryToken:p.recoveryToken,name:p.name,admin:p.admin,connected:p.connected
  }))
 }));
}
function persistState(){
 if(!db)return;
 persistQueue=persistQueue.then(async()=>{
  await db.query(`INSERT INTO anitos_state(id,state,updated_at) VALUES(1,$1::jsonb,NOW()) ON CONFLICT(id) DO UPDATE SET state=EXCLUDED.state,updated_at=NOW()`,[JSON.stringify(snapshot())]);
 }).catch(e=>console.error("[persistence] Não foi possível salvar o estado:",e.message));
}
async function initializePersistence(){
 if(!db){console.warn("[persistence] DATABASE_URL não definido; usando apenas memória.");return;}
 await db.query(`CREATE TABLE IF NOT EXISTS anitos_state(id smallint PRIMARY KEY CHECK(id=1),state jsonb NOT NULL,updated_at timestamptz NOT NULL DEFAULT NOW())`);
 await initializeAuthSchema(db);
 const mailDiagnostics=await db.query("SELECT count(*)::int AS total, count(*) FILTER (WHERE category='site')::int AS site, count(*) FILTER (WHERE category<>'site' OR category IS NULL)::int AS other FROM anitos_mail_updates");
 const migrationDiagnostics=await db.query("SELECT version FROM anitos_schema_migrations WHERE version ~ '^[0-9]+_' ORDER BY version");
 console.log("[mail-diagnostics] Banco inicializado:",JSON.stringify({updates:mailDiagnostics.rows[0]||{total:0,site:0,other:0},migrations:migrationDiagnostics.rows.map(row=>row.version).filter(version=>/^000[789]_/.test(version)||/^001[01]_/.test(version))}));
 await db.query(`CREATE TABLE IF NOT EXISTS anitos_room_sessions (room_code text PRIMARY KEY, user_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE, created_at timestamptz NOT NULL DEFAULT NOW())`);
 await db.query("CREATE INDEX IF NOT EXISTS anitos_room_sessions_user_created_idx ON anitos_room_sessions(user_id,created_at DESC)");
 const result=await db.query("SELECT state FROM anitos_state WHERE id=1");
 const saved=result.rows[0]?.state;
 if(Array.isArray(saved)){
  for(const data of saved){
   if(!data||typeof data.code!=="string"||!Array.isArray(data.players))continue;
   const r={code:data.code,title:String(data.title||"Sessão sem título").slice(0,36),campaignId:typeof data.campaignId==="string"?data.campaignId:null,players:new Map(),rolls:Array.isArray(data.rolls)?data.rolls.slice(0,100):[],chat:Array.isArray(data.chat)?data.chat.slice(-100):[],bannedNames:new Set(Array.isArray(data.bannedNames)?data.bannedNames:[])};
   for(const old of data.players){
    if(!old||typeof old.id!=="string"||typeof old.recoveryToken!=="string")continue;
    const p={id:old.id,recoveryToken:old.recoveryToken,name:name(old.name),admin:Boolean(old.admin),connected:false,socketId:null,resumeTimer:null,resumeExpiresAt:Date.now()+RESUME_WINDOW_MS};
    r.players.set(p.id,p);
   }
   if(r.players.size){rooms.set(r.code,r);for(const p of r.players.values())expireDisconnectedPlayer(r,p);}
  }
 }
 persistState();
 console.log("[persistence] Estado carregado do Supabase; sessões desconectadas podem ser recuperadas por 30 segundos.");
}
function error(s,m){s.emit("app:error",m)}
function allowEvent(s,event,limit,windowMs,scope="socket"){
 const now=Date.now();
 const check=(bucketScope,identity,max)=>{
  const key=bucketScope+":"+identity+":"+event;
  let bucket=rateBuckets.get(key);
  if(!bucket||now-bucket.start>=windowMs){bucket={start:now,count:0};rateBuckets.set(key,bucket);}
  if(bucket.count>=max)return false;
  bucket.count++;return true;
 };
 const socketAllowed=scope!=="socket"||check("socket",s.id,limit);
 const ipLimit=Math.max(limit*4,scope==="ip"?limit:limit*4);
 const ipAllowed=scope==="ip"?check("ip",s.handshake.address||"unknown",limit):check("ip",s.handshake.address||"unknown",ipLimit);
 if(!socketAllowed||!ipAllowed){error(s,"Muitas ações em pouco tempo. Aguarde um instante e tente novamente.");return false;}
 if(rateBuckets.size>10000){for(const [key,bucket] of rateBuckets)if(now-bucket.start>120000)rateBuckets.delete(key);}
 if(++rateChecks%250===0){for(const [key,bucket] of rateBuckets)if(now-bucket.start>120000)rateBuckets.delete(key);}
 return true;
}
function promoteAdmin(r){
 if([...r.players.values()].some(p=>p.admin))return;
 const next=[...r.players.values()].find(p=>p.connected)||r.players.values().next().value;
 if(next)next.admin=true;
}
function removePlayer(r,p){
 if(p.resumeTimer)clearTimeout(p.resumeTimer);
 r.players.delete(p.id);
 if(!r.players.size){rooms.delete(r.code);if(db)void db.query("DELETE FROM anitos_tabletop_room_audio_playback WHERE room_code=$1",[r.code]).catch(()=>{});persistState();return}
 promoteAdmin(r);
 sync(r);
 persistState();
}
function leave(s){
 const c=s.data.roomCode,playerId=s.data.playerId,r=rooms.get(c);
 if(c)s.leave(c);
 if(r?.campaignId)s.leave("tabletop:campaign:"+r.campaignId);
 s.data.roomCode=null;
 s.data.playerId=null;
 if(!c||!playerId)return;
 const p=r?.players.get(playerId);
 if(r&&p)removePlayer(r,p);
}
function findPlayerByToken(token){
 for(const r of rooms.values()){
  for(const p of r.players.values()){
   if(p.recoveryToken===token)return {room:r,player:p};
  }
 }
 return null;
}
function joinedPayload(r,p){
 return {...state(r),playerId:p.id,recoveryToken:p.recoveryToken};
}
function connectPlayer(s,r,p){
 if(p.resumeTimer)clearTimeout(p.resumeTimer);
 p.resumeTimer=null;
 p.resumeExpiresAt=null;
 p.connected=true;
 p.socketId=s.id;
 s.join(r.code);
 s.data.roomCode=r.code;
 s.data.playerId=p.id;
 s.emit("room:joined",joinedPayload(r,p));
 sync(r);
 persistState();
}
function expireDisconnectedPlayer(r,p){
 if(p.resumeTimer)clearTimeout(p.resumeTimer);
 p.resumeExpiresAt=Date.now()+RESUME_WINDOW_MS;
 p.resumeTimer=setTimeout(()=>{
  if(rooms.get(r.code)!==r||r.players.get(p.id)!==p||p.connected)return;
  removePlayer(r,p);
 },RESUME_WINDOW_MS);
 if(p.resumeTimer.unref)p.resumeTimer.unref();
}

io.use(async(socket,next)=>{
 try{
  const raw=(socket.handshake.headers.cookie||"").split(";").map(x=>x.trim()).map(x=>x.startsWith("anitos_session=")?x.slice(15):"").find(Boolean)||"";
  if(raw&&db){
   let token=raw;try{token=decodeURIComponent(raw)}catch{}
   if(!/^[a-f0-9]{64}$/.test(token))return next(new Error("Sessão inválida."));
   const hash=createHash("sha256").update(token).digest("hex");
   const result=await db.query("SELECT u.id,u.moderation_status,u.account_status,u.suspended_until FROM anitos_sessions s JOIN anitos_users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now()",[hash]);
   const account=result.rows[0];
   if(account){
    if(account.account_status==="deactivated")return next(new Error("Conta desativada. Entre novamente para reativá-la."));
    if(account.moderation_status==="banned"||(account.moderation_status==="suspended"&&(!account.suspended_until||new Date(account.suspended_until)>new Date())))return next(new Error("Conta suspensa ou banida. Acesse somente a tela de moderação."));
    if(account.moderation_status==="suspended"&&account.suspended_until&&new Date(account.suspended_until)<=new Date())await db.query("UPDATE anitos_users SET moderation_status='active',suspended_until=NULL,moderation_reason=NULL WHERE id=$1",[account.id]);
    socket.data.userId=account.id;
   }
  }
  next();
 }catch(err){next(new Error("Não foi possível validar a sessão da conta."))}
});
async function canAccessCampaign(userId,campaignId){
 if(!db||!userId||!campaignId)return false;
 const result=await db.query("SELECT c.id FROM anitos_campaigns c LEFT JOIN anitos_campaign_members m ON m.campaign_id=c.id AND m.user_id=$1 WHERE c.id=$2 AND (c.owner_id=$1 OR m.user_id=$1) LIMIT 1",[userId,campaignId]);
 return Boolean(result.rows[0]);
}

const tabletopPresence = new Map();
function tabletopPresenceStatus(entry, now = Date.now()) {
 if(entry.sessions.size) return [...entry.sessions.values()].some(session=>session.active&&now-session.lastActivity<45_000) ? "online" : "inactive";
 return entry.disconnectedAt && now-entry.disconnectedAt<30_000 ? "reconnecting" : "disconnected";
}
function broadcastTabletopPresence(campaignId) {
 const members=tabletopPresence.get(campaignId);
 if(!members)return;
 const now=Date.now();
 const participants=[];
 for(const [userId,entry] of members){
  const status=tabletopPresenceStatus(entry,now);
  if(status==="disconnected"&&now-entry.disconnectedAt>5*60_000){members.delete(userId);continue;}
  participants.push({user_id:userId,display_name:entry.displayName,status,last_seen:entry.lastSeen});
 }
 if(!members.size)tabletopPresence.delete(campaignId);
 else io.to("tabletop:campaign:"+campaignId).emit("tabletop:presence:update",{campaign_id:campaignId,participants});
}
async function registerTabletopPresence(socket,campaignId) {
 const userId=socket.data.userId;
 if(!userId)return false;
 const user=await db.query("SELECT coalesce(nullif(trim(display_name),''),employee_name,username) AS display_name FROM anitos_users WHERE id=$1 AND account_status='active' LIMIT 1",[userId]);
 if(!user.rows[0])return false;
 let members=tabletopPresence.get(campaignId);
 if(!members){members=new Map();tabletopPresence.set(campaignId,members);}
 let entry=members.get(userId);
 if(!entry){entry={userId,displayName:user.rows[0].display_name,sessions:new Map(),lastSeen:Date.now(),disconnectedAt:null,cleanupTimer:null};members.set(userId,entry);}
 if(entry.cleanupTimer){clearTimeout(entry.cleanupTimer);entry.cleanupTimer=null;}
 entry.displayName=user.rows[0].display_name;
 entry.sessions.set(socket.id,{active:true,lastActivity:Date.now()});
 entry.lastSeen=Date.now();entry.disconnectedAt=null;
 if(!socket.data.tabletopCampaigns)socket.data.tabletopCampaigns=new Set();
 socket.data.tabletopCampaigns.add(campaignId);
 broadcastTabletopPresence(campaignId);
 return true;
}
function removeTabletopPresenceSocket(socket) {
 for(const campaignId of socket.data.tabletopCampaigns||[]){
  const members=tabletopPresence.get(campaignId),entry=members?.get(socket.data.userId);
  if(!entry)continue;
  entry.sessions.delete(socket.id);
  entry.lastSeen=Date.now();
  if(!entry.sessions.size){
   entry.disconnectedAt=Date.now();
   if(entry.cleanupTimer)clearTimeout(entry.cleanupTimer);
   entry.cleanupTimer=setTimeout(()=>{
    const current=tabletopPresence.get(campaignId)?.get(socket.data.userId);
    if(current!==entry||current.sessions.size)return;
    broadcastTabletopPresence(campaignId);
    current.cleanupTimer=setTimeout(()=>{
     const latest=tabletopPresence.get(campaignId);
     if(latest?.get(socket.data.userId)===current&&!current.sessions.size){
      latest.delete(socket.data.userId);
      if(!latest.size)tabletopPresence.delete(campaignId);
      else broadcastTabletopPresence(campaignId);
     }
    },5*60_000);
    if(current.cleanupTimer.unref)current.cleanupTimer.unref();
   },30_000);
   if(entry.cleanupTimer.unref)entry.cleanupTimer.unref();
  }
  broadcastTabletopPresence(campaignId);
 }
 socket.data.tabletopCampaigns?.clear();
}

io.on("connection",s=>{
 s.on("tabletop:presence:heartbeat",payload=>{
  if(!allowEvent(s,"tabletop:presence:heartbeat",10,60_000))return;
  const campaignId=String(payload?.campaignId||"");
  if(!s.data.userId||!s.data.tabletopCampaigns?.has(campaignId))return;
  const entry=tabletopPresence.get(campaignId)?.get(s.data.userId);
  const session=entry?.sessions.get(s.id);
  if(!session)return;
  session.active=payload?.active!==false;
  session.lastActivity=Date.now();
  entry.lastSeen=Date.now();
  broadcastTabletopPresence(campaignId);
 });

 s.on("tabletop:campaign:join",async(payload,ack)=>{
  if(!allowEvent(s,"tabletop:campaign:join",20,60_000))return;
  if(!s.data.userId||!db){if(typeof ack==="function")ack({success:false,error:"Entre na sua conta para acessar a campanha."});return}
  const campaignId=String(payload?.campaignId||"");
  if(!/^[a-zA-Z0-9_-]{1,100}$/.test(campaignId)){if(typeof ack==="function")ack({success:false,error:"Campanha inválida."});return}
  try{
   if(!await canAccessCampaign(s.data.userId,campaignId)){if(typeof ack==="function")ack({success:false,error:"Campanha não encontrada ou sem permissão."});return}
   s.join("tabletop:campaign:"+campaignId);
   await registerTabletopPresence(s,campaignId);
   if(typeof ack==="function")ack({success:true,campaignId});
  }catch(error){
   console.error("[tabletop] Falha ao entrar no canal da campanha:",error.message);
   if(typeof ack==="function")ack({success:false,error:"Não foi possível sincronizar a campanha."});
  }
 });
 s.on("tabletop:join",async(payload,ack)=>{
  if(!allowEvent(s,"tabletop:join",20,60_000))return;
  if(!s.data.userId||!db){if(typeof ack==="function")ack({success:false,error:"Entre na sua conta para acessar a mesa."});return}
  const mapId=String(payload?.mapId||"");
  if(!/^[a-zA-Z0-9_-]{1,100}$/.test(mapId)){if(typeof ack==="function")ack({success:false,error:"Mapa inválido."});return}
  try{
   const result=await db.query("SELECT campaign_id FROM anitos_tabletop_maps WHERE id=$1 LIMIT 1",[mapId]);
   const map=result.rows[0];
   if(!map||!await canAccessCampaign(s.data.userId,map.campaign_id)){if(typeof ack==="function")ack({success:false,error:"Mapa não encontrado ou sem permissão."});return}
   s.join("tabletop:map:"+mapId+":all");
   s.join("tabletop:map:"+mapId+":user:"+s.data.userId);
   s.join("tabletop:campaign:"+map.campaign_id);
   if(typeof ack==="function")ack({success:true,mapId});
  }catch(error){
   console.error("[tabletop] Falha ao entrar no canal do mapa:",error.message);
   if(typeof ack==="function")ack({success:false,error:"Não foi possível conectar à mesa."});
  }
 });
 s.on("tabletop:leave",payload=>{
  if(!allowEvent(s,"tabletop:leave",30,60_000))return;
  const mapId=String(payload?.mapId||"");
  if(!/^[a-zA-Z0-9_-]{1,100}$/.test(mapId))return;
  s.leave("tabletop:map:"+mapId+":all");
  if(s.data.userId)s.leave("tabletop:map:"+mapId+":user:"+s.data.userId);
 });
 if(s.data.userId)s.join("chat:user:"+s.data.userId);
 s.on("system:ping",(_sentAt,ack)=>{if(!allowEvent(s,"system:ping",30,60_000))return;if(typeof ack==="function")ack(Date.now())});
 s.on("room:create",async p=>{
  if(!allowEvent(s,"room:create",3,60_000))return;
  if(rooms.size>=MAX_ROOMS)return error(s,"O servidor atingiu o limite de salas. Tente novamente mais tarde.");
  if(!db||!s.data.userId)return error(s,"Entre na sua conta e ative o ANITOS PREMIUM para criar salas.");
  const membership=await db.query("SELECT is_premium FROM anitos_users WHERE id=$1",[s.data.userId]);
  if(!membership.rows[0]?.is_premium)return error(s,"Criar salas é um privilégio Premium. Ative sua chave em Seja Membro no menu inicial.");
  const campaignId=String(p?.campaignId||"").trim();
  if(campaignId&&!await canAccessCampaign(s.data.userId,campaignId))return error(s,"Entre na campanha com sua conta antes de criar uma sala.");
  leave(s);
  const c=code();
  try{await db.query("INSERT INTO anitos_room_sessions(room_code,user_id) VALUES($1,$2)",[c,s.data.userId]);}
  catch(err){console.error("[sessions] Falha ao registrar sala criada:",err.message);return error(s,"Não foi possível registrar a sessão. Tente novamente.");}
  const r={
   code:c,
   title:String(p?.title||"Sessão sem título").trim().slice(0,36)||"Sessão sem título",
   campaignId:campaignId||null,
   players:new Map(),
   rolls:[],
   chat:[],
   bannedNames:new Set()
  };
  const player={
   id:randomBytes(12).toString("hex"),
   recoveryToken:randomBytes(32).toString("hex"),
   name:name(p?.name,"Mestre"),
   admin:true,
   connected:true,
   socketId:s.id,
   resumeTimer:null,
   resumeExpiresAt:null
  };
  r.players.set(player.id,player);
  rooms.set(c,r);
  connectPlayer(s,r,player);
 });
 s.on("room:join",async p=>{
  if(!allowEvent(s,"room:join",10,60_000))return;
  if(!db||!s.data.userId)return error(s,"Entre na sua conta para acessar o RGN.");
  const c=String(p?.code||"").trim().toUpperCase(),r=rooms.get(c);
  if(!r)return error(s,"Sala não encontrada. Confira o código.");
  const requestedCampaignId=String(p?.campaignId||"").trim();
  if(r.campaignId){if(requestedCampaignId!==r.campaignId)return error(s,"Esta sala pertence a uma campanha. Abra-a pelo menu da campanha correta.");if(!await canAccessCampaign(s.data.userId,r.campaignId))return error(s,"Você não tem acesso a esta campanha com a conta atual.")}else if(requestedCampaignId)return error(s,"Esta sala não pertence à campanha selecionada.");
  const joiningName=name(p?.name).toLocaleLowerCase("pt-BR");
  if(r.bannedNames?.has(joiningName))return error(s,"Este nome foi banido desta sala. Entre em contato com o mestre.");
  if(r.players.size>=MAX_PLAYERS_PER_ROOM)return error(s,"Esta sala atingiu o limite de 20 jogadores.");
  leave(s);
  const player={
   id:randomBytes(12).toString("hex"),
   recoveryToken:randomBytes(32).toString("hex"),
   name:name(p?.name),
   admin:false,
   connected:true,
   socketId:s.id,
   resumeTimer:null,
   resumeExpiresAt:null
  };
  r.players.set(player.id,player);
  connectPlayer(s,r,player);
 });
 s.on("room:resume",async p=>{
  if(!allowEvent(s,"room:resume",5,60_000))return;
  if(!db||!s.data.userId){s.emit("room:resume:failed","Entre na sua conta para acessar o RGN.");return;}
  const token=String(p?.token||"");
  if(!/^[a-f0-9]{64}$/.test(token)){
   s.emit("room:resume:failed","Não foi possível recuperar a sessão. Entre novamente pelo lobby.");
   return;
  }
  const found=findPlayerByToken(token);
  if(!found){
   s.emit("room:resume:failed","A sala não existe mais ou o prazo de reconexão expirou. Entre novamente pelo lobby.");
   return;
  }
  const {room:r,player}=found;
  const requestedCampaignId=String(p?.campaignId||"").trim();
  if(r.campaignId){if(requestedCampaignId!==r.campaignId||!await canAccessCampaign(s.data.userId,r.campaignId)){s.emit("room:resume:failed","Esta sessão pertence a outra campanha ou sua conta não tem mais acesso.");return}}else if(requestedCampaignId){s.emit("room:resume:failed","A sessão recuperada não pertence à campanha selecionada.");return}
  if(player.connected){
   error(s,"Esta sessão já está conectada em outra aba ou dispositivo.");
   return;
  }
  if(!player.resumeExpiresAt||player.resumeExpiresAt<=Date.now()){
   removePlayer(r,player);
   s.emit("room:resume:failed","O prazo de reconexão expirou. Entre novamente pelo lobby.");
   return;
  }
  connectPlayer(s,r,player);
 });
 s.on("room:audio:join",async(_payload,ack)=>{
  if(!allowEvent(s,"room:audio:join",12,60_000))return;
  const r=rooms.get(s.data.roomCode),pl=r?.players.get(s.data.playerId);
  if(!r||!pl||!pl.connected||pl.socketId!==s.id){if(typeof ack==="function")ack({success:false,error:"Entre em uma Room antes de carregar o áudio."});return;}
  if(!r.campaignId||!s.data.userId||!await canAccessCampaign(s.data.userId,r.campaignId)){if(typeof ack==="function")ack({success:false,error:"Esta Room não está vinculada a uma campanha acessível."});return;}
  try{
   const [tracks,folders,playback]=await Promise.all([
    db.query("SELECT id,title,mime_type,file_size,duration_seconds,folder_id FROM anitos_tabletop_audio_tracks WHERE campaign_id=$1 ORDER BY created_at DESC",[r.campaignId]),
    db.query("SELECT id,name,created_at FROM anitos_tabletop_audio_folders WHERE campaign_id=$1 ORDER BY name COLLATE \"C\" ASC",[r.campaignId]),
    db.query("SELECT p.*,t.title AS track_title,t.duration_seconds,now() AS server_now FROM anitos_tabletop_room_audio_playback p LEFT JOIN anitos_tabletop_audio_tracks t ON t.id=p.track_id WHERE p.room_code=$1 LIMIT 1",[r.code])
   ]);
   s.join("tabletop:campaign:"+r.campaignId);
   const state=playback.rows[0]||{room_code:r.code,campaign_id:r.campaignId,track_id:null,track_title:null,is_playing:false,position_seconds:0,playback_started_at:null,volume:0.7,repeat_enabled:false,server_now:new Date().toISOString()};
   if(typeof ack==="function")ack({success:true,tracks:tracks.rows,folders:folders.rows,playback:state,isAdmin:Boolean(pl.admin)});
  }catch(error){console.error("[room-audio] Falha ao carregar trilhas:",error.message);if(typeof ack==="function")ack({success:false,error:"Não foi possível carregar o áudio da Room."});}
 });
 s.on("room:audio:folder:create",async(payload,ack)=>{
  if(!allowEvent(s,"room:audio:folder:create",8,10_000))return;
  const r=rooms.get(s.data.roomCode),pl=r?.players.get(s.data.playerId);
  if(!r||!pl||!pl.connected||pl.socketId!==s.id||!pl.admin){if(typeof ack==="function")ack({success:false,error:"Somente o Mestre pode criar pastas."});return;}
  if(!r.campaignId||!s.data.userId||!await canAccessCampaign(s.data.userId,r.campaignId)){if(typeof ack==="function")ack({success:false,error:"Campanha sem acesso."});return;}
  const folderName=String(payload?.name||"").trim().replace(/\s+/g," ").slice(0,60);
  if(!folderName){if(typeof ack==="function")ack({success:false,error:"Informe um nome para a pasta."});return;}
  try{
   const id=randomBytes(12).toString("hex");
   const saved=await db.query("INSERT INTO anitos_tabletop_audio_folders(id,campaign_id,name,created_by) VALUES($1,$2,$3,$4) RETURNING id,name,created_at",[id,r.campaignId,folderName,s.data.userId]);
   io.to("tabletop:campaign:"+r.campaignId).emit("tabletop:audio:library",{campaign_id:r.campaignId,action:"folder-created"});
   if(typeof ack==="function")ack({success:true,folder:saved.rows[0]});
  }catch(error){console.error("[room-audio] Falha ao criar pasta:",error.message);if(typeof ack==="function")ack({success:false,error:"Não foi possível criar a pasta."});}
 });
 s.on("room:audio:folder:rename",async(payload,ack)=>{
  if(!allowEvent(s,"room:audio:folder:rename",8,10_000))return;
  const r=rooms.get(s.data.roomCode),pl=r?.players.get(s.data.playerId),id=String(payload?.folder_id||"");
  if(!r||!pl||!pl.connected||pl.socketId!==s.id||!pl.admin){if(typeof ack==="function")ack({success:false,error:"Somente o Mestre pode renomear pastas."});return;}
  if(!r.campaignId||!s.data.userId||!await canAccessCampaign(s.data.userId,r.campaignId)){if(typeof ack==="function")ack({success:false,error:"Campanha sem acesso."});return;}
  const folderName=String(payload?.name||"").trim().replace(/\s+/g," ").slice(0,60);
  if(!/^[a-zA-Z0-9_-]{1,100}$/.test(id)||!folderName){if(typeof ack==="function")ack({success:false,error:"Nome ou pasta inválidos."});return;}
  try{
   const saved=await db.query("UPDATE anitos_tabletop_audio_folders SET name=$1 WHERE id=$2 AND campaign_id=$3 RETURNING id,name,created_at",[folderName,id,r.campaignId]);
   if(!saved.rows[0]){if(typeof ack==="function")ack({success:false,error:"Pasta não encontrada."});return;}
   io.to("tabletop:campaign:"+r.campaignId).emit("tabletop:audio:library",{campaign_id:r.campaignId,action:"folder-renamed"});
   if(typeof ack==="function")ack({success:true,folder:saved.rows[0]});
  }catch(error){console.error("[room-audio] Falha ao renomear pasta:",error.message);if(typeof ack==="function")ack({success:false,error:"Não foi possível renomear a pasta."});}
 });
 s.on("room:audio:folder:delete",async(payload,ack)=>{
  if(!allowEvent(s,"room:audio:folder:delete",8,10_000))return;
  const r=rooms.get(s.data.roomCode),pl=r?.players.get(s.data.playerId),id=String(payload?.folder_id||"");
  if(!r||!pl||!pl.connected||pl.socketId!==s.id||!pl.admin){if(typeof ack==="function")ack({success:false,error:"Somente o Mestre pode excluir pastas."});return;}
  if(!r.campaignId||!s.data.userId||!await canAccessCampaign(s.data.userId,r.campaignId)){if(typeof ack==="function")ack({success:false,error:"Campanha sem acesso."});return;}
  if(!/^[a-zA-Z0-9_-]{1,100}$/.test(id)){if(typeof ack==="function")ack({success:false,error:"Pasta inválida."});return;}
  try{
   const deleted=await db.query("DELETE FROM anitos_tabletop_audio_folders WHERE id=$1 AND campaign_id=$2 RETURNING id",[id,r.campaignId]);
   if(!deleted.rows[0]){if(typeof ack==="function")ack({success:false,error:"Pasta não encontrada."});return;}
   io.to("tabletop:campaign:"+r.campaignId).emit("tabletop:audio:library",{campaign_id:r.campaignId,action:"folder-deleted"});
   if(typeof ack==="function")ack({success:true});
  }catch(error){console.error("[room-audio] Falha ao excluir pasta:",error.message);if(typeof ack==="function")ack({success:false,error:"Não foi possível excluir a pasta."});}
 });
 s.on("room:audio:track:move",async(payload,ack)=>{
  if(!allowEvent(s,"room:audio:track:move",16,10_000))return;
  const r=rooms.get(s.data.roomCode),pl=r?.players.get(s.data.playerId);
  if(!r||!pl||!pl.connected||pl.socketId!==s.id||!pl.admin){if(typeof ack==="function")ack({success:false,error:"Somente o Mestre pode organizar as trilhas."});return;}
  if(!r.campaignId||!s.data.userId||!await canAccessCampaign(s.data.userId,r.campaignId)){if(typeof ack==="function")ack({success:false,error:"Campanha sem acesso."});return;}
  const trackId=String(payload?.track_id||""),folderId=payload?.folder_id===null||payload?.folder_id===""?null:String(payload.folder_id);
  if(!/^[a-zA-Z0-9_-]{1,100}$/.test(trackId)||(folderId!==null&&!/^[a-zA-Z0-9_-]{1,100}$/.test(folderId))){if(typeof ack==="function")ack({success:false,error:"Trilha ou pasta inválida."});return;}
  try{
   const moved=await db.query("UPDATE anitos_tabletop_audio_tracks SET folder_id=$1 WHERE id=$2 AND campaign_id=$3 AND ($1::text IS NULL OR EXISTS(SELECT 1 FROM anitos_tabletop_audio_folders f WHERE f.id=$1 AND f.campaign_id=$3)) RETURNING id,folder_id",[folderId,trackId,r.campaignId]);
   if(!moved.rows[0]){if(typeof ack==="function")ack({success:false,error:"Trilha ou pasta não encontrada nesta campanha."});return;}
   io.to("tabletop:campaign:"+r.campaignId).emit("tabletop:audio:library",{campaign_id:r.campaignId,track_id:trackId,action:"track-moved"});
   if(typeof ack==="function")ack({success:true,track:moved.rows[0]});
  }catch(error){console.error("[room-audio] Falha ao mover trilha:",error.message);if(typeof ack==="function")ack({success:false,error:"Não foi possível mover a trilha."});}
 });
 s.on("room:audio:control",async(payload,ack)=>{
  if(!allowEvent(s,"room:audio:control",20,10_000))return;
  const r=rooms.get(s.data.roomCode),pl=r?.players.get(s.data.playerId);
  if(!r||!pl||!pl.connected||pl.socketId!==s.id){if(typeof ack==="function")ack({success:false,error:"Entre em uma Room antes de controlar o áudio."});return;}
  if(!pl.admin){if(typeof ack==="function")ack({success:false,error:"Somente o Mestre pode controlar a trilha."});return;}
  if(!r.campaignId||!s.data.userId||!await canAccessCampaign(s.data.userId,r.campaignId)){if(typeof ack==="function")ack({success:false,error:"Campanha sem acesso."});return;}
  const trackId=payload?.track_id===null||payload?.track_id===""?null:String(payload?.track_id||"");
  const position=Number(payload?.position_seconds),volume=Number(payload?.volume);
  if((trackId!==null&&!/^[a-zA-Z0-9_-]{1,100}$/.test(trackId))||!Number.isFinite(position)||position<0||position>86400||!Number.isFinite(volume)||volume<0||volume>1||typeof payload?.is_playing!=="boolean"||typeof payload?.repeat_enabled!=="boolean"||(payload.is_playing&&!trackId)){if(typeof ack==="function")ack({success:false,error:"Estado de reprodução inválido."});return;}
  try{
   let duration=0,trackTitle=null;
   if(trackId){const found=await db.query("SELECT title,duration_seconds FROM anitos_tabletop_audio_tracks WHERE id=$1 AND campaign_id=$2 LIMIT 1",[trackId,r.campaignId]);if(!found.rows[0]){if(typeof ack==="function")ack({success:false,error:"Esta trilha não pertence à campanha."});return;}duration=Number(found.rows[0].duration_seconds)||0;trackTitle=found.rows[0].title;}
   const boundedPosition=duration>0?(payload.repeat_enabled?position%duration:Math.min(position,duration)):position;
   const saved=await db.query("INSERT INTO anitos_tabletop_room_audio_playback(room_code,campaign_id,track_id,is_playing,position_seconds,playback_started_at,volume,repeat_enabled,updated_by) VALUES($1,$2,$3,$4,$5,CASE WHEN $4 THEN now() ELSE NULL END,$6,$7,$8) ON CONFLICT(room_code) DO UPDATE SET campaign_id=EXCLUDED.campaign_id,track_id=EXCLUDED.track_id,is_playing=EXCLUDED.is_playing,position_seconds=EXCLUDED.position_seconds,playback_started_at=EXCLUDED.playback_started_at,volume=EXCLUDED.volume,repeat_enabled=EXCLUDED.repeat_enabled,updated_by=EXCLUDED.updated_by,updated_at=now() RETURNING *,now() AS server_now",[r.code,r.campaignId,trackId,payload.is_playing,boundedPosition,volume,payload.repeat_enabled,s.data.userId]);
   const state=Object.assign({},saved.rows[0],{track_title:trackTitle,duration_seconds:duration});
   io.to(r.code).emit("room:audio:state",state);
   if(typeof ack==="function")ack({success:true,playback:state});
  }catch(error){console.error("[room-audio] Falha ao sincronizar áudio:",error.message);if(typeof ack==="function")ack({success:false,error:"Não foi possível sincronizar o áudio."});}
 });
 s.on("dice:roll",p=>{
  if(!allowEvent(s,"dice:roll",8,1_000))return;
  const r=rooms.get(s.data.roomCode),playerId=s.data.playerId,pl=r?.players.get(playerId);
  if(!r||!pl||!pl.connected||pl.socketId!==s.id)return error(s,"Entre em uma sala antes de rolar.");
  const requested=Array.isArray(p?.dice)?p.dice:[p?.sides];
  if(!requested.length||requested.length>20||requested.some(v=>!DICE.has(Number(v))))return error(s,"Escolha entre 1 e 20 dados válidos.");
  const dice=requested.map(sides=>{const natural=randomInt(1,Number(sides)+1);return {sides:Number(sides),natural,total:natural,modifier:0}});
  const first=dice[0];
  const roll={
   id:randomBytes(8).toString("hex"),
   name:name(p?.character,pl.name),
   playerName:pl.name,
   sides:first.sides,natural:first.natural,modifier:0,total:first.total,dice,
   time:new Date().toISOString()
  };
  r.rolls.unshift(roll);
  r.rolls=r.rolls.slice(0,100);
  io.to(r.code).emit("dice:rolled",roll);
  persistState();
 });
 s.on("chat:send",p=>{
  if(!allowEvent(s,"chat:send",8,10_000))return;
  const r=rooms.get(s.data.roomCode),pl=r?.players.get(s.data.playerId);
  if(!r||!pl||!pl.connected||pl.socketId!==s.id)return error(s,"Entre em uma sala antes de conversar.");
  const text=String(p?.text||"").trim().slice(0,240);
  if(!text)return;
  r.chat=Array.isArray(r.chat)?r.chat:[];
  const message={id:randomBytes(8).toString("hex"),playerName:pl.name,text,time:new Date().toISOString()};
  r.chat.push(message);r.chat=r.chat.slice(-100);
  io.to(r.code).emit("chat:message",message);
  persistState();
 });
 s.on("chat:delete",p=>{
  if(!allowEvent(s,"chat:delete",20,10_000))return;
  const r=rooms.get(s.data.roomCode),pl=r?.players.get(s.data.playerId);
  if(!r||!pl)return error(s,"Entre em uma sala antes de moderar o chat.");
  if(!pl.admin)return error(s,"Só o administrador pode apagar mensagens do chat.");
  const id=String(p?.id||"");
  if(!Array.isArray(r.chat))r.chat=[];
  const index=r.chat.findIndex(item=>item.id===id);
  if(index<0)return error(s,"Essa mensagem não existe mais.");
  r.chat.splice(index,1);
  sync(r);persistState();
 });
 s.on("roll:delete",p=>{
  if(!allowEvent(s,"roll:delete",20,10_000))return;
  const r=rooms.get(s.data.roomCode),pl=r?.players.get(s.data.playerId);
  if(!r||!pl)return error(s,"Entre em uma sala antes de moderar.");
  if(!pl.admin)return error(s,"Só o administrador pode apagar rolagens.");
  const id=String(p?.id||"");
  const index=r.rolls.findIndex(item=>item.id===id);
  if(index<0)return error(s,"Essa rolagem não existe mais.");
  r.rolls.splice(index,1);
  sync(r);persistState();
 });
 s.on("room:ban",p=>{
  if(!allowEvent(s,"room:ban",10,10_000))return;
  const r=rooms.get(s.data.roomCode),admin=r?.players.get(s.data.playerId);
  if(!r||!admin)return error(s,"Entre em uma sala antes de moderar.");
  if(!admin.admin)return error(s,"Só o administrador pode banir jogadores.");
  const target=r.players.get(String(p?.playerId||""));
  if(!target)return error(s,"Jogador não encontrado.");
  if(target.id===admin.id||target.admin)return error(s,"Não é possível banir o administrador.");
  r.bannedNames=r.bannedNames||new Set();
  r.bannedNames.add(target.name.toLocaleLowerCase("pt-BR"));
  const member=target.socketId&&io.sockets.sockets.get(target.socketId);
  if(member){
   member.emit("room:banned","Você foi removido e banido desta sala pelo administrador.");
   member.leave(r.code);if(r.campaignId)member.leave("tabletop:campaign:"+r.campaignId);member.data.roomCode=null;member.data.playerId=null;
  }
  removePlayer(r,target);
  persistState();
 });
 s.on("room:close",()=>{
  if(!allowEvent(s,"room:close",3,10_000))return;
  const c=s.data.roomCode,r=rooms.get(c),pl=r?.players.get(s.data.playerId);
  if(!r||!pl)return;
  if(!pl.admin)return error(s,"Só o administrador pode encerrar a sala.");
  io.to(c).emit("room:closed","O administrador encerrou a sala.");
  for(const player of r.players.values()){
   if(player.resumeTimer)clearTimeout(player.resumeTimer);
   const member=player.socketId&&io.sockets.sockets.get(player.socketId);
   if(member){
    member.leave(c);
    if(r.campaignId)member.leave("tabletop:campaign:"+r.campaignId);
    member.data.roomCode=null;
    member.data.playerId=null;
   }
  }
  rooms.delete(c);
  if(db)void db.query("DELETE FROM anitos_tabletop_room_audio_playback WHERE room_code=$1",[c]).catch(()=>{});
  persistState();
 });
 s.on("room:leave",()=>{
  if(!allowEvent(s,"room:leave",5,10_000))return;
  leave(s);
 });
 s.on("disconnect",()=>{
  removeTabletopPresenceSocket(s);
  const c=s.data.roomCode,playerId=s.data.playerId;
  const r=rooms.get(c),p=r?.players.get(playerId);
  if(!r||!p||p.socketId!==s.id)return;
  p.connected=false;
  p.socketId=null;
  s.data.roomCode=null;
  s.data.playerId=null;
  expireDisconnectedPlayer(r,p);
  sync(r);
  persistState();
 });
});

initializePersistence().then(()=>{
 server.listen(PORT,"0.0.0.0",()=>console.log("Dice Rooms na porta "+PORT));
}).catch(e=>{
 console.error("[persistence] Falha ao inicializar o banco:",e.message);
 process.exit(1);
});
process.on("SIGINT",async()=>{await persistQueue;if(db)await db.end();process.exit(0)});
process.on("SIGTERM",async()=>{await persistQueue;if(db)await db.end();process.exit(0)});
