(() => {
  "use strict";
  const bridge=window.ANITOPE_ROOM;
  if(!bridge)return;
  const $=id=>document.getElementById(id);
  const audio=$("roomAudioPlayer");
  const data={tracks:[],playback:null,selectedTrackId:null,isAdmin:false,unlocked:false,clockOffset:0,seeking:false};
  function status(message){$("roomAudioStatus").textContent=message;}
  function trackById(id){return data.tracks.find(track=>track.id===id)||null;}
  function position(playback){
    let value=Math.max(0,Number(playback?.position_seconds)||0);
    if(playback?.is_playing&&playback.playback_started_at){const start=Date.parse(playback.playback_started_at);if(Number.isFinite(start))value+=Math.max(0,(Date.now()+data.clockOffset-start)/1000);}
    const duration=Number(playback?.duration_seconds)||Number(trackById(playback?.track_id)?.duration_seconds)||0;
    if(duration>0)value=playback.repeat_enabled?value%duration:Math.min(value,duration);
    return value;
  }
  function formatTime(seconds){const n=Math.max(0,Math.floor(seconds));return Math.floor(n/60)+":"+String(n%60).padStart(2,"0");}
  function setVolume(){audio.volume=Math.max(0,Math.min(1,(Number($("roomAudioMasterVolume").value)/100)*(Number($("roomAudioLocalVolume").value)/100)));}
  function setPreview(){
    const active=trackById(data.playback?.track_id),selected=trackById(data.selectedTrackId);
    $("roomAudioPreview").textContent="TRILHA: "+(active?.title||data.playback?.track_title||selected?.title||"nenhuma");
  }
  function setSource(playback){
    const src=playback?.track_id?"/api/tabletop/audio/"+encodeURIComponent(playback.track_id)+"/stream":"";
    if(audio.getAttribute("src")!==src){
      audio.pause();
      if(src){audio.src=src;audio.load();}
      else{audio.removeAttribute("src");audio.load();}
    }
  }
  function render(){
    const list=$("roomAudioTrackList");list.replaceChildren();
    if(data.isAdmin){
      for(const track of data.tracks){
        const row=document.createElement("div");row.className="room-audio-track-row";
        const button=document.createElement("button");button.type="button";
        button.className="room-audio-track"+(data.selectedTrackId===track.id?" selected":"");
        button.textContent=track.title;
        button.addEventListener("click",()=>{data.selectedTrackId=track.id;render();setPreview();$("roomAudioPlayPause").disabled=false;});
        const download=document.createElement("a");download.className="room-audio-download";download.href="/api/tabletop/audio/"+encodeURIComponent(track.id)+"/stream?download=1";download.textContent="BAIXAR";download.setAttribute("download","");
        row.append(button,download);list.append(row);
      }
      if(!data.tracks.length){const empty=document.createElement("span");empty.className="tiny";empty.textContent="Importe trilhas na biblioteca do Tabletop para transmiti-las aqui.";list.append(empty);}
    }else{
      const current=trackById(data.playback?.track_id),text=document.createElement("span");text.className="tiny";
      text.textContent=current?"No ar: "+current.title:"Aguardando o Mestre selecionar uma trilha.";list.append(text);
    }
    $("roomAudioMasterControls").classList.toggle("hidden",!data.isAdmin);
    $("roomAudioPlayPause").disabled=!data.isAdmin||!data.selectedTrackId;
    $("roomAudioStop").disabled=!data.isAdmin||!data.playback?.track_id;
    $("roomAudioMasterVolume").disabled=!data.isAdmin;
    $("roomAudioRepeat").disabled=!data.isAdmin;
    $("roomAudioPlayPause").textContent=data.playback?.is_playing&&data.playback?.track_id===data.selectedTrackId?"PAUSAR":"REPRODUZIR";
    $("roomAudioMasterVolume").value=Math.round(Number(data.playback?.volume??0.7)*100);
    $("roomAudioRepeat").checked=Boolean(data.playback?.repeat_enabled);
    const duration=Number(trackById(data.playback?.track_id)?.duration_seconds)||Number(data.playback?.duration_seconds)||audio.duration||0;
    $("roomAudioSeek").disabled=!data.isAdmin||duration<=0;
    if(!data.seeking&&duration>0)$("roomAudioSeek").value=String(Math.round(Math.max(0,Math.min(1,position(data.playback)/duration))*1000));
    setPreview();setVolume();
  }
  function sync(playback,fromSocket=false){
    if(!playback)return;
    if(playback.server_now)data.clockOffset=Date.parse(playback.server_now)-Date.now();
    const previous=data.playback?.track_id;data.playback=playback;
    if(playback.track_id){data.selectedTrackId=playback.track_id;if(previous!==playback.track_id&&fromSocket)status("O Mestre iniciou: "+(trackById(playback.track_id)?.title||playback.track_title||"trilha"));}
    else if(!data.isAdmin)data.selectedTrackId=null;
    setSource(playback);
    audio.loop=Boolean(playback.repeat_enabled);
    const target=position(playback);
    if(playback.is_playing){
      if(data.unlocked){
        if(Number.isFinite(target)&&Math.abs((audio.currentTime||0)-target)>1.2){try{audio.currentTime=target;}catch{}}
        const promise=audio.play();if(promise?.catch)promise.catch(()=>status("Clique em HABILITAR ÁUDIO para ouvir a Room."));
      }else status("Clique em HABILITAR ÁUDIO para ouvir a trilha da Room.");
    }else{
      audio.pause();if(playback.track_id&&Number.isFinite(target)&&Math.abs((audio.currentTime||0)-target)>.5){try{audio.currentTime=target;}catch{}}
    }
    render();
  }
  function loadRoom(){
    const room=bridge.getState().room;
    if(!room||!room.campaignId)return;
    bridge.socket.emit("room:audio:join",{},response=>{
      if(!response?.success){status(response?.error||"Áudio indisponível nesta Room.");return;}
      data.tracks=response.tracks||[];data.isAdmin=Boolean(response.isAdmin);
      sync(response.playback,false);render();
      status(data.isAdmin?"Mestre: selecione uma trilha para transmitir.":"Áudio sincronizado com a Room.");
    });
  }
  function send(overrides={}){
    const current=data.playback||{};
    const trackId=Object.prototype.hasOwnProperty.call(overrides,"track_id")?overrides.track_id:(current.track_id||data.selectedTrackId);
    const body={
      track_id:trackId||null,
      is_playing:Object.prototype.hasOwnProperty.call(overrides,"is_playing")?overrides.is_playing:Boolean(current.is_playing),
      position_seconds:Math.max(0,Math.min(86400,Number(Object.prototype.hasOwnProperty.call(overrides,"position_seconds")?overrides.position_seconds:position(current))||0)),
      volume:Object.prototype.hasOwnProperty.call(overrides,"volume")?overrides.volume:Number(current.volume??0.7),
      repeat_enabled:Object.prototype.hasOwnProperty.call(overrides,"repeat_enabled")?overrides.repeat_enabled:Boolean(current.repeat_enabled)
    };
    bridge.socket.emit("room:audio:control",body,response=>{
      if(!response?.success){status(response?.error||"Não foi possível controlar a trilha.");return;}
      sync(response.playback,false);
    });
  }
  $("roomAudioEnable").addEventListener("click",()=>{data.unlocked=true;$("roomAudioEnable").textContent="ÁUDIO HABILITADO";if(data.playback?.is_playing)sync(data.playback);else status("Áudio habilitado. Aguardando o Mestre.");});
  $("roomAudioPlayPause").addEventListener("click",()=>{if(!data.isAdmin)return;data.unlocked=true;const playing=data.playback?.is_playing&&data.playback?.track_id===data.selectedTrackId;send({track_id:data.selectedTrackId,is_playing:!playing,position_seconds:playing?position(data.playback):(data.playback?.track_id===data.selectedTrackId?position(data.playback):0)});});
  $("roomAudioStop").addEventListener("click",()=>{if(data.isAdmin)send({is_playing:false,position_seconds:0});});
  $("roomAudioSeek").addEventListener("input",()=>{data.seeking=true;const duration=Number(trackById(data.playback?.track_id)?.duration_seconds)||audio.duration||0;if(duration>0)status("Posição: "+formatTime(duration*Number($("roomAudioSeek").value)/1000));});
  $("roomAudioSeek").addEventListener("change",()=>{data.seeking=false;const duration=Number(trackById(data.playback?.track_id)?.duration_seconds)||audio.duration||0;if(data.isAdmin&&duration>0)send({position_seconds:duration*Number($("roomAudioSeek").value)/1000});});
  $("roomAudioMasterVolume").addEventListener("input",setVolume);
  $("roomAudioMasterVolume").addEventListener("change",()=>{if(data.isAdmin)send({volume:Number($("roomAudioMasterVolume").value)/100});});
  $("roomAudioLocalVolume").addEventListener("input",setVolume);
  $("roomAudioRepeat").addEventListener("change",()=>{if(data.isAdmin)send({repeat_enabled:$("roomAudioRepeat").checked});});
  audio.addEventListener("loadedmetadata",()=>{if(!data.playback?.track_id)return;const target=position(data.playback);try{audio.currentTime=target;}catch{}if(data.playback.is_playing&&data.unlocked)audio.play().catch(()=>{});render();});
  audio.addEventListener("timeupdate",()=>{if(data.seeking)return;const duration=audio.duration;if(Number.isFinite(duration)&&duration>0)$("roomAudioSeek").value=String(Math.round(Math.max(0,Math.min(1,audio.currentTime/duration))*1000));});
  audio.addEventListener("ended",()=>{if(data.isAdmin&&!audio.loop)send({is_playing:false,position_seconds:Number(audio.duration)||position(data.playback)});});
  bridge.socket.on("room:joined",()=>loadRoom());
  bridge.socket.on("room:state",()=>{
    data.isAdmin=Boolean(bridge.getState().room?.players.find(player=>player.id===bridge.getState().playerId)?.admin);
    render();
  });
  bridge.socket.on("room:audio:state",payload=>{if(payload?.room_code&&payload.room_code!==bridge.getState().room?.code)return;sync(payload,true);});
  bridge.socket.on("tabletop:audio:library",payload=>{if(payload?.campaign_id===bridge.getState().room?.campaignId)loadRoom();});
  bridge.socket.on("disconnect",()=>audio.pause());
  setInterval(()=>{if(!data.unlocked||!data.playback?.is_playing||audio.paused)return;const target=position(data.playback);if(Math.abs(audio.currentTime-target)>.9){try{audio.currentTime=target;}catch{}}},8000);
  if(bridge.getState().room?.campaignId)loadRoom();
})();