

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
function roomText(value){
 if(value===undefined||value===null||value==="")return "—";
 if(Array.isArray(value))return value.map(item=>item===undefined||item===null?"":String(item)).filter(Boolean).join(", ")||"—";
 if(typeof value==="object")return JSON.stringify(value);
 return String(value);
}

const ROOM_SYSTEM_ATTRIBUTES={
'GLOBAL':['ATAQUE','DEFESA','AGILIDADE','INTELIGÊNCIA'],'STATUS':['NEUROPSICOLOGIA','OXIGÊNIO','TEMPERATURA','STAMINA'],'LUTA':['FORÇA','PRECISÃO'],'RESISTÊNCIA':['IMUNIDADE','REFLEXO'],'ACROBACIA':['EQUILÍBRIO','PARKOUR'],'SOCIAL':['CARISMA','PERSUASÃO'],'SENTIDOS':['FURTIVIDADE','PERCEPÇÃO'],'TÉCNICA':['PILOTAGEM','MEDICINA','COZINHAR','QUÍMICA','ENGENHARIA','MECÂNICA','PSICOLOGIA','HACKING','INVESTIGAR'],'AUXILIARES':['CORAGEM','SORTE']};
const ROOM_SYSTEM_TESTS=[
['TESTE DE ATAQUE','PRECISÃO','1d20',''],['TESTE DE DEFESA','1d20 (AGI)','1d10, Habilidade',''],['TESTE DE AGILIDADE','1d20','Habilidade','Sucesso quando o dado é menor que AGI.'],['TESTE DE INTELIGÊNCIA','1d6','IQ (30)','Varia conforme contexto de utilidade.'],['TESTE DE NEUROPSICOLOGIA','1d6','Habilidade',''],['TESTE DE FORÇA','2d20','(AGI - 10), Habilidade','Indicar dados separadamente.'],['TESTE DE PRECISÃO','1d100','Habilidade',''],['TESTE DE IMUNIDADE','2d10','(DEF - 10), Habilidade','Indicar dados separadamente.'],['TESTE DE REFLEXO','1d6','Habilidade',''],['TESTE DE EQUILÍBRIO','2d20','Habilidade','Indicar dados separadamente.'],['TESTE DE PARKOUR','1d20','(AGI - 12), Habilidade',''],['TESTE DE CARISMA','1d6','Habilidade',''],['TESTE DE PERSUASÃO','2d6','Habilidade','Indicar dados separadamente.'],['TESTE DE FURTIVIDADE','1d6','Habilidade',''],['TESTE DE PERCEPÇÃO (MENOR)','1d6','Habilidade',''],['TESTE DE PERCEPÇÃO (MAIOR)','3d6','Habilidade','Indicar dados separadamente.'],['TESTE DE PILOTAGEM','1d20','IQ (25)','Habilidade requisitada.'],['TESTE DE MEDICINA','1d100','','Habilidade requisitada.'],['TESTE DE QUÍMICA','3d6','','Habilidade requisitada; indicar dados separadamente.'],['TESTE DE ENGENHARIA','2d4','','Habilidade requisitada; indicar dados separadamente.'],['TESTE DE MECÂNICA','1d12','','Habilidade requisitada; indicar dados separadamente.'],['TESTE DE PSICOLOGIA','1d6','IQ (30), Habilidade','Habilidade requisitada.'],['TESTE DE HACKING','3–5d6','','Habilidade requisitada; indicar dados separadamente.'],['TESTE DE INVESTIGAR','1d6','Habilidade',''],['TESTE DE SOBERBA','1d6','Habilidade',''],['TESTE DE GANÂNCIA','3d6','Habilidade',''],['TESTE DE INVEJA','2d6','Habilidade',''],['TESTE DE IRA','1d20','Habilidade',''],['TESTE DE LUXÚRIA','1d4','Habilidade',''],['TESTE DE GULA','1d8','Habilidade',''],['TESTE DE VONTADE','1d6','Habilidade',''],['TESTE DE CORAGEM','1d4','CORAGEM',''],['TESTE DE SORTE','1d6','SORTE','']];
const ROOM_SYSTEM_BATTLE=[['INICIATIVA / VANTAGEM','1d4'],['ATAQUE','1d20 + 1d100'],['ESQUIVA (AGI)','1d20'],['CONTRA-ATAQUE','1d20 + 1d100'],['BLOQUEIO (DEF)','1d20 + 1d10'],['CARGA','1d6']];
const ROOM_SYSTEM_MELEE=[['FORÇA — BÔNUS DE DANO','1d20','18–19: Hazard (passa pela DEF). 20: Hazard Crítico (passa pela DEF e multiplica por 1,5).'],['AGILIDADE — TESTE DE ACERTO','1d20','1–10: Falha. 11–20: Sucesso.']];
const ROOM_SYSTEM_RANGED=[['PRECISÃO — BÔNUS DE DANO','1d100','1–50: ×1 Fraco. 51–75: ×1,25 Bom. 76–89: ×1,50 Hazard (passa pela DEF). 90–100: ×2 Hazard Crítico (passa pela DEF).'],['INTELIGÊNCIA — TESTE DE ACERTO','1d6','1–3: Falha. 4–6: Sucesso.']];
function appendRoomAttributeValues(root,data,characterId,canEdit){
 const attrs=data.atributos&&typeof data.atributos==='object'?data.atributos:{},section=document.createElement('section');section.className='sheet-section';
 const heading=document.createElement('div');heading.className='sheet-section-title';heading.textContent='ATRIBUTOS';section.append(heading);
 const grid=document.createElement('div');grid.className='sheet-attributes-grid';
 Object.entries(ROOM_SYSTEM_ATTRIBUTES).forEach(([category,names])=>{const group=document.createElement('div');group.className='sheet-attribute-group';const title=document.createElement('strong');title.textContent=category;group.append(title);names.forEach(name=>{const line=document.createElement('div');line.className='sheet-attribute-value';const label=document.createElement('span'),value=document.createElement('span');label.textContent=name+':';const raw=attrs[name];value.textContent=raw===undefined||raw===null||raw===''?'—':'['+String(raw)+']';line.append(label,value);group.append(line)});grid.append(group)});section.append(grid);root.append(section);
 if(!canEdit)return;
 const editor=document.createElement('section');editor.className='sheet-section';const editHeading=document.createElement('div');editHeading.className='sheet-section-title';editHeading.textContent='EDITAR ATRIBUTOS — MESTRE';editor.append(editHeading);
 const editGrid=document.createElement('div');editGrid.className='sheet-attributes-grid';
 Object.entries(ROOM_SYSTEM_ATTRIBUTES).forEach(([category,names])=>{const group=document.createElement('div');group.className='sheet-attribute-group';const title=document.createElement('strong');title.textContent=category;group.append(title);names.forEach(name=>{const label=document.createElement('label');label.className='sheet-attribute-value';const caption=document.createElement('span'),input=document.createElement('input');caption.textContent=name+':';input.type='text';input.maxLength=80;input.value=attrs[name]===undefined||attrs[name]===null?'':String(attrs[name]);input.dataset.attribute=name;input.style.width='92px';label.append(caption,input);group.append(label)});editGrid.append(group)});
 editor.append(editGrid);const actions=document.createElement('div');actions.style.cssText='display:flex;gap:8px;align-items:center;margin-top:8px;flex-wrap:wrap';const save=document.createElement('button');save.type='button';save.className='secondary';save.textContent='SALVAR ATRIBUTOS';save.dataset.saveAttributes=characterId;const status=document.createElement('span');status.className='tiny';status.dataset.attributeStatus=characterId;actions.append(save,status);editor.append(actions);root.append(editor);
}
function renderRoomSystemCatalog(filter=""){
 const host=$("roomSystemCatalogItems");if(!host)return;host.replaceChildren();const query=String(filter||"").trim().toLocaleLowerCase("pt-BR");
 const groups=[{name:"ATRIBUTOS",items:Object.entries(ROOM_SYSTEM_ATTRIBUTES).flatMap(([category,names])=>names.map(name=>({title:name,description:"Categoria: "+category})))},{name:"TESTES",items:ROOM_SYSTEM_TESTS.map(([title,roll,bonus,note])=>({title,description:"Rolagem: "+roll+(bonus?" · Bônus: "+bonus:"")+(note?" · OBS.: "+note:"")}))},{name:"SISTEMA DE BATALHA",items:ROOM_SYSTEM_BATTLE.map(([title,roll])=>({title,description:"Rolagem: "+roll}))},{name:"MELEE",items:ROOM_SYSTEM_MELEE.map(([title,roll,note])=>({title,description:"Rolagem: "+roll+" · "+note}))},{name:"RANGED",items:ROOM_SYSTEM_RANGED.map(([title,roll,note])=>({title,description:"Rolagem: "+roll+" · "+note}))}];
 let total=0;groups.forEach(group=>{const matches=group.items.filter(item=>(item.title+" "+item.description).toLocaleLowerCase("pt-BR").includes(query));if(!matches.length)return;total+=matches.length;const details=document.createElement("details");details.open=Boolean(query);const summary=document.createElement("summary");summary.textContent=group.name+" ("+matches.length+")";details.append(summary);const content=document.createElement("div");content.className="system-catalog-content";matches.forEach(item=>{const card=document.createElement("article");card.className="system-catalog-item";const title=document.createElement("strong"),description=document.createElement("p");title.textContent=item.title;description.textContent=item.description;card.append(title,description);content.append(card)});details.append(content);host.append(details)});
 if(!total){const empty=document.createElement("div");empty.className="system-catalog-empty";empty.textContent="Nenhum resultado encontrado.";host.append(empty)}
}

