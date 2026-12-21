

(()=> {
const $=id=>document.getElementById(id),socket=io();
const paletteKey="anitos.rgn.palette";
const paletteOptions=new Set(["menta","morango","acucar","amendoim","hazard","sangue","lavanda"]);
function applyPalette(value,save=true){
 const palette=paletteOptions.has(value)?value:"menta";
 document.documentElement.dataset.palette=palette;
 const control=$("palette");if(control&&control.value!==palette)control.value=palette;
 if(save){try{localStorage.setItem(paletteKey,palette)}catch{}}
}
let savedPalette="menta";
try{const stored=localStorage.getItem(paletteKey);if(paletteOptions.has(stored))savedPalette=stored}catch{}
applyPalette("menta",false);
let premiumPaletteAllowed=false;
async function initializePremiumPalette(){
 const control=$("palette");
 try{const response=await fetch("/api/auth/me",{credentials:"same-origin"});const data=await response.json().catch(()=>({}));premiumPaletteAllowed=Boolean(response.ok&&data.user&&data.user.premium)}catch{premiumPaletteAllowed=false}
 if(control){control.disabled=!premiumPaletteAllowed;control.title=premiumPaletteAllowed?"Membro Premium: escolha sua paleta":"Somente membros Premium podem mudar a paleta. Ative em Seja Membro no menu inicial.";control.setAttribute("aria-label",control.title)}
 applyPalette(premiumPaletteAllowed?savedPalette:"menta",false);
}
let room=null,playerId=null,resumeToken="",isResuming=false,isRolling=false,rollUnlockTimer=null,pingMs=null,pingTimer=null,pingTimeoutTimer=null,dicePool=[4],rollFocusTimer=null,rollFocusRun=0;
const campaignId=new URLSearchParams(window.location.search).get("campaign")||"";
function syncTabletopFrame(){const frame=$("tabletopFrame");if(frame?.contentWindow)frame.contentWindow.postMessage({type:"anitope:room-state",active:Boolean(room),transmitting:campaignInfo?.tabletop_transmission_enabled===true},"*");}
window.addEventListener("message",event=>{
 const frame=$("tabletopFrame");if(!frame||event.source!==frame.contentWindow||event.data?.type!=="anitope:tabletop-transmission")return;
 if(!room||String(event.data.campaignId||"")!==(room.campaignId||""))return;
 if(!socket.connected)return;
 socket.emit("room:tabletop:transmission",{campaignId,enabled:Boolean(event.data.enabled)},result=>{
  if(!result?.success)msg("roomMsg",result?.error||"Não foi possível alterar a transmissão da mesa.");
 });
});
window.ANITOPE_ROOM={socket,getState:()=>({room,playerId,campaignId})};
let campaignUser=null,campaignInfo=null;
try{resumeToken=localStorage.getItem("anitos.resumeToken")||""}catch{}
function msg(id,t){$(id).textContent=t||""}
function renderSheetValue(value, fallbackName){
  const data=value&&typeof value==="object"&&!Array.isArray(value)?value:{};
  const summary=data.resumo&&typeof data.resumo==="object"?data.resumo:data;
  const status=data.status&&typeof data.status==="object"?data.status:data;
  const inventory=data.inv&&typeof data.inv==="object"?data.inv:data;
  const skills=data.skills&&typeof data.skills==="object"?data.skills:data;
  const pick=(group,key)=>group[key]!==undefined&&group[key]!==null?group[key]:(data[key]!==undefined&&data[key]!==null?data[key]:undefined);
  const has=(group,key)=>pick(group,key)!==undefined&&pick(group,key)!=="";
  const display=(v)=>v===undefined||v===null||v===""?"−":typeof v==="object"?Array.isArray(v)?v.map(x=>typeof x==="object"?JSON.stringify(x):String(x)).join(", "):Object.entries(v).map(([k,x])=>k+": "+(x==null?"−":String(x))).join("\n"):String(v);
  const root=document.createElement("article");root.className="sheet-card";
  const accent=typeof data.color==="string"&&/^#[0-9a-f]{6}$/i.test(data.color)?data.color:"#000080";root.style.setProperty("--sheet-accent",accent);
  const header=document.createElement("header");header.className="sheet-header";
  const identity=document.createElement("div");
  const title=document.createElement("div");title.className="sheet-name";title.textContent=String(data.nome||data.name||fallbackName||"Personagem");
  identity.append(title);
  const summaryValue=data.resumo&&typeof data.resumo!=="object"?data.resumo:undefined;
  if(summaryValue!==undefined&&summaryValue!==""){const p=document.createElement("div");p.className="sheet-summary";p.textContent=display(summaryValue);identity.append(p)}
  const id=document.createElement("div");id.className="sheet-field";const idLabel=document.createElement("strong");idLabel.textContent="Ficha";const idValue=document.createElement("span");idValue.textContent=String(data.id||"ANITOPE");id.append(idLabel,idValue);
  header.append(identity,id);root.append(header);
  const makeSection=(label)=>{const section=document.createElement("section");section.className="sheet-section";const heading=document.createElement("div");heading.className="sheet-section-title";heading.textContent=label;section.append(heading);root.append(section);return section};
  const addField=(parent,label,val)=>{if(val===undefined||val===null||val==="")return;const field=document.createElement("div");field.className="sheet-field";const strong=document.createElement("strong");strong.textContent=label;const span=document.createElement("span");span.textContent=display(val);field.append(strong,span);parent.append(field)};
  const statDefs=[["HP","hp","hpMax",summary],["STA","sta","staMax",summary],["NEU","neu","neuMax",status],["O₂","o2","o2Max",status],["ATK","atk",null,summary],["DEF","def",null,summary],["AGI","agi",null,summary],["IQ","iq",null,summary]];
  const stats=statDefs.filter(([label,key,maxKey,group])=>has(group,key));
  if(stats.length){const section=makeSection("STATUS VITAL");const grid=document.createElement("div");grid.className="sheet-stats";for(const [label,key,maxKey,group] of stats){const card=document.createElement("div");card.className="sheet-stat";const l=document.createElement("div");l.className="sheet-stat-label";l.textContent=label;const v=document.createElement("div");v.className="sheet-stat-value";v.textContent=display(pick(group,key));if(maxKey&&has(group,maxKey)){const max=document.createElement("small");max.textContent=" / "+display(pick(group,maxKey));v.append(max)}card.append(l,v);grid.append(card)}section.append(grid)}
  const conditionDefs=[["Condição","cond",status],["Temperatura","temp",status]];
  if(conditionDefs.some(([label,key,group])=>has(group,key))){const section=makeSection("CONDIÇÃO");const grid=document.createElement("div");grid.className="sheet-fields";conditionDefs.forEach(([label,key,group])=>addField(grid,label,pick(group,key)));section.append(grid)}
  const inventoryDefs=[["Cabeça","cabeca"],["Torso","torso"],["Pernas","pernas"],["Mão esquerda","maoe"],["Mão direita","maod"],["Peso","peso"],["Itens","itens"],["Amizade","amizade"],["Dinheiro","dinheiro"]];
  if(inventoryDefs.some(([label,key])=>has(inventory,key))){const section=makeSection("INVENTÁRIO");const grid=document.createElement("div");grid.className="sheet-fields";inventoryDefs.forEach(([label,key])=>addField(grid,label,pick(inventory,key)));section.append(grid)}
  const skillDefs=[["S","s"],["O","o"],["C","c"],["P","p"],["Naturais","nat"],["Aprendendo","apr"],["Aprendidas","apd"]];
  if(skillDefs.some(([label,key])=>has(skills,key)||has(data,key))){const section=makeSection("HABILIDADES");const grid=document.createElement("div");grid.className="sheet-fields";skillDefs.forEach(([label,key])=>addField(grid,label,pick(skills,key)));section.append(grid)}
  const known=new Set(["id","nome","name","color","classFont","resumo","hp","hpMax","iq","agi","atk","def","sta","staMax","skills","s","o","c","p","apd","apr","nat","status","o2","neu","cond","temp","o2Max","neuMax","inv","maod","maoe","peso","itens","torso","cabeca","pernas","amizade","dinheiro"]);
  const extras=Object.entries(data).filter(([key,val])=>!known.has(key)&&val!==undefined&&val!==null&&val!=="");
  if(extras.length){const section=makeSection("OUTRAS INFORMAÇÕES");const grid=document.createElement("div");grid.className="sheet-fields";extras.forEach(([key,val])=>addField(grid,key,val));section.append(grid)}
  if(root.children.length===1){const empty=document.createElement("p");empty.className="sheet-empty";empty.textContent="Esta ficha ainda não possui atributos preenchidos.";root.append(empty)}
  return root;
 }
let campaignSheetRefreshInFlight=false;
let tabletopTransmissionEnabled=true;
let dvdAnimationFrame=null;
let dvdLastFrame=0,dvdX=22,dvdY=22,dvdVX=2.4,dvdVY=1.8,dvdHue=0;
function stopDvdAnimation(){if(dvdAnimationFrame!==null)cancelAnimationFrame(dvdAnimationFrame);dvdAnimationFrame=null}
function animateDvd(timestamp){
 const host=$("tabletopOffScreen"),logo=$("tabletopDvdLogo");
 if(!host||host.hidden||!logo){stopDvdAnimation();return}
 if(!dvdLastFrame)dvdLastFrame=timestamp;
 const delta=Math.min(2,(timestamp-dvdLastFrame)/16.67);dvdLastFrame=timestamp;
 const maxX=Math.max(0,host.clientWidth-logo.offsetWidth),maxY=Math.max(0,host.clientHeight-logo.offsetHeight);
 dvdX+=dvdVX*delta;dvdY+=dvdVY*delta;
 let collided=false;
 if(dvdX<=0||dvdX>=maxX){dvdX=Math.max(0,Math.min(maxX,dvdX));dvdVX*=-1;collided=true}
 if(dvdY<=0||dvdY>=maxY){dvdY=Math.max(0,Math.min(maxY,dvdY));dvdVY*=-1;collided=true}
 if(collided){dvdHue=(dvdHue+47+Math.floor(Math.random()*31))%360;logo.style.setProperty("--dvd-hue",dvdHue+"deg")}
 logo.style.transform="translate("+dvdX+"px,"+dvdY+"px)";
 dvdAnimationFrame=requestAnimationFrame(animateDvd)
}
function startDvdAnimation(){
 const screen=$("tabletopOffScreen"),logo=$("tabletopDvdLogo");
 if(!screen||!logo||screen.hidden)return;
 if(logo.complete&&logo.naturalWidth){if(dvdAnimationFrame===null)dvdAnimationFrame=requestAnimationFrame(animateDvd);return}
 if(logo.dataset.animationPending==="true")return;
 logo.dataset.animationPending="true";
 logo.addEventListener("load",()=>{delete logo.dataset.animationPending;if(!screen.hidden&&dvdAnimationFrame===null)dvdAnimationFrame=requestAnimationFrame(animateDvd)},{once:true});
}
function applyTabletopTransmission(_enabled){
 const tab=$("roomTabTabletop"),screen=$("tabletopOffScreen"),frame=$("tabletopFrame");
 if(!tab||!frame||!screen)return;
 tab.hidden=false;
 $("roomTabs").classList.add("has-tabletop");
 screen.hidden=false;
 frame.hidden=true;
 frame.removeAttribute("src");
 stopDvdAnimation();dvdLastFrame=0;
 startDvdAnimation();
}
async function refreshCampaignSheet(){
 if(!campaignId||campaignSheetRefreshInFlight)return;campaignSheetRefreshInFlight=true;try{const response=await fetch("/api/campaigns/"+encodeURIComponent(campaignId)+"/characters",{credentials:"same-origin"});const payload=await response.json().catch(()=>({}));if(!response.ok)throw new Error(payload.error||"Não foi possível carregar sua ficha.");const characters=Array.isArray(payload.characters)?payload.characters:[];const isCampaignOwner=campaignInfo?.is_owner===true;const visibleCharacters=isCampaignOwner?characters.filter(character=>character.assigned_player_id===campaignUser.id):characters;$("campaignSheetData").replaceChildren();if(!visibleCharacters.length)$("campaignSheetStatus").textContent=isCampaignOwner?"Nenhuma ficha foi atribuída à sua conta nesta campanha. Atribua uma ficha a você pelo menu da campanha.":"Nenhuma ficha foi atribuída a esta conta nesta campanha.";else{for(const character of visibleCharacters){$("campaignSheetData").append(renderSheetValue(character.data,character.name))}$("campaignSheetStatus").textContent=visibleCharacters.length+" ficha(s) vinculada(s) · somente leitura · verificado "+new Date().toLocaleTimeString("pt-BR")}}catch(error){$("campaignSheetStatus").textContent=error.message}finally{campaignSheetRefreshInFlight=false}
}
function activateRoomTab(tabName){
 const allowed=new Set(["data","sheet","chat","tabletop"]);if(!allowed.has(tabName))return;
 document.querySelectorAll("[data-room-tab]").forEach(button=>{const active=button.dataset.roomTab===tabName;button.classList.toggle("active",active);button.setAttribute("aria-selected",String(active));button.tabIndex=active?0:-1});
 document.querySelectorAll(".room-tab-pane").forEach(pane=>pane.classList.toggle("hidden",pane.id!=="roomPane"+tabName.charAt(0).toUpperCase()+tabName.slice(1)));
 if(tabName==="sheet"&&room)refreshCampaignSheet();
}
$("roomTabs").addEventListener("click",event=>{const button=event.target.closest("[data-room-tab]");if(button)activateRoomTab(button.dataset.roomTab)});
$("roomTabs").addEventListener("keydown",event=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(event.key))return;const tabs=Array.from(document.querySelectorAll("[data-room-tab]")).filter(button=>!button.hidden);const current=tabs.indexOf(document.activeElement);let next=current;if(event.key==="ArrowLeft")next=(current-1+tabs.length)%tabs.length;else if(event.key==="ArrowRight")next=(current+1)%tabs.length;else if(event.key==="Home")next=0;else next=tabs.length-1;event.preventDefault();tabs[next].focus();activateRoomTab(tabs[next].dataset.roomTab)});
activateRoomTab(new URLSearchParams(location.search).get("tab")==="sheet"?"sheet":"data");
socket.on("tabletop:transmission:changed",payload=>{if(payload?.campaign_id!==campaignId||typeof payload.enabled!=="boolean")return;campaignInfo=Object.assign({},campaignInfo,{tabletop_transmission_enabled:payload.enabled});applyTabletopTransmission(payload.enabled)});
 async function initializeCampaignContext(){
 if(!campaignId)return;$("campaignSheetPanel").classList.remove("hidden");$("campaignSheetStatus").textContent="Validando acesso à campanha...";
 try{const [mr,cr]=await Promise.all([fetch("/api/auth/me",{credentials:"same-origin"}),fetch("/api/campaigns/"+encodeURIComponent(campaignId),{credentials:"same-origin"})]);const me=await mr.json().catch(()=>({})),camp=await cr.json().catch(()=>({}));if(!mr.ok||!camp.campaign)throw new Error(camp.error||me.error||"Acesso à campanha negado.");campaignUser=me.user;campaignInfo=camp.campaign;socket.emit("tabletop:campaign:join",{campaignId},result=>{if(!result?.success)console.warn("[room] Não foi possível acompanhar o estado da transmissão:",result?.error||"falha de conexão")});$("tabletopFrame").onload=syncTabletopFrame;applyTabletopTransmission(campaignInfo.tabletop_transmission_enabled!==false);if(tabletopTransmissionEnabled&&new URLSearchParams(location.search).get("tab")==="tabletop")activateRoomTab("tabletop");document.querySelector(".hero .muted").textContent="CAMPANHA: "+campaignInfo.title+" · crie uma sala ou entre com o código compartilhado.";$("roomName").value=campaignInfo.title+" − Sala";$("adminName").value=campaignUser.displayName||"Mestre";$("playerName").value=campaignUser.displayName||"Jogador";await refreshCampaignSheet();setInterval(()=>{if(room&&$("roomTabSheet").classList.contains("active"))refreshCampaignSheet()},5000)}catch(error){$("lobbyMsg").textContent=error.message+" Retornando ao menu.";setTimeout(()=>window.location.replace("/home?reason=select-campaign"),1000)}
}

