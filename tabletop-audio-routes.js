const crypto=require("node:crypto");
const {Readable}=require("node:stream");

const BUCKET="anitos-tabletop-audio";
const MAX_TRACK_BYTES=20*1024*1024;
const MIME_EXTENSIONS={
  "audio/mpeg":"mp3",
  "audio/wav":"wav",
  "audio/ogg":"ogg",
  "audio/webm":"webm",
  "audio/mp4":"m4a",
  "audio/aac":"aac"
};

function fail(res,status,error){return res.status(status).json({error});}
function validId(value){return typeof value==="string"&&/^[a-zA-Z0-9_-]{1,100}$/.test(value);}
function cleanTitle(value){return String(value??"").replace(/\s+/g," ").trim().slice(0,100);}
function bounded(value,min,max,fallback=null){const n=Number(value);return Number.isFinite(n)&&n>=min&&n<=max?n:fallback;}
function normalizePlaybackInput(input){
  if(!input||typeof input!=="object"||Array.isArray(input))return null;
  const trackId=input.track_id===null||input.track_id===""?null:String(input.track_id);
  const position=bounded(input.position_seconds,0,86400,null);
  const volume=bounded(input.volume,0,1,null);
  if((trackId!==null&&!validId(trackId))||position===null||volume===null||typeof input.is_playing!=="boolean"||typeof input.repeat_enabled!=="boolean")return null;
  if(input.is_playing&&!trackId)return null;
  return {track_id:trackId,position_seconds:position,volume,is_playing:input.is_playing,repeat_enabled:input.repeat_enabled};
}
function validAudioSignature(buffer,mime){
  if(!Buffer.isBuffer(buffer)||buffer.length<4)return false;
  if(mime==="audio/wav")return buffer.toString("ascii",0,4)==="RIFF"&&buffer.toString("ascii",8,12)==="WAVE";
  if(mime==="audio/ogg")return buffer.toString("ascii",0,4)==="OggS";
  if(mime==="audio/webm")return buffer.length>=4&&buffer.subarray(0,4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3]));
  if(mime==="audio/mp4")return buffer.length>=12&&buffer.toString("ascii",4,8)==="ftyp";
  if(mime==="audio/aac")return buffer[0]===0xff&&(buffer[1]&0xf6)===0xf0;
  if(mime==="audio/mpeg"){
    if(buffer.toString("ascii",0,3)==="ID3")return true;
    for(let i=0;i<Math.min(buffer.length-1,4096);i++)if(buffer[i]===0xff&&(buffer[i+1]&0xe0)===0xe0)return true;
  }
  return false;
}
function storageConfig(){
  const url=String(process.env.SUPABASE_URL||"").replace(/\/+$/,"");
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY||process.env.SUPABASE_SECRET_KEY||"";
  return url&&key?{url,key}:null;
}
function objectUrl(config,path){return config.url+"/storage/v1/object/"+BUCKET+"/"+path.split("/").map(encodeURIComponent).join("/");}
async function ensureAudioBucket(config){
  const headers={apikey:config.key,authorization:"Bearer "+config.key,"content-type":"application/json"};
  const created=await fetch(config.url+"/storage/v1/bucket",{method:"POST",headers,body:JSON.stringify({id:BUCKET,name:BUCKET,public:false,fileSizeLimit:MAX_TRACK_BYTES,allowedMimeTypes:Object.keys(MIME_EXTENSIONS)})});
  if(created.ok)return;
  const existing=await fetch(config.url+"/storage/v1/bucket/"+encodeURIComponent(BUCKET),{headers});
  if(existing.ok){
    const bucket=await existing.json().catch(()=>({}));
    if(bucket.public!==false)throw Object.assign(new Error("O bucket de áudio precisa permanecer privado."),{status:409});
    if(Number(bucket.file_size_limit)>0&&Number(bucket.file_size_limit)<MAX_TRACK_BYTES)throw Object.assign(new Error("O limite do bucket de áudio é menor que o limite de importação."),{status:409});
    return;
  }
  throw Object.assign(new Error("Não foi possível preparar o armazenamento privado de áudio."),{status:502});
}
async function uploadAudio(path,buffer,mime){
  const config=storageConfig();
  if(!config)throw Object.assign(new Error("O armazenamento de áudio não está configurado no servidor."),{status:503});
  await ensureAudioBucket(config);
  const response=await fetch(objectUrl(config,path),{method:"POST",headers:{apikey:config.key,authorization:"Bearer "+config.key,"content-type":mime,"x-upsert":"false","cache-control":"3600"},body:buffer});
  if(!response.ok)throw Object.assign(new Error("Não foi possível salvar a trilha no armazenamento."),{status:502});
}
async function deleteAudio(path){
  const config=storageConfig();
  if(!config)throw Object.assign(new Error("O armazenamento de áudio não está configurado."),{status:503});
  const response=await fetch(config.url+"/storage/v1/object/"+BUCKET,{method:"DELETE",headers:{apikey:config.key,authorization:"Bearer "+config.key,"content-type":"application/json"},body:JSON.stringify({prefixes:[path]})});
  if(!response.ok&&response.status!==404)throw Object.assign(new Error("Não foi possível remover o arquivo de áudio."),{status:502});
}
function emitPlayback(app,mapId,payload){
  const io=app.get("io");
  if(io)io.to("tabletop:map:"+mapId+":all").emit("tabletop:audio:state",payload);
}
async function emitLibraryChange(app,db,campaignId,trackId,action){
  try{
    const maps=await db.query("SELECT id FROM anitos_tabletop_maps WHERE campaign_id=$1",[campaignId]);
    const io=app.get("io");
    if(io){io.to("tabletop:campaign:"+campaignId).emit("tabletop:audio:library",{campaign_id:campaignId,track_id:trackId,action});for(const map of maps.rows)io.to("tabletop:map:"+map.id+":all").emit("tabletop:audio:library",{map_id:map.id,campaign_id:campaignId,track_id:trackId,action});}
  }catch(error){console.error("[tabletop-audio] Falha ao notificar biblioteca:",error.message);}
}