function renderSheetValue(value,fallbackName,characterId,canEditAttributes=false){
 const data=value&&typeof value==="object"&&!Array.isArray(value)?value:{},summary=data.resumo&&typeof data.resumo==="object"?data.resumo:data,status=data.status&&typeof data.status==="object"?data.status:data,inventory=data.inv&&typeof data.inv==="object"?data.inv:data,skills=data.skills&&typeof data.skills==="object"?data.skills:{};
 const pick=(group,key)=>group?.[key]!==undefined&&group?.[key]!==null?group[key]:data[key];
 const shown=(value)=>value===undefined||value===null||value===""?"—":roomText(value);
 const root=document.createElement("article");root.className="sheet-card";root.dataset.characterId=characterId||"";
 const header=document.createElement("header");header.className="sheet-header";const fontClass=typeof data.classFont==="string"&&/^char-[a-z0-9-]{1,40}$/i.test(data.classFont)?data.classFont:"char-Custom";
 const title=document.createElement("div");title.className="sheet-name "+fontClass;title.textContent=String(data.nome||data.name||fallbackName||"Personagem");
 const id=document.createElement("div");id.className="sheet-id "+fontClass;id.textContent=String(data.id||"ANITOPE");header.append(title,id);root.append(header);
 const section=name=>{const el=document.createElement("section");el.className="sheet-section";const heading=document.createElement("div");heading.className="sheet-section-title";heading.textContent=name;el.append(heading);root.append(el);return el};
 const line=(parent,label,val)=>{const item=document.createElement("div");item.className="sheet-summary-line";const strong=document.createElement("strong");strong.textContent=label+":";const span=document.createElement("span");span.textContent=shown(val);item.append(strong,span);parent.append(item)};
 const summarySection=section("RESUMO"),summaryGrid=document.createElement("div");summaryGrid.className="sheet-summary-grid";
 const atk=pick(summary,"atk"),def=pick(summary,"def"),extraAtk=pick(summary,"extraAtk"),extraDef=pick(summary,"extraDef");
 [["HP",shown(pick(summary,"hp"))+"/"+shown(pick(summary,"hpMax"))],["ATK",shown(atk)+" (+ "+shown(extraAtk)+")"],["IQ",shown(pick(summary,"iq"))],["STA",shown(pick(summary,"sta"))+"/"+shown(pick(summary,"staMax"))],["DEF",shown(def)+" (+ "+shown(extraDef)+")"],["AGI",shown(pick(summary,"agi"))]].forEach(([label,val])=>line(summaryGrid,label,val));summarySection.append(summaryGrid);
 const statusSection=section("STATUS"),statusLine=document.createElement("div");statusLine.className="sheet-status-line";
 [["COND.",pick(status,"cond")],["NEU",shown(pick(status,"neu"))+"/"+shown(pick(status,"neuMax"))],["TEMP",pick(status,"temp")],["O2",shown(pick(status,"o2"))+"/"+shown(pick(status,"o2Max"))]].forEach(([label,val])=>{const item=document.createElement("span");item.textContent=label+": "+shown(val);statusLine.append(item)});statusSection.append(statusLine);
 const invSection=section("INVENTÁRIO"),invGrid=document.createElement("div");invGrid.className="sheet-inventory-grid";
 [["CABEÇA","cabeca"],["MÃO E.","maoe"],["TORSO","torso"],["MÃO D.","maod"],["PERNAS","pernas"],["PESO","peso"]].forEach(([label,key])=>{const item=document.createElement("div");item.className="sheet-inventory-item";const strong=document.createElement("strong");strong.textContent=label+":";const span=document.createElement("span");span.textContent=shown(pick(inventory,key));item.append(strong,span);invGrid.append(item)});
 const items=document.createElement("div");items.className="sheet-inventory-item sheet-inventory-wide";const itemsLabel=document.createElement("strong");itemsLabel.textContent="ITENS:";const itemsValue=document.createElement("span");itemsValue.textContent=shown(pick(inventory,"itens"));items.append(itemsLabel,itemsValue);invGrid.append(items);
 [["AMZ.","amizade"],["DINHEIRO","dinheiro"]].forEach(([label,key])=>{const item=document.createElement("div");item.className="sheet-inventory-item";const strong=document.createElement("strong");strong.textContent=label+":";const span=document.createElement("span");const val=pick(inventory,key);span.textContent=key==="dinheiro"&&typeof val==="number"?val.toFixed(2).replace(".",","):shown(val);item.append(strong,span);invGrid.append(item)});invSection.append(invGrid);
 const skillSection=section("SKILL TABLE"),points=document.createElement("div");points.className="sheet-skill-points";["s","o","c","p"].forEach(key=>{const span=document.createElement("span");span.textContent=key.toUpperCase()+": "+shown(pick(skills,key));points.append(span)});skillSection.append(points);
 const table=document.createElement("table");table.className="sheet-skill-table";const head=document.createElement("tr");["NAT","APR","APD"].forEach(label=>{const th=document.createElement("th");th.textContent=label;head.append(th)});const thead=document.createElement("thead");thead.append(head);table.append(thead);const row=document.createElement("tr");["nat","apr","apd"].forEach(key=>{const td=document.createElement("td");td.textContent=shown(pick(skills,key));row.append(td)});const tbody=document.createElement("tbody");tbody.append(row);table.append(tbody);skillSection.append(table);
 appendRoomAttributeValues(root,data,characterId,canEditAttributes);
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
 if(!campaignId||campaignSheetRefreshInFlight)return;campaignSheetRefreshInFlight=true;try{const response=await fetch("/api/campaigns/"+encodeURIComponent(campaignId)+"/characters",{credentials:"same-origin"});const payload=await response.json().catch(()=>({}));if(!response.ok)throw new Error(payload.error||"Não foi possível carregar sua ficha.");const characters=Array.isArray(payload.characters)?payload.characters:[];const visibleCharacters=characters;const canEditAttributes=payload.readOnly===false;$("campaignSheetData").replaceChildren();if(!visibleCharacters.length)$("campaignSheetStatus").textContent="Nenhuma ficha vinculada a esta conta nesta campanha.";else{for(const character of visibleCharacters){$("campaignSheetData").append(renderSheetValue(character.data,character.name,character.id,canEditAttributes))}$("campaignSheetStatus").textContent=visibleCharacters.length+" ficha(s) vinculada(s) · verificado "+new Date().toLocaleTimeString("pt-BR")}renderRoomSystemCatalog($("roomSystemCatalogSearch")?.value||"")}catch(error){$("campaignSheetStatus").textContent=error.message}finally{campaignSheetRefreshInFlight=false}
}