function renderStatus(){
 if(!socket.connected){$("status").textContent="Desconectado";return}
 $("status").textContent=pingMs===null?"Conectado - medindo ping...":"Conectado - ping "+pingMs+" ms";
}
function measurePing(){
 if(!socket.connected)return;
 const sentAt=Date.now();
 socket.emit("system:ping",sentAt,()=>{
  if(pingTimeoutTimer){clearTimeout(pingTimeoutTimer);pingTimeoutTimer=null}
  pingMs=Date.now()-sentAt;renderStatus();
 });
 if(pingTimeoutTimer)clearTimeout(pingTimeoutTimer);
 pingTimeoutTimer=setTimeout(()=>{
  pingTimeoutTimer=null;
  if(!socket.connected)return;
  $("status").textContent="Conexão instável − reconectando...";
  msg(room?"roomMsg":"lobbyMsg","A conexão parou de responder. Tentando recuperar a sessão...");
  socket.disconnect();
  socket.connect();
 },12000);
}
function saveToken(token){
 resumeToken=token||"";
 try{if(resumeToken)localStorage.setItem("anitos.resumeToken",resumeToken);else localStorage.removeItem("anitos.resumeToken")}catch{}
}
function updateRollButton(){
 $("roll").disabled=!socket.connected||!room||isResuming||isRolling||dicePool.length===0;
}
function unlockRoll(){
  isRolling=false;
  if(rollUnlockTimer){clearTimeout(rollUnlockTimer);rollUnlockTimer=null}
  updateRollButton();
 }
 function returnToLobby(message){
 room=null;playerId=null;isResuming=false;unlockRoll();syncTabletopFrame();
 document.body.classList.remove("session-active");
 hideRollFocus();
 $("room").classList.remove("active");
 $("lobby").classList.remove("hidden");
 updateRollButton();
 if(message)msg("lobbyMsg",message);
}
function show(state){
 room=state;syncTabletopFrame();
 document.body.classList.add("session-active");
 $("lobby").classList.add("hidden");
 $("room").classList.add("active");
 $("title").textContent=state.title;
 $("code").textContent=state.code;
 const me=state.players.find(p=>p.id===playerId);
 $("role").textContent=me?.admin?"ADMINISTRADOR":"JOGADOR";
 $("adminTools").classList.toggle("hidden",!me?.admin);
 $("count").textContent="("+state.players.length+")";
 $("players").replaceChildren();
 state.players.forEach(p=>{
  const el=document.createElement("div");el.className="player";
  const label=document.createElement("span");
  label.textContent=(p.admin?"♛ ":"● ")+p.name+(p.admin?" - ADM":"")+(p.connected?"":" - DESCONECTADO");
  el.append(label);
  if(me?.admin&&!p.admin){
   const ban=document.createElement("button");ban.className="secondary admin-action";ban.textContent="BANIR";
   ban.onclick=()=>{if(confirm("Banir "+p.name+" desta sala?"))socket.emit("room:ban",{playerId:p.id})};
   el.append(ban);
  }
  $("players").append(el);
 });
 $("log").replaceChildren();
 if(!state.rolls.length){$("log").textContent="Nenhuma rolagem registrada."}
 else state.rolls.forEach(r=>addRoll(r,false));
 $("chatMessages").replaceChildren();
 if(!Array.isArray(state.chat)||!state.chat.length){const empty=document.createElement("div");empty.className="chat-empty";empty.textContent="Nenhuma mensagem ainda."; $("chatMessages").append(empty)}
 else state.chat.forEach(m=>addChatMessage(m,false));
 updateRollButton();
}
function addRoll(r,top=true){
 if($("log").textContent==="Nenhuma rolagem registrada.")$("log").textContent="";
 const el=document.createElement("div");el.className="event";el.dataset.rollId=r.id;
 const info=document.createElement("div");info.className="info";
 const b=document.createElement("strong");b.textContent=r.name;
 const small=document.createElement("small");
 const dice=Array.isArray(r.dice)?r.dice:[{sides:r.sides,natural:r.natural,total:r.total,modifier:r.modifier||0}];
 small.textContent="Por "+r.playerName+" - "+dice.length+" dado(s) - "+new Date(r.time).toLocaleTimeString("pt-BR");
 info.append(b,small);
 const results=document.createElement("div");results.className="dice-results";
 dice.forEach((die,i)=>{
  const box=document.createElement("div");box.className="die-result";box.dataset.dieIndex=i;box.textContent=String(die.total);
  results.append(box);
 });
 el.append(info,results);
 const me=room?.players.find(p=>p.id===playerId);
 if(me?.admin){
  const del=document.createElement("button");del.className="secondary admin-action";del.textContent="APAGAR";
  del.onclick=()=>{if(confirm("Apagar esta rolagem do histórico para todos?"))socket.emit("roll:delete",{id:r.id})};
  el.append(del);
 }
 top?$("log").prepend(el):$("log").append(el);
 while($("log").children.length>100)$("log").lastChild.remove();
 if(top)animateRoll(el,dice);
}
function animateRoll(el,dice){
 const boxes=[...el.querySelectorAll(".die-result")];
 boxes.forEach((box,i)=>{
  const die=dice[i],duration=1000,start=Date.now();box.classList.add("rolling");
  const tick=()=>{
   const elapsed=Date.now()-start;
   if(elapsed>=duration){box.textContent=String(die.total);box.classList.remove("rolling");return}
   box.textContent=String(1+Math.floor(Math.random()*die.sides));
   setTimeout(tick,55);
  };
  tick();
 });
}
function hideRollFocus(){
 const overlay=$("rollFocusOverlay");
 if(rollFocusTimer){clearTimeout(rollFocusTimer);rollFocusTimer=null}
 if(overlay)overlay.classList.remove("visible");
}
function showRollFocus(r){
 if(!window.matchMedia("(max-width: 700px) and (orientation: portrait)").matches)return;
 const overlay=$("rollFocusOverlay"),subtitle=$("rollFocusSubtitle"),results=$("rollFocusResults"),status=$("rollFocusStatus");
 if(rollFocusTimer){clearTimeout(rollFocusTimer);rollFocusTimer=null}
 const run=++rollFocusRun;
 const dice=Array.isArray(r.dice)?r.dice:[{sides:r.sides,total:r.total}];
 subtitle.textContent=(r.name||r.playerName||"Rolagem")+" − "+[...new Set(dice.map(die=>"D"+die.sides))].join(" + ");
 results.replaceChildren();
 const boxes=dice.map(die=>{
  const box=document.createElement("div");box.className="roll-focus-die rolling";box.textContent="…";box.setAttribute("aria-label","D"+die.sides);results.append(box);return {box,die};
 });
 status.textContent="Rolando "+dice.length+" dado(s)...";
 overlay.classList.add("visible");
 const start=Date.now(),duration=1000;
 const tick=()=>{
  if(run!==rollFocusRun)return;
  const elapsed=Date.now()-start;
  if(elapsed>=duration){
   boxes.forEach(({box,die})=>{box.textContent=String(die.total);box.classList.remove("rolling")});
   status.textContent="Resultado final";
   rollFocusTimer=setTimeout(()=>{if(run===rollFocusRun)hideRollFocus()},3000);
   return;
  }
  boxes.forEach(({box,die})=>{box.textContent=String(1+Math.floor(Math.random()*die.sides))});
  rollFocusTimer=setTimeout(tick,55);
 };
 tick();
}
function addChatMessage(m,top=true){
 const box=$("chatMessages");const empty=box.querySelector(".chat-empty");if(empty)empty.remove();
 const el=document.createElement("div");el.className="chat-message";el.dataset.messageId=m.id;
 const meta=document.createElement("div");meta.className="chat-meta";const author=document.createElement("strong");author.textContent=m.playerName;
 const time=document.createElement("span");time.textContent=new Date(m.time).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"});meta.append(author,time);
 const body=document.createElement("div");body.className="chat-text";body.textContent=m.text;el.append(meta,body);
 const me=room?.players.find(p=>p.id===playerId);if(me?.admin){const del=document.createElement("button");del.className="secondary admin-action";del.textContent="APAGAR";del.onclick=()=>{if(confirm("Apagar esta mensagem do chat para todos?"))socket.emit("chat:delete",{id:m.id})};el.append(del)}
 box.append(el);while(box.children.length>100)box.firstChild.remove();box.scrollTop=box.scrollHeight;
}
function renderPool(){
 const grouped={};dicePool.forEach(d=>grouped[d]=(grouped[d]||0)+1);
 $("dicePool").textContent=Object.entries(grouped).map(([s,n])=>n+"d"+s).join(" + ")||"Nenhum";
 $("roll").disabled=!socket.connected||!room||isResuming||dicePool.length===0;
}
$("create").onclick=()=>{
 if(!socket.connected)return msg("lobbyMsg","Sem conexão com o servidor. Aguarde a reconexão.");
 socket.emit("room:create",{name:$("adminName").value,title:$("roomName").value,...(campaignId?{campaignId}:{})});
 $("character").value=$("adminName").value;
};
$("join").onclick=()=>{
 if(!socket.connected)return msg("lobbyMsg","Sem conexão com o servidor. Aguarde a reconexão.");
 if(!$("playerName").value.trim()||!$("roomCode").value.trim())return msg("lobbyMsg","Preencha nome e código.");
 socket.emit("room:join",{name:$("playerName").value,code:$("roomCode").value,...(campaignId?{campaignId}:{})});
 $("character").value=$("playerName").value;
};
$("refreshCampaignSheet").onclick=refreshCampaignSheet;
document.addEventListener("keydown",event=>{
 const target=event.target;
 const typing=target&&(target.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
 if(event.key!=="'"||typing||event.ctrlKey||event.altKey||event.metaKey)return;
 event.preventDefault();
 refreshCampaignSheet();
});
$("dice").onclick=e=>{
 const b=e.target.closest("[data-s]");if(!b)return;
 if(dicePool.length>=20)return msg("roomMsg","Limite de 20 dados por rolagem.");
 dicePool.push(Number(b.dataset.s));renderPool();
};
$("clearDice").onclick=()=>{dicePool=[];renderPool()};
$("roll").onclick=()=>{
 if(!socket.connected||!room||isResuming||isRolling||!dicePool.length)return;
 isRolling=true;
 updateRollButton();
 if(rollUnlockTimer)clearTimeout(rollUnlockTimer);
 rollUnlockTimer=setTimeout(unlockRoll,4200);
 socket.emit("dice:roll",{dice:[...dicePool],character:$("character").value});
};
$("chatForm").onsubmit=e=>{e.preventDefault();const text=$("chatInput").value.trim();if(!text)return;if(!socket.connected||!room)return msg("roomMsg","Conecte-se a uma sala para enviar mensagens.");socket.emit("chat:send",{text});$("chatInput").value=""};
$("copy").onclick=async()=>{
 try{await navigator.clipboard.writeText($("code").textContent);msg("roomMsg","Código copiado!")}
 catch{msg("roomMsg","Copie o código: "+$("code").textContent)}
};
$("leave").onclick=()=>{
 if(socket.connected)socket.emit("room:leave");
 saveToken("");returnToLobby();
};
$("close").onclick=()=>{
 if(confirm("Encerrar a sala para todos?")&&socket.connected)socket.emit("room:close");
};
socket.on("connect",()=>{
 renderStatus();
 measurePing();
 if(!pingTimer)pingTimer=setInterval(measurePing,5000);
 if(resumeToken){
  isResuming=true;
  $("status").textContent="Reconectando à sessão...";
  msg("roomMsg","Reconectando à sessão...");
  updateRollButton();
  socket.emit("room:resume",{token:resumeToken,...(campaignId?{campaignId}:{})});
 }else{
  renderStatus();
  if(room)returnToLobby("A sessão anterior não pôde ser recuperada. Entre novamente pelo lobby.");
  updateRollButton();
 }
 msg("lobbyMsg","");
});
socket.on("disconnect",()=>{
 if(pingTimeoutTimer){clearTimeout(pingTimeoutTimer);pingTimeoutTimer=null}
 $("status").textContent="Conexão perdida − tentando reconectar...";
 isResuming=Boolean(resumeToken);
 updateRollButton();
 if(room)msg("roomMsg","Conexão perdida. Tentando recuperar a sessão...");
});
socket.on("room:joined",state=>{
 playerId=state.playerId;
 saveToken(state.recoveryToken);
 isResuming=false;
 renderStatus();
 show(state);
 msg("roomMsg","");
 msg("lobbyMsg","");
});
socket.on("room:state",state=>{
 if(room&&room.code===state.code)show(state);
});
socket.on("room:tabletop:transmission",payload=>{
 if(!room||String(payload?.campaignId||"")!==(room.campaignId||""))return;
 room.tabletopTransmitting=Boolean(payload.enabled);syncTabletopFrame();
});
socket.on("dice:rolled",r=>{
 if(room){const rolledDice=Array.isArray(r.dice)?r.dice.length:1;window.dispatchEvent(new CustomEvent("anitope:dice-roll",{detail:{count:Math.max(1,rolledDice)}}));showRollFocus(r);addRoll(r,true);const ds=Array.isArray(r.dice)?r.dice:[{sides:r.sides,total:r.total}];msg("roomMsg",r.playerName+" rolou "+ds.map(d=>"D"+d.sides+": "+d.total).join(" | "))}
});
socket.on("chat:message",m=>{if(room)addChatMessage(m,true)});
socket.on("room:banned",m=>{saveToken("");room=null;playerId=null;returnToLobby(m)});
socket.on("app:error",m=>{
 if(isResuming){isResuming=false;renderStatus();updateRollButton()}
 if(isRolling)unlockRoll();
 msg(room?"roomMsg":"lobbyMsg",m);
});
socket.on("room:resume:failed",m=>{
 saveToken("");
 returnToLobby(m);
 renderStatus();
});
socket.on("room:closed",m=>{
 alert(m);
 saveToken("");
 returnToLobby("A sala foi encerrada.");
});
const paletteControl=$("palette");if(paletteControl){paletteControl.addEventListener("change",()=>{if(!premiumPaletteAllowed){applyPalette("menta",false);return}applyPalette(paletteControl.value,true)})}
 initializePremiumPalette();
 renderPool();
 updateRollButton();
 initializeCampaignContext();
})();

