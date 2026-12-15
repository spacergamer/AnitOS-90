(() => {
  "use strict";
  const bridge=window.ANITOPE_ROOM;
  if(!bridge)return;
  const $=id=>document.getElementById(id);
  const audio=$("roomAudioPlayer");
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
  function setVolume(){audio.volume=Math.max(0,Math.min(1,Number($("roomAudioMasterVolume").value)/100));}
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
  function folderAction(event,payload){
    bridge.socket.emit(event,payload,response=>{if(!response?.success){status(response?.error||"Não foi possível organizar as pastas.");return;}loadRoom();});
  }
  function moveTrack(trackId,folderId){
    if(!data.isAdmin||!trackId)return;
    folderAction("room:audio:track:move",{track_id:trackId,folder_id:folderId||null});
  }
  function makeDropTarget(element,folderId){
    element.addEventListener("dragover",event=>{if(!data.isAdmin)return;event.preventDefault();element.classList.add("drag-over");});
    element.addEventListener("dragleave",()=>element.classList.remove("drag-over"));
    element.addEventListener("drop",event=>{
      if(!data.isAdmin)return;
      event.preventDefault();element.classList.remove("drag-over");
      const trackId=event.dataTransfer?.getData("text/anitope-track");
      if(trackId)moveTrack(trackId,folderId);
    });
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
      const activeFolder=data.activeFolderId==="__unfiled__"?{id:null,name:"Sem pasta",isUnfiled:true}:(data.folders.find(folder=>folder.id===data.activeFolderId)||null);
      if(data.activeFolderId&&data.activeFolderId!=="__unfiled__"&&!activeFolder)data.activeFolderId=null;
      const back=document.createElement("button");back.type="button";back.className="secondary room-audio-folder-back";
      back.textContent="← PASTAS";back.classList.toggle("hidden",!data.activeFolderId);
      back.addEventListener("click",()=>{data.activeFolderId=null;render();});
      nav.append(back);
      const heading=document.createElement("strong");heading.className="room-audio-current-folder";
      heading.textContent=activeFolder?"Pasta: "+activeFolder.name:"PASTAS DA CAMPANHA";
      nav.append(heading);
      if(activeFolder&&!activeFolder.isUnfiled){
        const rename=document.createElement("button");rename.type="button";rename.className="secondary room-audio-folder-action";rename.textContent="RENOMEAR";
        rename.addEventListener("click",()=>{const value=prompt("Novo nome da pasta:",activeFolder.name);if(value?.trim())folderAction("room:audio:folder:rename",{folder_id:activeFolder.id,name:value});});
        const remove=document.createElement("button");remove.type="button";remove.className="secondary room-audio-folder-action";remove.textContent="EXCLUIR";
        remove.addEventListener("click",()=>{if(confirm("Excluir a pasta \""+activeFolder.name+"\"? As faixas serão mantidas em SEM PASTA."))folderAction("room:audio:folder:delete",{folder_id:activeFolder.id});});
        nav.append(rename,remove);
      }
      if(!activeFolder){
        const folderGrid=document.createElement("div");folderGrid.className="room-audio-folder-grid";
        const folders=[...data.folders.map(folder=>({id:folder.id,name:folder.name,folder})),
          ...(data.tracks.some(track=>!track.folder_id)?[{id:"__unfiled__",folderId:null,name:"Sem pasta",folder:null}]:[])];
        for(const entry of folders){
          const targetFolderId=entry.id==="__unfiled__"?null:entry.id;
          const count=data.tracks.filter(track=>(track.folder_id||null)===targetFolderId).length;
          const card=document.createElement("div");card.className="room-audio-folder-card";card.tabIndex=0;card.setAttribute("role","button");
          card.setAttribute("aria-label","Abrir Pasta: "+entry.name);
          const label=document.createElement("strong");label.textContent="Pasta: "+entry.name;
          const meta=document.createElement("small");meta.textContent=count+" faixa(s)";
          card.append(label,meta);
          const open=()=>{data.activeFolderId=entry.id;render();};
          card.addEventListener("click",open);
          card.addEventListener("keydown",event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();open();}});
          if(entry.folder){
            const actions=document.createElement("div");actions.className="room-audio-folder-card-actions";
            const rename=document.createElement("button");rename.type="button";rename.className="secondary room-audio-folder-action";rename.textContent="RENOMEAR";
            rename.addEventListener("click",event=>{event.stopPropagation();const value=prompt("Novo nome da pasta:",entry.name);if(value?.trim())folderAction("room:audio:folder:rename",{folder_id:entry.id,name:value});});
            const remove=document.createElement("button");remove.type="button";remove.className="secondary room-audio-folder-action";remove.textContent="EXCLUIR";
            remove.addEventListener("click",event=>{event.stopPropagation();if(confirm("Excluir a pasta \""+entry.name+"\"? As faixas serão mantidas em SEM PASTA."))folderAction("room:audio:folder:delete",{folder_id:entry.id});});
            actions.append(rename,remove);card.append(actions);
          }
          makeDropTarget(card,targetFolderId);folderGrid.append(card);
        }
        if(!data.folders.length&&!data.tracks.length){
          const empty=document.createElement("div");empty.className="room-audio-track-empty";empty.textContent="Crie uma pasta ou importe trilhas na biblioteca do Tabletop.";folderGrid.append(empty);
        }
        list.append(folderGrid);
      }else{
        const tracks=data.tracks.filter(track=>(track.folder_id||null)===activeFolder.id);
        const dropTargets=document.createElement("div");dropTargets.className="room-audio-folder-drop-targets";
        const dropLabel=document.createElement("small");dropLabel.textContent="ARRASTE PARA MOVER:";dropTargets.append(dropLabel);
        for(const folder of data.folders){if(folder.id===activeFolder.id)continue;const target=document.createElement("button");target.type="button";target.className="secondary room-audio-folder-drop";target.textContent="Pasta: "+folder.name;makeDropTarget(target,folder.id);dropTargets.append(target);}
        if(activeFolder.id!==null){const unfiled=document.createElement("button");unfiled.type="button";unfiled.className="secondary room-audio-folder-drop";unfiled.textContent="Sem pasta";makeDropTarget(unfiled,null);dropTargets.append(unfiled);}
        nav.append(dropTargets);
        const trackGrid=document.createElement("div");trackGrid.className="room-audio-track-list-inner";
        for(const track of tracks){
          const row=document.createElement("div");row.className="room-audio-track-row";row.draggable=true;
          row.dataset.trackId=track.id;
          row.addEventListener("dragstart",event=>{
            event.dataTransfer.effectAllowed="move";
            event.dataTransfer.setData("text/anitope-track",track.id);
            row.classList.add("dragging");
          });
          row.addEventListener("dragend",()=>row.classList.remove("dragging"));
          const button=document.createElement("button");button.type="button";
          button.className="room-audio-track-main"+(data.selectedTrackId===track.id?" selected":"");
          const name=document.createElement("strong");name.textContent=track.title;
          const duration=document.createElement("small");duration.textContent=formatTime(Number(track.duration_seconds)||0);
          button.append(name,duration);
          button.addEventListener("click",()=>{data.selectedTrackId=track.id;render();setPreview();$("roomAudioPlayPause").disabled=false;});
          row.append(button);trackGrid.append(row);
        }
        if(!tracks.length){const empty=document.createElement("div");empty.className="room-audio-track-empty";empty.textContent="Esta pasta ainda não tem faixas. Arraste uma faixa para cá pela tela de pastas.";trackGrid.append(empty);}
        list.append(trackGrid);
      }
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
  $("roomAudioCreateFolder").addEventListener("click",()=>{if(!data.isAdmin)return;const value=prompt("Nome da nova pasta:");if(value?.trim())folderAction("room:audio:folder:create",{name:value});});
  $("roomAudioToggleLibrary").addEventListener("click",()=>{data.libraryVisible=!data.libraryVisible;render();});
  document.addEventListener("pointerdown",()=>{if(data.unlocked||!data.playback?.is_playing)return;data.unlocked=true;const promise=audio.play();if(promise?.catch)promise.catch(()=>{data.unlocked=false;});},{passive:true});
  $("roomAudioPlayPause").addEventListener("click",()=>{if(!data.isAdmin)return;data.unlocked=true;const playing=data.playback?.is_playing&&data.playback?.track_id===data.selectedTrackId;send({track_id:data.selectedTrackId,is_playing:!playing,position_seconds:playing?position(data.playback):(data.playback?.track_id===data.selectedTrackId?position(data.playback):0)});});
  $("roomAudioStop").addEventListener("click",()=>{if(data.isAdmin)send({is_playing:false,position_seconds:0});});
  $("roomAudioSeek").addEventListener("input",()=>{data.seeking=true;const duration=Number(trackById(data.playback?.track_id)?.duration_seconds)||audio.duration||0;if(duration>0)status("Posição: "+formatTime(duration*Number($("roomAudioSeek").value)/1000));});
  $("roomAudioSeek").addEventListener("change",()=>{data.seeking=false;const duration=Number(trackById(data.playback?.track_id)?.duration_seconds)||audio.duration||0;if(data.isAdmin&&duration>0)send({position_seconds:duration*Number($("roomAudioSeek").value)/1000});});
  $("roomAudioMasterVolume").addEventListener("input",setVolume);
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