function activateRoomTab(tabName){
 const allowed=new Set(["data","sheet","chat","tabletop"]);if(!allowed.has(tabName))return;
 document.querySelectorAll("[data-room-tab]").forEach(button=>{const active=button.dataset.roomTab===tabName;button.classList.toggle("active",active);button.setAttribute("aria-selected",String(active));button.tabIndex=active?0:-1});
 document.querySelectorAll(".room-tab-pane").forEach(pane=>pane.classList.toggle("hidden",pane.id!=="roomPane"+tabName.charAt(0).toUpperCase()+tabName.slice(1)));
 if(tabName==="sheet"&&room)refreshCampaignSheet();
}
$("campaignSheetData").addEventListener("click",async event=>{const button=event.target.closest("[data-save-attributes]");if(!button)return;const card=button.closest(".sheet-card");if(!card)return;const characterId=button.dataset.saveAttributes,status=card.querySelector("[data-attribute-status]"),attributes={};card.querySelectorAll("[data-attribute]").forEach(input=>{const value=input.value.trim();if(value!=="")attributes[input.dataset.attribute]=value});button.disabled=true;if(status)status.textContent="Salvando no servidor...";try{const response=await fetch("/api/characters/"+encodeURIComponent(characterId)+"/attributes",{method:"PATCH",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({attributes})});const result=await response.json().catch(()=>({}));if(!response.ok)throw new Error(result.error||"Não foi possível salvar os atributos.");if(status)status.textContent="Atributos salvos no servidor.";await refreshCampaignSheet()}catch(error){if(status)status.textContent=error.message;button.disabled=false}});
$("roomTabs").addEventListener("click",event=>{const button=event.target.closest("[data-room-tab]");if(button)activateRoomTab(button.dataset.roomTab)});
$("roomTabs").addEventListener("keydown",event=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(event.key))return;const tabs=Array.from(document.querySelectorAll("[data-room-tab]")).filter(button=>!button.hidden);const current=tabs.indexOf(document.activeElement);let next=current;if(event.key==="ArrowLeft")next=(current-1+tabs.length)%tabs.length;else if(event.key==="ArrowRight")next=(current+1)%tabs.length;else if(event.key==="Home")next=0;else next=tabs.length-1;event.preventDefault();tabs[next].focus();activateRoomTab(tabs[next].dataset.roomTab)});
activateRoomTab(new URLSearchParams(location.search).get("tab")==="sheet"?"sheet":"data");
socket.on("tabletop:transmission:changed",payload=>{if(payload?.campaign_id!==campaignId||typeof payload.enabled!=="boolean")return;campaignInfo=Object.assign({},campaignInfo,{tabletop_transmission_enabled:payload.enabled});applyTabletopTransmission(payload.enabled)});
 async function initializeCampaignContext(){
 if(!campaignId)return;$("campaignSheetPanel").classList.remove("hidden");$("campaignSheetStatus").textContent="Validando acesso à campanha...";
 try{const [mr,cr]=await Promise.all([fetch("/api/auth/me",{credentials:"same-origin"}),fetch("/api/campaigns/"+encodeURIComponent(campaignId),{credentials:"same-origin"})]);const me=await mr.json().catch(()=>({})),camp=await cr.json().catch(()=>({}));if(!mr.ok||!camp.campaign)throw new Error(camp.error||me.error||"Acesso à campanha negado.");campaignUser=me.user;campaignInfo=camp.campaign;socket.emit("tabletop:campaign:join",{campaignId},result=>{if(!result?.success)console.warn("[room] Não foi possível acompanhar o estado da transmissão:",result?.error||"falha de conexão")});$("tabletopFrame").onload=syncTabletopFrame;applyTabletopTransmission(campaignInfo.tabletop_transmission_enabled!==false);if(tabletopTransmissionEnabled&&new URLSearchParams(location.search).get("tab")==="tabletop")activateRoomTab("tabletop");const campaignCaption=document.querySelector(".hero .muted");if(campaignCaption)campaignCaption.textContent="CAMPANHA: "+campaignInfo.title+" · crie uma sala ou entre com o código compartilhado.";$("roomName").value=campaignInfo.title+" − Sala";$("adminName").value=campaignUser.displayName||"Mestre";$("playerName").value=campaignUser.displayName||"Jogador";await refreshCampaignSheet();setInterval(()=>{if(room&&$("roomTabSheet").classList.contains("active"))refreshCampaignSheet()},5000)}catch(error){$("lobbyMsg").textContent=error.message+" Retornando ao menu.";setTimeout(()=>window.location.replace("/home?reason=select-campaign"),1000)}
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
 if(room){window.dispatchEvent(new Event("anitope:dice-roll"));showRollFocus(r);addRoll(r,true);const ds=Array.isArray(r.dice)?r.dice:[{sides:r.sides,total:r.total}];msg("roomMsg",r.playerName+" rolou "+ds.map(d=>"D"+d.sides+": "+d.total).join(" | "))}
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
 const catalogSearch=$("roomSystemCatalogSearch");if(catalogSearch)catalogSearch.addEventListener("input",()=>renderRoomSystemCatalog(catalogSearch.value));renderRoomSystemCatalog();
 initializeCampaignContext();
})();

