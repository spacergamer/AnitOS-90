(() => {
  "use strict";
  const bridge=window.ANITOPE_TABLETOP;
  if(!bridge)return;
  const $=id=>document.getElementById(id);
  const data={campaignId:null,tracks:[],isOwner:false};
  const MAX_BYTES=20*1024*1024;
  const MIME_BY_EXTENSION={mp3:"audio/mpeg",wav:"audio/wav",ogg:"audio/ogg",oga:"audio/ogg",webm:"audio/webm",m4a:"audio/mp4",mp4:"audio/mp4",aac:"audio/aac"};
  function status(message){$("audioStatus").textContent=message;}
  function owner(){return data.isOwner&&Boolean(data.campaignId);}
  function renderTracks(){
    const list=$("audioTrackList");list.replaceChildren();
    const count=$("audioTrackCount");if(count)count.textContent=String(data.tracks.length);
    if(!data.tracks.length){const p=document.createElement("p");p.className="interaction-empty";p.textContent="Nenhuma trilha cadastrada.";list.append(p);}
    for(const track of data.tracks){
      const row=document.createElement("div");row.className="interaction-row";
      const title=document.createElement("strong");title.textContent=track.title;row.append(title);
      const size=(Number(track.file_size)||0)/1024/1024;
      const detail=document.createElement("small");detail.textContent=(Number(track.duration_seconds)>0?formatTime(Number(track.duration_seconds))+" · ":"")+size.toFixed(1)+" MB";row.append(detail);
      const actions=document.createElement("div");actions.className="audio-track-actions";
      if(owner()){const download=document.createElement("a");download.href="/api/tabletop/audio/"+encodeURIComponent(track.id)+"/stream?download=1";download.textContent="BAIXAR";download.setAttribute("download","");download.className="audio-download-link";actions.append(download);}
      if(owner()){const remove=document.createElement("button");remove.type="button";remove.className="danger";remove.textContent="EXCLUIR";remove.addEventListener("click",()=>deleteTrack(track));actions.append(remove);}
      row.append(actions);list.append(row);
    }
    $("uploadAudioTrack").disabled=!owner()||!$("audioFileInput").files?.[0];
  }
  function formatTime(seconds){const value=Math.max(0,Math.floor(seconds));return Math.floor(value/60)+":"+String(value%60).padStart(2,"0");}
  async function refresh(){
    const map=bridge.getState().map;if(!map)return;
    const campaignId=String(map.campaign_id||"");if(!campaignId)return;
    try{
      const payload=await bridge.api("/api/campaigns/"+encodeURIComponent(campaignId)+"/tabletop/audio");
      if(!bridge.getState().map||bridge.getState().map.campaign_id!==campaignId)return;
      data.campaignId=campaignId;data.tracks=payload.tracks||[];data.isOwner=Boolean(payload.isOwner);
      $("audioFileInput").disabled=!owner();$("audioTrackTitle").disabled=!owner();
      $("uploadAudioTrack").disabled=!owner()||!$("audioFileInput").files?.[0];
      status(data.isOwner?"Biblioteca de áudio da campanha. Baixe as trilhas ou gerencie os arquivos.":"Biblioteca de áudio da campanha. A reprodução acontece na Room.");
      renderTracks();
    }catch(error){status(error.message);}
  }
  function readFile(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||"").split(",")[1]||"");reader.onerror=()=>reject(new Error("Não foi possível ler o arquivo selecionado."));reader.readAsDataURL(file);});}
  function readDuration(file){return new Promise(resolve=>{const url=URL.createObjectURL(file),probe=new Audio();const finish=value=>{URL.revokeObjectURL(url);probe.removeAttribute("src");resolve(Number.isFinite(value)&&value>0&&value<=86400?value:0);};probe.preload="metadata";probe.onloadedmetadata=()=>finish(probe.duration);probe.onerror=()=>finish(0);probe.src=url;});}
  async function uploadTrack(){
    const file=$("audioFileInput").files?.[0];if(!file)return status("Selecione um arquivo de áudio.");
    if(file.size<1||file.size>MAX_BYTES)return status("O arquivo deve ter até 20 MB.");
    const extension=(file.name.split(".").pop()||"").toLowerCase(),mime=MIME_BY_EXTENSION[extension]||file.type;
    if(!Object.values(MIME_BY_EXTENSION).includes(mime))return status("Formato não permitido. Use MP3, WAV, OGG, WebM, M4A ou AAC.");
    const title=$("audioTrackTitle").value.trim()||file.name.replace(/\.[^.]+$/,"").slice(0,100);
    $("uploadAudioTrack").disabled=true;status("Importando trilha...");
    try{
      const [base64,duration]=await Promise.all([readFile(file),readDuration(file)]);
      const result=await bridge.api("/api/campaigns/"+encodeURIComponent(data.campaignId)+"/tabletop/audio",{method:"POST",body:JSON.stringify({title,mime_type:mime,base64,duration_seconds:duration})});
      data.tracks.unshift(result.track);$("audioFileInput").value="";$("audioTrackTitle").value="";
      renderTracks();status("Trilha importada. Ela já pode ser baixada e transmitida na Room da campanha.");
    }catch(error){status(error.message);}
    finally{$("uploadAudioTrack").disabled=!owner()||!$("audioFileInput").files?.[0];}
  }
  async function deleteTrack(track){
    if(!confirm("Excluir a trilha \""+track.title+"\" da biblioteca da campanha?"))return;
    try{await bridge.api("/api/tabletop/audio/"+encodeURIComponent(track.id),{method:"DELETE"});data.tracks=data.tracks.filter(item=>item.id!==track.id);renderTracks();status("Trilha removida da biblioteca.");}
    catch(error){status(error.message);}
  }
  $("audioFileInput").addEventListener("change",()=>{$("uploadAudioTrack").disabled=!owner()||!$("audioFileInput").files?.[0];});
  $("uploadAudioTrack").addEventListener("click",uploadTrack);
  window.addEventListener("anitope:tabletop:map",()=>{const map=bridge.getState().map;data.campaignId=map?.campaign_id||null;data.tracks=[];data.isOwner=false;if(map)refresh();else{renderTracks();status("Selecione um mapa para acessar a biblioteca.");}});
  window.addEventListener("anitope:tabletop:sync",()=>{if(bridge.getState().map)refresh();});
  if(bridge.socket)bridge.socket.on("tabletop:audio:library",payload=>{if(payload?.campaign_id===data.campaignId)refresh();});
  renderTracks();if(bridge.getState().map)refresh();
})();