(() => {
  "use strict";
  const bridge=window.ANITOPE_TABLETOP;
  if(!bridge)return;
  const $=id=>document.getElementById(id);
  const audio=$("tabletopAudioPlayer");
  const data={mapId:null,tracks:[],playback:null,isOwner:false,selectedTrackId:null,unlocked:false,clockOffset:0,seeking:false};
  const MAX_BYTES=20*1024*1024;
  const MIME_BY_EXTENSION={mp3:"audio/mpeg",wav:"audio/wav",ogg:"audio/ogg",oga:"audio/ogg",webm:"audio/webm",m4a:"audio/mp4",mp4:"audio/mp4",aac:"audio/aac"};
  function status(message){$("audioStatus").textContent=message;}
  function owner(){return data.isOwner&&Boolean(bridge.getState().map);}
  function currentPosition(){
    if(!data.playback)return 0;
    if(data.playback.track_id&&data.playback.track_id!==data.selectedTrackId)return 0;
    if(audio.src&&Number.isFinite(audio.currentTime)&&data.playback.track_id===data.selectedTrackId)return audio.currentTime;
    return targetPosition(data.playback);
  }
  function targetPosition(playback){
    let position=Math.max(0,Number(playback?.position_seconds)||0);
    if(playback?.is_playing&&playback.playback_started_at){
      const started=Date.parse(playback.playback_started_at);
      if(Number.isFinite(started))position+=Math.max(0,(Date.now()+data.clockOffset-started)/1000);
    }
    const duration=Number(playback?.duration_seconds)||Number(findTrack(playback?.track_id)?.duration_seconds)||0;
    if(duration>0){
      if(playback?.repeat_enabled)position%=duration;
      else position=Math.min(position,duration);
    }
    return position;
  }
  function findTrack(id){return data.tracks.find(track=>track.id===id)||null;}
  function applyVolume(){
    const globalVolume=Number($("audioMasterVolume").value)/100;
    const localVolume=Number($("audioLocalVolume").value)/100;
    audio.volume=Math.max(0,Math.min(1,globalVolume*localVolume));
  }
  function setTrack(trackId){
    if(!trackId){
      data.selectedTrackId=null;
      audio.pause();audio.removeAttribute("src");audio.load();
      $("audioNowPlaying").textContent="Nenhuma trilha selecionada.";
      return;
    }
    const track=findTrack(trackId);
    if(!track)return;
    if(data.selectedTrackId!==trackId){
      data.selectedTrackId=trackId;
      audio.pause();
      audio.src="/api/tabletop/audio/"+encodeURIComponent(trackId)+"/stream";
      audio.load();
    }
    $("audioNowPlaying").textContent="Selecionada: "+track.title;
  }
  function updateTransport(){
    const playback=data.playback||{};
    const selected=findTrack(data.selectedTrackId);
    const duration=Number(selected?.duration_seconds)||audio.duration||0;
    $("audioPlayPause").disabled=!owner()||!selected;
    $("audioStop").disabled=!owner()||!playback.track_id;
    $("audioSeek").disabled=!owner()||!selected||!Number.isFinite(duration)||duration<=0;
    $("audioPlayPause").textContent=playback.is_playing&&playback.track_id===data.selectedTrackId?"PAUSAR":"REPRODUZIR";
    $("audioMasterVolume").disabled=!owner();
    $("audioRepeat").disabled=!owner();
    $("audioMasterVolume").value=Math.round((Number(playback.volume??0.7))*100);
    $("audioRepeat").checked=Boolean(playback.repeat_enabled);
    if(!data.seeking&&duration>0)$("audioSeek").value=String(Math.round(Math.max(0,Math.min(1,currentPosition()/duration))*1000));
    else if(!duration)$("audioSeek").value="0";
    applyVolume();
  }
  function renderTracks(){
    const list=$("audioTrackList");list.replaceChildren();
    const count=$("audioTrackCount");
    if(count)count.textContent=String(data.tracks.length);
    if(!data.tracks.length){
      const p=document.createElement("p");p.className="interaction-empty";p.textContent="Nenhuma trilha cadastrada.";list.append(p);
    }
    for(const track of data.tracks){
      const row=document.createElement("div");row.className="interaction-row";
      const title=document.createElement("strong");title.textContent=track.title;row.append(title);
      const size=(Number(track.file_size)||0)/1024/1024;
      const detail=document.createElement("small");
      detail.textContent=(Number(track.duration_seconds)>0?formatTime(Number(track.duration_seconds))+" · ":"")+size.toFixed(1)+" MB";
      row.append(detail);
      const actions=document.createElement("div");actions.className="audio-track-actions";
      const select=document.createElement("button");select.type="button";select.textContent=data.selectedTrackId===track.id?"SELECIONADA":"SELECIONAR";
      select.addEventListener("click",()=>{setTrack(track.id);renderTracks();updateTransport();});
      actions.append(select);
      if(owner()){
        const remove=document.createElement("button");remove.type="button";remove.className="danger";remove.textContent="EXCLUIR";
        remove.addEventListener("click",()=>deleteTrack(track));actions.append(remove);
      }
      row.append(actions);list.append(row);
    }
    $("uploadAudioTrack").disabled=!owner()||!$("audioFileInput").files?.[0];
    updateTransport();
  }
  function formatTime(seconds){
    const value=Math.max(0,Math.floor(seconds));
    return Math.floor(value/60)+":"+String(value%60).padStart(2,"0");
  }
  async function refresh(){
    const map=bridge.getState().map;
    if(!map)return;
    const mapId=map.id;
    try{
      const payload=await bridge.api("/api/tabletop/maps/"+encodeURIComponent(mapId)+"/audio");
      if(!bridge.getState().map||bridge.getState().map.id!==mapId)return;
      data.mapId=mapId;data.tracks=payload.tracks||[];data.isOwner=Boolean(payload.isOwner);
      const playback=payload.playback||null;
      if(playback?.server_now)data.clockOffset=Date.parse(playback.server_now)-Date.now();
      if(playback?.track_id&&!data.tracks.some(track=>track.id===playback.track_id)){
        playback.track_id=null;playback.is_playing=false;playback.position_seconds=0;
      }
      syncPlayback(playback,false);
      renderTracks();
      $("audioFileInput").disabled=!owner();
      $("audioTrackTitle").disabled=!owner();
      $("uploadAudioTrack").disabled=!owner()||!$("audioFileInput").files?.[0];
      $("enableTableAudio").hidden=false;
      status(data.isOwner?"Biblioteca vinculada a esta campanha.":"Áudio sincronizado com a mesa.");
    }catch(error){status(error.message);}
  }
  function syncPlayback(playback,fromSocket){
    if(!playback)return;
    if(playback.server_now)data.clockOffset=Date.parse(playback.server_now)-Date.now();
    const previousTrack=data.playback?.track_id;
    data.playback=playback;
    if(playback.track_id){
      setTrack(playback.track_id);
      if(previousTrack!==playback.track_id&&fromSocket)status("A mesa mudou de trilha: "+(findTrack(playback.track_id)?.title||"áudio"));
    }else setTrack(null);
    audio.loop=Boolean(playback.repeat_enabled);
    applyVolume();
    const target=targetPosition(playback);
    if(playback.is_playing){
      if(data.unlocked){
        if(Number.isFinite(target)&&Math.abs((audio.currentTime||0)-target)>1.25){
          try{audio.currentTime=target;}catch{}
        }
        const promise=audio.play();
        if(promise&&typeof promise.catch==="function")promise.catch(()=>status("Clique em HABILITAR ÁUDIO para permitir a reprodução neste dispositivo."));
      }else status("Clique em HABILITAR ÁUDIO para ouvir a reprodução sincronizada.");
    }else{
      audio.pause();
      if(playback.track_id&&Number.isFinite(target)&&Math.abs((audio.currentTime||0)-target)>0.5){
        try{audio.currentTime=target;}catch{}
      }
    }
    updateTransport();
  }
  async function sendState(overrides={}){
    const playback=data.playback||{};
    const trackId=Object.prototype.hasOwnProperty.call(overrides,"track_id")?overrides.track_id:(playback.track_id||data.selectedTrackId);
    const position=Object.prototype.hasOwnProperty.call(overrides,"position_seconds")?overrides.position_seconds:currentPosition();
    const body={
      track_id:trackId||null,
      is_playing:Object.prototype.hasOwnProperty.call(overrides,"is_playing")?overrides.is_playing:Boolean(playback.is_playing),
      position_seconds:Math.max(0,Math.min(86400,Number(position)||0)),
      volume:Object.prototype.hasOwnProperty.call(overrides,"volume")?overrides.volume:Number(playback.volume??0.7),
      repeat_enabled:Object.prototype.hasOwnProperty.call(overrides,"repeat_enabled")?overrides.repeat_enabled:Boolean(playback.repeat_enabled)
    };
    try{
      const result=await bridge.api("/api/tabletop/maps/"+encodeURIComponent(data.mapId)+"/audio",{method:"PUT",body:JSON.stringify(body)});
      syncPlayback(result.playback,false);
    }catch(error){status(error.message);}
  }
  function readFile(file){
    return new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(String(reader.result||"").split(",")[1]||"");
      reader.onerror=()=>reject(new Error("Não foi possível ler o arquivo selecionado."));
      reader.readAsDataURL(file);
    });
  }
  function readDuration(file){
    return new Promise(resolve=>{
      const url=URL.createObjectURL(file),probe=new Audio();
      const finish=value=>{URL.revokeObjectURL(url);probe.removeAttribute("src");resolve(Number.isFinite(value)&&value>0&&value<=86400?value:0);};
      probe.preload="metadata";probe.onloadedmetadata=()=>finish(probe.duration);probe.onerror=()=>finish(0);probe.src=url;
    });
  }
  async function uploadTrack(){
    const file=$("audioFileInput").files?.[0];
    if(!file)return status("Selecione um arquivo de áudio.");
    if(file.size<1||file.size>MAX_BYTES)return status("O arquivo deve ter até 20 MB.");
    const extension=(file.name.split(".").pop()||"").toLowerCase();
    const mime=MIME_BY_EXTENSION[extension]||file.type;
    if(!Object.values(MIME_BY_EXTENSION).includes(mime))return status("Formato não permitido. Use MP3, WAV, OGG, WebM, M4A ou AAC.");
    const title=$("audioTrackTitle").value.trim()||file.name.replace(/\.[^.]+$/,"").slice(0,100);
    $("uploadAudioTrack").disabled=true;status("Importando trilha...");
    try{
      const [base64,duration]=await Promise.all([readFile(file),readDuration(file)]);
      const result=await bridge.api("/api/campaigns/"+encodeURIComponent(bridge.getState().map.campaign_id)+"/tabletop/audio",{method:"POST",body:JSON.stringify({title,mime_type:mime,base64,duration_seconds:duration})});
      data.tracks.unshift(result.track);setTrack(result.track.id);
      $("audioFileInput").value="";$("audioTrackTitle").value="";
      renderTracks();status("Trilha importada para a biblioteca da campanha.");
    }catch(error){status(error.message);}
    finally{$("uploadAudioTrack").disabled=!owner()||!$("audioFileInput").files?.[0];}
  }
  async function deleteTrack(track){
    if(!confirm("Excluir a trilha \""+track.title+"\" da biblioteca da campanha?"))return;
    try{
      await bridge.api("/api/tabletop/audio/"+encodeURIComponent(track.id),{method:"DELETE"});
      data.tracks=data.tracks.filter(item=>item.id!==track.id);
      if(data.selectedTrackId===track.id)setTrack(null);
      if(data.playback?.track_id===track.id)syncPlayback({map_id:data.mapId,track_id:null,is_playing:false,position_seconds:0,volume:data.playback.volume,repeat_enabled:false},false);
      renderTracks();status("Trilha removida da biblioteca.");
    }catch(error){status(error.message);}
  }
  $("audioFileInput").addEventListener("change",()=>{$("uploadAudioTrack").disabled=!owner()||!$("audioFileInput").files?.[0];});
  $("uploadAudioTrack").addEventListener("click",uploadTrack);
  $("enableTableAudio").addEventListener("click",()=>{
    data.unlocked=true;
    if(data.playback?.is_playing)syncPlayback(data.playback,false);
    else status("Áudio habilitado neste dispositivo. Aguardando a mesa.");
    $("enableTableAudio").textContent="ÁUDIO HABILITADO";
  });
  $("audioPlayPause").addEventListener("click",async()=>{
    if(!owner())return;
    data.unlocked=true;
    const playback=data.playback||{};
    if(playback.is_playing&&playback.track_id===data.selectedTrackId)await sendState({is_playing:false,position_seconds:currentPosition()});
    else{
      const trackId=data.selectedTrackId||playback.track_id;
      if(!trackId)return status("Selecione uma trilha.");
      await sendState({track_id:trackId,is_playing:true,position_seconds:playback.track_id===trackId?currentPosition():0});
    }
  });
  $("audioStop").addEventListener("click",()=>{if(owner())sendState({is_playing:false,position_seconds:0});});
  $("audioSeek").addEventListener("input",()=>{data.seeking=true;const track=findTrack(data.selectedTrackId),duration=Number(track?.duration_seconds)||audio.duration||0;if(duration>0)$("audioNowPlaying").textContent=(track?.title||"Trilha")+" · "+formatTime(duration*Number($("audioSeek").value)/1000);});
  $("audioSeek").addEventListener("change",()=>{
    const track=findTrack(data.selectedTrackId),duration=Number(track?.duration_seconds)||audio.duration||0;
    data.seeking=false;
    if(owner()&&duration>0)sendState({position_seconds:duration*Number($("audioSeek").value)/1000});
  });
  $("audioMasterVolume").addEventListener("input",applyVolume);
  $("audioMasterVolume").addEventListener("change",()=>{if(owner())sendState({volume:Number($("audioMasterVolume").value)/100});});
  $("audioLocalVolume").addEventListener("input",applyVolume);
  $("audioRepeat").addEventListener("change",()=>{if(owner())sendState({repeat_enabled:$("audioRepeat").checked});});
  audio.addEventListener("timeupdate",()=>{
    if(data.seeking)return;
    const duration=audio.duration;
    if(Number.isFinite(duration)&&duration>0)$("audioSeek").value=String(Math.round(Math.max(0,Math.min(1,audio.currentTime/duration))*1000));
  });
  audio.addEventListener("ended",()=>{if(owner()&&!audio.loop)sendState({is_playing:false,position_seconds:Number(audio.duration)||currentPosition()});});
  window.addEventListener("anitope:tabletop:map",event=>{
    const mapId=event.detail?.mapId||null;
    if(mapId===data.mapId)return;
    audio.pause();audio.removeAttribute("src");audio.load();
    data.mapId=mapId;data.tracks=[];data.playback=null;data.selectedTrackId=null;data.isOwner=false;
    if(mapId)refresh();else{renderTracks();status("Selecione um mapa para carregar o áudio.");}
  });
  window.addEventListener("anitope:tabletop:sync",()=>{if(bridge.getState().map)refresh();});
  if(bridge.socket){
    bridge.socket.on("tabletop:audio:state",payload=>{
      if(payload?.map_id!==data.mapId)return;
      syncPlayback(payload,true);
    });
    bridge.socket.on("tabletop:audio:library",payload=>{
      if(payload?.map_id===data.mapId)refresh();
    });
  }
  audio.addEventListener("loadedmetadata",()=>{
    const playback=data.playback;
    if(!playback?.track_id||playback.track_id!==data.selectedTrackId)return;
    const target=targetPosition(playback);
    if(Number.isFinite(target)&&Math.abs((audio.currentTime||0)-target)>1){
      try{audio.currentTime=target;}catch{}
    }
    if(playback.is_playing&&data.unlocked){
      const promise=audio.play();
      if(promise&&typeof promise.catch==="function")promise.catch(()=>status("Clique em HABILITAR ÁUDIO para permitir a reprodução neste dispositivo."));
    }
    updateTransport();
  });
  setInterval(()=>{
    if(!data.unlocked||!data.playback?.is_playing||audio.paused||!Number.isFinite(audio.currentTime))return;
    const target=targetPosition(data.playback);
    if(Math.abs(audio.currentTime-target)>0.9){
      try{audio.currentTime=target;}catch{}
    }
  },8000);
  renderTracks();
  if(bridge.getState().map)refresh();
})();