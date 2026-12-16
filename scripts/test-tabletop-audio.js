const assert=require("node:assert/strict");
const express=require("express");
const {registerTabletopAudioRoutes,normalizePlaybackInput,validAudioSignature,MAX_TRACK_BYTES,MIME_EXTENSIONS}=require("../tabletop-audio-routes");

async function main(){
  assert.equal(MAX_TRACK_BYTES,20*1024*1024);
  assert.equal(MIME_EXTENSIONS["audio/mpeg"],"mp3");
  assert.deepEqual(normalizePlaybackInput({track_id:"track-1",is_playing:true,position_seconds:12.5,volume:0.4,repeat_enabled:true}),{
    track_id:"track-1",is_playing:true,position_seconds:12.5,volume:0.4,repeat_enabled:true
  });
  assert.equal(normalizePlaybackInput({track_id:null,is_playing:true,position_seconds:0,volume:0.5,repeat_enabled:false}),null);
  assert.equal(normalizePlaybackInput({track_id:"bad id",is_playing:false,position_seconds:0,volume:0.5,repeat_enabled:false}),null);
  assert.equal(normalizePlaybackInput({track_id:"track-1",is_playing:false,position_seconds:-1,volume:0.5,repeat_enabled:false}),null);
  assert.equal(normalizePlaybackInput({track_id:"track-1",is_playing:false,position_seconds:1,volume:1.5,repeat_enabled:false}),null);
  assert.equal(validAudioSignature(Buffer.from("ID3\u0004\u0000\u0000\u0000","binary"),"audio/mpeg"),true);
  const wav=Buffer.alloc(16);wav.write("RIFF",0);wav.write("WAVE",8);
  assert.equal(validAudioSignature(wav,"audio/wav"),true);
  assert.equal(validAudioSignature(Buffer.from("OggSdata"),"audio/ogg"),true);
  assert.equal(validAudioSignature(Buffer.from([0x1a,0x45,0xdf,0xa3,0x00]),"audio/webm"),true);
  assert.equal(validAudioSignature(Buffer.from("not audio"),"audio/wav"),false);

  const map={id:"map-1",campaign_id:"campaign-1",owner_id:"owner-1"};
  const tracks=[{id:"track-1",title:"Ambientação",duration_seconds:"180"}];
  const playbackEvents=[];
  let transmissionEnabled=true;
  const savedPlayback={map_id:"map-1",campaign_id:"campaign-1",track_id:"track-1",is_playing:true,position_seconds:"12.5",playback_started_at:new Date().toISOString(),volume:"0.4",repeat_enabled:true,updated_by:"owner-1",server_now:new Date().toISOString()};
  const db={
    async query(sql,params=[]){
      const q=String(sql).replace(/\s+/g," ").trim();
      if(q.startsWith("SELECT m.*,c.owner_id"))return {rows:[map]};
      if(q.startsWith("SELECT c.id,c.owner_id,c.tabletop_transmission_enabled,EXISTS")) {
        const userId=params[1];
        if(userId==="owner-1")return {rows:[{id:"campaign-1",owner_id:"owner-1",tabletop_transmission_enabled:transmissionEnabled,is_member:false}]};
        if(userId==="player-1")return {rows:[{id:"campaign-1",owner_id:"owner-1",tabletop_transmission_enabled:transmissionEnabled,is_member:true}]};
        return {rows:[]};
      }
      if(q.startsWith("SELECT id,title,mime_type,file_size,duration_seconds,created_at FROM anitos_tabletop_audio_tracks"))return {rows:tracks};
      if(q.startsWith("SELECT p.*,t.title AS track_title"))return {rows:[]};
      if(q.startsWith("SELECT id,duration_seconds FROM anitos_tabletop_audio_tracks"))return {rows:params[0]==="track-1"?[{id:"track-1",duration_seconds:"180"}]:[]};
      if(q.startsWith("SELECT t.*,c.owner_id FROM anitos_tabletop_audio_tracks"))return {rows:[{id:"track-1",campaign_id:"campaign-1",title:"Ambientação",mime_type:"audio/mpeg",file_size:10,duration_seconds:"180",storage_path:"campaign-1/track-1.mp3",owner_id:"owner-1"}]};
      if(q.startsWith("SELECT title,duration_seconds FROM anitos_tabletop_audio_tracks"))return {rows:[{title:"Ambientação",duration_seconds:"180"}]};
      if(q.startsWith("INSERT INTO anitos_tabletop_audio_playback"))return {rows:[savedPlayback]};
      throw new Error("Unexpected query: "+q);
    }
  };
  const app=express();app.use(express.json());const emitted=[];
  app.set("io",{to(room){return {emit(event,payload){emitted.push({room,event,payload});}};}});
  const requireAuth=(req,_res,next)=>{req.user={id:req.get("x-user")||"owner-1"};next();};
  registerTabletopAudioRoutes(app,express,db,requireAuth);
  const server=await new Promise(resolve=>{const listener=app.listen(0,"127.0.0.1",()=>resolve(listener));});
  const base="http://127.0.0.1:"+server.address().port;
  async function request(path,user,body){
    return fetch(base+path,{method:body===undefined?"GET":"PUT",headers:{"x-user":user,"content-type":"application/json"},...(body===undefined?{}:{body:JSON.stringify(body)})});
  }
  try{
    const library=await request("/api/tabletop/maps/map-1/audio","owner-1");
    assert.equal(library.status,200);
    const libraryJson=await library.json();
    assert.equal(libraryJson.isOwner,true);
    assert.equal(libraryJson.tracks[0].id,"track-1");

    transmissionEnabled=false;
    const hiddenLibrary=await request("/api/tabletop/maps/map-1/audio","player-1");
    assert.equal(hiddenLibrary.status,404,"participants cannot read tabletop audio while transmission is off");
    transmissionEnabled=true;

    const denied=await request("/api/tabletop/maps/map-1/audio","player-1",{track_id:"track-1",is_playing:true,position_seconds:0,volume:0.7,repeat_enabled:false});
    assert.equal(denied.status,403,"only the campaign owner controls shared playback");

    const missingTrack=await request("/api/tabletop/maps/map-1/audio","owner-1",{track_id:"track-404",is_playing:true,position_seconds:0,volume:0.7,repeat_enabled:false});
    assert.equal(missingTrack.status,400,"playback cannot reference a track from another campaign");

    const saved=await request("/api/tabletop/maps/map-1/audio","owner-1",{track_id:"track-1",is_playing:true,position_seconds:12.5,volume:0.4,repeat_enabled:true});
    assert.equal(saved.status,200);
    assert.equal(emitted.length,1);
    assert.equal(emitted[0].room,"tabletop:map:map-1:all");
    assert.equal(emitted[0].event,"tabletop:audio:state");

    const oldFetch=global.fetch,oldUrl=process.env.SUPABASE_URL,oldKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
    process.env.SUPABASE_URL="https://storage.example.test";
    process.env.SUPABASE_SERVICE_ROLE_KEY="test-service-key";
    let forwardedRange="";
    global.fetch=async(_url,options)=>{
      forwardedRange=options.headers.range||"";
      return new Response(Buffer.from("0123456789"),{status:206,headers:{"content-range":"bytes 0-9/100","content-length":"10"}});
    };
    try{
      const streamed=await oldFetch(base+"/api/tabletop/audio/track-1/stream",{headers:{"x-user":"player-1","range":"bytes=0-9"}});
      assert.equal(streamed.status,206,"audio stream forwards partial-content responses");
      assert.equal(streamed.headers.get("accept-ranges"),"bytes");
      assert.equal(streamed.headers.get("content-range"),"bytes 0-9/100");
      assert.equal(forwardedRange,"bytes=0-9","client byte ranges reach private storage");
      assert.equal(Buffer.from(await streamed.arrayBuffer()).toString(),"0123456789");
      const downloaded=await oldFetch(base+"/api/tabletop/audio/track-1/stream?download=1",{headers:{"x-user":"player-1"}});
      assert.equal(downloaded.status,206);
      assert.match(downloaded.headers.get("content-disposition")||"",/^attachment;/,"Mestre can download a private campaign track");
    }finally{
      global.fetch=oldFetch;
      if(oldUrl===undefined)delete process.env.SUPABASE_URL;else process.env.SUPABASE_URL=oldUrl;
      if(oldKey===undefined)delete process.env.SUPABASE_SERVICE_ROLE_KEY;else process.env.SUPABASE_SERVICE_ROLE_KEY=oldKey;
    }
    console.log("Tabletop audio streaming and synchronization tests passed.");
  }finally{
    await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