function registerTabletopAudioRoutes(app,express,db,requireAuth){
  const auth=[requireAuth];
  async function campaignAccess(campaignId,userId){
    const result=await db.query("SELECT c.id,c.owner_id,EXISTS(SELECT 1 FROM anitos_campaign_members m WHERE m.campaign_id=c.id AND m.user_id=$2) AS is_member,c.tabletop_transmission_enabled FROM anitos_campaigns c WHERE c.id=$1 LIMIT 1",[campaignId,userId]);
    const campaign=result.rows[0];
    return campaign&&(campaign.owner_id===userId||(campaign.is_member&&campaign.tabletop_transmission_enabled!==false))?campaign:null;
  }
  async function campaignAudioAccess(campaignId,userId){
    const result=await db.query("SELECT c.id,c.owner_id,EXISTS(SELECT 1 FROM anitos_campaign_members m WHERE m.campaign_id=c.id AND m.user_id=$2) AS is_member FROM anitos_campaigns c WHERE c.id=$1 LIMIT 1",[campaignId,userId]);
    const campaign=result.rows[0];
    return campaign&&(campaign.owner_id===userId||campaign.is_member)?campaign:null;
  }
  async function mapAccess(mapId,userId){
    const result=await db.query("SELECT m.*,c.owner_id FROM anitos_tabletop_maps m JOIN anitos_campaigns c ON c.id=m.campaign_id WHERE m.id=$1 LIMIT 1",[mapId]);
    const map=result.rows[0];
    if(!map)return null;
    const access=await campaignAccess(map.campaign_id,userId);
    return access?{map,access}:null;
  }
  async function readPlayback(mapId){
    const result=await db.query(
      "SELECT p.*,t.title AS track_title,t.duration_seconds,now() AS server_now FROM anitos_tabletop_audio_playback p LEFT JOIN anitos_tabletop_audio_tracks t ON t.id=p.track_id WHERE p.map_id=$1 LIMIT 1",
      [mapId]
    );
    return result.rows[0]||{map_id:mapId,track_id:null,is_playing:false,position_seconds:0,playback_started_at:null,volume:0.7,repeat_enabled:false,server_now:new Date().toISOString()};
  }

  app.get("/api/campaigns/:campaignId/tabletop/audio",...auth,async(req,res)=>{
    try{
      const campaignId=String(req.params.campaignId||"");
      const access=await campaignAudioAccess(campaignId,req.user.id);
      if(!access)return fail(res,404,"Campanha não encontrada ou sem permissão.");
      const [tracks,folders]=await Promise.all([
        db.query("SELECT id,campaign_id,title,mime_type,file_size,duration_seconds,folder_id,created_by,created_at FROM anitos_tabletop_audio_tracks WHERE campaign_id=$1 ORDER BY created_at DESC",[campaignId]),
        db.query("SELECT id,name,created_at FROM anitos_tabletop_audio_folders WHERE campaign_id=$1 ORDER BY name COLLATE \"C\" ASC",[campaignId])
      ]);
      return res.json({tracks:tracks.rows,folders:folders.rows,isOwner:access.owner_id===req.user.id});
    }catch(error){
      console.error("[tabletop-audio] Falha ao listar trilhas:",error.message);
      return fail(res,500,"Não foi possível carregar a biblioteca de áudio.");
    }
  });

  app.post("/api/campaigns/:campaignId/tabletop/audio/folders",...auth,async(req,res)=>{
    try{
      const campaignId=String(req.params.campaignId||"");
      const access=await campaignAudioAccess(campaignId,req.user.id);
      if(!access)return fail(res,404,"Campanha não encontrada ou sem permissão.");
      if(access.owner_id!==req.user.id)return fail(res,403,"Somente o proprietário da campanha pode organizar a biblioteca.");
      const name=cleanTitle(req.body?.name).slice(0,60);
      if(!name)return fail(res,400,"Informe um nome para a categoria.");
      const existing=await db.query("SELECT id,name,created_at FROM anitos_tabletop_audio_folders WHERE campaign_id=$1 AND lower(name)=lower($2) LIMIT 1",[campaignId,name]);
      if(existing.rows[0])return res.json({folder:existing.rows[0],created:false});
      const id=crypto.randomBytes(12).toString("hex");
      const inserted=await db.query("INSERT INTO anitos_tabletop_audio_folders(id,campaign_id,name,created_by) VALUES($1,$2,$3,$4) RETURNING id,name,created_at",[id,campaignId,name,req.user.id]);
      await emitLibraryChange(app,db,campaignId,null,"folder-created");
      return res.status(201).json({folder:inserted.rows[0],created:true});
    }catch(error){
      console.error("[tabletop-audio] Falha ao criar categoria:",error.message);
      return fail(res,500,"Não foi possível criar a categoria de áudio.");
    }
  });

  app.post("/api/campaigns/:campaignId/tabletop/audio",...auth,async(req,res)=>{
    let storagePath="";
    try{
      const campaignId=String(req.params.campaignId||"");
      const access=await campaignAudioAccess(campaignId,req.user.id);
      if(!access)return fail(res,404,"Campanha não encontrada ou sem permissão.");
      if(access.owner_id!==req.user.id)return fail(res,403,"Somente o proprietário da campanha pode importar trilhas.");
      const mime=String(req.body?.mime_type||"").toLowerCase();
      if(!Object.prototype.hasOwnProperty.call(MIME_EXTENSIONS,mime))return fail(res,400,"Formato não permitido. Use MP3, WAV, OGG, WebM, M4A ou AAC.");
      const encoded=String(req.body?.base64||"");
      if(!encoded||encoded.length>Math.ceil(MAX_TRACK_BYTES*4/3)+8||!/^[a-zA-Z0-9+/]+={0,2}$/.test(encoded))return fail(res,400,"Arquivo vazio, inválido ou acima de 20 MB.");
      const buffer=Buffer.from(encoded,"base64");
      if(!buffer.length||buffer.length>MAX_TRACK_BYTES||!validAudioSignature(buffer,mime))return fail(res,400,"O arquivo não corresponde a um áudio válido do formato informado.");
      const title=cleanTitle(req.body?.title);
      if(title.length<1)return fail(res,400,"Informe o nome da trilha.");
      const rawFolderId=req.body?.folder_id;
      const folderId=rawFolderId===undefined||rawFolderId===null||rawFolderId===""?null:String(rawFolderId);
      if(folderId!==null){
        if(!validId(folderId))return fail(res,400,"Categoria de áudio inválida.");
        const folder=await db.query("SELECT id FROM anitos_tabletop_audio_folders WHERE id=$1 AND campaign_id=$2 LIMIT 1",[folderId,campaignId]);
        if(!folder.rows[0])return fail(res,400,"A categoria selecionada não pertence a esta campanha.");
      }
      const duration=bounded(req.body?.duration_seconds,0,86400,0);
      const id=crypto.randomUUID();
      storagePath=campaignId+"/"+id+"."+MIME_EXTENSIONS[mime];
      await uploadAudio(storagePath,buffer,mime);
      const inserted=await db.query(
        "INSERT INTO anitos_tabletop_audio_tracks(id,campaign_id,title,mime_type,file_size,duration_seconds,storage_path,folder_id,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id,campaign_id,title,mime_type,file_size,duration_seconds,folder_id,created_by,created_at",
        [id,campaignId,title,mime,buffer.length,duration,storagePath,folderId,req.user.id]
      );
      await emitLibraryChange(app,db,campaignId,id,"created");
      return res.status(201).json({track:inserted.rows[0]});
    }catch(error){
      if(storagePath)await deleteAudio(storagePath).catch(()=>{});
      console.error("[tabletop-audio] Falha ao importar trilha:",error.message);
      return fail(res,error.status||500,error.status?error.message:"Não foi possível importar a trilha.");
    }
  });

  app.delete("/api/tabletop/audio/:trackId",...auth,async(req,res)=>{
    try{
      const found=await db.query("SELECT t.*,c.owner_id FROM anitos_tabletop_audio_tracks t JOIN anitos_campaigns c ON c.id=t.campaign_id WHERE t.id=$1 LIMIT 1",[String(req.params.trackId||"")]);
      const track=found.rows[0];
      if(!track)return fail(res,404,"Trilha não encontrada.");
      const access=await campaignAudioAccess(track.campaign_id,req.user.id);
      if(!access)return fail(res,404,"Trilha não encontrada ou sem permissão.");
      if(track.owner_id!==req.user.id)return fail(res,403,"Somente o proprietário da campanha pode excluir trilhas.");
      const active=await db.query("UPDATE anitos_tabletop_audio_playback SET track_id=NULL,is_playing=false,position_seconds=0,playback_started_at=NULL,updated_by=$2,updated_at=now() WHERE track_id=$1 RETURNING map_id,volume,repeat_enabled",[track.id,req.user.id]);
      const roomActive=await db.query("UPDATE anitos_tabletop_room_audio_playback SET track_id=NULL,is_playing=false,position_seconds=0,playback_started_at=NULL,updated_by=$2,updated_at=now() WHERE track_id=$1 RETURNING room_code,volume,repeat_enabled",[track.id,req.user.id]);
      await deleteAudio(track.storage_path);
      await db.query("DELETE FROM anitos_tabletop_audio_tracks WHERE id=$1",[track.id]);
      for(const row of active.rows)emitPlayback(app,row.map_id,{map_id:row.map_id,track_id:null,is_playing:false,position_seconds:0,playback_started_at:null,volume:row.volume,repeat_enabled:row.repeat_enabled,server_now:new Date().toISOString()});
      const io=app.get("io");for(const row of roomActive.rows)if(io)io.to(row.room_code).emit("room:audio:state",{room_code:row.room_code,track_id:null,track_title:null,is_playing:false,position_seconds:0,playback_started_at:null,volume:row.volume,repeat_enabled:row.repeat_enabled,server_now:new Date().toISOString()});
      await emitLibraryChange(app,db,track.campaign_id,track.id,"deleted");
      return res.json({deleted:true});
    }catch(error){
      console.error("[tabletop-audio] Falha ao excluir trilha:",error.message);
      return fail(res,error.status||500,error.status?error.message:"Não foi possível excluir a trilha.");
    }
  });

  app.get("/api/tabletop/audio/:trackId/stream",...auth,async(req,res)=>{
    try{
      const found=await db.query("SELECT t.*,c.owner_id FROM anitos_tabletop_audio_tracks t JOIN anitos_campaigns c ON c.id=t.campaign_id WHERE t.id=$1 LIMIT 1",[String(req.params.trackId||"")]);
      const track=found.rows[0];
      if(!track||!await campaignAudioAccess(track.campaign_id,req.user.id))return fail(res,404,"Trilha não encontrada ou sem permissão.");

      const config=storageConfig();
      if(!config)return fail(res,503,"O armazenamento de áudio não está configurado.");
      const headers={apikey:config.key,authorization:"Bearer "+config.key};
      if(req.headers.range)headers.range=String(req.headers.range).slice(0,100);
      const upstream=await fetch(objectUrl(config,track.storage_path),{headers});
      if(!upstream.ok&&upstream.status!==206&&upstream.status!==416)return fail(res,upstream.status===404?404:502,"Não foi possível transmitir esta trilha.");
      res.status(upstream.status);
      res.setHeader("Content-Type",track.mime_type);
      res.setHeader("Accept-Ranges","bytes");
      res.setHeader("Cache-Control","private, max-age=3600");
      res.setHeader("X-Content-Type-Options","nosniff");
      const safeName=(String(track.title||"trilha").normalize("NFKD").replace(/[^a-zA-Z0-9_-]+/g,"_").replace(/^_+|_+$/g,"").slice(0,80)||"trilha")+"."+MIME_EXTENSIONS[track.mime_type];
      res.setHeader("Content-Disposition",(req.query.download==="1"?"attachment":"inline")+"; filename=\""+safeName+"\"");
      for(const name of ["content-length","content-range","etag","last-modified"])if(upstream.headers.get(name))res.setHeader(name,upstream.headers.get(name));
      if(!upstream.body)return res.end();
      Readable.fromWeb(upstream.body).on("error",error=>{console.error("[tabletop-audio] Falha no stream:",error.message);if(!res.headersSent)res.status(502);res.end();}).pipe(res);
    }catch(error){
      console.error("[tabletop-audio] Falha ao transmitir trilha:",error.message);
      if(!res.headersSent)return fail(res,error.status||500,"Não foi possível transmitir esta trilha.");
      return res.end();
    }
  });

  app.get("/api/tabletop/maps/:mapId/audio",...auth,async(req,res)=>{
    try{
      const found=await mapAccess(String(req.params.mapId||""),req.user.id);
      if(!found)return fail(res,404,"Mapa não encontrado ou sem permissão.");
      const [tracks,playback]=await Promise.all([
        db.query("SELECT id,title,mime_type,file_size,duration_seconds,created_at FROM anitos_tabletop_audio_tracks WHERE campaign_id=$1 ORDER BY created_at DESC",[found.map.campaign_id]),
        readPlayback(found.map.id)
      ]);
      return res.json({tracks:tracks.rows,playback,isOwner:found.access.owner_id===req.user.id});
    }catch(error){
      console.error("[tabletop-audio] Falha ao carregar áudio do mapa:",error.message);
      return fail(res,500,"Não foi possível carregar o estado de áudio.");
    }
  });

  app.put("/api/tabletop/maps/:mapId/audio",...auth,async(req,res)=>{
    try{
      const found=await mapAccess(String(req.params.mapId||""),req.user.id);
      if(!found)return fail(res,404,"Mapa não encontrado ou sem permissão.");
      if(found.access.owner_id!==req.user.id)return fail(res,403,"Somente o proprietário da campanha pode controlar a reprodução.");
      const input=normalizePlaybackInput(req.body);
      if(!input)return fail(res,400,"O estado de reprodução contém valores inválidos.");
      let duration=0;
      if(input.track_id){
        const track=await db.query("SELECT id,duration_seconds FROM anitos_tabletop_audio_tracks WHERE id=$1 AND campaign_id=$2 LIMIT 1",[input.track_id,found.map.campaign_id]);
        if(!track.rows[0])return fail(res,400,"A trilha selecionada não pertence a esta campanha.");
        duration=Number(track.rows[0].duration_seconds)||0;
      }
      if(duration>0){
        if(input.repeat_enabled)input.position_seconds%=duration;
        else if(input.is_playing&&input.position_seconds>=duration)input.position_seconds=0;
        else input.position_seconds=Math.min(input.position_seconds,duration);
      }
      const saved=await db.query(
        "INSERT INTO anitos_tabletop_audio_playback(map_id,campaign_id,track_id,is_playing,position_seconds,playback_started_at,volume,repeat_enabled,updated_by) VALUES($1,$2,$3,$4,$5,CASE WHEN $4 THEN now() ELSE NULL END,$6,$7,$8) ON CONFLICT(map_id) DO UPDATE SET campaign_id=EXCLUDED.campaign_id,track_id=EXCLUDED.track_id,is_playing=EXCLUDED.is_playing,position_seconds=EXCLUDED.position_seconds,playback_started_at=EXCLUDED.playback_started_at,volume=EXCLUDED.volume,repeat_enabled=EXCLUDED.repeat_enabled,updated_by=EXCLUDED.updated_by,updated_at=now() RETURNING *,now() AS server_now",
        [found.map.id,found.map.campaign_id,input.track_id,input.is_playing,input.position_seconds,input.volume,input.repeat_enabled,req.user.id]
      );
      const payload=Object.assign({},saved.rows[0],{track_title:null,duration_seconds:duration});
      if(input.track_id){
        const track=await db.query("SELECT title,duration_seconds FROM anitos_tabletop_audio_tracks WHERE id=$1",[input.track_id]);
        if(track.rows[0]){payload.track_title=track.rows[0].title;payload.duration_seconds=track.rows[0].duration_seconds;}
      }
      emitPlayback(app,found.map.id,payload);
      return res.json({playback:payload});
    }catch(error){
      console.error("[tabletop-audio] Falha ao sincronizar reprodução:",error.message);
      return fail(res,500,"Não foi possível sincronizar a reprodução.");
    }
  });
}

module.exports={registerTabletopAudioRoutes,normalizePlaybackInput,validAudioSignature,MAX_TRACK_BYTES,MIME_EXTENSIONS};