(() => {
  "use strict";
  const params = new URLSearchParams(location.search);
  const campaignId = params.get("campaign") || "";
  const embeddedMode = params.get("embed") === "1";
  let gameMode = params.get("mode") === "game";
  const $ = id => document.getElementById(id);
  const state = {maps:[],assets:[],sprites:[],tokens:[],characters:[],players:[],addingToken:false,characterTheaterOpen:false,camera:null,cameraPolicies:[],userId:null,cameraMode:"free",selectedSprite:null,selectedToken:null,activeTool:"select",previewPlacements:null,pendingLightPlacement:false,campaignTitle:"",canEdit:false,map:null,selectedAsset:null,selectedObject:null,selectedObjectIds:new Set(),clipboard:[],undoStack:[],redoStack:[],images:new Map(),zoom:1,panX:0,panY:0,pointer:null,pendingFile:null,readOnly:true,cameraTimer:null,cameraFollowFrame:null,cameraFollowTokenId:null,cameraFollowMotion:null,gameSelectedTokenId:null,animatingTokenIds:new Set(),tokenAnimationRuns:new Map(),tokenAnimationSequence:0,tokenLoadRevision:0,tokenMutationRevision:0,brushEnabled:false,eraserEnabled:false,eraserPending:new Set(),brushWidth:null,brushHeight:null,brushSpacing:100,brushSnapToGrid:false,mapPointPicker:null,cameraFixedPoint:null,cameraCursorHidden:false,cursorWorldPoint:null,cursorInsideViewport:false,cameraCoordinateClipboard:null,hoveredObjectId:null,realtimeConnected:false,realtimeRecovering:false,realtimeRecoveryRevision:0,mapRoomRevision:0,mapRoomJoinedId:null,mapRoomJoinedSocketId:null,presenceParticipants:[],transmitting:false,roomActive:false,localModeReady:false,localSnapshotRestored:false,localDirty:false,mapMutationPending:false,mapRefreshPending:false,localAudio:[],localInteractions:{containers:[],groundItems:[],events:[],items:[],characters:[],inventory:[],currentContainer:null,isOwner:false}};
  let restoredLocalSnapshot=null;
  const canvas = $("mapCanvas"), mainCtx = canvas.getContext("2d");
  let ctx = mainCtx;
  const lightingCanvas = document.createElement("canvas");
  const lightingCtx = lightingCanvas.getContext("2d");
  const viewport = $("canvasViewport");
  const socket = typeof window.io === "function" ? window.io({autoConnect:false}) : null;
  const pendingMovementStorageKey="anitos.tabletop.pending-movements.v1:"+campaignId;
  let pendingMovementRecoveryRun=null;
  let pendingMovementRetryTimer=null;
  const categories = {background:"Background",ground:"Ground",wall:"Wall",door:"Door",window:"Window",decoration:"Decoração",custom:"Personalizado"};
  const shapeNames = {square:"Quadrado",rectangle:"Retângulo",circle:"Círculo",triangle:"Triângulo",pentagon:"Pentágono",hexagon:"Hexágono",heptagon:"Heptágono",octagon:"Octógono"};
  const editableControls = ["newMapButton","renameMapButton","deleteMapButton","undoButton","redoButton","gridToggle","rotateLeft","rotateRight","saveMapSettings","saveObjectSettings","moveObjectLayer","deleteObject","tileBrushToggle","tileEraserToggle","brushWidth","brushHeight","brushSpacing","brushSnapToGrid","importTileButton","importCharacterButton","createChessPattern","createCustomPattern","tileFileInput","registerSpriteButton","addTokenButton","saveTokenButton","removeTokenButton","cameraModeSelect","cameraCoordinateX","cameraCoordinateY","cameraZoomRange","saveCameraButton","applyCameraAllButton","deleteSpriteButton"];
  const setStatus = message => { $("mapStatus").textContent = message; };
  function toast(message) {
    const el=$("toast"); el.textContent=message; el.classList.add("visible");
    clearTimeout(toast.timer); toast.timer=setTimeout(()=>el.classList.remove("visible"),3200);
  }
  let presenceHeartbeatTimer=null;
  let connectionPingTimer=null;
  let lastPingMs=null;
  let lastPresenceActivityAt=Date.now();
  function renderTabletopPresence() {
    const host=$("tabletopPresence");if(!host)return;
    const participants=state.presenceParticipants||[];
    const counts={online:0,inactive:0,reconnecting:0,disconnected:0};
    participants.forEach(person=>{if(Object.prototype.hasOwnProperty.call(counts,person.status))counts[person.status]++;});
    const visible=participants.filter(person=>person.status!=="disconnected");
    const summary=[];
    if(counts.online)summary.push(counts.online+" ONLINE");
    if(counts.inactive)summary.push(counts.inactive+" INATIVO"+(counts.inactive===1?"":"S"));
    if(counts.reconnecting)summary.push(counts.reconnecting+" RECONECTANDO");
    host.textContent=summary.length?summary.join("  -  "):"MESA SEM PARTICIPANTES";
    host.title=participants.map(person=>person.display_name+" — "+({online:"Online",inactive:"Inativo",reconnecting:"Reconectando",disconnected:"Desconectado"}[person.status]||"Desconhecido")).join("\n")||"Presença dos participantes da campanha";
    host.dataset.status=counts.online?"online":counts.reconnecting?"reconnecting":counts.inactive?"inactive":"empty";
    host.setAttribute("aria-label","Presença da mesa: "+host.textContent+". "+visible.length+" participante(s) conectado(s).");
  }
  function renderTabletopNetwork() {
    const host=$("tabletopNetwork"),ping=$("tabletopPing");if(!host||!ping)return;
    const connected=Boolean(socket?.connected&&state.realtimeConnected);
    const level=!connected?0:lastPingMs===null?1:lastPingMs<=80?4:lastPingMs<=150?3:lastPingMs<=250?2:1;
    host.dataset.level=String(level);host.dataset.status=connected?"online":"offline";
    host.setAttribute("aria-label",connected?(lastPingMs===null?"Conectado; medindo latência.":"Conectado; ping "+lastPingMs+" milissegundos."):"Conexão indisponível.");
    ping.textContent=connected&&lastPingMs!==null?lastPingMs+" ms":"-- ms";
  }
  function measureTabletopPing() {
    if(!socket?.connected||!state.realtimeConnected||!campaignId){lastPingMs=null;renderTabletopNetwork();return;}
    const started=performance.now();
    socket.timeout(5000).emit("tabletop:ping",{campaignId},(error,result)=>{
      if(error||!result?.success){lastPingMs=null;renderTabletopNetwork();return;}
      lastPingMs=Math.max(0,Math.round(performance.now()-started));renderTabletopNetwork();
    });
  }
  function sendTabletopPresenceHeartbeat() {
    if(!socket?.connected||!state.realtimeConnected||!campaignId)return;
    socket.emit("tabletop:presence:heartbeat",{campaignId,active:Date.now()-lastPresenceActivityAt<60_000});
  }
  function startTabletopPresence() {
    if(presenceHeartbeatTimer)clearInterval(presenceHeartbeatTimer);
    sendTabletopPresenceHeartbeat();
    presenceHeartbeatTimer=setInterval(sendTabletopPresenceHeartbeat,15_000);
    if(connectionPingTimer)clearInterval(connectionPingTimer);
    measureTabletopPing();connectionPingTimer=setInterval(measureTabletopPing,10_000);
    renderTabletopNetwork();
  }
  ["pointerdown","keydown","touchstart"].forEach(eventName=>window.addEventListener(eventName,()=>{lastPresenceActivityAt=Date.now();},{passive:true}));

  async function api(url,options={}) {
    const method=String(options.method||"GET").toUpperCase();
    if(state.localModeReady&&!state.transmitting){if(method!=="GET")state.localDirty=true;return localApi(url,method,options);}
    const tokenMutation=["POST","PATCH","DELETE"].includes(method)&&/\/tokens(?:\/|$)/.test(String(url));
    if(tokenMutation)state.tokenMutationRevision++;
    const response=await fetch(url,Object.assign({credentials:"same-origin",headers:{"Content-Type":"application/json"}},options));
    const payload=await response.json().catch(()=>({}));
    if(!response.ok){
      if(payload.current_object&&state.map?.id===payload.current_object.map_id){
        const current=payload.current_object,existing=state.map.objects.find(item=>item.id===current.id);
        if(existing)Object.assign(existing,current);
        else state.map.objects.push(current);
        if(state.selectedObject?.id===current.id)state.selectedObject=existing||current;
        renderInspector();draw();
      }
      const error=new Error(payload.error||"A operação não foi concluída.");error.status=response.status;error.currentObject=payload.current_object||null;throw error;
    }
    if(tokenMutation){
      state.tokenMutationRevision++;
      if(state.map)void loadMapCharacters(state.map.id);
    }
    if(method!=="GET"&&state.transmitting&&state.canEdit)scheduleServerSnapshotSave();
    return payload;
  }
  const localSaveKey="anitope.tabletop.local.v1:"+campaignId;
  function localApi(url,method,options={}) {
    const body=(()=>{try{return JSON.parse(options.body||"{}")}catch{return {}}})();
    const path=String(url).split("?")[0];
    const mapId=path.match(new RegExp("/api/tabletop/maps/([^/]+)"))?.[1];
    const objectId=path.match(new RegExp("/api/tabletop/objects/([^/]+)"))?.[1];
    const tokenId=path.match(new RegExp("/api/tabletop/tokens/([^/]+)"))?.[1];
    const assetId=path.match(new RegExp("/api/tabletop/assets/([^/]+)"))?.[1];
    const spriteId=path.match(new RegExp("/api/tabletop/sprites/([^/]+)"))?.[1];
    if(method==="GET"){
      if(path===campaignUrl())return Promise.resolve({maps:state.maps,assets:state.assets,sprites:state.sprites,campaignTitle:state.campaignTitle,canEdit:state.canEdit});
      if(path.endsWith("/layers"))return Promise.resolve({layers:state.map?.layers||[]});
      if(path.endsWith("/characters"))return Promise.resolve({tokens:state.tokens.filter(token=>!token.map_id||token.map_id===decodeURIComponent(mapId||"")),characters:state.characters,players:state.players,camera:state.camera,cameraPolicies:state.cameraPolicies,sprites:state.sprites,userId:state.userId,map:state.map});
      if(path.endsWith("/interactions")){const mapKey=decodeURIComponent(mapId||"");return Promise.resolve({isOwner:state.canEdit,containers:state.localInteractions.containers.filter(item=>item.map_id===mapKey),groundItems:state.localInteractions.groundItems.filter(item=>item.map_id===mapKey),events:state.localInteractions.events.filter(item=>item.map_id===mapKey),items:state.localInteractions.items,characters:state.localInteractions.characters,inventory:state.localInteractions.inventory});}
      if(mapId&&state.map?.id===decodeURIComponent(mapId))return Promise.resolve({map:state.map});
      return Promise.resolve({});
    }
    if(path.endsWith("/maps")&&method==="POST"){
      const id=crypto.randomUUID();
      const defaults=[["Terreno","ground",0],["Paredes","wall",1],["Portas","door",2],["Janelas","window",3],["Decoração","decoration",4],["Personalizados","custom",5]];
      const layers=defaults.map(([name,category,sort_order])=>({id:crypto.randomUUID(),map_id:id,name,category,sort_order,visible:true,locked:false,opacity:1,revision:1}));
      const map={id,campaign_id:campaignId,name:String(body.name||"Novo mapa"),width:Number(body.width)||2400,height:Number(body.height)||1600,grid_enabled:true,grid_size:Number(body.grid_size)||64,grid_color:"#9aa0a6",background_color:"#ffffff",rotation:0,objects:[],layers};
      state.maps.push(map);state.map=map;return Promise.resolve({map});
    }
    if(mapId&&path==="/api/tabletop/maps/"+mapId&&method==="PATCH"){
      const map=state.maps.find(item=>item.id===decodeURIComponent(mapId));if(map)Object.assign(map,body);if(state.map?.id===map?.id)Object.assign(state.map,map);return Promise.resolve({map:map||state.map});
    }
    if(mapId&&path==="/api/tabletop/maps/"+mapId&&method==="DELETE"){
      state.maps=state.maps.filter(item=>item.id!==decodeURIComponent(mapId));if(state.map?.id===decodeURIComponent(mapId))state.map=null;return Promise.resolve({success:true});
    }
    if(path.endsWith("/objects")&&method==="POST"&&state.map){
      const object=Object.assign({id:crypto.randomUUID(),map_id:state.map.id,revision:1,rotation:0,metadata:{}},body);
      state.map.objects=state.map.objects||[];state.map.objects.push(object);return Promise.resolve({object});
    }
    if(objectId){
      const object=state.map?.objects?.find(item=>item.id===decodeURIComponent(objectId));
      if(method==="PATCH"&&object){const patch={...body};delete patch.expected_revision;Object.assign(object,patch,{revision:(Number(object.revision)||0)+1});return Promise.resolve({object});}
      if(method==="DELETE"){if(state.map)state.map.objects=(state.map.objects||[]).filter(item=>item.id!==decodeURIComponent(objectId));return Promise.resolve({success:true});}
    }
    if(path.endsWith("/objects/batch")&&method==="POST"&&state.map){
      const asset=state.assets.find(item=>item.id===body.asset_id);
      const layer=state.map.layers?.find(item=>item.id===body.layer_id);
      if(!asset||!layer||layer.locked||layer.category!==asset.category||asset.category==="background")return Promise.reject(new Error("Tile ou camada inválida para esta operação local."));
      const placements=Array.isArray(body.placements)?body.placements:[];
      if(!placements.length||placements.length>250)return Promise.reject(new Error("O pincel precisa enviar entre 1 e 250 posições."));
      const objects=placements.map(placement=>Object.assign({id:crypto.randomUUID(),map_id:state.map.id,layer_id:layer.id,asset_id:asset.id,asset_name:asset.name,asset_category:asset.category,asset_shape:asset.shape,revision:1,z_index:0,metadata:{}},placement));
      state.map.objects=state.map.objects||[];state.map.objects.push(...objects);
      return Promise.resolve({objects});
    }
    if(path.endsWith("/objects/batch")&&method==="DELETE"){
      const ids=new Set(body.object_ids||[]);if(state.map)state.map.objects=(state.map.objects||[]).filter(item=>!ids.has(item.id));return Promise.resolve({success:true});
    }
    if(path.endsWith("/objects/movement")&&method==="PATCH"){
      for(const movement of body.moves||body.movements||body.objects||[]){const object=state.map?.objects?.find(item=>item.id===movement.id);if(object){const patch={...movement};delete patch.expected_revision;Object.assign(object,patch);}}
      return Promise.resolve({success:true,objects:state.map?.objects||[]});
    }
    if(path.endsWith("/tokens")&&method==="POST"){
      const token=Object.assign({id:crypto.randomUUID(),map_id:state.map?.id,can_control:true},body);state.tokens.push(token);return Promise.resolve({token});
    }
    if(tokenId){
      const token=state.tokens.find(item=>item.id===decodeURIComponent(tokenId));
      if(method==="PATCH"&&token){const patch={...body};delete patch.expected_x;delete patch.expected_y;Object.assign(token,patch);return Promise.resolve({token});}
      if(method==="DELETE"){state.tokens=state.tokens.filter(item=>item.id!==decodeURIComponent(tokenId));return Promise.resolve({success:true});}
    }
    if(path.endsWith("/camera")&&method==="PATCH"){
      const makeCamera=userId=>({id:crypto.randomUUID(),map_id:state.map?.id,user_id:userId,x:Number(body.x),y:Number(body.y),zoom:Number(body.zoom)||1,target_token_id:body.mode==="follow"?(body.target_token_id||null):null,camera_mode:body.mode||"free"});
      if(body.player_id==="all"){
        const cameras=state.players.filter(player=>player.id!==state.userId).map(player=>makeCamera(player.id));
        state.cameraPolicies=state.cameraPolicies.filter(item=>!cameras.some(camera=>camera.user_id===item.user_id)).concat(cameras);
        return Promise.resolve({cameras,applied_count:cameras.length});
      }
      if(body.player_id){const camera=makeCamera(body.player_id);state.cameraPolicies=state.cameraPolicies.filter(item=>item.user_id!==body.player_id).concat(camera);return Promise.resolve({camera});}
      state.camera=Object.assign({},state.camera||{},body);return Promise.resolve({camera:state.camera});
    }
    if(path.endsWith("/assets")&&method==="POST"){
      const asset={id:crypto.randomUUID(),name:body.name||"Imagem local",original_name:body.original_name||"",mime_type:body.mime_type||"image/png",category:body.category||"custom",shape:body.shape||"square",width:256,height:256,file_url:"data:"+(body.mime_type||"image/png")+";base64,"+(body.base64||""),metadata:{}};
      state.assets.unshift(asset);return Promise.resolve({asset});
    }
    if(assetId){
      const asset=state.assets.find(item=>item.id===decodeURIComponent(assetId));
      if(method==="PATCH"&&asset){Object.assign(asset,body);return Promise.resolve({asset});}
      if(method==="DELETE"){state.assets=state.assets.filter(item=>item.id!==decodeURIComponent(assetId));return Promise.resolve({success:true});}
    }
    if(path.endsWith("/sprites")&&method==="POST"){
      const sprite=Object.assign({id:crypto.randomUUID()},body);state.sprites.push(sprite);return Promise.resolve({sprite});
    }
    if(spriteId){
      const sprite=state.sprites.find(item=>item.id===decodeURIComponent(spriteId));
      if(method==="PATCH"&&sprite){Object.assign(sprite,body);return Promise.resolve({sprite});}
      if(method==="DELETE"){state.sprites=state.sprites.filter(item=>item.id!==decodeURIComponent(spriteId));return Promise.resolve({success:true});}
    }
    const containerId=path.match(new RegExp("/api/tabletop/containers/([^/]+)"))?.[1];
    const groundId=path.match(new RegExp("/api/tabletop/ground-items/([^/]+)"))?.[1];
    const eventId=path.match(new RegExp("/api/tabletop/events/([^/]+)"))?.[1];
    if(path.endsWith("/tabletop/audio")&&method==="POST"){
      const track={id:crypto.randomUUID(),title:String(body.title||"Trilha local"),mime_type:body.mime_type||"audio/mpeg",duration_seconds:Number(body.duration_seconds)||0,file_size:Math.floor(String(body.base64||"").length*0.75),base64:String(body.base64||"")};
      state.localAudio.unshift(track);return Promise.resolve({track});
    }
    const audioId=path.match(new RegExp("/api/tabletop/audio/([^/]+)"))?.[1];
    if(audioId&&method==="DELETE"){state.localAudio=state.localAudio.filter(item=>item.id!==decodeURIComponent(audioId));return Promise.resolve({success:true});}
    if(path.endsWith("/tabletop/items")&&method==="POST"){
      const item=Object.assign({id:crypto.randomUUID()},body);state.localInteractions.items.push(item);return Promise.resolve({item});
    }
    if(path.endsWith("/ground-items")&&method==="POST"){
      const item=state.localInteractions.items.find(entry=>entry.id===body.item_id)||{};
      const ground=Object.assign({id:crypto.randomUUID(),map_id:state.map?.id,name:item.name||"Item local",item_type:item.item_type||"misc"},body);
      state.localInteractions.groundItems.push(ground);return Promise.resolve({ground_item:ground});
    }
    if(path.endsWith("/containers")&&method==="POST"){
      const container=Object.assign({id:crypto.randomUUID(),map_id:state.map?.id,items:[]},body);
      state.localInteractions.containers.push(container);return Promise.resolve({container});
    }
    if(containerId&&method==="PATCH"){
      const container=state.localInteractions.containers.find(item=>item.id===decodeURIComponent(containerId));
      if(container)Object.assign(container,body);return Promise.resolve({container:container||null});
    }
    if(containerId&&path.endsWith("/items")&&method==="PUT"){
      const container=state.localInteractions.containers.find(item=>item.id===decodeURIComponent(containerId));
      if(container)container.items=body.items||[];return Promise.resolve({success:true,container:container||null});
    }
    if(path.endsWith("/events")&&method==="POST"){
      const event=Object.assign({id:crypto.randomUUID(),map_id:state.map?.id},body);
      state.localInteractions.events=state.localInteractions.events.filter(item=>item.object_id!==event.object_id);
      state.localInteractions.events.push(event);return Promise.resolve({event});
    }
    if(eventId&&path.endsWith("/activate")&&method==="POST"){
      const event=state.localInteractions.events.find(item=>item.id===decodeURIComponent(eventId));
      if(!event)return Promise.resolve({event:null});
      if(event.event_type==="door"&&event.config?.locked)return Promise.reject(new Error("Esta porta está trancada."));
      if(event.event_type==="door"&&!event.config?.open){event.config=Object.assign({},event.config,{open:true});return Promise.resolve({event});}
      if(event.event_type==="door"||event.event_type==="teleport"){
        const token=state.tokens.find(item=>item.id===body.token_id);
        const destination=event.config?.destination_map_id;
        if(token&&destination){token.map_id=destination;token.x=Number(event.config.x)||0;token.y=Number(event.config.y)||0;return Promise.resolve({map_id:destination,x:token.x,y:token.y,event});}
      }
      if(event.event_type==="trigger"){
        for(const action of event.config?.actions||[]){
          if(action.type==="give_item"){
            const item=state.localInteractions.items.find(entry=>entry.id===action.item_id);
            const characterId=body.character_id;
            if(item&&characterId){const existing=state.localInteractions.inventory.find(entry=>entry.character_id===characterId&&entry.item_id===item.id);if(existing)existing.quantity+=Number(action.quantity)||1;else state.localInteractions.inventory.push({id:crypto.randomUUID(),character_id:characterId,item_id:item.id,name:item.name,item_type:item.item_type,quantity:Number(action.quantity)||1});}
          }
        }
      }
      return Promise.resolve({event});
    }
    if((containerId&&path.endsWith("/take")||groundId&&path.endsWith("/take"))&&method==="POST"){
      const characterId=body.character_id,quantity=Math.max(1,Number(body.quantity)||1);
      let itemId=null,item=null;
      if(containerId){
        const container=state.localInteractions.containers.find(entry=>entry.id===decodeURIComponent(containerId));
        const held=container?.items?.find(entry=>entry.item_id===body.item_id);
        if(held){itemId=held.item_id;held.quantity-=quantity;if(held.quantity<=0)container.items=container.items.filter(entry=>entry!==held);}
      }else{
        const ground=state.localInteractions.groundItems.find(entry=>entry.id===decodeURIComponent(groundId));
        if(ground){itemId=ground.item_id;ground.quantity-=quantity;if(ground.quantity<=0)state.localInteractions.groundItems=state.localInteractions.groundItems.filter(entry=>entry!==ground);}
      }
      item=state.localInteractions.items.find(entry=>entry.id===itemId);
      if(item&&characterId){const existing=state.localInteractions.inventory.find(entry=>entry.character_id===characterId&&entry.item_id===itemId);if(existing)existing.quantity+=quantity;else state.localInteractions.inventory.push({id:crypto.randomUUID(),character_id:characterId,item_id:itemId,name:item.name,item_type:item.item_type,quantity});}
      return Promise.resolve({success:Boolean(item)});
    }
    const layerId=path.match(new RegExp("/api/tabletop/layers/([^/]+)"))?.[1];
    if(layerId&&method==="PATCH"){
      const layer=state.map?.layers?.find(item=>item.id===decodeURIComponent(layerId));
      if(layer){const patch={...body};delete patch.expected_revision;Object.assign(layer,patch,{revision:(Number(layer.revision)||0)+1});}
      return Promise.resolve({layer:layer||null});
    }
    if(path.endsWith("/layers/order")&&method==="PATCH"){
      const layers=state.map?.layers||[];
      for(const [index,item] of (body.layers||[]).entries()){const layer=layers.find(entry=>entry.id===item.id);if(layer)Object.assign(layer,{sort_order:index,revision:(Number(layer.revision)||0)+1});}
      return Promise.resolve({layers});
    }
    if(path.includes("/layers"))return Promise.resolve({layers:state.map?.layers||[],layer:body});
    return Promise.resolve({success:true});
  }
  let serverSnapshotSaveTimer=null;
  function scheduleServerSnapshotSave(){
    if(serverSnapshotSaveTimer)clearTimeout(serverSnapshotSaveTimer);
    serverSnapshotSaveTimer=setTimeout(()=>{serverSnapshotSaveTimer=null;void saveLocalSnapshot({silent:true});},650);
  }
  async function saveLocalSnapshot(options={}){
    const snapshot={savedAt:new Date().toISOString(),maps:state.maps.map(item=>item.id===state.map?.id?state.map:item),assets:state.assets,sprites:state.sprites,tokens:state.tokens,characters:state.characters,players:state.players,userId:state.userId,camera:state.camera,cameraPolicies:state.cameraPolicies,map:state.map,localInteractions:state.localInteractions,localAudio:state.localAudio,dirty:state.localDirty};
    const localStore=window.ANITOPE_TABLETOP_LOCAL_STORE;
    try{
      if(!localStore?.saveSnapshot)throw new Error("Armazenamento local indisponível.");
      await localStore.saveSnapshot(campaignId,snapshot);
    }catch(error){
      try{localStorage.setItem(localSaveKey,JSON.stringify(snapshot));}
      catch{if(!options.silent)toast("Não foi possível salvar localmente: "+error.message);return false;}
    }
    if(!state.transmitting&&!options.forceServer){
      state.localDirty=false;snapshot.dirty=false;
      try{if(localStore?.saveSnapshot)await localStore.saveSnapshot(campaignId,snapshot);else localStorage.setItem(localSaveKey,JSON.stringify(snapshot));}catch{}
      if(!options.silent){toast("SAVE LOCAL SALVO NESTE NAVEGADOR.");setStatus("ALTERAÇÕES SALVAS LOCALMENTE. USE TRANSMITIR PARA PUBLICAR.");}
      return true;
    }
    try{
      const response=await fetch(campaignUrl("/snapshot"),{method:"PUT",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({snapshot})});
      const payload=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(payload.error||"O servidor recusou o save local.");
      state.localDirty=false;
      snapshot.dirty=false;
      try{if(localStore?.saveSnapshot)await localStore.saveSnapshot(campaignId,snapshot);else localStorage.setItem(localSaveKey,JSON.stringify(snapshot));}catch{}
      if(!options.silent){toast("SAVE ENVIADO AO SERVIDOR.");setStatus("SALVAMENTO LOCAL ENVIADO AO SERVIDOR.");}
      return true;
    }catch(error){
      if(!options.silent){toast("Save mantido neste navegador; envio ao servidor falhou: "+error.message);setStatus("SAVE LOCAL PENDENTE DE ENVIO AO SERVIDOR.");}
      return false;
    }
  }
  async function restoreLocalSnapshot(serverSnapshot=null){
    let saved=serverSnapshot&&Array.isArray(serverSnapshot.maps)?serverSnapshot:null;
    let source=saved?"server":null;
    let local=null;
    try{
      const localStore=window.ANITOPE_TABLETOP_LOCAL_STORE;
      if(localStore?.getSnapshot){const record=await localStore.getSnapshot(campaignId);local=record?.payload||null;}
    }catch{}
    if(!local){try{const raw=localStorage.getItem(localSaveKey);if(raw)local=JSON.parse(raw);}catch{}}
    if(local&&Array.isArray(local.maps)&&(!saved||Date.parse(local.savedAt||0)>=Date.parse(saved.savedAt||0))){saved=local;source="local";}
    if(!saved||!Array.isArray(saved.maps))return false;
    restoredLocalSnapshot=saved;state.localSnapshotRestored=true;state.serverSnapshot=source==="server";state.localDirty=Boolean(saved.dirty);return true;
  }
  function applyLocalSnapshot(){
    const saved=restoredLocalSnapshot;if(!saved)return;
    if(state.serverSnapshot){
      for(const key of ["localInteractions","localAudio"])if(Object.prototype.hasOwnProperty.call(saved,key))state[key]=saved[key];
      state.map=state.maps.find(item=>item.id===saved.map?.id)||state.maps[0]||null;
      return;
    }
    for(const key of ["maps","assets","sprites","tokens","characters","players","userId","camera","cameraPolicies","localInteractions","localAudio"])if(Object.prototype.hasOwnProperty.call(saved,key))state[key]=saved[key];
    state.map=saved.map||state.maps[0]||null;
    if(state.map)state.maps=state.maps.map(item=>item.id===state.map.id?state.map:item);
  }
  async function persistLocalSnapshotOnly(){
    const snapshot={savedAt:new Date().toISOString(),maps:state.maps.map(item=>item.id===state.map?.id?state.map:item),assets:state.assets,sprites:state.sprites,tokens:state.tokens,characters:state.characters,players:state.players,userId:state.userId,camera:state.camera,cameraPolicies:state.cameraPolicies,map:state.map,localInteractions:state.localInteractions,localAudio:state.localAudio,dirty:true};
    try{
      const store=window.ANITOPE_TABLETOP_LOCAL_STORE;
      if(store?.saveSnapshot)await store.saveSnapshot(campaignId,snapshot);
      else localStorage.setItem(localSaveKey,JSON.stringify(snapshot));
      restoredLocalSnapshot=snapshot;state.localSnapshotRestored=true;state.serverSnapshot=false;state.localDirty=true;
      return true;
    }catch(error){toast("Não foi possível atualizar o save local: "+error.message);return false;}
  }
  function renderTransmissionView(){
    const waiting=embeddedMode&&!state.transmitting&&!state.canEdit;
    const workspace=$("tabletopWorkspace"),screen=$("tabletopCrtScreen");
    if(workspace)workspace.hidden=waiting;
    if(screen)screen.hidden=!waiting;
    document.documentElement.classList.toggle("tabletop-waiting-transmission",waiting);
    const button=$("transmitButton");
    if(button){button.hidden=!state.canEdit;button.disabled=Boolean(state.mapMutationPending);button.textContent=state.transmitting?"TRANSMITINDO":"TRANSMITIR";button.setAttribute("aria-pressed",String(state.transmitting));}
    const save=$("saveLocalButton");if(save)save.hidden=!state.canEdit||state.transmitting;
  }
  function animateCrtLogo(){
    const screen=$("tabletopCrtScreen"),logo=$("crtDvdLogo");if(!screen||!logo)return;
    let x=42,y=36,vx=2.1,vy=1.55,hue=0,last=0;
    const tick=now=>{
      if(!document.body.contains(logo))return;
      if(now-last<16){requestAnimationFrame(tick);return;}last=now;
      const bounds=screen.getBoundingClientRect(),w=logo.offsetWidth||150,h=logo.offsetHeight||60;
      x+=vx;y+=vy;
      if(x<=0||x+w>=bounds.width){vx*=-1;x=Math.max(0,Math.min(bounds.width-w,x));hue=(hue+57)%360;}
      if(y<=0||y+h>=bounds.height){vy*=-1;y=Math.max(0,Math.min(bounds.height-h,y));hue=(hue+57)%360;}
      logo.style.transform="translate("+x+"px,"+y+"px)";
      logo.style.filter="hue-rotate("+hue+"deg) saturate(1.7)";
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  async function setTransmission(enabled){
    const next=Boolean(enabled);
    if(next===state.transmitting)return;
    if(state.mapMutationPending){toast("Aguarde a operação do mapa terminar antes de alterar a transmissão.");return;}
    const button=$("transmitButton");if(button)button.disabled=true;
    try{
      if(next&&state.localDirty){
        const saved=await saveLocalSnapshot({silent:true,forceServer:true});
        if(!saved)throw new Error("Salve o estado local no servidor antes de iniciar a transmissão.");
      }
      const response=await fetch(campaignUrl("/transmission"),{method:"PATCH",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({enabled:next})});
      const payload=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(payload.error||"Não foi possível alterar a transmissão.");
      state.transmitting=payload.enabled===true;
      renderTransmissionView();
      if(state.transmitting){if(socket&&!socket.connected)socket.connect();}
      else{
        if(socket?.connected)socket.disconnect();
        state.realtimeConnected=false;state.realtimeRecovering=false;
        if(presenceHeartbeatTimer)clearInterval(presenceHeartbeatTimer);
        if(connectionPingTimer)clearInterval(connectionPingTimer);
        presenceHeartbeatTimer=null;connectionPingTimer=null;lastPingMs=null;renderTabletopNetwork();
      }
    }catch(error){toast(error.message);setStatus(error.message);}
    finally{if(button)button.disabled=false;renderTransmissionView();}
  }
  window.addEventListener("message",event=>{
    if(event.source!==window.parent||!event.data||event.data.type!=="anitope:room-state")return;
    state.roomActive=Boolean(event.data.active);
    if(typeof event.data.transmitting==="boolean")state.transmitting=event.data.transmitting;
    renderTransmissionView();
    if(state.transmitting&&!socket?.connected)socket?.connect();
    if(!state.transmitting&&socket?.connected)socket.disconnect();
  });
  function campaignUrl(suffix) { return "/api/campaigns/"+encodeURIComponent(campaignId)+"/tabletop"+(suffix||""); }
  function currentMapUrl(suffix) { return "/api/tabletop/maps/"+encodeURIComponent(state.map.id)+(suffix||""); }
  function setGameMode(enabled) {
    gameMode=Boolean(enabled);
    if(!gameMode)state.characterTheaterOpen=false;
    document.documentElement.classList.toggle("tabletop-game-mode",gameMode);
    const button=$("gameModeButton");
    if(button){button.hidden=!state.canEdit;button.textContent=gameMode?"VOLTAR AO EDITOR":"MODO JOGO";button.setAttribute("aria-pressed",String(gameMode));}
    if(gameMode){state.selectedAsset=null;state.brushEnabled=false;state.eraserEnabled=false;state.pendingLightPlacement=false;state.selectedObject=null;state.selectedObjectIds.clear();renderLibrary();renderInspector();}
    $("characterTheaterPanel").hidden=!(gameMode&&state.characterTheaterOpen&&state.canEdit);
    draw();
    requestAnimationFrame(resizeCanvas);
  }
  function setEditingEnabled(enabled) {
    state.readOnly=!enabled;
    for(const id of editableControls) if($(id)) $(id).disabled=!enabled;
    $("newMapButton").disabled=!enabled;
    $("importTileButton").disabled=!enabled;
    if(!enabled) setStatus("MODO DE VISUALIZAÇÃO  -  somente o Mestre proprietário pode editar.");
  }
  async function load() {
    if(!campaignId) {
      $("campaignTitle").textContent="CAMPANHA NÃO INFORMADA";
      setStatus("Abra o Tabletop a partir de uma campanha.");
      $("canvasEmpty").querySelector("span").textContent="Acesse uma campanha para carregar seus mapas.";
      $("emptyCreateMap").hidden=true;
      return;
    }
    try {
      const payload=await api(campaignUrl());
      state.transmitting=payload.transmissionEnabled===true;
      state.maps=payload.maps||[];
      state.assets=payload.assets||[];
      state.sprites=payload.sprites||[];
      state.canEdit=Boolean(payload.canEdit);
      await restoreLocalSnapshot(payload.savedSnapshot||null);
      state.campaignTitle=payload.campaignTitle||("CAMPANHA "+campaignId);
      $("campaignTitle").textContent=state.campaignTitle;
      setEditingEnabled(state.canEdit);
      setGameMode(gameMode);
      renderMapSelect();
      renderLibrary();
      const savedMapId=restoredLocalSnapshot?.map?.id;const initialMapId=savedMapId&&state.maps.some(map=>map.id===savedMapId)?savedMapId:state.maps[0]?.id;
      if(initialMapId)selectMap(initialMapId);
      if(restoredLocalSnapshot){applyLocalSnapshot();renderMapSelect();renderLibrary();renderCharacterTools();draw();}
      else if(state.map)await loadMapCharacters(state.map.id);
      state.localModeReady=true;
      if(state.transmitting&&socket&&!socket.connected)socket.connect();
      if(!state.transmitting&&socket?.connected)socket.disconnect();
      renderTransmissionView();
      if(!state.maps.length) {
        state.map=null;
        $("canvasEmpty").hidden=false;
        $("emptyCreateMap").hidden=!state.canEdit;
        updateControls();
        draw();
        setStatus(state.canEdit?"Nenhum mapa cadastrado. Crie o primeiro mapa.":"Esta campanha ainda não possui mapas.");
      }
    } catch(error) {
      setStatus(error.message);
      $("campaignTitle").textContent="FALHA AO CARREGAR CAMPANHA";
      if(/login|sessão/i.test(error.message)) location.replace("/login.html");
    }
  }
  function renderMapSelect() {
    const select=$("mapSelect"); select.replaceChildren();
    if(!state.maps.length) {
      const option=document.createElement("option"); option.value=""; option.textContent="Nenhum mapa"; select.append(option);
      renderMapList();
      return;
    }
    state.maps.forEach(map=>{
      const option=document.createElement("option"); option.value=map.id; option.textContent=map.name; select.append(option);
    });
    if(state.map) select.value=state.map.id;
    renderMapList();
  }
  function renderMapList() {
    const list=$("mapList");
    if(!list)return;
    list.replaceChildren();
    $("mapCount").textContent=String(state.maps.length);
    if(!state.maps.length) {
      const empty=document.createElement("p");
      empty.className="empty-state";
      empty.textContent=state.canEdit?"Nenhum mapa cadastrado. Use + NOVO para criar.":"Esta campanha ainda não possui mapas.";
      list.append(empty);
      return;
    }
    for(const map of state.maps) {
      const item=document.createElement("button");
      item.type="button";
      item.className="map-list-item"+(state.map?.id===map.id?" selected":"");
      item.setAttribute("aria-current",state.map?.id===map.id?"page":"false");
      const name=document.createElement("strong");
      name.textContent=map.name;
      const dimensions=document.createElement("small");
      dimensions.textContent=Number(map.width)+" × "+Number(map.height);
      item.append(name,dimensions);
      item.addEventListener("click",()=>selectMap(map.id));
      list.append(item);
    }
  }
  function renderLibrary() {
    const list=$("tileLibrary"); list.replaceChildren();
    const selected=state.selectedAsset,settings=$("libraryTileSettings");
    settings.hidden=!selected;
    $("libraryTileName").textContent=selected?selected.name.toUpperCase():"TILE SELECIONADO";
    const libraryEditable=Boolean(selected)&&state.canEdit&&!state.readOnly;
    const fixedDoor=selected?.category==="door";
    $("libraryTileWidth").disabled=!libraryEditable||fixedDoor;$("libraryTileHeight").disabled=!libraryEditable||fixedDoor;
    $("saveLibraryTileSize").disabled=!libraryEditable||fixedDoor;$("deleteLibraryTile").disabled=!libraryEditable;
    if(selected){
      const step=Math.max(1,Math.min(Number(state.map?.grid_size)||64,Number(state.map?.width)||64,Number(state.map?.height)||64));
      if(document.activeElement!==$("libraryTileWidth"))$("libraryTileWidth").value=selected.category==="door"?Math.max(8,step/2):(selected.metadata?.tile_width||selected.width);
      if(document.activeElement!==$("libraryTileHeight"))$("libraryTileHeight").value=selected.category==="door"?step:(selected.metadata?.tile_height||selected.height);
    }
    const filter=$("categoryFilter").value;
    const assets=state.assets.filter(asset=>asset.category!=="character"&&(filter==="all"||asset.category===filter));
    $("assetCount").textContent=String(state.assets.filter(asset=>asset.category!=="character").length);
    const options=[["customTileA","Imagem A"],["customTileB","Imagem B"]];
    for(const [id,label] of options) {
      const select=$(id),old=select.value; select.replaceChildren();
      const first=document.createElement("option"); first.value=""; first.textContent=label; select.append(first);
      state.assets.filter(asset=>asset.category!=="character").forEach(asset=>{const option=document.createElement("option");option.value=asset.id;option.textContent=asset.name;select.append(option)});
      if(state.assets.some(asset=>asset.id===old))select.value=old;
    }
    if(!assets.length) {
      const empty=document.createElement("p"); empty.className="empty-state"; empty.textContent=state.assets.length?"Nenhum tile nesta categoria.":"Importe uma imagem para iniciar sua biblioteca.";
      list.append(empty); return;
    }
    for(const asset of state.assets) ensureImage(asset).then(draw).catch(()=>{});
    for(const token of state.tokens) ensureImage({id:token.asset_id,file_url:token.file_url,name:token.sprite_name}).then(draw).catch(()=>{});
    for(const asset of assets) {
      const card=document.createElement("button"); card.type="button"; card.className="tile-card"+(state.selectedAsset?.id===asset.id||(asset.category==="background"&&state.map?.background_asset_id===asset.id)?" selected":"");
      const img=document.createElement("img"); img.alt=""; img.loading="lazy"; img.dataset.loadState="loading";
      const title=document.createElement("strong"); title.textContent=asset.name;
      const meta=document.createElement("small"); meta.textContent=categories[asset.category]+"  -  "+asset.width+"×"+asset.height;
      card.append(img,title,meta);
      card.addEventListener("click",()=>{
        if(asset.category==="background"){
          if(!state.map||state.readOnly)return toast("Abra um mapa e tenha permissão de edição para aplicar um Background.");
          state.selectedAsset=null;state.brushEnabled=false;state.selectedObject=null;
          updateMap({background_asset_id:asset.id});
          renderLibrary();renderInspector();setStatus("Background aplicado ao Void do mapa.");return;
        }
        if(state.selectedAsset?.id!==asset.id){
          const step=Math.max(1,Math.min(Number(state.map?.grid_size)||64,Number(state.map?.width)||64,Number(state.map?.height)||64));
          state.brushWidth=asset.category==="door"?Math.max(8,step/2):Number(asset.metadata?.tile_width)||Number(asset.width)||64;
          state.brushHeight=asset.category==="door"?step:Number(asset.metadata?.tile_height)||Number(asset.height)||64;
        }
        state.selectedAsset=asset;state.selectedObject=null;state.selectedToken=null;renderLibrary();renderInspector();
        setStatus("Tile selecionado: "+asset.name+". Clique para posicionar ou ative o pincel para pintar.");
      });
      list.append(card);
      ensureImage(asset).then(image=>{
        if(!card.isConnected)return;
        img.src=image.src;
        img.dataset.loadState="loaded";
        draw();
      }).catch(()=>{
        if(!card.isConnected)return;
        img.dataset.loadState="error";
        img.alt="Imagem indisponível";
        img.title="Falha ao carregar a imagem";
        card.classList.add("image-error");
        card.setAttribute("aria-label",asset.name+"; falha ao carregar imagem");
        meta.textContent+="  -  ERRO DE IMAGEM";
      });
    }
  }
  function ensureImage(asset) {
    if(!asset||typeof asset.id!=="string"||!asset.id||typeof asset.file_url!=="string"||!asset.file_url){
      return Promise.reject(new Error("Imagem inválida para carregar."));
    }
    const cached=state.images.get(asset.id);
    if(cached) return cached instanceof Promise ? cached : Promise.resolve(cached);

    let resolveLoad,rejectLoad;
    const promise=new Promise((resolve,reject)=>{resolveLoad=resolve;rejectLoad=reject;});
    state.images.set(asset.id,promise);
    const fail=()=>{
      if(state.images.get(asset.id)===promise)state.images.delete(asset.id);
      rejectLoad(new Error("Não foi possível carregar "+(asset.name||"a imagem")));
    };

    try{
      const image=new Image();
      image.onload=()=>{
        if(state.images.get(asset.id)===promise)state.images.set(asset.id,image);
        resolveLoad(image);
      };
      image.onerror=fail;
      image.src=asset.file_url;
    }catch{
      fail();
    }
    return promise;
  }
  function selectMap(id) {
    state.tokenLoadRevision++;
    const mapRoomRevision=++state.mapRoomRevision;
    state.mapRoomJoinedId=null;state.mapRoomJoinedSocketId=null;
    const previousMapId=state.map?.id;
    if(previousMapId&&socket)socket.emit("tabletop:leave",{mapId:previousMapId,revision:mapRoomRevision});
    clearTimeout(state.cameraTimer);
    state.mapPointPicker=null;
    state.map=state.maps.find(map=>map.id===id)||null;state.cameraFixedPoint=null;
    state.pointer=null;state.previewPlacements=null;state.pendingLightPlacement=false;
    state.undoStack=[];state.redoStack=[];
    state.tokens=[];state.characters=[];state.players=[];state.camera=null;state.cameraPolicies=[];state.cameraMode="free";
    state.selectedObject=null;state.selectedObjectIds.clear();state.selectedAsset=null;state.selectedToken=null;state.zoom=1;state.panX=0;state.panY=0;
    $("canvasEmpty").hidden=Boolean(state.map);
    $("emptyCreateMap").hidden=!state.canEdit;
    renderMapSelect();renderLibrary();renderInspector();updateControls();fitMap();draw();
    window.dispatchEvent(new CustomEvent("anitope:tabletop:map",{detail:{mapId:state.map?.id||null}}));
    if(state.map) { setStatus(state.readOnly?"Mapa carregado em modo de visualização.":"Mapa carregado. Selecione um tile para posicioná-lo."); if(!state.localSnapshotRestored||state.serverSnapshot||restoredLocalSnapshot?.map?.id!==state.map.id||!Array.isArray(restoredLocalSnapshot?.tokens))loadMapCharacters(state.map.id); else {renderCharacterTools();draw();} }
    else { state.tokens=[];state.sprites=[];state.characters=[];state.selectedToken=null;renderCharacterTools();draw(); }
  }

  async function joinMapRoom(mapId) {
    if(!socket||!socket.connected)return false;
    const revision=state.mapRoomRevision,socketId=socket.id;
    if(state.mapRoomJoinedId===mapId&&state.mapRoomJoinedSocketId===socketId)return true;
    return new Promise(resolve=>{
      socket.timeout(5000).emit("tabletop:join",{mapId,revision},(error,response)=>{
        if(revision!==state.mapRoomRevision||socket.id!==socketId){resolve(false);return;}
        if(error||!response?.success){
          if(!response?.stale)toast(response?.error||"Não foi possível sincronizar a mesa.");
          resolve(false);
          return;
        }
        state.mapRoomJoinedId=mapId;
        state.mapRoomJoinedSocketId=socketId;
        resolve(true);
      });
    });
  }

  function normalizeCharacterToken(token) {
    const sprite=state.sprites.find(item=>item.id===token.sprite_id);
    const assetId=token.asset_id||sprite?.asset_id||null;
    return Object.assign({},token,{
      asset_id:assetId,
      can_control:state.canEdit||token.assigned_player_id===state.userId,
      file_url:token.file_url||sprite?.file_url||(assetId?"/api/tabletop/assets/"+assetId+"/file":null)
    });
  }
  async function loadMapCharacters(mapId,options={}) {
    const loadRevision=++state.tokenLoadRevision;
    const mutationRevision=state.tokenMutationRevision;
    try {
      const roomJoined=options.roomAlreadyJoined===true||await joinMapRoom(mapId);
      if(options.requireRoom&&!roomJoined)return false;
      if(!state.map||state.map.id!==mapId||loadRevision!==state.tokenLoadRevision)return false;
      const payload=await api("/api/tabletop/maps/"+encodeURIComponent(mapId)+"/characters");
      if(!state.map||state.map.id!==mapId||loadRevision!==state.tokenLoadRevision)return false;
      if(state.tokenMutationRevision!==mutationRevision)return loadMapCharacters(mapId,options);
      state.sprites=(Array.isArray(payload.sprites)?payload.sprites:state.sprites).map(sprite=>Object.assign({},sprite,{file_url:sprite.file_url||("/api/tabletop/assets/"+sprite.asset_id+"/file")}));
      const previousTokenId=state.selectedToken?.id;
      state.tokens=(payload.tokens||[]).map(normalizeCharacterToken);
      state.tokens.forEach(token=>{
        if(token.asset_id&&token.file_url){
          ensureImage({id:token.asset_id,file_url:token.file_url,name:token.sprite_name||token.display_name})
            .then(draw).catch(()=>{});
        }
      });
      state.selectedToken=state.tokens.find(token=>token.id===previousTokenId)||null;
      if(!state.tokens.some(token=>token.id===state.gameSelectedTokenId))state.gameSelectedTokenId=null;
      state.characters=payload.characters||[];
      state.players=payload.players||[];
      state.userId=payload.userId||null;
      state.camera=payload.camera||null;
      state.cameraPolicies=payload.cameraPolicies||[];
      state.cameraMode=state.canEdit?"free":(payload.camera?.camera_mode||(payload.map?.camera_mode==="fixed"?"fixed":"free"));
      renderCharacterTools();
      if(gameMode&&!state.canEdit){
        const assigned=state.tokens.find(token=>token.character_id&&token.assigned_player_id===state.userId);
        if(assigned)state.gameSelectedTokenId=assigned.id;
        if(state.cameraMode==="free"&&assigned)setCameraCenter(assigned.x,assigned.y,state.zoom);
        else applyCamera(payload.map||{},payload.camera||null);
      }else applyCamera(payload.map||{},payload.camera||null);
      draw();
      if(state.realtimeConnected)void recoverPendingMapMovements(mapId);
      return true;
    } catch(error) {toast(error.message);return false;}
  }

  function joinCampaignRoom() {
    if(!socket||!socket.connected||!campaignId)return Promise.resolve(false);
    return new Promise(resolve=>{
      socket.timeout(5000).emit("tabletop:campaign:join",{campaignId},(error,response)=>{
        if(error||!response?.success){
          toast(response?.error||"Não foi possível sincronizar a campanha.");
          resolve(false);
          return;
        }
        resolve(true);
      });
    });
  }

  function readPendingMovementOperations(){
    try{
      const parsed=JSON.parse(window.localStorage.getItem(pendingMovementStorageKey)||"[]");
      return Array.isArray(parsed)?parsed.filter(item=>item&&typeof item.operation_id==="string"&&typeof item.map_id==="string"&&Array.isArray(item.moves)):[];
    }catch{return [];}
  }
  function writePendingMovementOperations(operations){
    if(operations.length>50)throw new Error("Há operações pendentes demais. Reconecte à mesa antes de continuar editando.");
    window.localStorage.setItem(pendingMovementStorageKey,JSON.stringify(operations));
  }
  function storePendingMovementOperation(operation){
    const operations=readPendingMovementOperations();
    if(operations.some(item=>item.operation_id===operation.operation_id))return;
    if(operations.length>=50)throw new Error("A fila local de movimentações está cheia. Reconecte à mesa antes de continuar editando.");
    operations.push(operation);
    writePendingMovementOperations(operations);
  }
  function removePendingMovementOperation(operationId){
    writePendingMovementOperations(readPendingMovementOperations().filter(item=>item.operation_id!==operationId));
  }
  function schedulePendingMovementRetry(mapId){
    if(pendingMovementRetryTimer||!socket?.connected)return;
    pendingMovementRetryTimer=setTimeout(()=>{
      pendingMovementRetryTimer=null;
      if(socket?.connected&&state.map?.id===mapId){
        if(state.realtimeConnected)void recoverPendingMapMovements(mapId);
        else void recoverRealtimeSession();
      }
    },5000);
  }
  async function recoverPendingMapMovements(mapId){
    if(!mapId||!state.userId)return {success:true,changed:false};
    if(pendingMovementRecoveryRun)return pendingMovementRecoveryRun;
    const run=(async()=>{
      let changed=false,conflicts=0;
      for(const operation of readPendingMovementOperations()){
        if(operation.actor_id!==state.userId||operation.map_id!==mapId)continue;
        try{
          await api("/api/tabletop/maps/"+encodeURIComponent(mapId)+"/objects/movement",{
            method:"PATCH",
            body:JSON.stringify({operation_id:operation.operation_id,moves:operation.moves})
          });
          removePendingMovementOperation(operation.operation_id);
          changed=true;
        }catch(error){
          if(error.status&&error.status<500){
            removePendingMovementOperation(operation.operation_id);
            changed=true;
            conflicts++;
            continue;
          }
          schedulePendingMovementRetry(mapId);
          return {success:false,changed};
        }
      }
      if(changed){
        const refreshed=await refreshCampaignData(false);
        if(!refreshed)return {success:false,changed};
      }
      if(conflicts)toast(conflicts+" movimentação(ões) pendente(s) não pôde(ram) ser aplicada(s) por conflito. O estado atual do servidor foi carregado.");
      return {success:true,changed};
    })();
    pendingMovementRecoveryRun=run;
    try{return await run;}
    finally{if(pendingMovementRecoveryRun===run)pendingMovementRecoveryRun=null;}
  }

  let realtimeRecoveryRun=null;
  let realtimeRecoveryRetryTimer=null;
  let realtimeFallbackTimer=null;
  let realtimeFallbackErrorShown=false;
  function stopRealtimeFallback(){if(realtimeFallbackTimer){clearInterval(realtimeFallbackTimer);realtimeFallbackTimer=null;}realtimeFallbackErrorShown=false;}
  function reportRealtimeFallbackError(error){
    if(realtimeFallbackErrorShown)return;
    realtimeFallbackErrorShown=true;
    setStatus("SINCRONIZAÇÃO EM TEMPO REAL INDISPONÍVEL. MODO DE ATUALIZAÇÃO AUTOMÁTICA ATIVO.");
    toast(error?.message||"Falha ao atualizar a mesa offline.");
  }
  async function refreshRealtimeFallback(){
    if(state.realtimeConnected)return;
    const refreshed=await refreshCampaignData(false,true);
    if(!refreshed||state.realtimeConnected)return;
    const mapId=state.map?.id||null;
    if(mapId)await loadMapCharacters(mapId,{requireRoom:false});
    if(!state.realtimeConnected)window.dispatchEvent(new Event("anitope:tabletop:sync"));
    realtimeFallbackErrorShown=false;
  }
  function startRealtimeFallback(){
    if(realtimeFallbackTimer)return;
    realtimeFallbackTimer=setInterval(()=>{void refreshRealtimeFallback().catch(reportRealtimeFallbackError);},10000);
    void refreshRealtimeFallback().catch(reportRealtimeFallbackError);
  }
  function scheduleRealtimeRecoveryRetry(){
    if(realtimeRecoveryRetryTimer||!socket?.connected||state.realtimeConnected)return;
    realtimeRecoveryRetryTimer=setTimeout(()=>{
      realtimeRecoveryRetryTimer=null;
      if(socket?.connected&&!state.realtimeConnected)void recoverRealtimeSession();
    },5000);
  }

  async function recoverRealtimeSession() {
    if(!socket||!socket.connected)return false;
    const socketId=socket.id;
    if(realtimeRecoveryRun?.socketId===socketId)return realtimeRecoveryRun.promise;
    const recoveryRevision=++state.realtimeRecoveryRevision;
    const run={socketId,promise:null};
    realtimeRecoveryRun=run;
    state.realtimeRecovering=true;
    const isCurrent=()=>socket.connected&&socket.id===socketId&&state.realtimeRecoveryRevision===recoveryRevision;
    run.promise=(async()=>{
      try{
        const campaignJoined=await joinCampaignRoom();
        if(!campaignJoined||!isCurrent())return false;
        let mapSelectionRevision=state.mapRoomRevision;
        const campaignRefreshed=await refreshCampaignData(false);
        if(!isCurrent()||(campaignRefreshed===false&&mapSelectionRevision===state.mapRoomRevision))return false;
        mapSelectionRevision=state.mapRoomRevision;
        while(isCurrent()){
          const mapId=state.map?.id||null;
          if(!mapId)break;
          const synchronized=await loadMapCharacters(mapId,{requireRoom:true});
          if(!isCurrent())return false;
          if(mapSelectionRevision!==state.mapRoomRevision){
            mapSelectionRevision=state.mapRoomRevision;
            continue;
          }
          if(!synchronized)return false;
          const pending=await recoverPendingMapMovements(mapId);
          if(!pending.success){
            if(isCurrent()&&!pendingMovementRetryTimer)pendingMovementRetryTimer=setTimeout(()=>{
              pendingMovementRetryTimer=null;
              if(socket?.connected)void recoverRealtimeSession();
            },5000);
            return false;
          }
          break;
        }
        if(!isCurrent())return false;
        state.realtimeConnected=true;
        renderTabletopNetwork();measureTabletopPing();
        if(realtimeRecoveryRetryTimer){clearTimeout(realtimeRecoveryRetryTimer);realtimeRecoveryRetryTimer=null;}
        stopRealtimeFallback();
        startTabletopPresence();
        setStatus("CONEXÃO RESTABELECIDA. MESA SINCRONIZADA.");
        window.dispatchEvent(new Event("anitope:tabletop:sync"));
        return true;
      }finally{
        if(state.realtimeRecoveryRevision===recoveryRevision)state.realtimeRecovering=false;
        if(realtimeRecoveryRun===run)realtimeRecoveryRun=null;
        if(!state.realtimeConnected&&socket?.connected&&state.realtimeRecoveryRevision===recoveryRevision)scheduleRealtimeRecoveryRetry();
      }
    })().catch(error=>{
      if(isCurrent())toast(error.message||"Não foi possível recuperar a conexão da mesa.");
      return false;
    });
    return run.promise;
  }

  let campaignRefreshPromise=null;
  let campaignRefreshQueued=false;
  let campaignRefreshQueuedCharacters=false;
  let campaignRefreshRetryTimer=null;
  function scheduleCampaignRefreshRetry(refreshCharacters=false,silent=false) {
    if(campaignRefreshRetryTimer)return;
    campaignRefreshRetryTimer=setTimeout(()=>{
      campaignRefreshRetryTimer=null;
      if(socket?.connected)void refreshCampaignData(refreshCharacters,silent);
      else startRealtimeFallback();
    },3000);
  }
  async function refreshCampaignData(refreshCharacters=false,silent=false) {
    if(campaignRefreshPromise){
      campaignRefreshQueued=true;
      campaignRefreshQueuedCharacters=campaignRefreshQueuedCharacters||refreshCharacters;
      return campaignRefreshPromise;
    }
    const mapSelectionRevision=state.mapRoomRevision;
    const currentMapId=state.map?.id||null;
    campaignRefreshPromise=(async()=>{
      const selectedObjectId=state.selectedObject?.id||null;
      const selectedAssetId=state.selectedAsset?.id||null;
      const payload=await api(campaignUrl());
      if(campaignRefreshRetryTimer){clearTimeout(campaignRefreshRetryTimer);campaignRefreshRetryTimer=null;}
      if(mapSelectionRevision!==state.mapRoomRevision)return false;
      state.maps=payload.maps||[];
      state.assets=payload.assets||[];
      state.sprites=payload.sprites||[];
      state.canEdit=Boolean(payload.canEdit);
      state.campaignTitle=payload.campaignTitle||"";
      $("campaignTitle").textContent=state.campaignTitle||("CAMPANHA "+campaignId);
      setEditingEnabled(state.canEdit);
      const nextMap=state.maps.find(map=>map.id===currentMapId)||null;
      if(!nextMap){
        if(state.maps.length){selectMap(state.maps[0].id);return true;}
        if(state.map){selectMap("");return true;}
        state.selectedAsset=null;
        renderMapSelect();renderLibrary();renderInspector();renderCharacterTools();updateControls();draw();
        return true;
      }
      state.map=nextMap;
      state.selectedObject=(nextMap.objects||[]).find(object=>object.id===selectedObjectId)||null;
      state.selectedAsset=state.assets.find(asset=>asset.id===selectedAssetId)||null;
      renderMapSelect();renderLibrary();renderInspector();renderCharacterTools();updateControls();draw();
      if(refreshCharacters)await loadMapCharacters(nextMap.id);
      return true;
    })();
    try{return await campaignRefreshPromise;}
    catch(error){if(silent)throw error;toast(error.message);scheduleCampaignRefreshRetry(refreshCharacters);return false;}
    finally{
      const selectionChanged=mapSelectionRevision!==state.mapRoomRevision;
      const shouldRefresh=campaignRefreshQueued||selectionChanged;
      const refreshQueuedCharacters=campaignRefreshQueuedCharacters||refreshCharacters;
      campaignRefreshPromise=null;
      campaignRefreshQueued=false;
      campaignRefreshQueuedCharacters=false;
      if(shouldRefresh)void refreshCampaignData(refreshQueuedCharacters);
    }
  }
  function renderCharacterTheater() {
    const linkedCharacterIds=new Set(state.sprites.map(sprite=>sprite.character_id).filter(Boolean));
    const characterEntries=state.characters.map(character=>{
      const sprite=state.sprites.find(item=>item.character_id===character.id||item.id===character.data?.tabletopSpriteId)||null;
      const player=state.players.find(item=>item.id===character.assigned_player_id);
      return {key:"character:"+character.id,character,sprite,name:character.name,assigned:player?.display_name||character.assigned_player_name||sprite?.assigned_player_name||"Não atribuído"};
    });
    const manualEntries=state.sprites.filter(sprite=>sprite.is_character&&!linkedCharacterIds.has(sprite.character_id)&&!state.characters.some(character=>character.id===sprite.character_id)).map(sprite=>({
      key:"sprite:"+sprite.id,character:null,sprite,name:sprite.name,assigned:sprite.assigned_player_name||"Não atribuído"
    }));
    const libraryEntries=[...characterEntries,...manualEntries];
    const theaterEntries=[
      ...state.sprites.map(sprite=>{
        const character=state.characters.find(item=>item.id===sprite.character_id)||null;
        const player=character&&state.players.find(item=>item.id===character.assigned_player_id);
        return {key:"sprite:"+sprite.id,character,sprite,name:character?.name||sprite.name,assigned:player?.display_name||sprite.assigned_player_name||"Não atribuído"};
      }),
      ...characterEntries.filter(entry=>!entry.sprite)
    ];
    const renderList=(list,entries,emptyText)=>{
      if(!list)return;
      list.replaceChildren();
      if(!entries.length){const empty=document.createElement("p");empty.className="empty-state";empty.textContent=emptyText;list.append(empty);return;}
      for(const entry of entries){
        const card=document.createElement("button");card.type="button";card.className="theater-character-card";card.draggable=Boolean(state.canEdit&&gameMode&&entry.sprite);
        const img=document.createElement("span");img.className="theater-character-image";
        if(entry.sprite){const image=document.createElement("img");image.src=entry.sprite.file_url;image.alt="";image.loading="lazy";img.append(image);}
        else {img.classList.add("theater-character-placeholder");img.textContent=String(entry.name||"?").trim().slice(0,2).toUpperCase();}
        const details=document.createElement("span");details.className="theater-character-details";
        const name=document.createElement("strong");name.textContent=entry.name;
        const assigned=document.createElement("small");assigned.textContent="Atribuído: "+entry.assigned;
        const onMap=entry.sprite&&state.tokens.some(token=>token.sprite_id===entry.sprite.id);
        const status=document.createElement("small");status.textContent=entry.sprite?(onMap?"No mapa":"Guardado"):"Sem sprite";
        details.append(name,assigned,status);card.append(img,details);
        card.addEventListener("click",()=>{
          if(!entry.sprite){toast("Este empregado ainda não possui sprite. Escolha um no ANITOPEBOARD.");return;}
          state.selectedSprite=entry.sprite;
          if(entry.character)$("characterSheetSelect").value=entry.character.id;
          $("characterName").value=entry.name;
          renderCharacterTools();
        });
        card.addEventListener("dragstart",event=>{
          if(!state.canEdit||!gameMode||!entry.sprite){event.preventDefault();return;}
          event.dataTransfer.setData("text/anitope-character",entry.sprite.id);event.dataTransfer.effectAllowed="copy";
        });
        list.append(card);
      }
    };
    renderList($("tileCharacterLibrary"),libraryEntries,"Nenhuma ficha de empregado sincronizada do ANITOPEBOARD.");
    renderList($("characterTheaterList"),theaterEntries,"Nenhum personagem ou sprite cadastrado na campanha.");
  }
  function renderCharacterTools() {
    const spriteSelect=$("spriteAssetSelect"),oldAsset=spriteSelect.value;
    spriteSelect.replaceChildren();
    const emptyAsset=document.createElement("option");emptyAsset.value="";emptyAsset.textContent="Selecione uma imagem";spriteSelect.append(emptyAsset);
    state.assets.filter(asset=>asset.category==="character").forEach(asset=>{const option=document.createElement("option");option.value=asset.id;option.textContent=asset.name;spriteSelect.append(option);});
    if(state.assets.some(asset=>asset.id===oldAsset))spriteSelect.value=oldAsset;
    $("registerSpriteButton").disabled=!state.canEdit||!spriteSelect.value;
    const sheetSelect=$("characterSheetSelect"),oldSheet=sheetSelect.value;
    sheetSelect.replaceChildren();
    const noSheet=document.createElement("option");noSheet.value="";noSheet.textContent="Sem ficha vinculada";sheetSelect.append(noSheet);
    state.characters.forEach(character=>{const option=document.createElement("option");option.value=character.id;option.textContent=character.name;sheetSelect.append(option);});
    if(state.characters.some(character=>character.id===oldSheet))sheetSelect.value=oldSheet;
    state.selectedSprite=state.sprites.find(sprite=>sprite.id===state.selectedSprite?.id)||state.sprites[0]||null;
    for(const token of state.tokens)ensureImage({id:token.asset_id,file_url:token.file_url,name:token.sprite_name}).then(draw).catch(()=>{});
    const list=$("spriteLibrary");list.replaceChildren();
    if(!state.sprites.length){const empty=document.createElement("p");empty.className="empty-state";empty.textContent="Cadastre uma imagem da biblioteca como sprite.";list.append(empty);}
    for(const sprite of state.sprites){
      const card=document.createElement("button");card.type="button";card.className="sprite-card"+(state.selectedSprite?.id===sprite.id?" selected":"");
      const img=document.createElement("img");img.src=sprite.file_url||("/api/tabletop/assets/"+sprite.asset_id+"/file");img.alt="";img.loading="lazy";
      const label=document.createElement("span");label.textContent=sprite.name;
      card.append(img,label);card.addEventListener("click",()=>{state.selectedSprite=sprite;$("spriteAssetSelect").value="";renderCharacterTools();});
      list.append(card);
    }
    const selected=state.selectedToken,owner=state.canEdit;
    $("saveCharacterLibraryButton").disabled=!owner||(!state.selectedSprite&&!spriteSelect.value);
    $("deleteSpriteButton").disabled=!owner||!state.selectedSprite;
    renderCharacterTheater();
    $("addTokenButton").disabled=state.addingToken||!owner||!state.map||!(state.selectedSprite||spriteSelect.value);
    $("selectedTokenInfo").textContent=selected?(selected.display_name+"  -  "+(selected.sheet_name||"Sem ficha vinculada")):"Nenhum personagem selecionado.";
    for(const id of ["tokenWidth","tokenHeight","tokenRotation","tokenVisibility","tokenVisibleUsers","tokenCollision","tokenBlocksMovement","saveTokenButton","removeTokenButton"])$(id).disabled=!selected||!owner;
    if(selected){
      $("tokenWidth").value=selected.width;$("tokenHeight").value=selected.height;$("tokenRotation").value=selected.rotation;
      $("tokenVisibility").value=selected.visibility_mode||"everyone";
      $("tokenCollision").checked=Boolean(selected.collision_enabled);$("tokenBlocksMovement").checked=Boolean(selected.blocks_movement);
    }else{
      $("tokenWidth").value="";$("tokenHeight").value="";$("tokenRotation").value="";
    }
    const visibleSelect=$("tokenVisibleUsers"),previous=[...visibleSelect.selectedOptions].map(option=>option.value);
    visibleSelect.replaceChildren();
    state.players.forEach(player=>{const option=document.createElement("option");option.value=player.id;option.textContent=player.display_name||player.username;option.selected=selected?(selected.visible_to_user_ids||[]).includes(player.id):previous.includes(player.id);visibleSelect.append(option);});
    visibleSelect.disabled=!selected||!owner||$("tokenVisibility").value!=="selected";
    const playerSelect=$("cameraPlayerSelect"),oldPlayer=playerSelect.value;playerSelect.replaceChildren();
    const noPlayer=document.createElement("option");noPlayer.value="";noPlayer.textContent="Selecione um jogador";playerSelect.append(noPlayer);
    state.players.filter(player=>player.id!==state.userId).forEach(player=>{const option=document.createElement("option");option.value=player.id;option.textContent=player.display_name||player.username;playerSelect.append(option);});
    if(state.players.some(player=>player.id===oldPlayer))playerSelect.value=oldPlayer;
    const selectedPolicy=state.cameraPolicies.find(item=>item.user_id===playerSelect.value)||null;
    const coordinateX=$("cameraCoordinateX"),coordinateY=$("cameraCoordinateY");
    if(coordinateX&&document.activeElement!==coordinateX)coordinateX.value=String(Math.round(Number(selectedPolicy?.x??state.map?.width/2)||0));
    if(coordinateY&&document.activeElement!==coordinateY)coordinateY.value=String(Math.round(Number(selectedPolicy?.y??state.map?.height/2)||0));
    state.cameraFixedPoint=coordinateX&&coordinateY?{x:Number(coordinateX.value),y:Number(coordinateY.value)}:null;
    const zoomRange=$("cameraZoomRange");
    zoomRange.value=String(Math.round(Math.max(.25,Math.min(4,Number(selectedPolicy?.zoom)||1))*100));
    $("cameraZoomValue").textContent=zoomRange.value+"%";
    zoomRange.disabled=!owner||!state.map||!playerSelect.value;
    const follow=$("cameraFollowSelect"),oldFollow=follow.value;follow.replaceChildren();
    const noFollow=document.createElement("option");noFollow.value="";noFollow.textContent="Selecione um personagem";follow.append(noFollow);
    state.tokens.filter(token=>{const visibility=token.visibility_mode||"everyone";return visibility==="everyone"||(visibility==="controller"&&token.assigned_player_id===playerSelect.value)||(visibility==="selected"&&(token.visible_to_user_ids||[]).includes(playerSelect.value));}).forEach(token=>{const option=document.createElement("option");option.value=token.id;option.textContent=token.display_name;follow.append(option);});
    follow.value=selectedPolicy?.target_token_id||"";
    $("cameraModeSelect").value=selectedPolicy?.camera_mode||"free";
    $("cameraPlayerSelect").disabled=!owner||!state.map;
    $("cameraModeSelect").disabled=!owner||!state.map||!playerSelect.value;
    $("cameraFollowSelect").disabled=!owner||!state.map||!playerSelect.value||$("cameraModeSelect").value!=="follow";
    $("saveCameraButton").disabled=!owner||!state.map||!playerSelect.value||($("cameraModeSelect").value==="follow"&&!follow.value);
    coordinateX.disabled=!owner||!state.map||!playerSelect.value;
    coordinateY.disabled=!owner||!state.map||!playerSelect.value;
    $("applyCameraAllButton").disabled=!owner||!state.map||!state.players.some(player=>player.id!==state.userId);
  }
  function applyCamera(mapSettings,camera) {
    const mode=state.canEdit?"free":(camera?.camera_mode||(mapSettings.camera_mode==="fixed"?"fixed":"free"));
    const followed=mode==="follow"?state.tokens.find(token=>token.id===camera?.target_token_id):null;
    const x=mode==="fixed"?Number(camera?.x??mapSettings.fixed_camera_x??state.map.width/2):Number(followed?.x??camera?.x??state.map.width/2);
    const y=mode==="fixed"?Number(camera?.y??mapSettings.fixed_camera_y??state.map.height/2):Number(followed?.y??camera?.y??state.map.height/2);
    const zoom=Number(camera?.zoom??(mode==="fixed"?mapSettings.fixed_camera_zoom:state.zoom));
    setCameraCenter(x,y,zoom);
  }
  function setCameraCenter(x,y,zoom,redraw=true) {
    if(!state.map)return;
    const angle=(Number(state.map.rotation)||0)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
    const dx=x-state.map.width/2,dy=y-state.map.height/2;
    state.zoom=Math.max(.08,Math.min(4,Number(zoom)||1));
    state.panX=-state.zoom*(c*dx-s*dy);state.panY=-state.zoom*(s*dx+c*dy);
    if(redraw){updateControls();draw();}
  }
  function startInertialFollowCamera(token) {
    if(!token||state.canEdit||state.cameraMode!=="follow"||state.camera?.target_token_id!==token.id)return;
    if(state.cameraFollowFrame&&state.cameraFollowTokenId===token.id)return;
    if(state.cameraFollowFrame)cancelAnimationFrame(state.cameraFollowFrame);
    const rect=viewport.getBoundingClientRect();
    const center=screenToWorld(rect.left+rect.width/2,rect.top+rect.height/2);
    const motion={x:center.x,y:center.y,vx:0,vy:0,lastTime:0};
    state.cameraFollowMotion=motion;
    state.cameraFollowTokenId=token.id;
    const stiffness=14;
    const damping=5.5;
    const frame=now=>{
      if(!state.map||state.canEdit||state.cameraMode!=="follow"||state.camera?.target_token_id!==token.id){
        state.cameraFollowFrame=null;state.cameraFollowTokenId=null;state.cameraFollowMotion=null;return;
      }
      const current=state.tokens.find(item=>item.id===token.id);
      if(!current){state.cameraFollowFrame=null;state.cameraFollowTokenId=null;state.cameraFollowMotion=null;return;}
      const dt=motion.lastTime?Math.min(.04,Math.max(.001,(now-motion.lastTime)/1000)):1/60;
      motion.lastTime=now;
      const errorX=Number(current.x)-motion.x,errorY=Number(current.y)-motion.y;
      motion.vx+=(stiffness*errorX-damping*motion.vx)*dt;
      motion.vy+=(stiffness*errorY-damping*motion.vy)*dt;
      motion.x+=motion.vx*dt;motion.y+=motion.vy*dt;
      setCameraCenter(motion.x,motion.y,state.zoom,false);
      draw();
      const settled=Math.hypot(errorX,errorY)<.35&&Math.hypot(motion.vx,motion.vy)<.8&&!state.animatingTokenIds.has(token.id);
      if(settled){
        motion.x=Number(current.x);motion.y=Number(current.y);motion.vx=0;motion.vy=0;
        setCameraCenter(motion.x,motion.y,state.zoom,false);draw();
        state.cameraFollowFrame=null;state.cameraFollowTokenId=null;state.cameraFollowMotion=null;return;
      }
      state.cameraFollowFrame=requestAnimationFrame(frame);
    };
    state.cameraFollowFrame=requestAnimationFrame(frame);
  }
  function scheduleCameraSave() {
    if(!state.map||(!state.canEdit&&state.cameraMode!=="free"))return;
    const mapId=state.map.id;
    clearTimeout(state.cameraTimer);
    state.cameraTimer=setTimeout(async()=>{
      if(!state.map||state.map.id!==mapId)return;
      const rect=viewport.getBoundingClientRect(),center=screenToWorld(rect.left+rect.width/2,rect.top+rect.height/2);
      const zoom=state.zoom,targetTokenId=$("cameraFollowSelect").value||null;
      try{
        const payload=await api("/api/tabletop/maps/"+encodeURIComponent(mapId)+"/camera",{method:"PATCH",body:JSON.stringify({x:center.x,y:center.y,zoom,target_token_id:targetTokenId})});
        if(state.map?.id===mapId)state.camera=payload.camera;
      }catch(error){if(state.map?.id===mapId)setStatus(error.message);}
    },450);
  }
  async function uploadCharacterFile(file) {
    if(!file||!state.canEdit||state.readOnly)return;
    if(file.size>10*1024*1024)return toast("O arquivo excede o limite de 10 MB.");
    if(!["image/png","image/jpeg","image/webp"].includes(file.type))return toast("Use uma imagem PNG, JPEG ou WebP.");
    let bitmap;
    try{bitmap=await createImageBitmap(file);}catch{return toast("Não foi possível abrir esta imagem.");}
    const width=bitmap.width,height=bitmap.height;bitmap.close();
    if(width<16||height<16||width>4096||height>4096)return toast("As dimensões devem ficar entre 16×16 e 4096×4096 pixels.");
    const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]);reader.onerror=()=>reject(new Error("Falha ao ler a imagem."));reader.readAsDataURL(file);});
    try{
      setStatus("Importando personagem para a biblioteca própria…");
      const payload=await api(campaignUrl("/assets"),{method:"POST",body:JSON.stringify({name:file.name.replace(/\.[^.]+$/,""),original_name:file.name,mime_type:file.type,category:"character",shape:"square",base64})});
      state.assets.unshift(payload.asset);
      const created=await api(campaignUrl("/sprites"),{method:"POST",body:JSON.stringify({asset_id:payload.asset.id,name:payload.asset.name,width,height})});
      const sprite=Object.assign({},created.sprite,{asset_id:payload.asset.id,file_url:payload.asset.file_url});
      state.sprites.unshift(sprite);state.selectedSprite=sprite;
      renderCharacterTools();ensureImage(payload.asset).then(draw).catch(()=>{});
      setStatus("Personagem importado e cadastrado como sprite.");toast("Personagem importado.");
    }catch(error){setStatus(error.message);toast(error.message);}
  }
  async function registerSprite() {
    const asset=state.assets.find(item=>item.id===$("spriteAssetSelect").value);
    if(!asset)return toast("Selecione uma imagem da biblioteca.");
    try{
      const payload=await api(campaignUrl("/sprites"),{method:"POST",body:JSON.stringify({asset_id:asset.id,name:asset.name,width:asset.width,height:asset.height})});
      state.sprites.unshift(Object.assign({},payload.sprite,{asset_id:asset.id,file_url:asset.file_url}));
      state.selectedSprite=state.sprites[0];renderCharacterTools();toast("Sprite cadastrado.");
    }catch(error){toast(error.message);}
  }
  function findTokenPlacement(centerX,centerY,width,height) {
    const mapWidth=Number(state.map?.width)||0,mapHeight=Number(state.map?.height)||0;
    const tokenWidth=Math.max(16,Number(width)||64),tokenHeight=Math.max(16,Number(height)||64);
    const step=Math.max(32,Math.min(tokenWidth,tokenHeight)*0.8);
    const overlapsExisting=(x,y)=>state.tokens.some(token=>
      Math.abs(x-Number(token.x))<(tokenWidth+Number(token.width||64))/2+8&&
      Math.abs(y-Number(token.y))<(tokenHeight+Number(token.height||64))/2+8
    );
    for(let ring=0;ring<=16;ring++){
      const candidates=[];
      if(ring===0)candidates.push([0,0]);
      else{
        for(let dx=-ring;dx<=ring;dx++){candidates.push([dx,-ring],[dx,ring]);}
        for(let dy=-ring+1;dy<ring;dy++){candidates.push([-ring,dy],[ring,dy]);}
      }
      candidates.sort((a,b)=>(a[0]*a[0]+a[1]*a[1])-(b[0]*b[0]+b[1]*b[1]));
      for(const [offsetX,offsetY] of candidates){
        const x=Math.round(centerX+offsetX*step),y=Math.round(centerY+offsetY*step);
        if(x<tokenWidth/2||y<tokenHeight/2||x>mapWidth-tokenWidth/2||y>mapHeight-tokenHeight/2)continue;
        if(!overlapsExisting(x,y))return {x,y};
      }
    }
    return {x:Math.max(tokenWidth/2,Math.min(mapWidth-tokenWidth/2,Math.round(centerX))),y:Math.max(tokenHeight/2,Math.min(mapHeight-tokenHeight/2,Math.round(centerY)))};
  }
  async function addToken() {
    const addStartedAt=Date.now();
    if(state.addingToken||window.__anitosTabletopAddTokenInFlight||addStartedAt-(Number(window.__anitosTabletopLastAddTokenAt)||0)<900)return;
    window.__anitosTabletopLastAddTokenAt=addStartedAt;
    window.__anitosTabletopAddTokenInFlight=true;
    state.addingToken=true;
    $("addTokenButton").disabled=true;
    try{
      if(!state.map)return;
      const pickedAsset=state.assets.find(item=>item.id===$("spriteAssetSelect").value);
      if(pickedAsset){
        let sprite=state.sprites.find(item=>item.asset_id===pickedAsset.id);
        if(!sprite){
          const created=await api(campaignUrl("/sprites"),{method:"POST",body:JSON.stringify({asset_id:pickedAsset.id,name:($("characterName").value.trim()||pickedAsset.name).slice(0,80),width:pickedAsset.width,height:pickedAsset.height})});
          sprite=Object.assign({},created.sprite,{asset_id:pickedAsset.id,file_url:pickedAsset.file_url});state.sprites.unshift(sprite);
        }
        state.selectedSprite=sprite;
      }
      if(!state.selectedSprite)return;
      const rect=viewport.getBoundingClientRect(),center=screenToWorld(rect.left+rect.width/2,rect.top+rect.height/2);
      const placement=findTokenPlacement(center.x,center.y,state.selectedSprite.default_width,state.selectedSprite.default_height);
      let characterId=$("characterSheetSelect").value||null;
      if(!characterId){
        const norm=value=>String(value||"").trim().toLocaleLowerCase("pt-BR"),tokenName=norm(state.selectedSprite.name);
        const match=state.characters.find(character=>norm(character.name)===tokenName);
        if(match&&confirm("Existe a ficha \""+match.name+"\" com o mesmo nome. Vincular este personagem a ela?"))characterId=match.id;
      }
      const displayName=($("characterName").value.trim()||state.selectedSprite.name).slice(0,80);
      const savedSprite=await api("/api/tabletop/sprites/"+encodeURIComponent(state.selectedSprite.id),{method:"PATCH",body:JSON.stringify({name:displayName,character_id:characterId})});
      Object.assign(state.selectedSprite,savedSprite.sprite);
      const payload=await api("/api/tabletop/maps/"+encodeURIComponent(state.map.id)+"/tokens",{method:"POST",body:JSON.stringify({operation_id:crypto.randomUUID(),sprite_id:state.selectedSprite.id,character_id:characterId,x:placement.x,y:placement.y,width:state.selectedSprite.default_width,height:state.selectedSprite.default_height,display_name:displayName,editor_mode:true})});
      await loadMapCharacters(state.map.id);state.selectedToken=state.tokens.find(token=>token.id===payload.token.id)||payload.token;renderCharacterTools();draw();toast("Personagem adicionado ao mapa e à biblioteca.");
    }catch(error){toast(error.message);}
    finally{
      state.addingToken=false;
      window.__anitosTabletopAddTokenInFlight=false;
      renderCharacterTools();
    }
  }
  async function deleteSelectedSprite() {
    const sprite=state.selectedSprite;
    if(!state.canEdit||!sprite)return;
    if(!confirm("Excluir o sprite "+sprite.name+" da biblioteca da campanha? A imagem original continuará na biblioteca de imagens. Sprites usados por personagens no mapa não podem ser excluídos."))return;
    try{
      await api("/api/tabletop/sprites/"+encodeURIComponent(sprite.id),{method:"DELETE"});
      state.sprites=state.sprites.filter(item=>item.id!==sprite.id);
      if(state.selectedSprite?.id===sprite.id)state.selectedSprite=null;
      renderCharacterTools();
      toast("Sprite excluído da biblioteca.");
    }catch(error){toast(error.message);}
  }

  async function saveCharacterToLibrary() {
    if(!state.canEdit||state.readOnly)return;
    const pickedAsset=state.assets.find(item=>item.id===$("spriteAssetSelect").value);
    let sprite=(pickedAsset?state.sprites.find(item=>item.asset_id===pickedAsset.id):null)||state.sprites.find(item=>item.id===state.selectedSprite?.id);
    const name=($("characterName").value.trim()||sprite?.name||pickedAsset?.name||"Personagem").slice(0,80);
    const characterId=$("characterSheetSelect").value||null;
    try{
      if(!sprite&&pickedAsset){
        const cell=Math.max(16,Math.min(1024,Number(state.map?.grid_size)||64));
        const created=await api(campaignUrl("/sprites"),{method:"POST",body:JSON.stringify({asset_id:pickedAsset.id,name,width:cell,height:cell})});
        sprite=Object.assign({},created.sprite,{asset_id:pickedAsset.id,file_url:pickedAsset.file_url});
        state.sprites.unshift(sprite);state.selectedSprite=sprite;
      }
      if(!sprite)return toast("Selecione ou importe uma imagem de personagem primeiro.");
      const saved=await api("/api/tabletop/sprites/"+encodeURIComponent(sprite.id),{method:"PATCH",body:JSON.stringify({name,character_id:characterId})});
      Object.assign(sprite,saved.sprite);if(state.map)await loadMapCharacters(state.map.id);else renderCharacterTools();toast("Personagem adicionado à biblioteca da campanha.");
    }catch(error){toast(error.message);}
  }

  async function saveTokenSettings() {
    const token=state.selectedToken;if(!token||!state.canEdit)return;
    const width=Number($("tokenWidth").value),height=Number($("tokenHeight").value),rotation=Number($("tokenRotation").value);
    if(![width,height,rotation].every(Number.isFinite)||width<16||height<16||width>4096||height>4096||rotation<0||rotation>359)return toast("Confira as dimensões e a rotação do personagem.");
    const visible=[...$("tokenVisibleUsers").selectedOptions].map(option=>option.value);
    try{
      const payload=await api("/api/tabletop/tokens/"+encodeURIComponent(token.id),{method:"PATCH",body:JSON.stringify({width,height,rotation,visibility_mode:$("tokenVisibility").value,visible_to_user_ids:visible,collision_enabled:$("tokenCollision").checked,blocks_movement:$("tokenBlocksMovement").checked,editor_mode:true})});
      Object.assign(token,payload.token);renderCharacterTools();draw();toast("Personagem atualizado.");
    }catch(error){toast(error.message);await loadMapCharacters(state.map.id);}
  }
  async function removeToken() {
    const token=state.selectedToken;if(!token||!state.canEdit||!confirm("Remover este personagem do mapa?"))return;
    try{
      await api("/api/tabletop/tokens/"+encodeURIComponent(token.id),{method:"DELETE"});
      state.tokens=state.tokens.filter(item=>item.id!==token.id);cancelTokenAnimation(token.id);state.selectedToken=null;if(state.gameSelectedTokenId===token.id)state.gameSelectedTokenId=null;renderCharacterTools();draw();toast("Personagem removido.");
    }catch(error){toast(error.message);}
  }
  function cameraCoordinates(){
    const x=Number($("cameraCoordinateX").value),y=Number($("cameraCoordinateY").value);
    if(!$("cameraCoordinateX").value.trim()||!$("cameraCoordinateY").value.trim()||!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>Number(state.map?.width)||y>Number(state.map?.height))throw new Error("Informe X e Y dentro dos limites do mapa.");
    return {x:Math.round(x),y:Math.round(y)};
  }
  function cameraPayload(playerId){
    const mode=$("cameraModeSelect").value,targetTokenId=$("cameraFollowSelect").value||null;
    if(mode==="follow"&&!targetTokenId)throw new Error("Selecione o personagem que a câmera deverá acompanhar.");
    const point=cameraCoordinates();
    return {player_id:playerId,mode,target_token_id:mode==="follow"?targetTokenId:null,x:point.x,y:point.y,zoom:Number($("cameraZoomRange").value)/100};
  }
  async function saveCameraMode(){
    if(!state.map||!state.canEdit)return;
    const playerId=$("cameraPlayerSelect").value;if(!playerId)return toast("Selecione um jogador.");
    try{
      const payload=await api("/api/tabletop/maps/"+encodeURIComponent(state.map.id)+"/camera",{method:"PATCH",body:JSON.stringify(cameraPayload(playerId))});
      state.cameraPolicies=state.cameraPolicies.filter(item=>item.user_id!==playerId).concat(payload.camera);
      renderCharacterTools();toast("Visão aplicada ao jogador.");
    }catch(error){toast(error.message);}
  }
  async function applyCameraToAll(){
    if(!state.map||!state.canEdit)return;
    const button=$("applyCameraAllButton");button.disabled=true;
    try{
      const payload=await api("/api/tabletop/maps/"+encodeURIComponent(state.map.id)+"/camera",{method:"PATCH",body:JSON.stringify(cameraPayload("all"))});
      const cameras=Array.isArray(payload.cameras)?payload.cameras:[];
      state.cameraPolicies=state.cameraPolicies.filter(item=>!cameras.some(camera=>camera.user_id===item.user_id)).concat(cameras);
      renderCharacterTools();toast("Visão aplicada a "+(payload.applied_count||cameras.length)+" jogador(es).");
    }catch(error){toast(error.message);}
    finally{renderCharacterTools();}
  }
  function updateControls() {
    const hasMap=Boolean(state.map);
    ["gridToggle","zoomOut","zoomIn","centerMap","rotateLeft","rotateRight","fullscreenButton","mapWidth","mapHeight","gridSize","gridColor","backgroundColor","backgroundAssetSelect","saveMapSettings"].forEach(id=>$(id).disabled=!hasMap||(state.readOnly&&["gridToggle","rotateLeft","rotateRight","mapWidth","mapHeight","gridSize","gridColor","backgroundColor","backgroundAssetSelect","saveMapSettings"].includes(id))||(!state.canEdit&&state.cameraMode!=="free"&&["zoomOut","zoomIn","centerMap"].includes(id)));
    $("renameMapButton").disabled=!hasMap||state.readOnly;
    $("deleteMapButton").disabled=!hasMap||state.readOnly;
    $("mapHeading").textContent=hasMap?state.map.name:"VISUALIZADOR DE MAPAS";
    $("mapDimensions").textContent=hasMap?state.map.width+" × "+state.map.height+" px":"—";
    $("gridToggle").textContent=hasMap&&state.map.grid_enabled?"GRADE: ON":"GRADE: OFF";
    $("gridToggle").setAttribute("aria-pressed",String(Boolean(hasMap&&state.map.grid_enabled)));
    $("zoomValue").textContent=Math.round(state.zoom*100)+"%";
    $("selectToolButton").setAttribute("aria-pressed",String(state.activeTool==="select"));
    $("moveToolButton").setAttribute("aria-pressed",String(state.activeTool==="move"));
    $("moveToolButton").disabled=!hasMap;
    $("lightToolButton").disabled=!hasMap||state.readOnly||!state.canEdit;
    $("lightToolButton").setAttribute("aria-pressed",String(state.activeTool==="light"));
    $("undoButton").disabled=state.readOnly||!hasMap||!state.undoStack.length;
    $("redoButton").disabled=state.readOnly||!hasMap||!state.redoStack.length;
    canvas.classList.toggle("tool-move",state.activeTool==="move");canvas.classList.toggle("tool-light",state.activeTool==="light");
  }
  function renderLayerManager(){
    const host=$("tabletopLayerList");if(!host)return;
    host.replaceChildren();
    const layers=[...(state.map?.layers||[])].sort((a,b)=>Number(a.sort_order)-Number(b.sort_order)||String(a.id).localeCompare(String(b.id)));
    if(!layers.length){const empty=document.createElement("p");empty.className="empty-state";empty.textContent=state.map?"Este mapa não possui camadas.":"Selecione um mapa.";host.append(empty);return;}
    layers.forEach((layer,index)=>{
      const card=document.createElement("div");card.className="tabletop-layer-card";card.dataset.hidden=String(!layer.visible);card.dataset.locked=String(Boolean(layer.locked));
      const title=document.createElement("strong");title.textContent=layer.name+"  -  "+String(layer.category||"custom").toUpperCase();
      const controls=document.createElement("div");controls.className="layer-controls";
      const visibility=document.createElement("button");visibility.type="button";visibility.disabled=!state.canEdit;visibility.textContent=layer.visible?"VISÍVEL":"OCULTA";visibility.setAttribute("aria-pressed",String(Boolean(layer.visible)));visibility.addEventListener("click",()=>updateLayer(layer,{visible:!layer.visible}));
      const lock=document.createElement("button");lock.type="button";lock.disabled=!state.canEdit;lock.textContent=layer.locked?"BLOQUEADA":"EDITÁVEL";lock.setAttribute("aria-pressed",String(Boolean(layer.locked)));lock.addEventListener("click",()=>updateLayer(layer,{locked:!layer.locked}));
      const up=document.createElement("button");up.type="button";up.textContent="↑";up.title="Mover camada para cima";up.disabled=!state.canEdit||index===0;up.addEventListener("click",()=>reorderLayers(index,index-1));
      const down=document.createElement("button");down.type="button";down.textContent="↓";down.title="Mover camada para baixo";down.disabled=!state.canEdit||index===layers.length-1;down.addEventListener("click",()=>reorderLayers(index,index+1));
      controls.append(visibility,lock,up,down);
      const opacityWrap=document.createElement("label");opacityWrap.className="layer-opacity";opacityWrap.textContent="Opacidade";
      const range=document.createElement("input");range.type="range";range.min="0";range.max="1";range.step="0.05";range.value=String(layer.opacity??1);range.disabled=!state.canEdit;range.setAttribute("aria-label","Opacidade de "+layer.name);
      const value=document.createElement("output");value.textContent=Math.round(Number(layer.opacity??1)*100)+"%";
      range.addEventListener("input",()=>{value.textContent=Math.round(Number(range.value)*100)+"%";});
      range.addEventListener("change",()=>updateLayer(layer,{opacity:Number(range.value)}));
      opacityWrap.append(range,value);card.append(title,controls,opacityWrap);host.append(card);
    });
  }
  async function updateLayer(layer,changes){
    if(!state.canEdit||!state.map)return;
    try{
      const payload=await api("/api/tabletop/layers/"+encodeURIComponent(layer.id),{method:"PATCH",body:JSON.stringify(Object.assign({expected_revision:layer.revision},changes))});
      const index=state.map.layers.findIndex(item=>item.id===layer.id);
      if(index>=0)state.map.layers[index]=payload.layer;
      renderLayerManager();draw();
    }catch(error){
      await refreshCampaignData(false);
      toast(error.status===409?"A camada mudou em outra sessão. O estado atualizado foi carregado.":error.message);
    }
  }
  async function reorderLayers(fromIndex,toIndex){
    if(!state.canEdit||!state.map||toIndex<0||toIndex>=state.map.layers.length)return;
    const layers=[...(state.map.layers||[])].sort((a,b)=>Number(a.sort_order)-Number(b.sort_order)||String(a.id).localeCompare(String(b.id)));
    const [moved]=layers.splice(fromIndex,1);layers.splice(toIndex,0,moved);
    try{
      const payload=await api(currentMapUrl("/layers/order"),{method:"PATCH",body:JSON.stringify({layers:layers.map(layer=>({id:layer.id,expected_revision:layer.revision}))})});
      state.map.layers=payload.layers||[];renderLayerManager();draw();
    }catch(error){
      await refreshCampaignData(false);
      toast(error.status===409?"A ordem das camadas foi alterada em outra sessão. A lista foi atualizada.":error.message);
    }
  }
  function renderInspector() {
    const map=state.map;
    for(const [id,key] of [["mapWidth","width"],["mapHeight","height"],["gridSize","grid_size"],["gridColor","grid_color"],["backgroundColor","background_color"]]) $(id).value=map?map[key]:"";
    const backgroundSelect=$("backgroundAssetSelect"),previousBackground=map?.background_asset_id||"";
    backgroundSelect.replaceChildren();
    const noBackground=document.createElement("option");noBackground.value="";noBackground.textContent="Sem textura de Void";backgroundSelect.append(noBackground);
    for(const asset of state.assets.filter(item=>item.category==="background")){
      const option=document.createElement("option");option.value=asset.id;option.textContent=asset.name;backgroundSelect.append(option);
    }
    backgroundSelect.value=previousBackground;backgroundSelect.disabled=!map||state.readOnly;
    const gridSelect=$("gridSize");if(map&&![...gridSelect.options].some(option=>Number(option.value)===Number(map.grid_size))){const extra=document.createElement("option");extra.value=map.grid_size;extra.textContent=map.grid_size+" px";gridSelect.append(extra);gridSelect.value=map.grid_size;}
    const object=state.selectedObject;
    const isLight=object?.metadata?.type==="light";
    const objectLayerSelect=$("objectLayerSelect");
    objectLayerSelect.replaceChildren();
    const compatibleObjectLayers=(map?.layers||[]).filter(layer=>isLight?layer.category==="ground":(!object?.asset_category||layer.category===object.asset_category));
    compatibleObjectLayers.sort((a,b)=>Number(a.sort_order)-Number(b.sort_order)||String(a.id).localeCompare(String(b.id)));
    for(const layer of compatibleObjectLayers){
      const option=document.createElement("option");option.value=layer.id;
      option.textContent=layer.name+(layer.locked?"  -  BLOQUEADA":"");
      option.disabled=Boolean(layer.locked);
      objectLayerSelect.append(option);
    }
    objectLayerSelect.value=object?.layer_id||"";
    const selectedTargetLayer=compatibleObjectLayers.find(layer=>layer.id===objectLayerSelect.value);
    objectLayerSelect.disabled=!object||state.readOnly||layerIsLocked(object.layer_id)||!compatibleObjectLayers.some(layer=>layer.id!==object.layer_id&&!layer.locked);
    $("moveObjectLayer").disabled=!object||state.readOnly||layerIsLocked(object.layer_id)||!selectedTargetLayer||selectedTargetLayer.id===object.layer_id||Boolean(selectedTargetLayer.locked);
    const objectLayerLocked=Boolean(object)&&layerIsLocked(object.layer_id);
    const enabled=Boolean(object)&&!state.readOnly&&!objectLayerLocked;
    const fixedDoor=object?.asset_category==="door";
    ["objectWidth","objectHeight","objectRotation","saveObjectSettings","deleteObject"].forEach(id=>$(id).disabled=!enabled);
    $("objectWidth").disabled=!enabled||fixedDoor;$("objectHeight").disabled=!enabled||fixedDoor;
    const rotatable=objectCanRotate(object);
    $("objectRotation").disabled=!enabled||!rotatable;
    $("rotateObjectLeft").disabled=!enabled||!rotatable;$("rotateObjectRight").disabled=!enabled||!rotatable;
    $("editTextObject").disabled=!enabled||object?.metadata?.type!=="text";
    $("objectFields").hidden=!object;
    $("lightFields").hidden=!isLight;
    $("lightRadius").disabled=!isLight||!enabled;$("lightIntensity").disabled=!isLight||!enabled;$("lightColor").disabled=!isLight||!enabled;$("saveLightSettings").disabled=!isLight||!enabled;
    if(object) {
      $("selectedTileInfo").textContent=objectLayerLocked?"Camada bloqueada  -  desbloqueie a camada para editar este objeto.":isLight?"Fonte de Luz  -  "+Math.round(Number(object.metadata.radius)||320)+" px":object.metadata?.type==="text"?"Caixa de texto  -  "+String(object.metadata.text||"").slice(0,80):(object.asset_name||"Tile")+"  -  "+(object.asset_category?categories[object.asset_category]:"Objeto");
      $("objectWidth").value=object.width;$("objectHeight").value=object.height;$("objectRotation").value=object.rotation;
      $("lightRadius").value=isLight?(Number(object.metadata.radius)||320):320;$("lightIntensity").value=isLight?(Number(object.metadata.intensity)||.85):.85;$("lightColor").value=isLight&&/^#[0-9a-f]{6}$/i.test(object.metadata.color||"")?object.metadata.color:"#fff2c2";
    } else {
      $("selectedTileInfo").textContent=state.selectedAsset?"Biblioteca: "+state.selectedAsset.name+".":"Nenhum tile selecionado.";
      $("objectWidth").value="";$("objectHeight").value="";$("objectRotation").value="";$("lightRadius").value=320;$("lightIntensity").value=.85;$("lightColor").value="#fff2c2";
    }
    const brushAvailable=Boolean(state.selectedAsset)&&state.selectedAsset.category!=="background"&&!state.readOnly&&Boolean(state.map)&&Boolean(layerFor(state.selectedAsset));
    const doorBrush=state.selectedAsset?.category==="door";
    if(doorBrush){const step=Math.max(1,Math.min(Number(map?.grid_size)||64,Number(map?.width)||64,Number(map?.height)||64));state.brushWidth=Math.max(8,step/2);state.brushHeight=step;}
    $("tileBrushToggle").disabled=!brushAvailable;
    $("tileBrushToggle").textContent=state.brushEnabled?"PINCEL: ON":"PINCEL: OFF";
    $("tileBrushToggle").setAttribute("aria-pressed",String(state.brushEnabled));
    $("tileEraserToggle").disabled=!state.canEdit||!state.map;
    $("tileEraserToggle").textContent=state.eraserEnabled?"BORRACHA: ON":"BORRACHA: OFF";
    $("tileEraserToggle").setAttribute("aria-pressed",String(state.eraserEnabled));
    $("brushWidth").disabled=!brushAvailable||doorBrush;
    $("brushHeight").disabled=!brushAvailable||doorBrush;
    $("brushSpacing").disabled=!brushAvailable;
    $("brushSnapToGrid").disabled=!brushAvailable;
    if(document.activeElement!==$("brushWidth"))$("brushWidth").value=state.selectedAsset?(doorBrush?state.brushWidth:(state.brushWidth||state.selectedAsset.metadata?.tile_width||state.selectedAsset.width)):"";
    if(document.activeElement!==$("brushHeight"))$("brushHeight").value=state.selectedAsset?(doorBrush?state.brushHeight:(state.brushHeight||state.selectedAsset.metadata?.tile_height||state.selectedAsset.height)):"";
    $("brushSpacing").value=String(state.brushSpacing);
    $("brushSnapToGrid").checked=Boolean(map&&Number(map.grid_size)>0);
    renderLayerManager();
    window.dispatchEvent(new CustomEvent("anitope:tabletop:selection",{detail:{mapId:state.map?.id||null,objectId:object?.id||null}}));
  }
  function fitMap() {
    if(!state.map)return;
    const rect=viewport.getBoundingClientRect();
    if(!rect.width||!rect.height)return;
    const quarterTurn=Math.abs(Number(state.map.rotation)||0)%180===90;
    const viewWidth=quarterTurn?state.map.height:state.map.width,viewHeight=quarterTurn?state.map.width:state.map.height;
    state.zoom=Math.min(rect.width/viewWidth,rect.height/viewHeight)*.88;
    state.zoom=Math.max(.05,Math.min(4,state.zoom));state.panX=0;state.panY=0;updateControls();draw();
  }
  function resizeCanvas() {
    const rect=viewport.getBoundingClientRect(),dpr=Math.max(1,Math.min(2,window.devicePixelRatio||1));
    canvas.width=Math.max(1,Math.round(rect.width*dpr));canvas.height=Math.max(1,Math.round(rect.height*dpr));
    draw();
  }
  function polygonPath(context,shape,w,h) {
    if(shape==="circle"){context.ellipse(0,0,w/2,h/2,0,0,Math.PI*2);return;}
    if(shape==="square"||shape==="rectangle"){context.rect(-w/2,-h/2,w,h);return;}
    const count={triangle:3,pentagon:5,hexagon:6,heptagon:7,octagon:8}[shape]||4;
    for(let i=0;i<count;i++){
      const angle=-Math.PI/2+i*Math.PI*2/count;
      const x=Math.cos(angle)*w*.5,y=Math.sin(angle)*h*.5;
      if(i===0)context.moveTo(x,y);else context.lineTo(x,y);
    }
    context.closePath();
  }
  function drawWindowPreview(object) {
    const config=object.event_config||{};
    if(state.hoveredObjectId!==object.id||!config.preview_map_id)return;
    const previewMap=state.maps.find(item=>item.id===config.preview_map_id);
    if(!previewMap)return;
    const sourceX=Number(config.preview_x)||0,sourceY=Number(config.preview_y)||0;
    const sourceWidth=Number(config.preview_width)||256,sourceHeight=Number(config.preview_height)||256;
    const width=Number(object.width),height=Number(object.height),zoom=Math.max(.25,Math.min(4,Number(config.preview_zoom)||1));
    const scale=Math.min(width/sourceWidth,height/sourceHeight)*zoom;
    const layers=new Map((previewMap.layers||[]).map(layer=>[layer.id,layer]));
    ctx.save();
    ctx.translate(Number(object.x),Number(object.y));
    ctx.rotate((Number(object.rotation)||0)*Math.PI/180);
    ctx.beginPath();ctx.rect(-width/2,-height/2,width,height);ctx.clip();
    ctx.fillStyle="#101820";ctx.fillRect(-width/2,-height/2,width,height);
    ctx.scale(scale,scale);
    ctx.translate(-(sourceX+sourceWidth/2),-(sourceY+sourceHeight/2));
    ctx.fillStyle=previewMap.background_color||"#fff";ctx.fillRect(0,0,Number(previewMap.width),Number(previewMap.height));
    for(const tile of previewMap.objects||[]){
      if(layers.get(tile.layer_id)?.visible===false||tile.asset_category==="background"||tile.object_type==="text"||tile.metadata?.type==="text")continue;
      const image=state.images.get(tile.asset_id);
      if(!image){
        const asset=state.assets.find(item=>item.id===tile.asset_id);
        if(asset)ensureImage(asset).then(draw).catch(()=>{});
        continue;
      }
      if(typeof image.then==="function")continue;
      ctx.save();ctx.translate(Number(tile.x),Number(tile.y));ctx.rotate((Number(tile.rotation)||0)*Math.PI/180);
      ctx.beginPath();polygonPath(ctx,tile.asset_shape||"square",Number(tile.width),Number(tile.height));ctx.clip();
      ctx.drawImage(image,-Number(tile.width)/2,-Number(tile.height)/2,Number(tile.width),Number(tile.height));
      ctx.restore();
    }
    ctx.restore();
    ctx.save();ctx.translate(Number(object.x),Number(object.y));ctx.rotate((Number(object.rotation)||0)*Math.PI/180);
    ctx.strokeStyle="#b8f4ff";ctx.lineWidth=3/state.zoom;ctx.strokeRect(-width/2,-height/2,width,height);ctx.restore();
  }
  let drawFramePending=false;
  function scheduleDraw() {
    if(drawFramePending)return;
    drawFramePending=true;
    requestAnimationFrame(()=>{drawFramePending=false;drawNow();});
  }
  function drawWallCastShadow(object,image,lights=[]) {
    if(object.asset_category!=="wall"||!image||!lights.length)return;
    const rotation=(Number(object.rotation)||0)*Math.PI/180,cos=Math.cos(rotation),sin=Math.sin(rotation);
    const width=Number(object.width),height=Number(object.height);
    const range=Math.max(1,Number(state.map?.grid_size)||64)*64;
    for(const light of lights){
      const dx=Number(object.x)-Number(light.x),dy=Number(object.y)-Number(light.y),distance=Math.hypot(dx,dy);
      const radius=Math.max(16,Number(light.metadata?.radius)||320);
      if(distance>radius+Math.hypot(width,height))continue;
      const localX=cos*dx+sin*dy,localY=-sin*dx+cos*dy,length=Math.max(1,Math.hypot(localX,localY));
      const intensity=Math.max(.05,Math.min(1,Number(light.metadata?.intensity)||.85));
      const reach=Math.min(range,Math.max(Math.max(width,height)*1.35,radius*.42));
      const fade=Math.max(.12,1-distance/(radius+Math.hypot(width,height)));
      ctx.save();
      ctx.globalAlpha=intensity*fade*.58;
      ctx.shadowColor="rgba(0,0,0,.5)";ctx.shadowBlur=Math.max(5,Math.min(28,reach*.09));
      ctx.shadowOffsetX=localX/length*reach;ctx.shadowOffsetY=localY/length*reach;
      ctx.drawImage(image,-width/2,-height/2,width,height);
      ctx.restore();
    }
  }
  function drawTileLighting(object,lights=[]) {
    const width=Math.max(1,Number(object.width)),height=Math.max(1,Number(object.height));
    const rotation=(Number(object.rotation)||0)*Math.PI/180,cos=Math.cos(rotation),sin=Math.sin(rotation);
    const isWall=object.asset_category==="wall";
    const litBy=lights.filter(light=>{
      const dx=Number(light.x)-Number(object.x),dy=Number(light.y)-Number(object.y);
      return Math.hypot(dx,dy)<Math.max(16,Number(light.metadata?.radius)||320)+Math.hypot(width,height)/2;
    });
    if(!litBy.length){
      // Fora do alcance de qualquer luz o resultado é só o véu escuro: evita o canvas auxiliar por tile.
      ctx.fillStyle="rgba(0,0,0,.72)";ctx.fillRect(-width/2,-height/2,width,height);
    }else{
    const overlayWidth=Math.max(1,Math.ceil(width)),overlayHeight=Math.max(1,Math.ceil(height));
    if(lightingCanvas.width!==overlayWidth)lightingCanvas.width=overlayWidth;
    if(lightingCanvas.height!==overlayHeight)lightingCanvas.height=overlayHeight;
    const lightCtx=lightingCtx;
    if(!lightCtx)return;
    lightCtx.setTransform(1,0,0,1,0,0);lightCtx.globalCompositeOperation="source-over";
    lightCtx.clearRect(0,0,overlayWidth,overlayHeight);
    lightCtx.fillStyle="rgba(0,0,0,.72)";lightCtx.fillRect(0,0,overlayWidth,overlayHeight);
    lightCtx.globalCompositeOperation="destination-out";
    for(const light of litBy){
      const dx=Number(light.x)-Number(object.x),dy=Number(light.y)-Number(object.y);
      const radius=Math.max(16,Number(light.metadata?.radius)||320),distance=Math.hypot(dx,dy);
      if(distance>=radius+Math.hypot(width,height)/2)continue;
      const localX=overlayWidth/2+cos*dx+sin*dy,localY=overlayHeight/2-sin*dx+cos*dy;
      const intensity=Math.max(.05,Math.min(1,Number(light.metadata?.intensity)||.85));
      const reveal=lightCtx.createRadialGradient(localX,localY,0,localX,localY,radius);
      reveal.addColorStop(0,"rgba(255,255,255,"+intensity+")");
      reveal.addColorStop(.55,"rgba(255,255,255,"+(intensity*.82)+")");
      reveal.addColorStop(.82,"rgba(255,255,255,"+(intensity*.34)+")");
      reveal.addColorStop(1,"rgba(255,255,255,0)");
      lightCtx.fillStyle=reveal;lightCtx.fillRect(0,0,overlayWidth,overlayHeight);
    }
    lightCtx.globalCompositeOperation="source-over";
    ctx.drawImage(lightingCanvas,-width/2,-height/2,width,height);
    }
    if(!isWall||!lights.length)return;
    const shadowRange=Math.max(1,Number(state.map?.grid_size)||64)*64;
    let nearest=null,nearestDistance=Infinity;
    for(const light of lights){
      const dx=Number(light.x)-Number(object.x),dy=Number(light.y)-Number(object.y),distance=Math.hypot(dx,dy);
      if(distance<=shadowRange&&distance<nearestDistance){nearest=light;nearestDistance=distance;}
    }
    if(!nearest)return;
    const dx=Number(nearest.x)-Number(object.x),dy=Number(nearest.y)-Number(object.y);
    const localX=cos*dx+sin*dy,localY=-sin*dx+cos*dy,length=Math.hypot(localX,localY);
    if(length<1)return;
    const ux=localX/length,uy=localY/length,extent=Math.max(width,height)*1.5;
    const intensity=Math.max(.05,Math.min(1,Number(nearest.metadata?.intensity)||.85));
    const shadow=ctx.createLinearGradient(ux*extent,uy*extent,-ux*extent,-uy*extent);
    shadow.addColorStop(0,"rgba(0,0,0,0)");
    shadow.addColorStop(.35,"rgba(0,0,0,0)");
    shadow.addColorStop(.68,"rgba(0,0,0,"+(.18*intensity)+")");
    shadow.addColorStop(1,"rgba(0,0,0,"+(.48*intensity)+")");
    ctx.fillStyle=shadow;ctx.fillRect(-width/2,-height/2,width,height);
  }
  const lightBallImage=new Image();
  lightBallImage.decoding="async";
  lightBallImage.src="/img/balls.png";
  lightBallImage.addEventListener("load",()=>draw());
  function drawLightMarker(object) {
    ctx.save();ctx.translate(Number(object.x),Number(object.y));
    const color=object.metadata?.color||"#fff2c2",glowRadius=46/state.zoom,sphereRadius=13/state.zoom;
    const glow=ctx.createRadialGradient(0,0,0,0,0,glowRadius);
    glow.addColorStop(0,"rgba(255,255,235,.95)");glow.addColorStop(.18,color+"cc");glow.addColorStop(.52,color+"55");glow.addColorStop(1,color+"00");
    ctx.fillStyle=glow;ctx.beginPath();ctx.arc(0,0,glowRadius,0,Math.PI*2);ctx.fill();
    if(lightBallImage.complete&&lightBallImage.naturalWidth>0){
      ctx.save();ctx.beginPath();ctx.arc(0,0,sphereRadius,0,Math.PI*2);ctx.clip();
      ctx.drawImage(lightBallImage,-sphereRadius,-sphereRadius,sphereRadius*2,sphereRadius*2);
      ctx.restore();
    }else{
      const sphere=ctx.createRadialGradient(-sphereRadius*.34,-sphereRadius*.38,sphereRadius*.05,0,0,sphereRadius);
      sphere.addColorStop(0,"#ffffff");sphere.addColorStop(.24,color);sphere.addColorStop(.72,"#ffe08a");sphere.addColorStop(1,"#a86b16");
      ctx.fillStyle=sphere;ctx.beginPath();ctx.arc(0,0,sphereRadius,0,Math.PI*2);ctx.fill();
    }
    ctx.strokeStyle="rgba(255,255,255,.9)";ctx.lineWidth=1.2/state.zoom;
    ctx.beginPath();ctx.arc(0,0,sphereRadius,0,Math.PI*2);ctx.stroke();
    ctx.restore();
  }
  // Cache da camada de objetos: pintada uma vez e redesenhada com um único drawImage
  // enquanto nada muda e o zoom é baixo (muitos tiles visíveis).
  const objectCache={canvas:document.createElement("canvas"),signature:"",scale:1,mapId:null};
  function objectsSignature(map,layers,lights) {
    let a=0,b=0,count=0,minX=0,minY=0,maxX=Number(map.width)||0,maxY=Number(map.height)||0;
    const mix=(value)=>{const n=Math.round((Number(value)||0)*8)|0;a=(Math.imul(a,31)+n)|0;b=(Math.imul(b^n,16777619)+a)|0;};
    for(const layer of layers.values()){mix(layer.visible?1:0);mix(layer.opacity);mix(layer.revision);}
    for(const object of map.objects||[]){
      if(layers.get(object.layer_id)?.visible===false)continue;
      count++;{const reach=Math.hypot(Number(object.width)||0,Number(object.height)||0)/2;minX=Math.min(minX,Number(object.x)-reach);minY=Math.min(minY,Number(object.y)-reach);maxX=Math.max(maxX,Number(object.x)+reach);maxY=Math.max(maxY,Number(object.y)+reach);}
      mix(object.x);mix(object.y);mix(object.width);mix(object.height);mix(object.rotation);
      const id=String(object.asset_id||"");mix(id.length);mix(id.charCodeAt(id.length-1));mix(id.charCodeAt(id.length-2));
      if(object.metadata&&(object.metadata.type==="light"||object.metadata.type==="text"||object.object_type==="text")){const text=JSON.stringify(object.metadata);for(let i=0;i<text.length;i++)mix(text.charCodeAt(i));}
    }
    let loaded=0;for(const image of state.images.values())if(image&&typeof image.then!=="function")loaded++;
    minX=Math.floor(minX);minY=Math.floor(minY);maxX=Math.ceil(maxX);maxY=Math.ceil(maxY);
    return {bounds:{x:minX,y:minY,width:maxX-minX,height:maxY-minY},key:[map.id,map.width,map.height,map.grid_size,count,a,b,loaded,lights,minX,minY,maxX,maxY].join("|")};
  }
  function renderObjectCache(map,layers,lights,scale,bounds) {
    const cache=objectCache.canvas,width=Math.max(1,Math.round(bounds.width*scale)),height=Math.max(1,Math.round(bounds.height*scale));
    if(cache.width!==width||cache.height!==height){cache.width=width;cache.height=height;}
    const cacheCtx=cache.getContext("2d");
    cacheCtx.setTransform(1,0,0,1,0,0);cacheCtx.clearRect(0,0,width,height);cacheCtx.setTransform(scale,0,0,scale,-bounds.x*scale,-bounds.y*scale);
    const previous=ctx;ctx=cacheCtx;
    try {
      for(const object of map.objects||[]){
        const layer=layers.get(object.layer_id);
        if(layer?.visible===false)continue;
        if(object.asset_category==="background"||object.metadata?.type==="light")continue;
        ctx.save();
        ctx.globalAlpha*=Math.max(0,Math.min(1,Number(layer?.opacity??1)));
        drawObjectBody(object,lights);
        ctx.restore();
      }
    } finally {ctx=previous;}
  }
  function drawObjectBody(object,lights) {
    if(object.object_type==="text"||object.metadata?.type==="text"){
      ctx.save();ctx.translate(Number(object.x),Number(object.y));ctx.rotate((Number(object.rotation)||0)*Math.PI/180);
      const meta=object.metadata||{},fontSize=Math.max(8,Math.min(256,Number(meta.fontSize)||32));
      ctx.font=(meta.bold?"bold ":"")+(meta.italic?"italic ":"")+fontSize+"px VT323";
      ctx.textAlign=meta.align||"left";ctx.textBaseline="top";ctx.fillStyle=meta.color||"#111";
      const lines=String(meta.text||"Texto").split(String.fromCharCode(10));
      lines.forEach((line,index)=>ctx.fillText(line,-Number(object.width)/2,-Number(object.height)/2+index*fontSize*1.15));
      ctx.restore();
      return;
    }
    const image=state.images.get(object.asset_id);
    if(!image||typeof image.then==="function")return;
    if(!lights.length&&!(Number(object.rotation)||0)&&(object.asset_shape||"square")==="square"&&object.asset_category!=="wall"){
      ctx.drawImage(image,Number(object.x)-Number(object.width)/2,Number(object.y)-Number(object.height)/2,Number(object.width),Number(object.height));
      return;
    }
    ctx.save();ctx.translate(Number(object.x),Number(object.y));ctx.rotate((Number(object.rotation)||0)*Math.PI/180);
    if(object.asset_category==="wall")drawWallCastShadow(object,image,lights);
    ctx.beginPath();polygonPath(ctx,object.asset_shape||"square",Number(object.width),Number(object.height));ctx.clip();
    ctx.drawImage(image,-Number(object.width)/2,-Number(object.height)/2,Number(object.width),Number(object.height));
    drawTileLighting(object,lights);
    ctx.restore();
  }
  function updateCameraPointPreview(){
    const marker=$("cameraFixedMarker");if(!marker)return;
    if(!state.map||!state.cameraFixedPoint||state.cameraCursorHidden){marker.hidden=true;return;}
    const rect=viewport.getBoundingClientRect(),angle=(Number(state.map.rotation)||0)*Math.PI/180,dx=state.cameraFixedPoint.x-state.map.width/2,dy=state.cameraFixedPoint.y-state.map.height/2;
    const x=rect.width/2+state.panX+state.zoom*(Math.cos(angle)*dx-Math.sin(angle)*dy);
    const y=rect.height/2+state.panY+state.zoom*(Math.sin(angle)*dx+Math.cos(angle)*dy);
    marker.hidden=false;marker.style.left=x+"px";marker.style.top=y+"px";
  }
  function draw() {scheduleDraw();}
  function drawNow() {
    const rect=viewport.getBoundingClientRect(),dpr=Math.max(1,Math.min(2,window.devicePixelRatio||1));
    if(canvas.width!==Math.round(rect.width*dpr)||canvas.height!==Math.round(rect.height*dpr)) {
      canvas.width=Math.max(1,Math.round(rect.width*dpr));canvas.height=Math.max(1,Math.round(rect.height*dpr));
    }
    const w=rect.width,h=rect.height;
    updateCameraPointPreview();
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
    ctx.fillStyle="#666";ctx.fillRect(0,0,w,h);
    if(!state.map)return;
    const map=state.map;
    const screenCorners=[
      screenToWorld(rect.left,rect.top),screenToWorld(rect.right,rect.top),
      screenToWorld(rect.right,rect.bottom),screenToWorld(rect.left,rect.bottom)
    ];
    const visible={
      left:Math.min(...screenCorners.map(point=>point.x)),
      right:Math.max(...screenCorners.map(point=>point.x)),
      top:Math.min(...screenCorners.map(point=>point.y)),
      bottom:Math.max(...screenCorners.map(point=>point.y))
    };
    const rotation=(Number(map.rotation)||0)*Math.PI/180;
    ctx.save();ctx.translate(w/2+state.panX,h/2+state.panY);ctx.scale(state.zoom,state.zoom);ctx.rotate(rotation);ctx.translate(-map.width/2,-map.height/2);
    ctx.fillStyle=map.background_color||"#fff";ctx.fillRect(0,0,map.width,map.height);
    const backgroundAsset=state.assets.find(asset=>asset.id===map.background_asset_id&&asset.category==="background");
    const backgroundImage=backgroundAsset?state.images.get(backgroundAsset.id):null;
    if(backgroundImage&&typeof backgroundImage.then!=="function"){
      const pattern=ctx.createPattern(backgroundImage,"repeat");
      if(pattern){ctx.fillStyle=pattern;ctx.fillRect(0,0,map.width,map.height);}
    }else if(backgroundAsset&&!backgroundImage){
      ensureImage(backgroundAsset).then(draw).catch(()=>{});
    }
    if(map.grid_enabled&&!gameMode) {
      const step=Number(map.grid_size)||64,originX=map.width/2,originY=map.height/2;
      ctx.beginPath();ctx.strokeStyle=map.grid_color||"#9aa0a6";ctx.lineWidth=1/state.zoom;
      const firstX=originX+Math.ceil((Math.max(0,visible.left)-originX)/step)*step,lastX=Math.min(map.width,visible.right);
      const firstY=originY+Math.ceil((Math.max(0,visible.top)-originY)/step)*step,lastY=Math.min(map.height,visible.bottom);
      for(let x=firstX;x<=lastX;x+=step){ctx.moveTo(x,Math.max(0,visible.top));ctx.lineTo(x,Math.min(map.height,visible.bottom));}
      for(let y=firstY;y<=lastY;y+=step){ctx.moveTo(Math.max(0,visible.left),y);ctx.lineTo(Math.min(map.width,visible.right),y);}
      ctx.stroke();
    }

    const layers=new Map((map.layers||[]).map(layer=>[layer.id,layer]));
    const objects=(map.objects||[]).filter(object=>{
      if(layers.get(object.layer_id)?.visible===false)return false;
      const radius=Math.hypot(Number(object.width)||0,Number(object.height)||0)/2;
      const reach=object.metadata?.type==="light"?Math.max(radius,Number(object.metadata.radius)||320,(Number(map.grid_size)||64)*64):radius;
      return Number(object.x)+reach>=visible.left&&Number(object.x)-reach<=visible.right&&Number(object.y)+reach>=visible.top&&Number(object.y)-reach<=visible.bottom;
    });
    const lights=objects.filter(object=>object.metadata?.type==="light");
    if(state.pointer?.mode==="light-create"&&state.pointer.previewLight)lights.push(state.pointer.previewLight);
    const cacheAllowed=!window.__anitosNoObjectCache&&!state.pointer?.previewLight&&state.pointer?.mode!=="move"&&(map.objects||[]).length<=600;
    let useCache=false;
    if(cacheAllowed){
      const info=objectsSignature(map,layers,(map.objects||[]).filter(object=>object.metadata?.type==="light"&&layers.get(object.layer_id)?.visible!==false).length);
      const cacheScale=Math.min(1,3072/Math.max(1,info.bounds.width,info.bounds.height));
      if(state.zoom<=cacheScale*1.05){
        useCache=true;
        if(objectCache.signature!==info.key||objectCache.scale!==cacheScale){
          const allLights=(map.objects||[]).filter(object=>object.metadata?.type==="light"&&layers.get(object.layer_id)?.visible!==false);
          renderObjectCache(map,layers,allLights,cacheScale,info.bounds);objectCache.signature=info.key;objectCache.scale=cacheScale;
        }
        ctx.drawImage(objectCache.canvas,info.bounds.x,info.bounds.y,info.bounds.width,info.bounds.height);
      }
    }
    for(const object of objects) {
      if(object.asset_category==="background")continue;
      if(object.metadata?.type==="light"){if(!gameMode)drawLightMarker(object);}
      else if(useCache){/* corpo do tile já está no cache */}
      else if(object.object_type==="text"||object.metadata?.type==="text"){
        ctx.save();ctx.translate(Number(object.x),Number(object.y));ctx.rotate((Number(object.rotation)||0)*Math.PI/180);
        const meta=object.metadata||{},fontSize=Math.max(8,Math.min(256,Number(meta.fontSize)||32));
        ctx.font=(meta.bold?"bold ":"")+(meta.italic?"italic ":"")+fontSize+"px VT323";
        ctx.textAlign=meta.align||"left";ctx.textBaseline="top";ctx.fillStyle=meta.color||"#111";
        const lines=String(meta.text||"Texto").split(String.fromCharCode(10));
        lines.forEach((line,index)=>ctx.fillText(line,-Number(object.width)/2,-Number(object.height)/2+index*fontSize*1.15));
        ctx.restore();
      }else{
        const image=state.images.get(object.asset_id);
        if(image&&typeof image.then!=="function"){
          if(!lights.length&&!(Number(object.rotation)||0)&&(object.asset_shape||"square")==="square"&&object.asset_category!=="wall"){
            ctx.drawImage(image,Number(object.x)-Number(object.width)/2,Number(object.y)-Number(object.height)/2,Number(object.width),Number(object.height));
          }else{
          ctx.save();ctx.translate(Number(object.x),Number(object.y));ctx.rotate((Number(object.rotation)||0)*Math.PI/180);
          if(object.asset_category==="wall")drawWallCastShadow(object,image,lights);
          ctx.beginPath();polygonPath(ctx,object.asset_shape||"square",Number(object.width),Number(object.height));ctx.clip();
          ctx.drawImage(image,-Number(object.width)/2,-Number(object.height)/2,Number(object.width),Number(object.height));
          drawTileLighting(object,lights);
          ctx.restore();
          }
        }
      }
      if(object.asset_category==="window")drawWindowPreview(object);
      if(state.selectedObjectIds.has(object.id)||state.selectedObject?.id===object.id) {
        ctx.save();ctx.translate(Number(object.x),Number(object.y));ctx.rotate((Number(object.rotation)||0)*Math.PI/180);
        ctx.strokeStyle="#000080";ctx.lineWidth=3/state.zoom;ctx.setLineDash([7/state.zoom,4/state.zoom]);ctx.strokeRect(-Number(object.width)/2,-Number(object.height)/2,Number(object.width),Number(object.height));ctx.restore();
      }
    }
    if(!gameMode&&state.pointer?.mode==="light-create"&&state.pointer.previewLight)drawLightMarker(state.pointer.previewLight);
    const preview=state.previewPlacements||(state.pointer?.mode==="paint"?{asset:state.pointer.asset,placements:state.pointer.placements}:null);
    if(preview?.asset){
      const image=state.images.get(preview.asset.id);
      for(const placement of preview.placements||[]){
        ctx.save();ctx.globalAlpha=.68;ctx.translate(placement.x,placement.y);
        const previewObject={asset_category:preview.asset.category,x:placement.x,y:placement.y,width:placement.width,height:placement.height,rotation:0};
        if(preview.asset.category==="wall"&&image&&typeof image.then!=="function")drawWallCastShadow(previewObject,image,lights);
        ctx.beginPath();polygonPath(ctx,preview.asset.shape||"square",placement.width,placement.height);ctx.clip();
        if(image&&typeof image.then!=="function"){
          ctx.drawImage(image,-placement.width/2,-placement.height/2,placement.width,placement.height);
          drawTileLighting(previewObject,lights);
        }else {ctx.fillStyle="#aaa";ctx.fillRect(-placement.width/2,-placement.height/2,placement.width,placement.height);}
        ctx.restore();
      }
    }
    for(const token of state.tokens) {
      const tokenRadius=Math.hypot(Number(token.width)||0,Number(token.height)||0)/2;
      if(Number(token.x)+tokenRadius<visible.left||Number(token.x)-tokenRadius>visible.right||Number(token.y)+tokenRadius<visible.top||Number(token.y)-tokenRadius>visible.bottom)continue;
      const image=state.images.get(token.asset_id);
      ctx.save();ctx.translate(Number(token.x),Number(token.y));ctx.rotate((Number(token.rotation)||0)*Math.PI/180);
      if(image&&typeof image.then!=="function")ctx.drawImage(image,-Number(token.width)/2,-Number(token.height)/2,Number(token.width),Number(token.height));
      else {ctx.fillStyle="#d8d8d8";ctx.strokeStyle="#000080";ctx.lineWidth=2/state.zoom;ctx.fillRect(-Number(token.width)/2,-Number(token.height)/2,Number(token.width),Number(token.height));ctx.strokeRect(-Number(token.width)/2,-Number(token.height)/2,Number(token.width),Number(token.height));}
      if(state.selectedToken?.id===token.id){ctx.strokeStyle="#05ffa1";ctx.lineWidth=3/state.zoom;ctx.setLineDash([6/state.zoom,3/state.zoom]);ctx.strokeRect(-Number(token.width)/2,-Number(token.height)/2,Number(token.width),Number(token.height));}
      ctx.restore();
      const characterLabel=String(token.sheet_name||token.display_name||token.sprite_name||"Personagem").trim();
      const nickname=String(token.display_name||"").trim();
      ctx.save();ctx.textAlign="center";ctx.lineJoin="round";ctx.font=(14/state.zoom)+"px VT323";
      if(nickname&&nickname.toLocaleLowerCase("pt-BR")!==characterLabel.toLocaleLowerCase("pt-BR")){
        const nickY=Number(token.y)-Number(token.height)/2-7/state.zoom;
        ctx.lineWidth=3/state.zoom;ctx.strokeStyle="#000";ctx.fillStyle="#fff";
        ctx.strokeText(nickname,Number(token.x),nickY);ctx.fillText(nickname,Number(token.x),nickY);
      }
      const nameY=Number(token.y)+Number(token.height)/2+16/state.zoom;
      ctx.lineWidth=3/state.zoom;ctx.strokeStyle="#000";ctx.fillStyle="#fff";
      ctx.strokeText(characterLabel,Number(token.x),nameY);ctx.fillText(characterLabel,Number(token.x),nameY);ctx.restore();
    }
    if(state.pointer?.mode==="select-box"){
      const box=state.pointer, left=Math.min(box.startX,box.currentX),top=Math.min(box.startY,box.currentY);
      ctx.save();ctx.fillStyle="rgba(0,128,128,.16)";ctx.strokeStyle="#008080";ctx.lineWidth=2/state.zoom;ctx.setLineDash([6/state.zoom,3/state.zoom]);
      ctx.fillRect(left,top,Math.abs(box.currentX-box.startX),Math.abs(box.currentY-box.startY));
      ctx.strokeRect(left,top,Math.abs(box.currentX-box.startX),Math.abs(box.currentY-box.startY));ctx.restore();
    }
    ctx.strokeStyle="#111";ctx.lineWidth=2/state.zoom;ctx.strokeRect(0,0,map.width,map.height);
    ctx.restore();
    updateControls();
  }
  function screenToWorld(clientX,clientY) {
    const rect=viewport.getBoundingClientRect(),dx=(clientX-rect.left-rect.width/2-state.panX)/state.zoom,dy=(clientY-rect.top-rect.height/2-state.panY)/state.zoom;
    const angle=-(Number(state.map.rotation)||0)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
    return {x:c*dx-s*dy+state.map.width/2,y:s*dx+c*dy+state.map.height/2};
  }
  function worldToScreen(point) {
    const rect=viewport.getBoundingClientRect(),angle=(Number(state.map.rotation)||0)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
    const x=point.x-state.map.width/2,y=point.y-state.map.height/2;
    return {x:rect.left+rect.width/2+state.panX+state.zoom*(c*x-s*y),y:rect.top+rect.height/2+state.panY+state.zoom*(s*x+c*y)};
  }
  function hitTestToken(point) {
    if(!state.map)return null;
    return state.tokens.slice().reverse().find(token=>Math.abs(point.x-Number(token.x))<=Number(token.width)/2&&Math.abs(point.y-Number(token.y))<=Number(token.height)/2)||null;
  }
  function resolveTokenMovementPoint(token,targetX,targetY) {
    if(!state.map)return {x:Number(token.x),y:Number(token.y)};
    const startX=Number(token.x),startY=Number(token.y),distance=Math.hypot(targetX-startX,targetY-startY);
    if(distance<1)return {x:startX,y:startY};
    const steps=Math.max(1,Math.ceil(distance/Math.max(2,Math.min(Number(token.width),Number(token.height))/8)));
    const obstacles=(state.map.objects||[]).filter(object=>object.asset_category==="wall"||object.asset_category==="window");
    const boundsOf=object=>{
      const angle=Number(object.rotation||0)*Math.PI/180,cosine=Math.abs(Math.cos(angle)),sine=Math.abs(Math.sin(angle));
      const halfWidth=Number(object.width)/2,halfHeight=Number(object.height)/2;
      return {left:Number(object.x)-cosine*halfWidth-sine*halfHeight,right:Number(object.x)+cosine*halfWidth+sine*halfHeight,top:Number(object.y)-sine*halfWidth-cosine*halfHeight,bottom:Number(object.y)+sine*halfWidth+cosine*halfHeight};
    };
    let last={x:startX,y:startY};
    for(let index=1;index<=steps;index++){
      const progress=index/steps;
      const candidate={x:startX+(targetX-startX)*progress,y:startY+(targetY-startY)*progress};
      const bounds=boundsOf(Object.assign({},token,candidate));
      if(bounds.left<0||bounds.top<0||bounds.right>Number(state.map.width)||bounds.bottom>Number(state.map.height))break;
      const collides=obstacles.some(obstacle=>{
        const wall=boundsOf(obstacle);
        return bounds.left<wall.right&&bounds.right>wall.left&&bounds.top<wall.bottom&&bounds.bottom>wall.top;
      });
      if(collides)break;
      last=candidate;
    }
    return last;
  }
  function tokenPathIsClear(token,targetX,targetY,ignoreCollisions=false) {
    if(!state.map)return false;
    const startX=Number(token.x),startY=Number(token.y),distance=Math.hypot(targetX-startX,targetY-startY);
    const steps=Math.max(1,Math.ceil(distance/Math.max(8,Math.min(Number(token.width),Number(token.height))/3)));
    if(steps>600)return false;
    const obstacles=(state.map.objects||[]).filter(object=>object.asset_category==="wall"||object.asset_category==="window");
    const boundsOf=object=>{
      const angle=Number(object.rotation||0)*Math.PI/180,cosine=Math.abs(Math.cos(angle)),sine=Math.abs(Math.sin(angle));
      const halfWidth=Number(object.width)/2,halfHeight=Number(object.height)/2;
      return {left:Number(object.x)-cosine*halfWidth-sine*halfHeight,right:Number(object.x)+cosine*halfWidth+sine*halfHeight,top:Number(object.y)-sine*halfWidth-cosine*halfHeight,bottom:Number(object.y)+sine*halfWidth+cosine*halfHeight};
    };
    for(let index=1;index<=steps;index++){
      const candidate=Object.assign({},token,{x:startX+(targetX-startX)*index/steps,y:startY+(targetY-startY)*index/steps});
      const bounds=boundsOf(candidate);
      if(bounds.left<0||bounds.top<0||bounds.right>Number(state.map.width)||bounds.bottom>Number(state.map.height))return false;
      if(!ignoreCollisions&&obstacles.some(obstacle=>{
        const wall=boundsOf(obstacle);
        return bounds.left<wall.right&&bounds.right>wall.left&&bounds.top<wall.bottom&&bounds.bottom>wall.top;
      }))return false;
    }
    return true;
  }
  function hitTest(point) {
    if(!state.map)return null;
    const layers=new Map((state.map.layers||[]).map(layer=>[layer.id,layer]));
    const objects=(state.map.objects||[]).slice().reverse();
    return objects.find(object=>{
      if(layers.get(object.layer_id)?.visible===false)return false;
      const dx=point.x-Number(object.x),dy=point.y-Number(object.y),angle=-(Number(object.rotation)||0)*Math.PI/180;
      const localX=Math.cos(angle)*dx-Math.sin(angle)*dy,localY=Math.sin(angle)*dx+Math.cos(angle)*dy;
      return Math.abs(localX)<=Number(object.width)/2&&Math.abs(localY)<=Number(object.height)/2;
    })||null;
  }
  function activateInspectorTab(key) {
    const tab=document.querySelector('[data-inspector-tab="'+key+'"]');
    if(tab)tab.click();
  }
  function objectCanRotate(object) {
    return Boolean(object&&["ground","wall","door","window","decoration","custom"].includes(object.asset_category)&&object.metadata?.type!=="light"&&object.metadata?.type!=="text"&&object.object_type!=="light"&&object.object_type!=="text");
  }
  function layerIsLocked(layerId){return Boolean(state.map?.layers?.find(layer=>layer.id===layerId)?.locked);}
  function tileObjectsOverlap(a,b){
    if(!a?.asset_id||!b?.asset_id||a.metadata?.type==="light"||a.metadata?.type==="text"||b.metadata?.type==="light"||b.metadata?.type==="text")return false;
    const bounds=object=>{
      const angle=(Number(object.rotation)||0)*Math.PI/180,cos=Math.abs(Math.cos(angle)),sin=Math.abs(Math.sin(angle));
      return {width:cos*Number(object.width)+sin*Number(object.height),height:sin*Number(object.width)+cos*Number(object.height)};
    };
    const aa=bounds(a),bb=bounds(b);
    return Math.abs(Number(a.x)-Number(b.x))*2<aa.width+bb.width&&Math.abs(Number(a.y)-Number(b.y))*2<aa.height+bb.height;
  }
  function layerFor(asset) {
    const layer=state.map.layers?.find(item=>item.category===asset.category)||state.map.layers?.[0];
    return layer&&!layer.locked?layer.id:null;
  }
  function snapObject(object,width,height,rotation=Number(object.rotation)||0) {
    const asset=state.assets.find(item=>item.id===object.asset_id)||{name:object.asset_name,category:object.asset_category};
    return tileGridGeometry({x:Number(object.x),y:Number(object.y)},width,height,state.map,asset,rotation,true);
  }
  function isChessAsset(asset) {return /xadrez/i.test(String(asset?.name||""));}
  function tileGridGeometry(point,requestedWidth,requestedHeight,map,asset,rotation=0,snap=true) {
    const mapWidth=Math.max(1,Number(map?.width)||1),mapHeight=Math.max(1,Number(map?.height)||1);
    const step=Math.max(1,Math.min(Number(map?.grid_size)||64,mapWidth,mapHeight));
    const isDoor=asset?.category==="door",isChess=isChessAsset(asset);
    let width=isDoor?Math.max(8,Math.round(step/2)):Math.max(1,Math.round(Number(requestedWidth)||step));
    let height=isDoor?step:Math.max(1,Math.round(Number(requestedHeight)||step));
    if(snap&&!isDoor){
      width=Math.max(step,Math.round(width/step)*step);
      height=Math.max(step,Math.round(height/step)*step);
    }
    width=Math.min(mapWidth,width);height=Math.min(mapHeight,height);
    const angle=((Number(rotation)||0)%360+360)%360*Math.PI/180;
    const cosine=Math.abs(Math.cos(angle)),sine=Math.abs(Math.sin(angle));
    let boundsWidth=cosine*width+sine*height,boundsHeight=sine*width+cosine*height;
    if(boundsWidth>mapWidth||boundsHeight>mapHeight){
      const scale=Math.min(mapWidth/boundsWidth,mapHeight/boundsHeight,1);
      width=Math.max(isDoor?8:1,Math.floor(width*scale));
      height=Math.max(1,Math.floor(height*scale));
      boundsWidth=cosine*width+sine*height;
      boundsHeight=sine*width+cosine*height;
    }
    const quarterTurn=Math.abs((Number(rotation)||0)%180)===90;
    const stepX=isDoor?(quarterTurn?step:step/2):(isChess?boundsWidth:step);
    const stepY=isDoor?(quarterTurn?step/2:step):(isChess?boundsHeight:step);
    const maxLeft=Math.max(0,mapWidth-boundsWidth),maxTop=Math.max(0,mapHeight-boundsHeight);
    const rawLeft=Number(point.x)-boundsWidth/2,rawTop=Number(point.y)-boundsHeight/2;
    const left=snap?Math.max(0,Math.min(Math.floor(maxLeft/stepX)*stepX,Math.round(rawLeft/stepX)*stepX)):Math.max(0,Math.min(maxLeft,rawLeft));
    const top=snap?Math.max(0,Math.min(Math.floor(maxTop/stepY)*stepY,Math.round(rawTop/stepY)*stepY)):Math.max(0,Math.min(maxTop,rawTop));
    return {x:left+boundsWidth/2,y:top+boundsHeight/2,width,height,gridStep:snap?step:0,boundsWidth,boundsHeight};
  }
  function cloneMapObjects() {
    return (state.map?.objects||[]).map(object=>Object.assign({},object,{metadata:object.metadata&&typeof object.metadata==="object"?Object.assign({},object.metadata):object.metadata}));
  }
  function captureObjectsSnapshot() {
    return state.map?{mapId:state.map.id,objects:cloneMapObjects()}:null;
  }
  function pushUndo(snapshot) {
    if(!snapshot)return;
    state.undoStack.push(snapshot);
    if(state.undoStack.length>40)state.undoStack.shift();
    state.redoStack=[];
    updateControls();
  }
  function rememberObjects() {
    if(!state.map)return;
    pushUndo(captureObjectsSnapshot());
  }
  async function restoreObjects(snapshot) {
    if(!state.map||snapshot.mapId!==state.map.id)return;
    const before=new Map(snapshot.objects.map(object=>[object.id,object]));
    const current=(state.map.objects||[]).slice();
    const removed=current.filter(object=>!before.has(object.id)).map(object=>object.id);
    for(let offset=0;offset<removed.length;offset+=250){
      await api("/api/tabletop/maps/"+encodeURIComponent(state.map.id)+"/objects/batch",{method:"DELETE",body:JSON.stringify({object_ids:removed.slice(offset,offset+250)})});
    }
    const restored=await Promise.all(snapshot.objects.map(async object=>{
      const live=current.find(item=>item.id===object.id);
      if(live){
        const changed=["x","y","width","height","rotation"].some(key=>Number(live[key])!==Number(object[key]))||live.layer_id!==object.layer_id||JSON.stringify(live.metadata||{})!==JSON.stringify(object.metadata||{});
        if(!changed)return live;
        let restored=live;
        if(live.layer_id!==object.layer_id){
          const layerPayload=await api("/api/tabletop/objects/"+encodeURIComponent(object.id),{method:"PATCH",body:JSON.stringify({expected_revision:restored.revision,layer_id:object.layer_id})});
          restored=layerPayload.object;
        }
        const geometryChanged=["x","y","width","height","rotation"].some(key=>Number(restored[key])!==Number(object[key]))||JSON.stringify(restored.metadata||{})!==JSON.stringify(object.metadata||{});
        if(geometryChanged){
          const payload=await api("/api/tabletop/objects/"+encodeURIComponent(object.id),{method:"PATCH",body:JSON.stringify({expected_revision:restored.revision,x:object.x,y:object.y,width:object.width,height:object.height,rotation:object.rotation,metadata:object.metadata||{}})});
          restored=payload.object;
        }
        return Object.assign({},restored,{asset_name:object.asset_name,asset_category:object.asset_category,asset_shape:object.asset_shape,file_url:object.file_url});
      }
      const payload=await api("/api/tabletop/maps/"+encodeURIComponent(state.map.id)+"/objects",{method:"POST",body:JSON.stringify({id:object.id,asset_id:object.asset_id||null,layer_id:object.layer_id,x:object.x,y:object.y,width:object.width,height:object.height,rotation:object.rotation,metadata:object.metadata||{}})});
      return Object.assign({},payload.object,{asset_name:object.asset_name,asset_category:object.asset_category,asset_shape:object.asset_shape,file_url:object.file_url});
    }));
    state.map.objects=restored;state.selectedObject=null;state.selectedObjectIds.clear();renderInspector();draw();
  }
  async function undoEdit() {
    if(state.readOnly||!state.map||!state.undoStack.length)return;
    const snapshot=state.undoStack.pop(),redoSnapshot=captureObjectsSnapshot();
    if(redoSnapshot)state.redoStack.push(redoSnapshot);
    updateControls();
    try{
      if(snapshot.kind==="delete"){
        await api("/api/tabletop/maps/"+encodeURIComponent(snapshot.mapId)+"/objects/batch",{method:"DELETE",body:JSON.stringify({object_ids:snapshot.objectIds})});
        const ids=new Set(snapshot.objectIds);
        state.map.objects=(state.map.objects||[]).filter(object=>!ids.has(object.id));
        state.selectedObject=null;state.selectedObjectIds.clear();renderInspector();draw();
      }else await restoreObjects(snapshot);
      setStatus("Última alteração desfeita.");
    }catch(error){if(redoSnapshot)state.redoStack.pop();state.undoStack.push(snapshot);updateControls();toast("Não foi possível desfazer: "+error.message);}
  }
  async function redoEdit() {
    if(state.readOnly||!state.map||!state.redoStack.length)return;
    const snapshot=state.redoStack.pop(),undoSnapshot=captureObjectsSnapshot();
    if(undoSnapshot)state.undoStack.push(undoSnapshot);
    if(state.undoStack.length>40)state.undoStack.shift();
    updateControls();
    try{
      await restoreObjects(snapshot);
      setStatus("Última alteração refeita.");
    }catch(error){if(undoSnapshot)state.undoStack.pop();state.redoStack.push(snapshot);updateControls();toast("Não foi possível refazer: "+error.message);}
  }
  function selectedObjects() {
    const ids=state.selectedObjectIds.size?state.selectedObjectIds:new Set(state.selectedObject?[state.selectedObject.id]:[]);
    return (state.map?.objects||[]).filter(object=>ids.has(object.id));
  }
  async function nudgeSelection(screenDx,screenDy) {
    if(!state.map)return;
    const selected=selectedObjects(),token=state.selectedToken;
    if(selected.length&&state.canEdit&&!state.readOnly){
      const step=eventStep();const theta=(Number(state.map.rotation)||0)*Math.PI/180;
      const dx=(Math.cos(theta)*screenDx+Math.sin(theta)*screenDy)*step,dy=(-Math.sin(theta)*screenDx+Math.cos(theta)*screenDy)*step;
      const snapshot={mapId:state.map.id,objects:(state.map.objects||[]).map(object=>Object.assign({},object,{metadata:object.metadata&&typeof object.metadata==="object"?Object.assign({},object.metadata):object.metadata}))};
      pushUndo(snapshot);
      const updates=selected.map(object=>{
        if(object.metadata?.type==="light")return {object,x:Math.max(0,Math.min(Number(state.map.width),Number(object.x)+dx)),y:Math.max(0,Math.min(Number(state.map.height),Number(object.y)+dy))};
        const geometry=snapObject({x:Number(object.x)+dx,y:Number(object.y)+dy,asset_id:object.asset_id,asset_name:object.asset_name,asset_category:object.asset_category,rotation:Number(object.rotation)||0},Number(object.width),Number(object.height),Number(object.rotation)||0);
        return {object,x:geometry.x,y:geometry.y};
      });
      for(const item of updates){item.object.x=item.x;item.object.y=item.y;}
      draw();
      try{
        const saved=await persistObjectMovement(updates);
        for(const object of saved.objects||[]){
          const local=state.map.objects.find(item=>item.id===object.id);
          if(local)Object.assign(local,object);
        }
        setStatus(selected.length+" objeto(s) movido(s).");
      }catch(error){
        await loadMapAgain();
        toast("Não foi possível mover a seleção: "+error.message);
      }
      return;
    }
    if(token&&token.can_control){
      const theta=(Number(state.map.rotation)||0)*Math.PI/180,step=eventStep(),dx=(Math.cos(theta)*screenDx+Math.sin(theta)*screenDy)*step,dy=(-Math.sin(theta)*screenDx+Math.cos(theta)*screenDy)*step;
      const original={x:Number(token.x),y:Number(token.y)},x=original.x+dx,y=original.y+dy;token.x=x;token.y=y;draw();
      try{const saved=await api("/api/tabletop/tokens/"+encodeURIComponent(token.id),{method:"PATCH",body:JSON.stringify({x:Math.round(x),y:Math.round(y),expected_x:original.x,expected_y:original.y})});Object.assign(token,saved.token);}
      catch(error){toast(error.message);await loadMapCharacters(state.map.id);}
      return;
    }
    state.panX+=screenDx*48;state.panY+=screenDy*48;draw();scheduleCameraSave();
  }
  function eventStep(){return Math.max(1,Number(state.map?.grid_size)||64);}
  async function persistObjectMovement(moves){
    if(!state.map||!Array.isArray(moves)||!moves.length)throw new Error("Nenhum objeto disponível para movimentação.");
    if(!state.userId)throw new Error("A mesa ainda está sincronizando sua conta. Tente novamente em instantes.");
    const operation={
      operation_id:crypto.randomUUID(),
      actor_id:state.userId,
      map_id:state.map.id,
      moves:moves.map(move=>({id:move.object.id,expected_revision:Number(move.object.revision),x:Math.round(move.x),y:Math.round(move.y)}))
    };
    storePendingMovementOperation(operation);
    try{
      const result=await api("/api/tabletop/maps/"+encodeURIComponent(operation.map_id)+"/objects/movement",{
        method:"PATCH",
        body:JSON.stringify({operation_id:operation.operation_id,moves:operation.moves})
      });
      removePendingMovementOperation(operation.operation_id);
      return result;
    }catch(error){
      if(error.status&&error.status<500)removePendingMovementOperation(operation.operation_id);
      else schedulePendingMovementRetry(operation.map_id);
      throw error;
    }
  }
  function selectAllObjects() {
    if(!state.map)return;
    state.selectedObjectIds=new Set((state.map.objects||[]).map(object=>object.id));
    state.selectedObject=selectedObjects()[0]||null;renderInspector();draw();
  }
  async function copySelection(cut=false) {
    const objects=selectedObjects();
    if(!objects.length)return;
    state.clipboard=objects.map(object=>JSON.parse(JSON.stringify(object)));
    if(cut)await deleteSelection(false);
    else setStatus(objects.length+" objeto(s) copiado(s).");
  }
  async function pasteSelection() {
    if(state.readOnly||!state.map||!state.clipboard.length)return;
    rememberObjects();
    const step=Number(state.map.grid_size)||64,created=[];
    try{
      for(const object of state.clipboard){
        const geometry=tileGridGeometry({x:Number(object.x)+step,y:Number(object.y)+step},object.width,object.height,state.map,{name:object.asset_name||"",category:object.asset_category},Number(object.rotation)||0,true);
        const payload=await api("/api/tabletop/maps/"+encodeURIComponent(state.map.id)+"/objects",{method:"POST",body:JSON.stringify({asset_id:object.asset_id||null,layer_id:object.layer_id,x:geometry.x,y:geometry.y,width:geometry.width,height:geometry.height,rotation:object.rotation,metadata:object.metadata||{}})});
        created.push(Object.assign({},payload.object,{asset_name:object.asset_name,asset_category:object.asset_category,asset_shape:object.asset_shape,file_url:object.file_url}));
      }
      state.map.objects.push(...created);state.selectedObjectIds=new Set(created.map(object=>object.id));state.selectedObject=created[0]||null;renderInspector();draw();setStatus(created.length+" objeto(s) colado(s).");
    }catch(error){toast(error.message);}
  }
  async function deleteSelection(confirmFirst=true) {
    const objects=selectedObjects().filter(object=>!layerIsLocked(object.layer_id));
    if(!objects.length||state.readOnly)return;
    if(confirmFirst&&!confirm("Excluir "+objects.length+" objeto(s) selecionado(s)?"))return;
    rememberObjects();
    try{
      for(const object of objects)await api("/api/tabletop/objects/"+encodeURIComponent(object.id),{method:"DELETE",body:JSON.stringify({expected_revision:object.revision,operation_id:crypto.randomUUID()})});
      const ids=new Set(objects.map(object=>object.id));
      state.map.objects=state.map.objects.filter(object=>!ids.has(object.id));state.selectedObject=null;state.selectedObjectIds.clear();renderInspector();draw();setStatus(objects.length+" objeto(s) excluído(s).");
    }catch(error){toast(error.message);await loadMapAgain();}
  }
  async function createLightAt(point) {
    if(state.readOnly||!state.map||!state.canEdit)return;
    const layerId=layerFor({category:"ground"});
    if(!layerId)return toast("Este mapa não possui uma camada Ground para a fonte de luz.");
    const lightCount=(state.map.objects||[]).filter(object=>object.metadata?.type==="light").length;
    if(lightCount>=16)return toast("Este mapa já possui o limite de 16 fontes de luz.");
    const x=Math.max(0,Math.min(Number(state.map.width),Number(point.x))),y=Math.max(0,Math.min(Number(state.map.height),Number(point.y)));
    const metadata={type:"light",radius:320,intensity:.85,color:"#fff2c2"};
    rememberObjects();
    try{
      const payload=await api("/api/tabletop/maps/"+encodeURIComponent(state.map.id)+"/objects",{method:"POST",body:JSON.stringify({asset_id:null,layer_id:layerId,x,y,width:24,height:24,rotation:0,metadata})});
      const object=Object.assign({},payload.object,{object_type:"light",asset_name:"Luz",metadata});
      state.map.objects.push(object);state.selectedObject=object;state.selectedObjectIds=new Set([object.id]);state.pendingLightPlacement=false;
      renderInspector();activateInspectorTab("tiles");draw();setStatus("Fonte de luz adicionada. Ajuste alcance e intensidade nas propriedades.");
    }catch(error){state.pendingLightPlacement=false;renderInspector();toast(error.message);}
  }
  async function saveLightSettings() {
    const object=state.selectedObject;if(!object||object.metadata?.type!=="light"||state.readOnly)return;
    const radius=Number($("lightRadius").value),intensity=Number($("lightIntensity").value),color=$("lightColor").value;
    if(!Number.isFinite(radius)||radius<16||radius>8192||!Number.isFinite(intensity)||intensity<.05||intensity>1||!/^#[0-9a-f]{6}$/i.test(color))return toast("Alcance (16–8192) ou intensidade (0,05–1) inválidos.");
    const metadata=Object.assign({},object.metadata,{radius,intensity,color});
    try{rememberObjects();const saved=await api("/api/tabletop/objects/"+encodeURIComponent(object.id),{method:"PATCH",body:JSON.stringify({expected_revision:object.revision,metadata})});Object.assign(object,saved.object,{metadata});draw();renderInspector();setStatus("Fonte de luz atualizada.");}
    catch(error){toast(error.message);}
  }
  async function createTextObject() {
    if(state.readOnly||!state.map)return;
    const text=prompt("Texto da caixa:","Novo texto");
    if(text===null||!text.trim())return;
    const step=Number(state.map.grid_size)||64,point=screenToWorld(viewport.getBoundingClientRect().left+viewport.clientWidth/2,viewport.getBoundingClientRect().top+viewport.clientHeight/2);
    const layerId=state.map.layers?.[0]?.id;if(!layerId)return toast("Este mapa não possui uma camada.");
    const lines=text.split(String.fromCharCode(10)),fontSize=32,width=Math.min(4096,Math.max(step,Math.ceil(Math.max(...lines.map(line=>line.length),1)*fontSize*.55/step)*step)),height=Math.min(4096,Math.max(step,Math.ceil(lines.length*fontSize*1.2/step)*step));
    const geometry=tileGridGeometry(point,width,height,state.map,{name:"Texto"});
    rememberObjects();
    try{
      const payload=await api("/api/tabletop/maps/"+encodeURIComponent(state.map.id)+"/objects",{method:"POST",body:JSON.stringify({asset_id:null,layer_id:layerId,x:geometry.x,y:geometry.y,width:geometry.width,height:geometry.height,rotation:0,metadata:{type:"text",text,fontSize,color:"#111111",align:"left"}})});
      const object=Object.assign({},payload.object,{object_type:"text",metadata:{type:"text",text,fontSize,color:"#111111",align:"left"}});
      state.map.objects.push(object);state.selectedObject=object;state.selectedObjectIds=new Set([object.id]);renderInspector();draw();setStatus("Caixa de texto criada.");
    }catch(error){toast(error.message);}
  }
  async function editSelectedText() {
    const object=state.selectedObject;if(!object||object.metadata?.type!=="text"||state.readOnly)return;
    const text=prompt("Editar texto:",object.metadata.text||"");if(text===null)return;
    rememberObjects();
    try{const metadata=Object.assign({},object.metadata,{text});const payload=await api("/api/tabletop/objects/"+encodeURIComponent(object.id),{method:"PATCH",body:JSON.stringify({expected_revision:object.revision,metadata})});Object.assign(object,payload.object);renderInspector();draw();}
    catch(error){toast(error.message);}
  }
  async function placeAsset(asset,point,options={}) {
    if(state.readOnly||!state.map)return null;
    if(asset?.category==="background"){toast("Backgrounds são aplicados nas configurações do mapa, não posicionados como tiles.");return null;}
    const mapId=options.mapId||state.map.id;
    const map=state.maps.find(item=>item.id===mapId);
    if(!map)return null;
    const layerId=map.layers?.find(layer=>layer.category===asset.category)?.id||map.layers?.[0]?.id;
    if(!layerId)throw new Error("Este mapa não possui uma camada disponível.");
    const requestedWidth=Number(options.width)||(state.selectedAsset?.id===asset.id?Number(state.brushWidth):0)||Number(asset.metadata?.tile_width)||Number(asset.width);
    const requestedHeight=Number(options.height)||(state.selectedAsset?.id===asset.id?Number(state.brushHeight):0)||Number(asset.metadata?.tile_height)||Number(asset.height);
    const geometry=tileGridGeometry(point,requestedWidth,requestedHeight,map,asset);
    const {x,y,width,height}=geometry;
    try {
      rememberObjects();
      const payload=await api("/api/tabletop/maps/"+encodeURIComponent(mapId)+"/objects",{method:"POST",body:JSON.stringify({asset_id:asset.id,layer_id:layerId,x:Math.round(x),y:Math.round(y),width,height,rotation:0})});
      const object=Object.assign({},payload.object,{asset_name:asset.name,asset_category:asset.category,asset_shape:asset.shape});
      if(state.map?.id===mapId){
        state.map.objects=state.map.objects.filter(item=>item.id===object.id||!tileObjectsOverlap(item,object));
        if(!state.map.objects.some(item=>item.id===object.id))state.map.objects.push(object);
        if(options.select!==false){state.selectedObject=object;state.selectedAsset=null;renderLibrary();renderInspector();}
        if(options.render!==false)draw();
      }
      if(options.select!==false)setStatus("Tile posicionado.");
      return object;
    } catch(error) {
      if(options.silent)throw error;
      toast(error.message);
      return null;
    }
  }
  function brushPosition(point,drag) {
    const geometry=tileGridGeometry(point,drag.width,drag.height,drag.map,drag.asset,0,drag.snapToGrid);
    return {x:Math.round(geometry.x),y:Math.round(geometry.y)};
  }
  function brushSpacingWorld(drag) {
    const base=Math.max(16,Math.max(drag.width,drag.height)*(drag.spacing/100));
    // Quando encaixado, a distância entre marcas também é múltipla da grade.
    return drag.gridStep>0?Math.max(drag.gridStep,Math.ceil(base/drag.gridStep)*drag.gridStep):base;
  }
  function enqueueBrushPoint(drag,point) {
    if(drag.placements.length>=250)return;
    const position=brushPosition(point,drag);
    const key=position.x+":"+position.y;
    if(drag.lastKey===key)return;
    const candidate={asset_id:drag.asset.id,x:position.x,y:position.y,width:drag.width,height:drag.height,rotation:0};
    if(drag.placements.some(item=>tileObjectsOverlap(Object.assign({asset_id:drag.asset.id},item),candidate)))return;
    drag.lastKey=key;
    drag.placements.push({x:position.x,y:position.y,width:drag.width,height:drag.height,rotation:0});
  }
  function enqueueBrushSegment(drag,point) {
    const dx=point.x-drag.lastRawPoint.x,dy=point.y-drag.lastRawPoint.y;
    const distance=Math.hypot(dx,dy),spacing=brushSpacingWorld(drag);
    if(distance>=spacing){
      const steps=Math.floor(distance/spacing),ux=dx/distance,uy=dy/distance;
      for(let i=1;i<=steps&&drag.placements.length<250;i++){
        const offset=spacing*i;
        enqueueBrushPoint(drag,{x:drag.lastRawPoint.x+ux*offset,y:drag.lastRawPoint.y+uy*offset});
      }
      drag.lastRawPoint={x:drag.lastRawPoint.x+ux*spacing*steps,y:drag.lastRawPoint.y+uy*spacing*steps};
    }
  }
  function beginBrush(point) {
    const width=Number($("brushWidth").value),height=Number($("brushHeight").value),spacing=100;
    const minimumWidth=state.selectedAsset?.category==="door"?8:16;
    if(!state.selectedAsset||state.selectedAsset.category==="background"||!Number.isFinite(width)||!Number.isFinite(height)||width<minimumWidth||height<16||width>4096||height>4096||spacing!==100)return toast("Confira a imagem, as dimensões e o espaçamento do pincel.");
    // Dimensões maiores que o mapa são reduzidas pela geometria do tile;
    // não devem impedir o uso do pincel antes desse ajuste.
    const snapToGrid=$("brushSnapToGrid").checked;
    const geometry=tileGridGeometry(point,width,height,state.map,state.selectedAsset,0,snapToGrid);
    const gridStep=geometry.gridStep;
    const drag={mode:"paint",mapId:state.map.id,map:state.map,asset:state.selectedAsset,layerId:layerFor(state.selectedAsset),width:geometry.width,height:geometry.height,spacing,gridStep,lastRawPoint:{x:point.x,y:point.y},lastKey:null,placements:[],snapToGrid};
    state.brushWidth=geometry.width;state.brushHeight=geometry.height;
    $("brushWidth").value=geometry.width;$("brushHeight").value=geometry.height;
    enqueueBrushPoint(drag,point);
    return drag;
  }
  async function commitBrush(drag) {
    if(!drag.placements.length)return setStatus("Nenhuma peça foi aplicada.");
    if(state.map?.id!==drag.mapId)return;
    if(!drag.layerId)return toast("Este mapa não possui uma camada disponível.");
    try {
      const undoSnapshot=captureObjectsSnapshot();
      state.previewPlacements={asset:drag.asset,placements:drag.placements};draw();
      const result=await api("/api/tabletop/maps/"+encodeURIComponent(drag.mapId)+"/objects/batch",{
        method:"POST",
        body:JSON.stringify({asset_id:drag.asset.id,layer_id:drag.layerId,placements:drag.placements})
      });
      state.previewPlacements=null;
      if(state.map?.id===drag.mapId){
        pushUndo(undoSnapshot);
        for(const row of result.objects||[]){
          const object=Object.assign({},row,{asset_name:drag.asset.name,asset_category:drag.asset.category,asset_shape:drag.asset.shape});
          state.map.objects=state.map.objects.filter(item=>item.id===object.id||!tileObjectsOverlap(item,object));
          if(!state.map.objects.some(item=>item.id===object.id))state.map.objects.push(object);
        }
        state.previewPlacements=null;draw();updateControls();
      }
      setStatus("Pincel aplicado: "+(result.objects||[]).length+" peças.");
    }catch(error){state.previewPlacements=null;draw();toast(error.message);setStatus("Não foi possível aplicar o pincel.");}
  }
  function pointerDown(event) {
    if((embeddedMode&&!state.canEdit)||!state.map)return;
    const point=screenToWorld(event.clientX,event.clientY),tokenHit=hitTestToken(point);
    const objectAtPoint=hitTest(point);
    const isDoor=objectAtPoint?.asset_category==="door";
    if(!state.canEdit&&state.cameraMode!=="free"&&!tokenHit&&!isDoor)return;
    if(state.mapPointPicker&&event.button===0){
      if(point.x<0||point.y<0||point.x>Number(state.map.width)||point.y>Number(state.map.height)){setStatus("CLIQUE DENTRO DOS LIMITES DO MAPA.");return;}
      const picker=state.mapPointPicker;state.mapPointPicker=null;
      picker({x:Math.round(point.x),y:Math.round(point.y),mapId:state.map.id});
      return;
    }
    viewport.setPointerCapture(event.pointerId);
    if(gameMode){
      if(event.button===0){
        if(tokenHit&&(state.canEdit||tokenHit.can_control)){
          state.selectedToken=tokenHit;state.gameSelectedTokenId=tokenHit.id;
          state.pointer={id:event.pointerId,mode:"game-token-drag",tokenId:tokenHit.id,originX:Number(tokenHit.x),originY:Number(tokenHit.y),offsetX:Number(tokenHit.x)-point.x,offsetY:Number(tokenHit.y)-point.y};
          renderCharacterTools();draw();return;
        }
        if(!tokenHit){
          const objectHit=hitTest(point);
          if(objectHit&&objectHit.asset_category==="door"){
            state.selectedObject=objectHit;state.selectedObjectIds=new Set([objectHit.id]);
            window.dispatchEvent(new Event("anitope:tabletop:selection"));
            window.dispatchEvent(new Event("anitope:tabletop:interact"));
            return;
          }
          const selectedToken=state.tokens.find(token=>token.id===state.gameSelectedTokenId)||state.selectedToken;
          if(selectedToken&&(state.canEdit||selectedToken.can_control)){
            state.pointer={id:event.pointerId,mode:"game-destination",tokenId:selectedToken.id,destination:point,startClientX:event.clientX,startClientY:event.clientY};
            return;
          }
        }
        state.pointer={id:event.pointerId,mode:"pan",startClientX:event.clientX,startClientY:event.clientY,originPanX:state.panX,originPanY:state.panY};
        return;
      }
      if(event.button===2){
        if(tokenHit&&(state.canEdit||tokenHit.can_control)){
          state.selectedToken=tokenHit;state.gameSelectedTokenId=tokenHit.id;
          state.pointer={id:event.pointerId,mode:"game-token-drag",tokenId:tokenHit.id,originX:Number(tokenHit.x),originY:Number(tokenHit.y),offsetX:Number(tokenHit.x)-point.x,offsetY:Number(tokenHit.y)-point.y};
          renderCharacterTools();draw();return;
        }
        const objectHit=hitTest(point);
        if(objectHit&&state.canEdit){
          if(layerIsLocked(objectHit.layer_id)){toast("Esta camada está bloqueada.");return;}
          state.pointer={id:event.pointerId,mode:"game-object-drag",object:objectHit,originX:Number(objectHit.x),originY:Number(objectHit.y),offsetX:Number(objectHit.x)-point.x,offsetY:Number(objectHit.y)-point.y};
          return;
        }
      }
      return;
    }
    if(state.activeTool==="move"){
      if(event.button===0){
        state.pointer={id:event.pointerId,mode:"pan",startClientX:event.clientX,startClientY:event.clientY,originPanX:state.panX,originPanY:state.panY};
        return;
      }
      if(event.button===2&&!state.readOnly){
        if(tokenHit){
          state.selectedToken=tokenHit;state.selectedObject=null;state.selectedObjectIds.clear();
          state.pointer={id:event.pointerId,mode:"moveToken",tokenId:tokenHit.id,originX:Number(tokenHit.x),originY:Number(tokenHit.y),startX:point.x,startY:point.y,moved:false};
          renderCharacterTools();renderInspector();draw();return;
        }
        const hit=hitTest(point);
        if(hit){
          if(layerIsLocked(hit.layer_id)){toast("Esta camada está bloqueada.");return;}
          state.selectedObject=hit;state.selectedObjectIds=new Set([hit.id]);state.selectedToken=null;
          state.pointer={id:event.pointerId,mode:"move",object:hit,originX:Number(hit.x),originY:Number(hit.y),startX:point.x,startY:point.y,moved:false,snapshot:{mapId:state.map.id,objects:(state.map.objects||[]).map(object=>Object.assign({},object,{metadata:object.metadata&&typeof object.metadata==="object"?Object.assign({},object.metadata):object.metadata}))}};
          renderInspector();renderCharacterTools();draw();return;
        }
      }
      return;
    }
    if(state.activeTool==="light"&&event.button===0&&!state.readOnly){
      const hit=(state.map.objects||[]).slice().reverse().find(object=>object.metadata?.type==="light"&&Math.hypot(point.x-Number(object.x),point.y-Number(object.y))<=20);
      if(hit){
        if(layerIsLocked(hit.layer_id)){toast("Esta camada está bloqueada.");return;}
        state.selectedObject=hit;state.selectedObjectIds=new Set([hit.id]);state.pointer={id:event.pointerId,mode:"light-move",object:hit,originX:Number(hit.x),originY:Number(hit.y),moved:false,snapshot:{mapId:state.map.id,objects:(state.map.objects||[]).map(object=>Object.assign({},object,{metadata:object.metadata&&typeof object.metadata==="object"?Object.assign({},object.metadata):object.metadata}))}};
        renderInspector();draw();return;
      }
      const count=(state.map.objects||[]).filter(object=>object.metadata?.type==="light").length;
      if(count>=16){toast("Este mapa já possui o limite de 16 fontes de luz.");return;}
      const previewLight={x:point.x,y:point.y,width:24,height:24,metadata:{type:"light",radius:320,intensity:.85,color:"#fff2c2"}};
      state.pointer={id:event.pointerId,mode:"light-create",point,previewLight,moved:false};draw();return;
    }
    if(event.button!==0||state.activeTool==="move"){
      state.pointer={id:event.pointerId,mode:"pan",startClientX:event.clientX,startClientY:event.clientY,originPanX:state.panX,originPanY:state.panY};return;
    }
    if(state.eraserEnabled&&!state.readOnly&&event.button===0){
      state.pointer={id:event.pointerId,mode:"erase"};
      eraseObjectAt(point);
      return;
    }
    if(tokenHit) {
      state.selectedToken=tokenHit;state.selectedObject=null;state.selectedObjectIds.clear();state.selectedAsset=null;
      state.pointer={id:event.pointerId,mode:"select",startX:point.x,startY:point.y,moved:false};
      renderCharacterTools();renderInspector();activateInspectorTab("characters");draw();return;
    }
    if(state.brushEnabled&&state.selectedAsset&&!state.readOnly&&event.button===0){
      const brush=beginBrush(point);
      if(brush)brush.id=event.pointerId;
      state.pointer=brush;
      if(brush)draw();
      return;
    }
    const hit=hitTest(point);
    if(hit) {
      if(event.ctrlKey||event.metaKey){
        if(state.selectedObjectIds.has(hit.id))state.selectedObjectIds.delete(hit.id);else state.selectedObjectIds.add(hit.id);
        state.selectedObject=state.selectedObjectIds.has(hit.id)?hit:(state.map.objects.find(object=>state.selectedObjectIds.has(object.id))||null);
        state.selectedAsset=null;state.selectedToken=null;
        state.pointer={id:event.pointerId,mode:"select",startX:point.x,startY:point.y,moved:false};
      }else{
        if(!state.selectedObjectIds.has(hit.id))state.selectedObjectIds=new Set([hit.id]);
        state.selectedObject=hit;state.selectedAsset=null;state.selectedToken=null;
        const movable=selectedObjects().filter(object=>!layerIsLocked(object.layer_id));
        state.pointer={id:event.pointerId,mode:"move-selection",startX:point.x,startY:point.y,lastX:point.x,lastY:point.y,moved:false,
          origins:movable.map(object=>({object, x:Number(object.x), y:Number(object.y)})),
          snapshot:{mapId:state.map.id,objects:(state.map.objects||[]).map(object=>Object.assign({},object,{metadata:object.metadata&&typeof object.metadata==="object"?Object.assign({},object.metadata):object.metadata}))}};
      }
      renderLibrary();renderInspector();activateInspectorTab("tiles");draw();return;
    }
    if(state.selectedAsset&&!state.readOnly&&event.button===0) {
      state.pointer={id:event.pointerId,mode:"place",point,startClientX:event.clientX,startClientY:event.clientY};return;
    }
    state.selectedToken=null;
    if(!state.readOnly&&event.button===0){
      const additive=Boolean(event.ctrlKey||event.metaKey);
      state.selectedObject=null;
      if(!additive)state.selectedObjectIds.clear();
      state.pointer={id:event.pointerId,mode:"select-box",startX:point.x,startY:point.y,currentX:point.x,currentY:point.y,additive,previousIds:new Set(state.selectedObjectIds)};
      return;
    }
    state.selectedObject=null;state.selectedObjectIds.clear();renderInspector();renderCharacterTools();draw();
  }
  function pointerMove(event) {
    if(!state.map)return;
    const point=screenToWorld(event.clientX,event.clientY);
    state.cursorWorldPoint={x:point.x,y:point.y};state.cursorInsideViewport=true;
    state.cursorMapPoint={x:point.x-Number(state.map.width)/2,y:Number(state.map.height)/2-point.y};
    const cursorPosition=$("cursorPosition");if(cursorPosition)cursorPosition.textContent="X: "+Math.round(state.cursorMapPoint.x)+"  -  Y: "+Math.round(state.cursorMapPoint.y);
    if(!state.pointer){
      const hovered=hitTest(point),nextHovered=hovered?.asset_category==="window"?hovered.id:null;
      if(state.hoveredObjectId!==nextHovered){state.hoveredObjectId=nextHovered;draw();}
    }
    const drag=state.pointer;if(!drag||drag.id!==event.pointerId)return;
    if(drag.mode==="paint"){
      if(state.map?.id===drag.mapId){enqueueBrushSegment(drag,point);scheduleDraw();}
      return;
    }
    if(drag.mode==="erase"){eraseObjectAt(point);return;}
    if(drag.mode==="light-create"){
      drag.point=point;drag.previewLight.x=point.x;drag.previewLight.y=point.y;scheduleDraw();return;
    }
    if(drag.mode==="game-token-drag"){
      const token=state.tokens.find(item=>item.id===drag.tokenId);
      if(token){
        const nextX=point.x+drag.offsetX,nextY=point.y+drag.offsetY;
        if(tokenPathIsClear(token,nextX,nextY)){token.x=nextX;token.y=nextY;scheduleDraw();}
      }
      return;
    }
    if(drag.mode==="game-object-drag"){
      const proposed=snapObject(Object.assign({},drag.object,{x:point.x+drag.offsetX,y:point.y+drag.offsetY}),Number(drag.object.width),Number(drag.object.height),Number(drag.object.rotation)||0);
      drag.object.x=proposed.x;drag.object.y=proposed.y;scheduleDraw();return;
    }
    if(drag.mode==="light-move"){
      drag.object.x=Math.max(0,Math.min(Number(state.map.width),point.x));drag.object.y=Math.max(0,Math.min(Number(state.map.height),point.y));drag.moved=Math.hypot(drag.object.x-drag.originX,drag.object.y-drag.originY)>1;scheduleDraw();return;
    }
    if(drag.mode==="select-box"){
      drag.currentX=point.x;drag.currentY=point.y;
      scheduleDraw();return;
    }
    if(drag.mode==="move-selection"){
      const dx=point.x-drag.startX,dy=point.y-drag.startY;
      if(Math.hypot(dx,dy)>1)drag.moved=true;
      for(const origin of drag.origins){
        const proposed=snapObject(Object.assign({},origin.object,{x:origin.x+dx,y:origin.y+dy}),Number(origin.object.width),Number(origin.object.height),Number(origin.object.rotation)||0);
        origin.object.x=proposed.x;origin.object.y=proposed.y;
      }
      scheduleDraw();return;
    }
    if(drag.mode==="place"&&Math.hypot(event.clientX-drag.startClientX,event.clientY-drag.startClientY)>8){drag.mode="pan";drag.startClientX=drag.startClientX;drag.startClientY=drag.startClientY;drag.originPanX=state.panX;drag.originPanY=state.panY;}
    if(drag.mode==="pan"&&(state.cameraMode==="free"||state.canEdit)) {state.panX=drag.originPanX+(event.clientX-drag.startClientX);state.panY=drag.originPanY+(event.clientY-drag.startClientY);scheduleDraw();}
    if(drag.mode==="move"&&state.selectedObject) {
      const proposed=snapObject(Object.assign({},state.selectedObject,{x:drag.originX+(point.x-drag.startX),y:drag.originY+(point.y-drag.startY)}),Number(state.selectedObject.width),Number(state.selectedObject.height),Number(state.selectedObject.rotation)||0);
      state.selectedObject.x=proposed.x;state.selectedObject.y=proposed.y;drag.moved=true;scheduleDraw();
    }
    if(drag.mode==="moveToken"&&state.selectedToken) {
      const nextX=drag.originX+(point.x-drag.startX),nextY=drag.originY+(point.y-drag.startY);
      if(tokenPathIsClear(state.selectedToken,nextX,nextY,true)){state.selectedToken.x=nextX;state.selectedToken.y=nextY;drag.moved=true;scheduleDraw();}
    }
  }
  async function pointerUp(event) {
    const drag=state.pointer;if(!drag||drag.id!==event.pointerId)return;
    state.pointer=null;
    if(drag.mode==="game-token-drag"){
      const token=state.tokens.find(item=>item.id===drag.tokenId);
      if(!token)return;
      const theater=$("characterTheaterPanel"),theaterRect=theater.getBoundingClientRect();
      if(!theater.hidden&&event.clientY>=theaterRect.top){
        try{await api("/api/tabletop/tokens/"+encodeURIComponent(token.id),{method:"DELETE"});state.tokens=state.tokens.filter(item=>item.id!==token.id);cancelTokenAnimation(token.id);if(state.selectedToken?.id===token.id)state.selectedToken=null;if(state.gameSelectedTokenId===token.id)state.gameSelectedTokenId=null;renderCharacterTools();draw();toast(token.display_name+" guardado na biblioteca.");}
        catch(error){token.x=drag.originX;token.y=drag.originY;toast(error.message);draw();}
        return;
      }
      try{
        const saved=await api("/api/tabletop/tokens/"+encodeURIComponent(token.id),{method:"PATCH",body:JSON.stringify({x:Math.round(token.x),y:Math.round(token.y),expected_x:drag.originX,expected_y:drag.originY})});
        Object.assign(token,saved.token);state.selectedToken=token;state.gameSelectedTokenId=token.id;
        setStatus("PERSONAGEM MOVIMENTADO.");
      }catch(error){
        if(error.status===409)await loadMapCharacters(state.map.id);
        else{token.x=drag.originX;token.y=drag.originY;draw();}
        toast(error.message);setStatus("MOVIMENTO BLOQUEADO.");
      }
      draw();return;
    }
    if(drag.mode==="game-object-drag"){
      try{
        const saved=await persistObjectMovement([{object:drag.object,x:drag.object.x,y:drag.object.y}]);
        Object.assign(drag.object,saved.objects[0]);setStatus("ITEM MOVIMENTADO.");
      }catch(error){
        if(error.status===409)await loadMapAgain();
        else{drag.object.x=drag.originX;drag.object.y=drag.originY;}
        toast(error.message);
      }
      draw();return;
    }
    if(drag.mode==="game-token")return;
    if(drag.mode==="light-create"){await createLightAt(drag.point||screenToWorld(event.clientX,event.clientY));draw();return;}
    if(drag.mode==="light-move"){
      if(!drag.moved){draw();return;}
      pushUndo(drag.snapshot);
      try{
        const saved=await persistObjectMovement([{object:drag.object,x:drag.object.x,y:drag.object.y}]);
        Object.assign(drag.object,saved.objects[0]);state.selectedObject=drag.object;setStatus("Fonte de luz movimentada.");
      }catch(error){
        if(error.status===409)await loadMapAgain();
        else{drag.object.x=drag.originX;drag.object.y=drag.originY;}
        state.undoStack.pop();updateControls();toast(error.message);
      }
      draw();return;
    }
    if(drag.mode==="game-destination"){
      if(Math.hypot(event.clientX-drag.startClientX,event.clientY-drag.startClientY)>8)return;
      const token=state.tokens.find(item=>item.id===drag.tokenId);
      if(token)await moveGameToken(token,drag.destination);
      return;
    }
    if(drag.mode==="paint"){
      if(state.map?.id===drag.mapId)enqueueBrushSegment(drag,screenToWorld(event.clientX,event.clientY));
      const endPoint=screenToWorld(event.clientX,event.clientY);
      const remaining=Math.hypot(endPoint.x-drag.lastRawPoint.x,endPoint.y-drag.lastRawPoint.y);
      if(remaining>=brushSpacingWorld(drag)*.35)enqueueBrushPoint(drag,endPoint);
      await commitBrush(drag);
      return;
    }
    if(drag.mode==="place"&&state.selectedAsset) {
      await placeAsset(state.selectedAsset,drag.point,{width:state.brushWidth||state.selectedAsset.width,height:state.brushHeight||state.selectedAsset.height});return;
    }
    if(drag.mode==="select-box"){
      const left=Math.min(drag.startX,drag.currentX),right=Math.max(drag.startX,drag.currentX),top=Math.min(drag.startY,drag.currentY),bottom=Math.max(drag.startY,drag.currentY);
      const ids=drag.additive?new Set(drag.previousIds):new Set();
      if(Math.abs(right-left)>3||Math.abs(bottom-top)>3){
        for(const object of state.map.objects||[]){
          const halfW=Math.hypot(Number(object.width),Number(object.height))/2;
          if(Number(object.x)+halfW>=left&&Number(object.x)-halfW<=right&&Number(object.y)+halfW>=top&&Number(object.y)-halfW<=bottom)ids.add(object.id);
        }
      }
      state.selectedObjectIds=ids;state.selectedObject=selectedObjects()[0]||null;
      renderInspector();draw();return;
    }
    if(drag.mode==="move-selection"&&drag.moved&&drag.origins?.length){
      pushUndo(drag.snapshot);
      try{
        const saved=await persistObjectMovement(drag.origins.map(origin=>({object:origin.object,x:origin.object.x,y:origin.object.y})));
        for(const object of saved.objects||[]){const local=state.map.objects.find(item=>item.id===object.id);if(local)Object.assign(local,object);}
        state.selectedObject=selectedObjects()[0]||null;setStatus(drag.origins.length+" objeto(s) movido(s).");
      }catch(error){
        await loadMapAgain();toast("Não foi possível mover a seleção: "+error.message);
      }
      renderInspector();draw();return;
    }
    if(drag.mode==="move"&&drag.moved&&drag.object){
      pushUndo(drag.snapshot);
      try{
        const saved=await persistObjectMovement([{object:drag.object,x:drag.object.x,y:drag.object.y}]);
        Object.assign(drag.object,saved.objects[0]);state.selectedObject=drag.object;setStatus("ITEM MOVIMENTADO.");
      }catch(error){
        if(error.status===409)await loadMapAgain();
        else{drag.object.x=drag.originX;drag.object.y=drag.originY;}
        state.undoStack.pop();updateControls();toast(error.message);
      }
    }
    if(drag.mode==="moveToken"&&drag.moved&&state.selectedToken) {
      try {
        const saved=await api("/api/tabletop/tokens/"+encodeURIComponent(state.selectedToken.id),{method:"PATCH",body:JSON.stringify({x:Math.round(state.selectedToken.x),y:Math.round(state.selectedToken.y),expected_x:drag.originX,expected_y:drag.originY,editor_mode:true})});
        Object.assign(state.selectedToken,saved.token);setStatus("Personagem movimentado.");
      } catch(error) {toast(error.message);await loadMapCharacters(state.map.id);}
    }
    if(drag.mode==="pan")scheduleCameraSave();
    draw();
  }
  function cancelTokenAnimation(tokenId) {
    state.tokenAnimationRuns.delete(tokenId);
    state.animatingTokenIds.delete(tokenId);
  }
  function animateTokenPosition(token,targetX,targetY,duration=420) {
    return new Promise(resolve=>{
      const animationId=++state.tokenAnimationSequence;
      const startX=Number(token.x),startY=Number(token.y),started=performance.now();
      state.tokenAnimationRuns.set(token.id,animationId);
      state.animatingTokenIds.add(token.id);
      if(!state.canEdit&&state.cameraMode==="follow"&&state.camera?.target_token_id===token.id)startInertialFollowCamera(token);
      const frame=now=>{
        if(state.tokenAnimationRuns.get(token.id)!==animationId){resolve();return;}
        const progress=Math.min(1,(now-started)/duration),eased=progress<.5?2*progress*progress:1-Math.pow(-2*progress+2,2)/2;
        token.x=startX+(targetX-startX)*eased;token.y=startY+(targetY-startY)*eased;
        // The inertial camera follows independently, with spring acceleration and damping.
        draw();
        if(progress<1)requestAnimationFrame(frame);
        else{
          if(state.tokenAnimationRuns.get(token.id)===animationId){
            state.tokenAnimationRuns.delete(token.id);
            state.animatingTokenIds.delete(token.id);
          }
          resolve();
        }
      };
      requestAnimationFrame(frame);
    });
  }
  async function moveGameToken(token,point) {
    if(!(state.canEdit||token?.can_control)||!token)return;
    const targetX=Math.max(Number(token.width)/2,Math.min(Number(state.map.width)-Number(token.width)/2,Math.round(point.x)));
    const targetY=Math.max(Number(token.height)/2,Math.min(Number(state.map.height)-Number(token.height)/2,Math.round(point.y)));
    const original={x:Number(token.x),y:Number(token.y)};
    if(Math.hypot(targetX-original.x,targetY-original.y)<1)return;
    const destination=resolveTokenMovementPoint(token,targetX,targetY);
    if(Math.hypot(destination.x-original.x,destination.y-original.y)<1){
      setStatus("COLISÃO DETECTADA.");
      return;
    }
    setStatus("MOVENDO "+(token.display_name||token.sheet_name||"PERSONAGEM")+"...");
    const movementMapId=state.map.id;
    try{
      await animateTokenPosition(token,destination.x,destination.y);
      if(!state.map||state.map.id!==movementMapId||!state.tokens.some(item=>item.id===token.id))return;
      const saved=await api("/api/tabletop/tokens/"+encodeURIComponent(token.id),{method:"PATCH",body:JSON.stringify({x:Math.round(destination.x),y:Math.round(destination.y),expected_x:original.x,expected_y:original.y})});
      if(!state.map||state.map.id!==movementMapId||!state.tokens.some(item=>item.id===token.id))return;
      Object.assign(token,saved.token);
      state.selectedToken=token;state.gameSelectedTokenId=token.id;renderCharacterTools();draw();setStatus("MOVIMENTO CONCLUÍDO.");
    }catch(error){
      if(state.map?.id===movementMapId&&state.tokens.some(item=>item.id===token.id)){
        if(error.status===409)await loadMapCharacters(movementMapId);
        else await animateTokenPosition(token,original.x,original.y);
      }
      toast(error.message);setStatus(error.status===409?"MOVIMENTO ATUALIZADO PELO SERVIDOR.":"MOVIMENTO NÃO REALIZADO.");
    }
  }
  async function loadMapAgain() {
    try {const payload=await api(campaignUrl());state.maps=payload.maps||[];state.assets=payload.assets||[];const id=state.map?.id;renderMapSelect();renderLibrary();if(id)selectMap(id);}
    catch(error){toast(error.message);}
  }
  function zoomAt(factor,clientX,clientY) {
    if(!state.map)return;
    const before=screenToWorld(clientX,clientY),next=Math.max(.08,Math.min(4,state.zoom*factor));
    const rect=viewport.getBoundingClientRect(),angle=(Number(state.map.rotation)||0)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
    const x=before.x-state.map.width/2,y=before.y-state.map.height/2;
    const rotatedX=c*x-s*y,rotatedY=s*x+c*y;
    state.zoom=next;state.panX=clientX-rect.left-rect.width/2-next*rotatedX;state.panY=clientY-rect.top-rect.height/2-next*rotatedY;
    updateControls();draw();scheduleCameraSave();
  }
  function createMap() {
    if(state.readOnly)return;
    $("newMapDialog").hidden=false;$("newMapName").focus();$("newMapName").select();
  }
  function finishMapMutation(){
    state.mapMutationPending=false;
    renderTransmissionView();
    if(state.mapRefreshPending){
      state.mapRefreshPending=false;
      if(state.transmitting)void refreshCampaignData(false,true);
    }
  }
  async function submitNewMap(event) {
    event.preventDefault();
    if(state.readOnly||state.mapMutationPending)return;
    const form=$("newMapForm"),submit=form.querySelector('button[type="submit"]');
    const name=$("newMapName").value.trim()||"Novo mapa",[width,height]=$("newMapSize").value.split("x").map(Number),grid_size=Number($("newMapGrid").value);
    state.mapMutationPending=true;if(submit)submit.disabled=true;renderTransmissionView();setStatus("CRIANDO MAPA…");
    try {
      const payload=await api(campaignUrl("/maps"),{method:"POST",body:JSON.stringify({name,width,height,grid_size})});
      if(!payload.map?.id)throw new Error("O servidor não retornou o mapa criado.");
      if(!state.maps.some(map=>map.id===payload.map.id))state.maps.push(payload.map);
      $("newMapDialog").hidden=true;
      selectMap(payload.map.id);
      renderMapSelect();updateControls();draw();
      if(!state.transmitting)await persistLocalSnapshotOnly();
      toast("Mapa criado e selecionado.");setStatus("MAPA CRIADO: "+payload.map.name);
    }
    catch(error){toast(error.message);setStatus("FALHA AO CRIAR MAPA: "+error.message);}
    finally{if(submit)submit.disabled=false;finishMapMutation();}
  }
  async function updateMap(patch) {
    if(!state.map||state.readOnly)return;
    try {
      const payload=await api(currentMapUrl(),{method:"PATCH",body:JSON.stringify(patch)});
      if(["grid_size","width","height"].some(key=>Object.prototype.hasOwnProperty.call(patch,key))){
        await loadMapAgain();
      }else{
        Object.assign(state.map,payload.map);renderInspector();updateControls();draw();
      }
      setStatus("Configurações do mapa salvas.");
    }catch(error){toast(error.message);}
  }
  async function rotateMap(amount) {
    if(!state.map||state.readOnly)return;
    await updateMap({rotation:((Number(state.map.rotation)+amount)%360+360)%360});
  }
  async function uploadFile(file,category,shape,name) {
    if(!file)return;
    if(file.size>10*1024*1024)return toast("O arquivo excede o limite de 10 MB.");
    if(!["image/png","image/jpeg","image/webp"].includes(file.type))return toast("Use uma imagem PNG, JPEG ou WebP.");
    let bitmap;
    try {bitmap=await createImageBitmap(file);}catch{return toast("Não foi possível abrir esta imagem.");}
    const width=bitmap.width,height=bitmap.height;bitmap.close();
    if(width<16||height<16||width>4096||height>4096)return toast("As dimensões devem ficar entre 16×16 e 4096×4096 pixels.");
    const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]);reader.onerror=()=>reject(new Error("Falha ao ler a imagem."));reader.readAsDataURL(file);});
    try {
      setStatus("Enviando tile para a biblioteca…");
      const payload=await api(campaignUrl("/assets"),{method:"POST",body:JSON.stringify({name:name||file.name.replace(/\.[^.]+$/,""),original_name:file.name,mime_type:file.type,category,shape,base64})});
      state.assets.unshift(payload.asset);state.selectedAsset=payload.asset;renderLibrary();renderInspector();setStatus("Tile importado e armazenado.");toast("Tile importado.");
    } catch(error){setStatus(error.message);toast(error.message);}
  }
  function openImport(file) {
    state.pendingFile=file;
    $("tileName").value=file.name.replace(/\.[^.]+$/,"");
    $("importFileInfo").textContent=file.name+"  -  "+Math.round(file.size/1024)+" KB";
    $("importDialog").hidden=false;
  }
  function closeImport() {$("importDialog").hidden=true;state.pendingFile=null;}
  async function blobFile(blob,name) {return new File([blob],name,{type:blob.type||"image/png"});}
  function patternCategory() {
    const filter=$("categoryFilter").value;
    const allowed=["ground","wall","door","window","decoration","custom"];
    if(allowed.includes(filter))return filter;
    const selected=state.selectedAsset?.category;
    return allowed.includes(selected)?selected:"ground";
  }
  async function createChess() {
    if(state.readOnly)return;
    const category=patternCategory();
    const size=256,c=document.createElement("canvas");c.width=size;c.height=size;const cctx=c.getContext("2d"),a=$("chessColorA").value,b=$("chessColorB").value,cell=128;
    // Asset canônico: exatamente quatro áreas sólidas (128×128), sem
    // linhas, subcélulas ou grade desenhada dentro da imagem.
    cctx.fillStyle=a;cctx.fillRect(0,0,cell,cell);cctx.fillRect(cell,cell,cell,cell);
    cctx.fillStyle=b;cctx.fillRect(cell,0,cell,cell);cctx.fillRect(0,cell,cell,cell);
    const blob=await new Promise(resolve=>c.toBlob(resolve,"image/png"));
    await uploadFile(await blobFile(blob,"padrao-xadrez-2x2-v2.png"),category,"square","Padrão Xadrez 2×2 (256px)");
  }
  function drawContainedTileImage(context,image,x,y,width,height) {
    const sourceWidth=Number(image?.naturalWidth||image?.width),sourceHeight=Number(image?.naturalHeight||image?.height);
    if(![sourceWidth,sourceHeight,width,height].every(Number.isFinite)||sourceWidth<=0||sourceHeight<=0||width<=0||height<=0)return false;
    const scale=Math.min(width/sourceWidth,height/sourceHeight);
    const drawWidth=sourceWidth*scale,drawHeight=sourceHeight*scale;
    context.drawImage(image,x+(width-drawWidth)/2,y+(height-drawHeight)/2,drawWidth,drawHeight);
    return true;
  }
  async function createCustomPattern() {
    if(state.readOnly)return;
    const a=state.assets.find(item=>item.id===$("customTileA").value),b=state.assets.find(item=>item.id===$("customTileB").value);
    if(!a||!b)return toast("Selecione duas imagens importadas.");
    try {
      const [ia,ib]=await Promise.all([ensureImage(a),ensureImage(b)]);
      const c=document.createElement("canvas");c.width=256;c.height=256;const cctx=c.getContext("2d"),cell=64;
      for(let y=0;y<4;y++)for(let x=0;x<4;x++){
        const image=(x+y)%2?ia:ib;
        drawContainedTileImage(cctx,image,x*cell,y*cell,cell,cell);
      }
      const blob=await new Promise(resolve=>c.toBlob(resolve,"image/png"));
      await uploadFile(await blobFile(blob,"padrao-personalizado.png"),patternCategory(),"square","Padrão Personalizado");
    } catch(error){toast(error.message);}
  }
  async function moveSelectedObjectLayer(){
    const object=state.selectedObject,targetLayerId=$("objectLayerSelect").value;
    const targetLayer=state.map?.layers?.find(layer=>layer.id===targetLayerId);
    if(!object||!targetLayer||state.readOnly||targetLayer.locked||targetLayer.id===object.layer_id)return;
    if(layerIsLocked(object.layer_id))return toast("Desbloqueie a camada atual antes de mover este objeto.");
    rememberObjects();
    try{
      const payload=await api("/api/tabletop/objects/"+encodeURIComponent(object.id),{method:"PATCH",body:JSON.stringify({expected_revision:object.revision,layer_id:targetLayer.id})});
      Object.assign(object,payload.object);
      renderInspector();draw();toast("Objeto movido para "+targetLayer.name+".");
    }catch(error){
      if(error.status===409){await loadMapAgain();toast("A camada ou o objeto mudou em outra sessão. O estado atualizado foi carregado.");}
      else toast(error.message);
    }
  }
  function rotateSelectedObject(amount) {
    const object=state.selectedObject;if(!object||state.readOnly||layerIsLocked(object.layer_id))return;
    if(!objectCanRotate(object))return toast("A rotação não está disponível para esta categoria de tile.");
    const input=$("objectRotation");input.value=String(((Number(input.value||object.rotation)+amount)%360+360)%360);
    saveObject();
  }
  async function saveObject() {
    const object=state.selectedObject;if(!object||state.readOnly)return;
    const width=Number($("objectWidth").value),height=Number($("objectHeight").value),rotation=objectCanRotate(object)?Number($("objectRotation").value):(Number(object.rotation)||0),minimumWidth=object.asset_category==="door"?8:16;
    if(![width,height,rotation].every(Number.isFinite)||width<minimumWidth||height<16||width>4096||height>4096||rotation<0||rotation>359)return toast("Confira as dimensões e a rotação do tile.");
    try {rememberObjects();const g=snapObject(object,width,height,rotation);const payload=await api("/api/tabletop/objects/"+encodeURIComponent(object.id),{method:"PATCH",body:JSON.stringify({expected_revision:object.revision,x:Math.round(g.x),y:Math.round(g.y),width:g.width,height:g.height,rotation})});Object.assign(object,payload.object);renderInspector();draw();toast("Tile atualizado.");}
    catch(error){toast(error.message);}
  }
  async function eraseObjectAt(point) {
    if(!state.map||state.readOnly||!state.eraserEnabled)return;
    const object=hitTest(point);
    if(!object||layerIsLocked(object.layer_id)||state.eraserPending.has(object.id))return;
    state.eraserPending.add(object.id);
    try {
      rememberObjects();
      await api("/api/tabletop/objects/"+encodeURIComponent(object.id),{method:"DELETE",body:JSON.stringify({expected_revision:object.revision,operation_id:crypto.randomUUID()})});
      if(state.map?.objects)state.map.objects=state.map.objects.filter(item=>item.id!==object.id);
      if(state.selectedObject?.id===object.id)state.selectedObject=null;
      renderInspector();draw();
      setStatus("Tile removido pela borracha.");
    } catch(error) {toast(error.message);}
    finally {state.eraserPending.delete(object.id);}
  }
  async function deleteSelectedObject() {return deleteSelection(true);}
  $("mapSelect").addEventListener("change",event=>selectMap(event.target.value));
  $("newMapButton").addEventListener("click",createMap);
  $("newMapForm").addEventListener("submit",submitNewMap);
  $("cancelNewMap").addEventListener("click",()=>{$("newMapDialog").hidden=true;});
  $("emptyCreateMap").addEventListener("click",createMap);
  $("renameMapButton").addEventListener("click",()=>{if(!state.map)return;const name=prompt("Novo nome:",state.map.name);if(name!==null)updateMap({name});});
  $("deleteMapButton").addEventListener("click",async()=>{
    if(!state.map||state.mapMutationPending||!confirm("Excluir este mapa e todos os seus elementos?"))return;
    const deletedId=state.map.id,button=$("deleteMapButton");state.mapMutationPending=true;button.disabled=true;renderTransmissionView();setStatus("EXCLUINDO MAPA…");
    try{
      await api(currentMapUrl(),{method:"DELETE"});
      state.maps=state.maps.filter(map=>map.id!==deletedId);
      state.selectedObject=null;state.selectedObjectIds.clear();state.selectedAsset=null;state.selectedToken=null;
      state.map=null;
      if(state.maps.length)selectMap(state.maps[0].id);
      else{
        state.tokens=[];state.sprites=[];state.characters=[];state.players=[];
        $("canvasEmpty").hidden=false;$("emptyCreateMap").hidden=!state.canEdit;
        renderMapSelect();renderInspector();renderCharacterTools();updateControls();draw();
        setStatus("MAPA EXCLUÍDO. CRIE UM NOVO MAPA PARA CONTINUAR.");
      }
      renderMapSelect();updateControls();draw();
      if(!state.transmitting)await persistLocalSnapshotOnly();
      toast("Mapa excluído.");
    }catch(error){toast(error.message);setStatus("FALHA AO EXCLUIR MAPA: "+error.message);}
    finally{button.disabled=!state.map;finishMapMutation();}
  });
  $("gridToggle").addEventListener("click",()=>updateMap({grid_enabled:!state.map.grid_enabled}));
  $("zoomIn").addEventListener("click",()=>zoomAt(1.2,viewport.getBoundingClientRect().left+viewport.clientWidth/2,viewport.getBoundingClientRect().top+viewport.clientHeight/2));
  $("zoomOut").addEventListener("click",()=>zoomAt(1/1.2,viewport.getBoundingClientRect().left+viewport.clientWidth/2,viewport.getBoundingClientRect().top+viewport.clientHeight/2));
  $("centerMap").addEventListener("click",()=>{fitMap();scheduleCameraSave();});
  $("rotateLeft").addEventListener("click",()=>rotateMap(-90));
  $("rotateRight").addEventListener("click",()=>rotateMap(90));
  $("fullscreenButton").addEventListener("click",async()=>{try{if(!document.fullscreenElement)await viewport.requestFullscreen();else await document.exitFullscreen();}catch{toast("Tela cheia indisponível neste navegador.");}});
  $("saveMapSettings").addEventListener("click",()=>updateMap({width:Number($("mapWidth").value),height:Number($("mapHeight").value),grid_size:Number($("gridSize").value),grid_color:$("gridColor").value,background_color:$("backgroundColor").value,background_asset_id:$("backgroundAssetSelect").value||null}));
  $("saveObjectSettings").addEventListener("click",saveObject);
  $("rotateObjectLeft").addEventListener("click",()=>rotateSelectedObject(-90));
  $("rotateObjectRight").addEventListener("click",()=>rotateSelectedObject(90));
  $("moveObjectLayer").addEventListener("click",moveSelectedObjectLayer);
  $("objectLayerSelect").addEventListener("change",()=>{const object=state.selectedObject,layer=state.map?.layers?.find(item=>item.id===$("objectLayerSelect").value);$("moveObjectLayer").disabled=!object||state.readOnly||layerIsLocked(object.layer_id)||!layer||layer.locked||layer.id===object.layer_id;});
  $("tileEraserToggle").addEventListener("click",()=>{
    if(!state.map||state.readOnly)return;
    state.eraserEnabled=!state.eraserEnabled;
    if(state.eraserEnabled)state.brushEnabled=false;
    renderInspector();
    setStatus(state.eraserEnabled?"Borracha ativada. Clique ou arraste sobre tiles para removê-los.":"Borracha desativada.");
  });
  $("tileBrushToggle").addEventListener("click",()=>{
    if(!state.selectedAsset||state.readOnly)return;
    state.brushEnabled=!state.brushEnabled;
    if(state.brushEnabled)state.eraserEnabled=false;
    renderInspector();
    setStatus(state.brushEnabled?"Pincel ativado. Arraste no mapa para pintar.":"Pincel desativado.");
  });
  function updateBrushDimension(axis,value) {
    if(state.selectedAsset?.category==="door"){const step=Math.max(1,Math.min(Number(state.map?.grid_size)||64,Number(state.map?.width)||64,Number(state.map?.height)||64));state.brushWidth=Math.max(8,step/2);state.brushHeight=step;renderInspector();return;}
    const input=axis==="width"?$("brushWidth"):$("brushHeight");
    const key=axis==="width"?"brushWidth":"brushHeight";
    const fallback=Number(state.selectedAsset?.[axis])||64;
    if(!Number.isFinite(value)||value<16||value>4096){input.value=state[key]||fallback;toast("A dimensão deve ficar entre 16 e 4096 pixels.");return;}
    const step=Math.max(1,Number(state.map?.grid_size)||64);
    const snapped=Math.max(step,Math.round(value/step)*step);
    state[key]=snapped;input.value=snapped;
    if(snapped!==value)toast("Dimensão ajustada para "+snapped+" px para coincidir com a grade de "+step+" px.");
  }
  $("brushWidth").addEventListener("change",event=>updateBrushDimension("width",Number(event.target.value)));
  $("brushHeight").addEventListener("change",event=>updateBrushDimension("height",Number(event.target.value)));
  $("brushSpacing").addEventListener("change",event=>{state.brushSpacing=Number(event.target.value);});
  $("brushSnapToGrid").addEventListener("change",event=>{state.brushSnapToGrid=event.target.checked;});
  $("selectToolButton").addEventListener("click",()=>{state.activeTool="select";state.brushEnabled=false;state.eraserEnabled=false;state.pendingLightPlacement=false;renderInspector();updateControls();setStatus("Selecionar: clique em um objeto para abrir suas propriedades; Ctrl+clique adiciona à seleção.");});
  $("moveToolButton").addEventListener("click",()=>{if(!state.map)return;state.activeTool="move";state.brushEnabled=false;state.eraserEnabled=false;state.pendingLightPlacement=false;renderInspector();updateControls();setStatus("Mover: arraste o mapa. Use as setas para mover a câmera ou a seleção.");});
  $("lightToolButton").addEventListener("click",()=>{if(!state.canEdit||!state.map)return;state.activeTool=state.activeTool==="light"?"select":"light";state.brushEnabled=false;state.eraserEnabled=false;state.pendingLightPlacement=false;state.selectedAsset=null;renderLibrary();renderInspector();updateControls();setStatus(state.activeTool==="light"?"Luz: clique e arraste para criar uma esfera; arraste uma esfera existente para reposicioná-la.":"Ferramenta Selecionar ativada.");});
  $("saveLightSettings").addEventListener("click",saveLightSettings);
  $("undoButton").addEventListener("click",undoEdit);
  $("redoButton").addEventListener("click",redoEdit);
  $("deleteObject").addEventListener("click",deleteSelectedObject);
  $("editTextObject").addEventListener("click",editSelectedText);
  function copyCameraCursorCoordinates(){
    if(!state.map||!state.cursorInsideViewport||!state.cursorWorldPoint)return toast("Posicione o cursor sobre o mapa antes de copiar as coordenadas.");
    const world=state.cursorWorldPoint,x=Number(world.x),y=Number(world.y),width=Number(state.map.width),height=Number(state.map.height);
    if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>width||y>height)return toast("O cursor precisa estar dentro dos limites do mapa.");
    const point={x:Math.round(x-width/2),y:Math.round(height/2-y),mapId:state.map.id,mapWidth:width,mapHeight:height};
    state.cameraCoordinateClipboard=point;
    const text=point.x+", "+point.y;
    if(navigator.clipboard?.writeText)void navigator.clipboard.writeText(text).catch(()=>{});
    toast("Coordenadas copiadas: X "+point.x+" / Y "+point.y+".");
  }
  function pasteCameraCursorCoordinates(){
    const point=state.cameraCoordinateClipboard;
    if(!state.map)return toast("Abra um mapa antes de preencher a câmera.");
    if(!point)return toast("Copie primeiro as coordenadas com Ctrl + '.");
    if(point.mapId!==state.map.id||point.mapWidth!==Number(state.map.width)||point.mapHeight!==Number(state.map.height))return toast("As coordenadas copiadas pertencem a outro mapa.");
    if(!$("cameraPlayerSelect").value)return toast("Selecione o jogador cuja câmera será configurada.");
    const worldX=point.x+Number(state.map.width)/2,worldY=Number(state.map.height)/2-point.y;
    $("cameraCoordinateX").value=String(worldX);
    $("cameraCoordinateY").value=String(worldY);
    state.cameraFixedPoint={x:worldX,y:worldY};
    updateCameraPointPreview();
    toast("Coordenadas preenchidas na câmera do jogador selecionado.");
  }
  let cameraCursorShortcutLatched=false;
  document.addEventListener("keydown",event=>{
    if(event.ctrlKey&&event.shiftKey&&!cameraCursorShortcutLatched){
      cameraCursorShortcutLatched=true;
      event.preventDefault();
      state.cameraCursorHidden=!state.cameraCursorHidden;
      updateCameraPointPreview();
      toast(state.cameraCursorHidden?"Cursor da câmera oculto.":"Cursor da câmera visível.");
    }
  },true);
  document.addEventListener("keyup",event=>{
    if(!event.ctrlKey||!event.shiftKey)cameraCursorShortcutLatched=false;
  },true);
  window.addEventListener("blur",()=>{cameraCursorShortcutLatched=false;});
  document.addEventListener("keydown",event=>{
    const target=event.target,typing=target&&(target.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
    const mod=event.ctrlKey||event.metaKey,key=event.key.toLowerCase();
    const cameraShortcutTarget=["cameraCoordinateX","cameraCoordinateY","cameraPlayerSelect","cameraModeSelect","cameraFollowSelect"].includes(target?.id);
    if(mod&&(key==="'"||event.code==="Quote")){
      if(typing&&!cameraShortcutTarget)return;
      event.preventDefault();copyCameraCursorCoordinates();return;
    }
    if(mod&&(key==="/"||event.code==="Slash")){
      if(typing&&!cameraShortcutTarget)return;
      event.preventDefault();pasteCameraCursorCoordinates();return;
    }
    if(typing)return;
    if(mod&&key==="z"&&event.shiftKey){event.preventDefault();redoEdit();}
    else if(mod&&key==="z"){event.preventDefault();undoEdit();}
    else if(mod&&key==="y"){event.preventDefault();redoEdit();}
    else if(mod&&key==="c"){event.preventDefault();copySelection(false);}
    else if(mod&&key==="x"){event.preventDefault();copySelection(true);}
    else if(mod&&key==="v"){event.preventDefault();pasteSelection();}
    else if(mod&&key==="a"){event.preventDefault();selectAllObjects();}
    else if(mod&&key==="m"){event.preventDefault();createTextObject();}
    else if(key==="delete"||key==="backspace"){event.preventDefault();deleteSelection(true);}
    else if(["arrowleft","arrowright","arrowup","arrowdown"].includes(key)&&state.map){event.preventDefault();const delta={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1]}[key];nudgeSelection(delta[0],delta[1]);}
  });
  async function saveLibraryTileSize(){
    const asset=state.selectedAsset;if(!asset||state.readOnly||!state.canEdit)return;
    const width=Number($("libraryTileWidth").value),height=Number($("libraryTileHeight").value);
    if(![width,height].every(Number.isInteger)||width<16||height<16||width>4096||height>4096)return toast("As dimensões fixas devem ficar entre 16 e 4096 px.");
    const step=Math.max(1,Number(state.map?.grid_size)||1),snappedWidth=state.map?Math.max(step,Math.round(width/step)*step):width,snappedHeight=state.map?Math.max(step,Math.round(height/step)*step):height;
    try{
      const metadata=Object.assign({},asset.metadata||{},{tile_width:snappedWidth,tile_height:snappedHeight});
      const payload=await api("/api/tabletop/assets/"+encodeURIComponent(asset.id),{method:"PATCH",body:JSON.stringify({metadata})});
      Object.assign(asset,payload.asset);state.brushWidth=snappedWidth;state.brushHeight=snappedHeight;
      renderLibrary();renderInspector();
      if(snappedWidth!==width||snappedHeight!==height)toast("Tamanho fixo salvo e ajustado à grade: "+snappedWidth+"×"+snappedHeight+" px.");
      else toast("Tamanho padrão do tile salvo.");
    }catch(error){toast(error.message);}
  }
  async function deleteLibraryTile(){
    const asset=state.selectedAsset;if(!asset||state.readOnly||!state.canEdit)return;
    if(!confirm("Excluir \""+asset.name+"\" da biblioteca e remover também todas as cópias posicionadas nos mapas? Esta ação não pode ser desfeita."))return;
    try{
      const result=await api("/api/tabletop/assets/"+encodeURIComponent(asset.id),{method:"DELETE",body:JSON.stringify({remove_placements:true})});
      state.assets=state.assets.filter(item=>item.id!==asset.id);state.images.delete(asset.id);
      state.selectedAsset=null;state.brushEnabled=false;state.brushWidth=null;state.brushHeight=null;
      renderLibrary();renderInspector();
      toast(result.storage_cleanup_pending?"Tile removido; a limpeza do arquivo no armazenamento ficou pendente.":"Tile removido da biblioteca.");
    }catch(error){toast(error.message);}
  }
  $("saveLibraryTileSize").addEventListener("click",saveLibraryTileSize);
  $("deleteLibraryTile").addEventListener("click",deleteLibraryTile);
  $("categoryFilter").addEventListener("change",renderLibrary);
  $("importTileButton").addEventListener("click",()=>$("tileFileInput").click());
  $("tileFileInput").addEventListener("change",event=>{const file=event.target.files?.[0];if(file)openImport(file);event.target.value="";});
  $("importForm").addEventListener("submit",async event=>{event.preventDefault();const file=state.pendingFile;if(!file)return;const category=$("tileCategory").value,shape=$("tileShape").value,name=$("tileName").value;closeImport();await uploadFile(file,category,shape,name);});
  $("cancelImport").addEventListener("click",closeImport);
  $("createChessPattern").addEventListener("click",createChess);
  $("createCustomPattern").addEventListener("click",createCustomPattern);

  $("registerSpriteButton").addEventListener("click",registerSprite);
  $("saveCharacterLibraryButton").addEventListener("click",saveCharacterToLibrary);
  $("deleteSpriteButton").addEventListener("click",deleteSelectedSprite);
  $("importCharacterButton").addEventListener("click",()=>$("characterFileInput").click());
  $("characterFileInput").addEventListener("change",event=>{const file=event.target.files?.[0];if(file)uploadCharacterFile(file);event.target.value="";});
  $("spriteAssetSelect").addEventListener("change",()=>{$("registerSpriteButton").disabled=!state.canEdit||!$("spriteAssetSelect").value;$("saveCharacterLibraryButton").disabled=!state.canEdit||!($("spriteAssetSelect").value||state.selectedSprite);$("addTokenButton").disabled=!state.canEdit||!state.map||!($("spriteAssetSelect").value||state.selectedSprite);});
  $("addTokenButton").addEventListener("click",addToken);
  $("saveTokenButton").addEventListener("click",saveTokenSettings);
  $("removeTokenButton").addEventListener("click",removeToken);
  $("tokenVisibility").addEventListener("change",()=>{$("tokenVisibleUsers").disabled=!state.selectedToken||!state.canEdit||$("tokenVisibility").value!=="selected";});
  $("cameraPlayerSelect").addEventListener("change",renderCharacterTools);
  $("cameraCoordinateX").addEventListener("change",()=>{state.cameraFixedPoint={x:Number($("cameraCoordinateX").value),y:Number($("cameraCoordinateY").value)};updateCameraPointPreview();});
  $("cameraCoordinateY").addEventListener("change",()=>{state.cameraFixedPoint={x:Number($("cameraCoordinateX").value),y:Number($("cameraCoordinateY").value)};updateCameraPointPreview();});
  $("cameraZoomRange").addEventListener("input",()=>{$("cameraZoomValue").textContent=$("cameraZoomRange").value+"%";});
  $("cameraModeSelect").addEventListener("change",()=>{
    $("cameraFollowSelect").disabled=$("cameraModeSelect").value!=="follow";
    $("saveCameraButton").disabled=!state.canEdit||!$("cameraPlayerSelect").value||($("cameraModeSelect").value==="follow"&&!$("cameraFollowSelect").value);
  });
  $("cameraFollowSelect").addEventListener("change",()=>{$("saveCameraButton").disabled=!state.canEdit||!$("cameraPlayerSelect").value||($("cameraModeSelect").value==="follow"&&!$("cameraFollowSelect").value);});
  $("saveCameraButton").addEventListener("click",saveCameraMode);
  $("applyCameraAllButton").addEventListener("click",applyCameraToAll);
  $("gameModeButton").addEventListener("click",()=>setGameMode(!gameMode));
  $("closeCharacterTheater").addEventListener("click",()=>{state.characterTheaterOpen=false;setGameMode(gameMode);});
  $("tileSubTabTiles").addEventListener("click",()=>{$("tileSubpanelTiles").hidden=false;$("tileSubpanelCharacters").hidden=true;$("tileSubTabTiles").setAttribute("aria-selected","true");$("tileSubTabCharacters").setAttribute("aria-selected","false");});
  $("tileSubTabCharacters").addEventListener("click",()=>{$("tileSubpanelTiles").hidden=true;$("tileSubpanelCharacters").hidden=false;$("tileSubTabTiles").setAttribute("aria-selected","false");$("tileSubTabCharacters").setAttribute("aria-selected","true");renderCharacterTheater();});

  $("cameraFollowSelect").addEventListener("change",()=>{const token=state.tokens.find(item=>item.id===$("cameraFollowSelect").value);if(token)setCameraCenter(token.x,token.y,state.zoom);});
  if(socket){
    socket.on("connect",()=>{
      state.realtimeConnected=false;lastPingMs=null;renderTabletopNetwork();
      if(realtimeRecoveryRetryTimer){clearTimeout(realtimeRecoveryRetryTimer);realtimeRecoveryRetryTimer=null;}
      startRealtimeFallback();
      void recoverRealtimeSession();
    });
    socket.on("disconnect",()=>{
      if(pendingMovementRetryTimer){clearTimeout(pendingMovementRetryTimer);pendingMovementRetryTimer=null;}
      state.realtimeConnected=false;
      state.realtimeRecovering=false;
      state.mapRoomJoinedId=null;state.mapRoomJoinedSocketId=null;
      if($("tabletopPresence")){$("tabletopPresence").textContent="RECONECTANDO…";$("tabletopPresence").dataset.status="reconnecting";}
      state.realtimeRecoveryRevision++;
      state.tokenLoadRevision++;
      startRealtimeFallback();
      setStatus("CONEXÃO PERDIDA. SINCRONIZAÇÃO EM TEMPO REAL PAUSADA; TENTANDO RECONECTAR.");
    });
    socket.on("connect_error",()=>{
      state.realtimeConnected=false;
      startRealtimeFallback();
      setStatus("NÃO FOI POSSÍVEL CONECTAR À MESA. NOVA TENTATIVA EM ANDAMENTO.");
    });
    socket.on("tabletop:presence:update",payload=>{
      if(payload?.campaign_id!==campaignId)return;
      state.presenceParticipants=Array.isArray(payload.participants)?payload.participants:[];
      renderTabletopPresence();
    });
    socket.on("tabletop:campaign:changed",payload=>{
      if(payload?.campaign_id===campaignId){
        if(state.mapMutationPending){state.mapRefreshPending=true;return;}
        const refreshCharacters=String(payload.kind||"").startsWith("sprite-");
        refreshCampaignData(refreshCharacters);
      }
    });
    socket.on("tabletop:map:changed",payload=>{
      if(payload?.map_id===state.map?.id){
        if(state.mapMutationPending){state.mapRefreshPending=true;return;}
        refreshCampaignData(false);
      }
    });
    socket.on("tabletop:character:created",token=>{
      if(!state.map||token.map_id!==state.map.id)return;
      state.tokenMutationRevision++;
      const existing=state.tokens.find(item=>item.id===token.id);
      const normalized=normalizeCharacterToken(token);
      if(existing)Object.assign(existing,normalized);
      else state.tokens.push(normalized);
      if(state.selectedToken?.id===token.id)state.selectedToken=existing||normalized;
      ensureImage({id:token.asset_id,file_url:normalized.file_url,name:token.sprite_name}).catch(()=>{});
      renderCharacterTools();draw();
    });
    socket.on("tabletop:character:updated",token=>{
      if(!state.map||token.map_id!==state.map.id)return;
      state.tokenMutationRevision++;
      const existing=state.tokens.find(item=>item.id===token.id);
      let remoteAnimation=false;
      if(existing){
        const start={x:Number(existing.x),y:Number(existing.y)};
        const target={x:Number(token.x),y:Number(token.y)};
        const shouldAnimate=Math.hypot(target.x-start.x,target.y-start.y)>1;
        Object.assign(existing,normalizeCharacterToken(token));
        if(shouldAnimate){
          existing.x=start.x;existing.y=start.y;
          remoteAnimation=true;
          animateTokenPosition(existing,target.x,target.y).then(draw);
        }
        if(state.selectedToken?.id===token.id)state.selectedToken=existing;
      }else state.tokens.push(normalizeCharacterToken(token));
      if(token.asset_id&&token.file_url){
        ensureImage({id:token.asset_id,file_url:token.file_url,name:token.sprite_name||token.display_name})
          .then(draw).catch(()=>{});
      }
      if(gameMode&&!state.canEdit&&token.assigned_player_id===state.userId&&token.character_id){
        state.gameSelectedTokenId=token.id;
        if(!state.animatingTokenIds.has(token.id)&&!remoteAnimation)setCameraCenter(token.x,token.y,state.zoom);
      }else if(state.camera?.target_token_id===token.id&&!remoteAnimation&&!state.animatingTokenIds.has(token.id))setCameraCenter(token.x,token.y,state.zoom);
      renderCharacterTools();draw();
    });
    socket.on("tabletop:character:removed",payload=>{
      if(!state.map||payload.map_id!==state.map.id)return;
      state.tokenMutationRevision++;
      cancelTokenAnimation(payload.id);
      state.tokens=state.tokens.filter(token=>token.id!==payload.id);
      if(state.selectedToken?.id===payload.id)state.selectedToken=null;
      if(state.gameSelectedTokenId===payload.id)state.gameSelectedTokenId=null;
      renderCharacterTools();draw();
    });
    socket.on("tabletop:character:visibility-check",payload=>{if(state.map&&payload.map_id===state.map.id)loadMapCharacters(state.map.id);});
    socket.on("tabletop:camera:mode",settings=>{if(!state.map)return;state.cameraMode=state.canEdit?"free":(state.camera?.camera_mode||(settings.camera_mode==="fixed"?"fixed":"free"));state.map.camera_mode=settings.camera_mode;state.map.fixed_camera_x=settings.fixed_camera_x;state.map.fixed_camera_y=settings.fixed_camera_y;state.map.fixed_camera_zoom=settings.fixed_camera_zoom;if(state.cameraMode==="fixed")applyCamera(settings,null);renderCharacterTools();});
    socket.on("tabletop:camera:policy",payload=>{if(!state.map||!payload?.camera)return;const camera=payload.camera;state.cameraPolicies=state.cameraPolicies.filter(item=>item.user_id!==camera.user_id).concat(camera);if(camera.user_id===state.userId){state.camera=camera;state.cameraMode=camera.camera_mode||"free";applyCamera(state.map,camera);updateControls();}renderCharacterTools();});
  }
  if(!socket&&state.transmitting)startRealtimeFallback();

  viewport.addEventListener("dragover",event=>{if(!embeddedMode&&gameMode&&state.canEdit&&event.dataTransfer?.types.includes("text/anitope-character")){event.preventDefault();event.dataTransfer.dropEffect="copy";}});
  viewport.addEventListener("drop",async event=>{
    if(embeddedMode||!gameMode||!state.canEdit||!state.map)return;
    const spriteId=event.dataTransfer?.getData("text/anitope-character");if(!spriteId)return;
    event.preventDefault();const sprite=state.sprites.find(item=>item.id===spriteId);if(!sprite)return;
    const point=screenToWorld(event.clientX,event.clientY),w=Number(sprite.default_width)||64,h=Number(sprite.default_height)||64;
    const x=Math.max(w/2,Math.min(Number(state.map.width)-w/2,point.x)),y=Math.max(h/2,Math.min(Number(state.map.height)-h/2,point.y));
    try{
      const result=await api("/api/tabletop/maps/"+encodeURIComponent(state.map.id)+"/tokens",{method:"POST",body:JSON.stringify({operation_id:crypto.randomUUID(),sprite_id:sprite.id,character_id:sprite.character_id||null,x:Math.round(x),y:Math.round(y),width:w,height:h,display_name:sprite.name,editor_mode:true})});
      const existing=state.tokens.find(item=>item.id===result.token.id);if(!existing)state.tokens.push(result.token);state.selectedToken=existing||result.token;renderCharacterTools();draw();toast(sprite.name+" colocado no mapa.");
    }catch(error){toast(error.message);}
  });
  window.addEventListener("keydown",event=>{
    if(!embeddedMode&&gameMode&&state.canEdit&&event.ctrlKey&&event.key.toLowerCase()==="q"){
      event.preventDefault();state.characterTheaterOpen=!state.characterTheaterOpen;setGameMode(gameMode);return;
    }
    if(event.key==="Escape"&&gameMode&&state.canEdit){
      state.gameSelectedTokenId=null;state.selectedToken=null;renderCharacterTools();draw();
    }
  });
  viewport.addEventListener("contextmenu",event=>event.preventDefault());
  viewport.addEventListener("pointerdown",pointerDown);
  viewport.addEventListener("pointermove",pointerMove);
  viewport.addEventListener("pointerleave",()=>{state.cursorInsideViewport=false;if(state.hoveredObjectId){state.hoveredObjectId=null;draw();}});
  viewport.addEventListener("pointerup",pointerUp);
  viewport.addEventListener("pointercancel",event=>{
    const drag=state.pointer;if(!drag||drag.id!==event.pointerId)return;
    if(["move","light-move","game-object-drag"].includes(drag.mode)&&drag.object){
      drag.object.x=drag.originX;drag.object.y=drag.originY;
    }
    state.pointer=null;draw();
  });
  viewport.addEventListener("wheel",event=>{if((embeddedMode&&!state.canEdit)||!state.map||(!state.canEdit&&state.cameraMode!=="free"))return;event.preventDefault();zoomAt(event.deltaY<0?1.12:1/1.12,event.clientX,event.clientY);},{passive:false});
  window.addEventListener("resize",resizeCanvas);
  document.addEventListener("fullscreenchange",()=>setTimeout(resizeCanvas,40));
  window.ANITOPE_TABLETOP = {
    getState: () => state,
    api,
    toast,
    currentMapUrl,
    selectMap,
    selectObject: id => {const object=state.map?.objects?.find(item=>item.id===id)||null;state.selectedObject=object;state.selectedAsset=null;renderLibrary();renderInspector();draw();},
    startMapPointPicker: callback => {if(typeof callback!=="function"||!state.map||state.readOnly)return false;state.mapPointPicker=callback;setStatus("SELECIONE O PONTO DE DESTINO NO MAPA.");return true;},
    refreshCharacters: () => state.map ? loadMapCharacters(state.map.id) : Promise.resolve(),
    redraw: () => { renderInspector(); renderCharacterTools(); draw(); },
    setGameMode,
    socket
  };
  $("transmitButton").addEventListener("click",()=>setTransmission(!state.transmitting));
  $("saveLocalButton").addEventListener("click",()=>saveLocalSnapshot({forceServer:true}));
  renderTransmissionView();
  animateCrtLogo();
  resizeCanvas();load();
})();