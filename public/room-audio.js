(() => {
  "use strict";
  const bridge=window.ANITOPE_ROOM;
  if(!bridge)return;
  const $=id=>document.getElementById(id);
  const audio=$("roomAudioPlayer");
  const diceRollSfx=new Audio("/img/diceRoll.mp3");diceRollSfx.preload="auto";diceRollSfx.volume=.85;diceRollSfx.loop=false;
  const diceRollSegments=[[0,1],[1,2],[3,4]];
  const diceRollQueue=[];
  let diceRollPlaying=false,diceRollUnlocked=false,diceRollNextVariant=0,diceRollTimer=null;
  const data={tracks:[],folders:[],playback:null,selectedTrackId:null,isAdmin:false,unlocked:true,clockOffset:0,seeking:false,libraryVisible:true,activeFolderId:null};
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
  function setVolume(){const base=Math.max(0,Math.min(1,Number($("roomAudioMasterVolume").value)/100));audio.volume=base*(diceRollPlaying ? .18 : 1);}
  function playNextDiceRoll(){
    if(diceRollPlaying||!diceRollQueue.length||!diceRollUnlocked)return;
    const segment=diceRollQueue.shift(),[start,end]=diceRollSegments[segment];
    diceRollPlaying=true;setVolume();
    diceRollSfx.pause();diceRollSfx.currentTime=start;
    const finish=()=>{if(!diceRollPlaying)return;if(diceRollTimer)clearTimeout(diceRollTimer);diceRollTimer=null;diceRollSfx.pause();diceRollSfx.currentTime=end;diceRollPlaying=false;setVolume();playNextDiceRoll();};
    diceRollTimer=setTimeout(finish,(end-start)*1000);
    const promise=diceRollSfx.play();
    if(promise?.catch)promise.catch(()=>{if(diceRollTimer)clearTimeout(diceRollTimer);diceRollTimer=null;diceRollPlaying=false;diceRollQueue.unshift(segment);diceRollUnlocked=false;setVolume();});
  }
  function setPreview(){
    const active=trackById(data.playback?.track_id),selected=trackById(data.selectedTrackId);
    const title=active?.title||data.playback?.track_title||selected?.title||"nenhuma";
    const nowPlaying=$("roomAudioNowPlaying"),meta=$("roomAudioPlayerMeta");
    const preview=$("roomAudioPreview");if(preview)preview.textContent="TRILHA: "+title;
    if(nowPlaying)nowPlaying.textContent=title==="nenhuma"?"Nenhuma faixa selecionada":title;
    if(meta){
      const track=active||selected;
      const duration=Number(track?.duration_seconds)||0;
      meta.textContent=active?(data.playback?.is_playing?"REPRODUZINDO · ":"PAUSADA · ")+formatTime(position(data.playback))+(duration?" / "+formatTime(duration):""):(track?formatTime(duration)+" · pronta para reproduzir":"Escolha uma faixa na biblioteca.");
    }
  }
  function setSource(playback){
    const src=playback?.track_id?"/api/tabletop/audio/"+encodeURIComponent(playback.track_id)+"/stream":"";
    if(audio.getAttribute("src")!==src){
      audio.pause();
      if(src){audio.src=src;audio.load();}
      else{audio.removeAttribute("src");audio.load();}
    }
  }
  function folderAction(event,payload){
    bridge.socket.emit(event,payload,response=>{if(!response?.success){status(response?.error||"Não foi possível organizar as pastas.");return;}if(event==="room:audio:folder:delete"&&data.activeFolderId===payload.folder_id)data.activeFolderId=null;loadRoom();});
  }
  function moveTrack(trackId,folderId){
    if(!data.isAdmin||!trackId)return;
    folderAction("room:audio:track:move",{track_id:trackId,folder_id:folderId||null});
  }
  function render(){
    const list=$("roomAudioTrackList"),nav=$("roomAudioFolderNav");
    list.replaceChildren();nav.replaceChildren();
    $("roomAudioPanel").classList.toggle("hidden",!data.isAdmin);
    $("roomAudioTrackCount").textContent="("+data.tracks.length+")";
    $("roomAudioCreateFolder").classList.toggle("hidden",!data.isAdmin);
    $("roomAudioToggleLibrary").textContent=data.libraryVisible?"OCULTAR":"MOSTRAR";
    $("roomAudioToggleLibrary").setAttribute("aria-expanded",String(data.libraryVisible));
    list.classList.toggle("hidden",!data.libraryVisible);
    if(data.isAdmin){
      const folderSelect=document.createElement("select");
      folderSelect.id="roomAudioFolderSelect";
      folderSelect.setAttribute("aria-label","Filtrar biblioteca por pasta");
      const all=document.createElement("option");all.value="__all__";all.textContent="Todas as faixas";folderSelect.append(all);
      for(const folder of data.folders){const option=document.createElement("option");option.value=folder.id;option.textContent=folder.name;folderSelect.append(option);}
      if(data.tracks.some(track=>!track.folder_id)){const option=document.createElement("option");option.value="__unfiled__";option.textContent="Sem pasta";folderSelect.append(option);}
      folderSelect.value=data.activeFolderId||"__all__";
      folderSelect.addEventListener("change",()=>{data.activeFolderId=folderSelect.value==="__all__"?null:folderSelect.value;render();});
      nav.append(folderSelect);
      const activeFolder=data.folders.find(folder=>folder.id===data.activeFolderId)||null;
      if(activeFolder){
        const rename=document.createElement("button");rename.type="button";rename.className="secondary";rename.textContent="RENOMEAR";
        rename.addEventListener("click",()=>{const value=prompt("Novo nome da pasta:",activeFolder.name);if(value?.trim())folderAction("room:audio:folder:rename",{folder_id:activeFolder.id,name:value});});
        const remove=document.createElement("button");remove.type="button";remove.className="secondary";remove.textContent="EXCLUIR";
        remove.addEventListener("click",()=>{if(confirm("Excluir a pasta \""+activeFolder.name+"\"? As faixas serão mantidas em SEM PASTA."))folderAction("room:audio:folder:delete",{folder_id:activeFolder.id});});
        nav.append(rename,remove);
      }
      const tracks=data.activeFolderId==="__unfiled__"?data.tracks.filter(track=>!track.folder_id):data.activeFolderId?data.tracks.filter(track=>track.folder_id===data.activeFolderId):data.tracks;
      for(const track of tracks){
        const row=document.createElement("div");row.className="room-audio-track-row";row.dataset.trackId=track.id;
        const button=document.createElement("button");button.type="button";
        button.className="room-audio-track-main"+(data.selectedTrackId===track.id?" selected":"");
        const name=document.createElement("strong");name.textContent=track.title;
        const duration=document.createElement("small");duration.textContent=formatTime(Number(track.duration_seconds)||0);
        button.append(name,duration);
        button.addEventListener("click",()=>{data.selectedTrackId=track.id;render();setPreview();});
        const move=document.createElement("select");move.className="room-audio-track-move";move.setAttribute("aria-label","Mover "+track.title+" para outra pasta");
        const moveOptions=[{id:"__unfiled__",name:"Sem pasta"},...data.folders.map(folder=>({id:folder.id,name:folder.name}))];
        for(const entry of moveOptions){const option=document.createElement("option");option.value=entry.id;option.textContent="Mover: "+entry.name;move.append(option);}
        move.value=track.folder_id||"__unfiled__";
        move.addEventListener("change",()=>{const target=move.value==="__unfiled__"?null:move.value;if(target!==(track.folder_id||null))moveTrack(track.id,target);});
        row.append(button,move);list.append(row);
      }
      if(!tracks.length){
        const empty=document.createElement("div");empty.className="room-audio-track-empty";
        empty.textContent=data.tracks.length?"Nenhuma faixa nesta pasta.":"Importe trilhas na biblioteca do Tabletop para começar.";
        list.append(empty);
      }
    }
    $("roomAudioMasterControls").classList.toggle("hidden",!data.isAdmin);
    $("roomAudioPlayPause").disabled=!data.isAdmin||!data.selectedTrackId;
    $("roomAudioStop").disabled=!data.isAdmin||!data.playback?.track_id;
    $("roomAudioMasterVolume").disabled=!data.isAdmin;
    $("roomAudioRepeat").disabled=!data.isAdmin;
    $("roomAudioPlayPause").textContent=data.playback?.is_playing&&data.playback?.track_id===data.selectedTrackId?"PAUSAR":"REPRODUZIR";
    $("roomAudioMasterVolume").value=Math.round(Number(data.playback?.volume??0.7)*100);
    $("roomAudioVolumeValue").textContent=$("roomAudioMasterVolume").value+"%";
    $("roomAudioRepeat").checked=Boolean(data.playback?.repeat_enabled);
    const duration=Number(trackById(data.playback?.track_id)?.duration_seconds)||Number(data.playback?.duration_seconds)||audio.duration||0;
    $("roomAudioSeek").disabled=!data.isAdmin||duration<=0;
    if(!data.seeking)$("roomAudioSeek").value=duration>0?String(Math.round(Math.max(0,Math.min(1,position(data.playback)/duration))*1000)):"0";
    setPreview();setVolume();
  }
  function sync(playback,fromSocket=false){
    if(!playback)return;
    if(playback.server_now)data.clockOffset=Date.parse(playback.server_now)-Date.now();
    const previous=data.playback?.track_id;data.playback=playback;
    if(playback.track_id){data.selectedTrackId=playback.track_id;}
    else if(!data.isAdmin)data.selectedTrackId=null;
    setSource(playback);
    audio.loop=Boolean(playback.repeat_enabled);
    const target=position(playback);
    if(playback.is_playing){
      if(data.unlocked){
        if(Number.isFinite(target)&&Math.abs((audio.currentTime||0)-target)>1.2){try{audio.currentTime=target;}catch{}}
        const promise=audio.play();if(promise?.catch)promise.catch(()=>{data.unlocked=false;status("Aguardando a primeira interação com a página para liberar o áudio.");});
      }else status("Interaja com a página para iniciar o áudio da Room.");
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
      data.tracks=response.tracks||[];data.folders=response.folders||[];data.isAdmin=Boolean(response.isAdmin);
      sync(response.playback,false);render();
      if(!data.isAdmin)status("Áudio sincronizado com a Room.");else status("");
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
  $("roomAudioCreateFolder").addEventListener("click",()=>{if(!data.isAdmin)return;const value=prompt("Nome da nova pasta:");if(value?.trim())folderAction("room:audio:folder:create",{name:value});});
  $("roomAudioToggleLibrary").addEventListener("click",()=>{data.libraryVisible=!data.libraryVisible;render();});
  window.addEventListener("anitope:dice-roll",event=>{const count=Math.max(1,Math.min(100,Math.floor(Number(event.detail?.count)||1)));for(let i=0;i<count;i++)setTimeout(()=>{diceRollQueue.push(diceRollNextVariant);diceRollNextVariant=(diceRollNextVariant+1)%diceRollSegments.length;playNextDiceRoll();},i*30);});
  document.addEventListener("pointerdown",()=>{if(!diceRollUnlocked){diceRollUnlocked=true;playNextDiceRoll();}if(data.unlocked||!data.playback?.is_playing)return;data.unlocked=true;const promise=audio.play();if(promise?.catch)promise.catch(()=>{data.unlocked=false;});},{passive:true});
  $("roomAudioPlayPause").addEventListener("click",()=>{if(!data.isAdmin)return;data.unlocked=true;const playing=data.playback?.is_playing&&data.playback?.track_id===data.selectedTrackId;send({track_id:data.selectedTrackId,is_playing:!playing,position_seconds:playing?position(data.playback):(data.playback?.track_id===data.selectedTrackId?position(data.playback):0)});});
  $("roomAudioStop").addEventListener("click",()=>{if(data.isAdmin)send({is_playing:false,position_seconds:0});});
  $("roomAudioSeek").addEventListener("input",()=>{data.seeking=true;const duration=Number(trackById(data.playback?.track_id)?.duration_seconds)||audio.duration||0;if(duration>0)status("Posição: "+formatTime(duration*Number($("roomAudioSeek").value)/1000));});
  $("roomAudioSeek").addEventListener("change",()=>{data.seeking=false;const duration=Number(trackById(data.playback?.track_id)?.duration_seconds)||audio.duration||0;if(data.isAdmin&&duration>0)send({position_seconds:duration*Number($("roomAudioSeek").value)/1000});});
  $("roomAudioMasterVolume").addEventListener("input",()=>{setVolume();$("roomAudioVolumeValue").textContent=$("roomAudioMasterVolume").value+"%";});
  $("roomAudioMasterVolume").addEventListener("change",()=>{if(data.isAdmin)send({volume:Number($("roomAudioMasterVolume").value)/100});});
  $("roomAudioRepeat").addEventListener("change",()=>{if(data.isAdmin)send({repeat_enabled:$("roomAudioRepeat").checked});});
  audio.addEventListener("loadedmetadata",()=>{if(!data.playback?.track_id)return;const target=position(data.playback);try{audio.currentTime=target;}catch{}if(data.playback.is_playing&&data.unlocked)audio.play().catch(()=>{});render();});
  audio.addEventListener("timeupdate",()=>{if(data.seeking)return;const duration=audio.duration;if(Number.isFinite(duration)&&duration>0)$("roomAudioSeek").value=String(Math.round(Math.max(0,Math.min(1,audio.currentTime/duration))*1000));});
  audio.addEventListener("ended",()=>{if(data.isAdmin&&!audio.loop)send({is_playing:false,position_seconds:Number(audio.duration)||position(data.playback)});});
  bridge.socket.on("room:joined",()=>{data.unlocked=true;loadRoom();});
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