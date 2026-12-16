(() => {
  "use strict";
  const bridge=window.ANITOPE_TABLETOP;
  if(!bridge)return;
  const $=id=>document.getElementById(id);
  const data={containers:[],groundItems:[],events:[],items:[],characters:[],inventory:[],currentContainer:null,teleportPoint:null,teleportObjectId:null,teleportPointDirty:false,pendingTeleportPick:null};
  const state=()=>bridge.getState();
  const esc=value=>String(value??"");
  function setEmpty(el,message){el.replaceChildren();const p=document.createElement("p");p.className="interaction-empty";p.textContent=message;el.append(p);}
  function addRow(parent,title,detail,buttonText,handler){
    const row=document.createElement("div");row.className="interaction-row";
    const strong=document.createElement("strong");strong.textContent=title;row.append(strong);
    if(detail){const small=document.createElement("small");small.textContent=detail;row.append(small);}
    if(buttonText){const button=document.createElement("button");button.type="button";button.textContent=buttonText;button.addEventListener("click",handler);row.append(button);}
    parent.append(row);
  }
  let refreshRevision=0;
  async function refresh(){
    const s=state(),mapId=s.map?.id||null;
    const revision=++refreshRevision;
    if(!mapId)return;
    try{
      const payload=await bridge.api("/api/tabletop/maps/"+encodeURIComponent(mapId)+"/interactions");
      const current=state();
      if(!current.map||current.map.id!==mapId||revision!==refreshRevision)return;
      Object.assign(data,payload);
      Object.assign(current.localInteractions||{},payload);
      for(const object of current.map.objects||[]){
        const event=data.events.find(item=>item.object_id===object.id);
        object.event_type=event?.event_type||null;
        object.event_config=event?.config||null;
      }
      render();
    }catch(error){
      if(revision===refreshRevision&&state().map?.id===mapId)bridge.toast(error.message);
    }
  }
  function render(){
    const s=state(),owner=Boolean(data.isOwner);
    const itemSelect=$("lootItemSelect"),oldItem=itemSelect.value;
    itemSelect.replaceChildren();
    for(const item of data.items){const o=document.createElement("option");o.value=item.id;o.textContent=item.name+" ("+item.item_type+")";itemSelect.append(o);}
    if(data.items.some(x=>x.id===oldItem))itemSelect.value=oldItem;
    const gs=$("groundItemSelect"),oldGs=gs.value;gs.replaceChildren();
    const emptyGs=document.createElement("option");emptyGs.value="";emptyGs.textContent="Selecione um item";gs.append(emptyGs);
    for(const item of data.items){const option=document.createElement("option");option.value=item.id;option.textContent=item.name;gs.append(option);}
    if(data.items.some(item=>item.id===oldGs))gs.value=oldGs;
    $("placeGroundItem").disabled=!owner||!s.map||!s.selectedObject||!gs.value;
    $("createLootItem").disabled=!owner||!s.map;
    $("configureContainer").disabled=!owner||!s.map||!s.selectedObject;
    $("addLootToContainer").disabled=!owner||!data.currentContainer||!itemSelect.value;
    const dest=$("eventDestination"),oldDest=dest.value;dest.replaceChildren();
    const empty=document.createElement("option");empty.value="";empty.textContent="Selecione o destino";dest.append(empty);
    for(const map of s.maps.filter(x=>x.id!==s.map?.id)){const o=document.createElement("option");o.value=map.id;o.textContent=map.name;dest.append(o);}
    if([...dest.options].some(x=>x.value===oldDest))dest.value=oldDest;
    const previewSelect=$("eventPreviewMap"),oldPreview=previewSelect.value;previewSelect.replaceChildren();
    const noPreview=document.createElement("option");noPreview.value="";noPreview.textContent="Selecione outro mapa";previewSelect.append(noPreview);
    for(const map of s.maps.filter(x=>x.id!==s.map?.id)){const option=document.createElement("option");option.value=map.id;option.textContent=map.name;previewSelect.append(option);}
    if([...previewSelect.options].some(x=>x.value===oldPreview))previewSelect.value=oldPreview;
    $("configureEvent").disabled=!owner||!s.map||!s.selectedObject;
    const inventorySelect=$("inventoryCharacter"),oldCharacter=inventorySelect.value;
    inventorySelect.replaceChildren();
    const noCharacter=document.createElement("option");noCharacter.value="";noCharacter.textContent="Selecione uma ficha";inventorySelect.append(noCharacter);
    for(const character of data.characters){const o=document.createElement("option");o.value=character.id;o.textContent=character.name;inventorySelect.append(o);}
    if(data.characters.some(x=>x.id===oldCharacter))inventorySelect.value=oldCharacter;
    $("addLootToContainer").disabled=!owner||!data.currentContainer||!itemSelect.value;
    const object=s.selectedObject;
    $("interactionObjectInfo").textContent=object?(object.asset_name||"Tile")+"  -  "+(object.asset_category||"objeto")+"  -  #"+object.id.slice(0,8):"Selecione um tile no mapa.";
    const selectedEvent=data.events.find(x=>x.object_id===object?.id);
    $("activateInteraction").disabled=!object||selectedEvent?.event_type==="window"||!selectedEvent&&!data.containers.some(x=>x.object_id===object.id)&&!data.groundItems.some(x=>x.object_id===object.id);
    const groundList=$("groundItemList");groundList.replaceChildren();
    if(!data.groundItems?.length)setEmpty(groundList,"Nenhum item no chão.");
    for(const item of data.groundItems||[])addRow(groundList,item.name,"Quantidade: "+item.quantity+"  -  X "+Math.round(item.x)+" / Y "+Math.round(item.y),"Recolher 1",()=>takeGroundItem(item,1));
    const list=$("lootContainerList");list.replaceChildren();
    if(!data.containers.length)setEmpty(list,"Nenhum baú neste mapa.");
    for(const container of data.containers){
      addRow(list,container.name,container.is_locked?"Trancado":(container.items?.length||0)+" tipo(s) de item",container.id===data.currentContainer?.id?"Selecionado":"Selecionar",()=>{
        data.currentContainer=container;
        $("containerName").value=container.name;
        $("containerLocked").checked=Boolean(container.is_locked);
        render();
      });
      if(container.id===data.currentContainer?.id){
        for(const item of container.items||[]){
          addRow(list,item.name,"Quantidade disponível: "+item.quantity,"Retirar 1",()=>takeItem(container,item,1));
        }
      }
    }
    renderInventory();
    const event=data.events.find(x=>x.object_id===object?.id);
    const container=data.containers.find(x=>x.object_id===object?.id);
    if(container){data.currentContainer=container;$("containerName").value=container.name;$("containerLocked").checked=Boolean(container.is_locked);}
    if(event){
      $("eventType").value=event.event_type;
      $("eventLocked").checked=Boolean(event.config?.locked);
      if(data.isOwner&&(event.event_type==="teleport"||event.event_type==="door"&&event.config?.destination_map_id)){
        if(!(data.teleportPointDirty&&data.teleportObjectId===object?.id)){
          data.teleportPoint={mapId:event.config.destination_map_id,x:Number(event.config.x),y:Number(event.config.y)};
          data.teleportObjectId=object?.id||null;
        }
        $("eventDestination").value=data.teleportPoint?.mapId||event.config.destination_map_id||"";
      }else if(event.event_type!=="window"){data.teleportPoint=null;data.teleportObjectId=null;data.teleportPointDirty=false;}
      if(event.event_type==="window"){
        $("eventPreviewMap").value=event.config?.preview_map_id||"";
        $("eventPreviewX").value=event.config?.preview_x??0;
        $("eventPreviewY").value=event.config?.preview_y??0;
        $("eventPreviewWidth").value=event.config?.preview_width??256;
        $("eventPreviewHeight").value=event.config?.preview_height??256;
        $("eventPreviewZoom").value=event.config?.preview_zoom??1;
      }
      if(event.event_type==="trigger")$("triggerMessage").value=event.config?.actions?.find(a=>a.type==="message")?.message||"";
    }
    if(!event&&data.teleportObjectId!==object?.id){data.teleportPoint=null;data.teleportObjectId=null;data.teleportPointDirty=false;}
    if(data.teleportPoint&&data.teleportObjectId===object?.id&&data.teleportPoint.mapId!==s.map?.id&&s.maps.some(map=>map.id===data.teleportPoint.mapId))$("eventDestination").value=data.teleportPoint.mapId;
    renderTeleportPoint();
    updateEventFields();
  }
  function renderTeleportPoint(){
    const point=data.teleportPoint;
    const map=point?state().maps.find(item=>item.id===point.mapId):null;
    $("eventDestinationPoint").textContent=point&&map?map.name+"  -  X: "+point.x+"  -  Y: "+point.y:"Nenhum ponto selecionado.";
    $("eventPickDestination").disabled=!data.isOwner||!state().map||!state().selectedObject||!$("eventDestination").value;
  }
  function renderInventory(){
    const characterId=$("inventoryCharacter").value,list=$("characterInventory");list.replaceChildren();
    if(!characterId){setEmpty(list,"Selecione uma ficha para ver o inventário.");return;}
    const rows=data.inventory.filter(x=>x.character_id===characterId);
    if(!rows.length){setEmpty(list,"Este inventário ainda está vazio.");return;}
    for(const item of rows)addRow(list,item.name,"Quantidade: "+item.quantity+"  -  "+item.item_type,null,null);
  }
  async function placeGroundItem(){
    const s=state(),object=s.selectedObject,itemId=$("groundItemSelect").value,quantity=Number($("groundItemQuantity").value);
    if(!object||!itemId||!Number.isInteger(quantity)||quantity<1||quantity>999)return bridge.toast("Selecione tile, item e quantidade válida.");
    try{await bridge.api("/api/tabletop/maps/"+encodeURIComponent(s.map.id)+"/ground-items",{method:"POST",body:JSON.stringify({object_id:object.id,item_id:itemId,quantity})});bridge.toast("Item posicionado.");await refresh();}
    catch(error){bridge.toast(error.message);}
  }
  async function takeItem(container,item,quantity){
    const characterId=$("inventoryCharacter").value;
    if(!characterId)return bridge.toast("Selecione a ficha que receberá o item.");
    try{
      await bridge.api("/api/tabletop/containers/"+encodeURIComponent(container.id)+"/take",{method:"POST",body:JSON.stringify({item_id:item.item_id,quantity,character_id:characterId})});
      bridge.toast(item.name+" adicionado ao inventário.");
      await refresh();
    }catch(error){bridge.toast(error.message);}
  }
  async function takeGroundItem(ground,quantity=1){
    const characterId=$("inventoryCharacter").value;
    if(!characterId)return bridge.toast("Selecione a ficha que receberá o item.");
    try{
      await bridge.api("/api/tabletop/ground-items/"+encodeURIComponent(ground.id)+"/take",{method:"POST",body:JSON.stringify({character_id:characterId,quantity})});
      bridge.toast(ground.name+" recolhido.");await refresh();
    }catch(error){bridge.toast(error.message);}
  }
  function updateEventFields(){
    const type=$("eventType").value;
    $("eventLocked").parentElement.hidden=type!=="door";
    const needsDestination=type==="teleport"||type==="door";
    $("eventDestination").hidden=!needsDestination;
    $("eventDestination").previousElementSibling.hidden=!needsDestination;
    $("eventDestinationPicker").hidden=!needsDestination;
    $("windowPreviewSettings").hidden=type!=="window";
    renderTeleportPoint();
    $("triggerMessage").hidden=type!=="trigger";
    $("triggerMessage").previousElementSibling.hidden=type!=="trigger";
  }
  async function createItem(){
    const s=state(),name=$("lootItemName").value.trim();
    if(!name)return bridge.toast("Informe o nome do item.");
    try{
      await bridge.api("/api/campaigns/"+encodeURIComponent(s.map.campaign_id)+"/tabletop/items",{method:"POST",body:JSON.stringify({name,description:$("lootItemDescription").value,item_type:$("lootItemType").value})});
      $("lootItemName").value="";$("lootItemDescription").value="";
      bridge.toast("Item cadastrado.");await refresh();
    }catch(error){bridge.toast(error.message);}
  }
  async function configureContainer(){
    const s=state(),object=s.selectedObject;
    if(!object)return;
    const existing=data.containers.find(x=>x.object_id===object.id);
    try{
      let container=existing;
      if(!container){
        const result=await bridge.api("/api/tabletop/maps/"+encodeURIComponent(s.map.id)+"/containers",{method:"POST",body:JSON.stringify({object_id:object.id,name:$("containerName").value,is_locked:$("containerLocked").checked})});
        container=result.container;
      }else{
        const result=await bridge.api("/api/tabletop/containers/"+encodeURIComponent(container.id),{method:"PATCH",body:JSON.stringify({name:$("containerName").value,is_locked:$("containerLocked").checked})});
        container=result.container;
      }
      data.currentContainer=container;
      bridge.toast("Baú configurado neste tile.");await refresh();
    }catch(error){bridge.toast(error.message);}
  }
  async function addItemToContainer(){
    const container=data.currentContainer,itemId=$("lootItemSelect").value,quantity=Number($("lootItemQuantity").value);
    if(!container||!itemId||!Number.isInteger(quantity)||quantity<1||quantity>999)return bridge.toast("Confira o item e a quantidade.");
    const items=(container.items||[]).map(x=>({item_id:x.item_id,quantity:x.quantity}));
    const found=items.find(x=>x.item_id===itemId);
    if(found)found.quantity=Math.min(999,found.quantity+quantity);else items.push({item_id:itemId,quantity});
    try{
      await bridge.api("/api/tabletop/containers/"+encodeURIComponent(container.id)+"/items",{method:"PUT",body:JSON.stringify({items})});
      bridge.toast("Conteúdo do baú atualizado.");await refresh();
    }catch(error){bridge.toast(error.message);}
  }
  function pickTeleportDestination(){
    const s=state(),destinationMapId=$("eventDestination").value,objectId=s.selectedObject?.id,sourceMapId=s.map?.id;
    if(!objectId||!sourceMapId)return bridge.toast("Selecione primeiro o tile que terá o teletransporte.");
    if(!destinationMapId||destinationMapId===sourceMapId)return bridge.toast("Escolha outro mapa da campanha como destino.");
    const destination= s.maps.find(map=>map.id===destinationMapId);
    if(!destination)return bridge.toast("Mapa de destino indisponível.");
    data.pendingTeleportPick={sourceMapId,objectId,destinationMapId};
    bridge.selectMap(destinationMapId);
    const started=bridge.startMapPointPicker(point=>{
      const pending=data.pendingTeleportPick;
      if(!pending||point.mapId!==pending.destinationMapId)return;
      data.teleportPoint={mapId:point.mapId,x:point.x,y:point.y};
      data.teleportObjectId=pending.objectId;
      data.teleportPointDirty=true;
      data.pendingTeleportPick=null;
      bridge.selectMap(pending.sourceMapId);
      bridge.selectObject(pending.objectId);
      $("eventDestination").value=point.mapId;
      renderTeleportPoint();
      bridge.toast("Destino selecionado: "+destination.name+"  -  X "+point.x+"  -  Y "+point.y+".");
    });
    if(!started){data.pendingTeleportPick=null;return bridge.toast("Não foi possível ativar a seleção no mapa.");}
    bridge.toast("Clique no mapa de destino para marcar o ponto de chegada.");
  }
  async function configureEvent(){
    const s=state(),object=s.selectedObject,type=$("eventType").value;
    if(!object)return;
    let config={};
    if(type==="door"){
      const destinationMapId=$("eventDestination").value,point=data.teleportPoint;
      if(!point||point.mapId!==destinationMapId)return bridge.toast("Escolha o ponto de chegada da porta no outro mapa.");
      config={open:false,locked:$("eventLocked").checked,destination_map_id:destinationMapId,x:point.x,y:point.y};
    }
    if(type==="window"){
      const previewMapId=$("eventPreviewMap").value;
      const preview_x=Number($("eventPreviewX").value),preview_y=Number($("eventPreviewY").value);
      const preview_width=Number($("eventPreviewWidth").value),preview_height=Number($("eventPreviewHeight").value);
      const preview_zoom=Number($("eventPreviewZoom").value);
      if(!previewMapId||![preview_x,preview_y,preview_width,preview_height,preview_zoom].every(Number.isFinite)||preview_x<0||preview_y<0||preview_width<1||preview_height<1||preview_zoom<0.25||preview_zoom>4)return bridge.toast("Confira o mapa, a região e o zoom da janela.");
      config={preview_map_id:previewMapId,preview_x,preview_y,preview_width,preview_height,preview_zoom};
    }
    if(type==="teleport"){
      const destinationMapId=$("eventDestination").value,point=data.teleportPoint;
      if(!point||point.mapId!==destinationMapId)return bridge.toast("Escolha o ponto de chegada no mapa de destino.");
      config={destination_map_id:destinationMapId,x:point.x,y:point.y};
    }
    if(type==="trigger"){
      const message=$("triggerMessage").value.trim();
      if(!message)return bridge.toast("Informe a mensagem do trigger.");
      const actions=[{type:"message",message}];
      const itemId=$("lootItemSelect").value;
      const quantity=Number($("lootItemQuantity").value);
      if(itemId){
        if(!Number.isInteger(quantity)||quantity<1||quantity>99)return bridge.toast("Confira a quantidade do item do trigger.");
        actions.push({type:"give_item",item_id:itemId,quantity});
      }
      config={actions};
    }
    try{
      await bridge.api("/api/tabletop/maps/"+encodeURIComponent(s.map.id)+"/events",{method:"POST",body:JSON.stringify({object_id:object.id,event_type:type,config})});
      data.teleportPointDirty=false;
      bridge.toast("Evento configurado.");await refresh();
    }catch(error){bridge.toast(error.message);}
  }
  async function activate(){
    const s=state(),object=s.selectedObject;
    if(!object)return;
    const event=data.events.find(x=>x.object_id===object.id);
    const container=data.containers.find(x=>x.object_id===object.id);
    const ground=data.groundItems.find(x=>x.object_id===object.id);
    if(ground)return takeGroundItem(ground,1);
    if(container){
      data.currentContainer=container;
      if(container.is_locked)return bridge.toast("Este baú está trancado.");
      $("inventoryCharacter").focus();render();
      return bridge.toast("Baú selecionado. Escolha uma ficha e retire os itens disponíveis.");
    }
    if(!event)return bridge.toast("Este tile não possui uma interação configurada.");
    if(event.event_type==="window")return bridge.toast("A prévia da janela aparece ao passar o cursor.");
    const body={};
    if(event.event_type==="teleport"||event.event_type==="door"&&(event.config?.has_destination||event.config?.destination_map_id)){
      const token=s.selectedToken||s.tokens.find(item=>item.id===s.gameSelectedTokenId);
      if(!token)return bridge.toast("Selecione seu personagem no mapa antes de atravessar a porta.");
      body.token_id=token.id;
    }
    if(event.event_type==="trigger"){
      const characterId=$("inventoryCharacter").value;
      if(characterId)body.character_id=characterId;
    }
    try{
      const result=await bridge.api("/api/tabletop/events/"+encodeURIComponent(event.id)+"/activate",{method:"POST",body:JSON.stringify(body)});
      if(result.map_id){
        const mapSelect=$("mapSelect");mapSelect.value=result.map_id;mapSelect.dispatchEvent(new Event("change"));
      }else{
        bridge.toast(event.event_type==="door"?(result.event.config.open?"Porta aberta.":"Porta fechada."):"Trigger executado.");
        await refresh();
      }
    }catch(error){bridge.toast(error.message);}
  }
  $("createLootItem").addEventListener("click",createItem);
  $("placeGroundItem").addEventListener("click",placeGroundItem);
  $("groundItemSelect").addEventListener("change",render);
  $("configureContainer").addEventListener("click",configureContainer);
  $("addLootToContainer").addEventListener("click",addItemToContainer);
  $("configureEvent").addEventListener("click",configureEvent);
  $("eventPickDestination").addEventListener("click",pickTeleportDestination);
  $("eventDestination").addEventListener("change",()=>{if(data.teleportPoint?.mapId!==$("eventDestination").value){data.teleportPoint=null;data.teleportObjectId=null;data.teleportPointDirty=false;}renderTeleportPoint();});
  $("activateInteraction").addEventListener("click",activate);
  window.addEventListener("anitope:tabletop:interact",activate);
  $("eventType").addEventListener("change",updateEventFields);
  $("inventoryCharacter").addEventListener("change",renderInventory);
  window.addEventListener("anitope:tabletop:selection",()=>{render();});
  window.addEventListener("anitope:tabletop:map",()=>{
    data.containers=[];data.groundItems=[];data.events=[];data.items=[];data.characters=[];data.inventory=[];
    data.currentContainer=null;data.teleportPoint=null;data.teleportObjectId=null;data.teleportPointDirty=false;data.pendingTeleportPick=null;
    render();
    refresh();
  });
  window.addEventListener("anitope:tabletop:sync",()=>{if(state().map)refresh();});
  const socket=bridge.socket;
  if(socket){
    socket.on("tabletop:loot:updated",()=>refresh());
    socket.on("tabletop:interaction:updated",()=>refresh());
    socket.on("tabletop:trigger:message",payload=>{if(payload?.text)bridge.toast(payload.text);});
  }
  render();
  if(state().map)refresh();
})();