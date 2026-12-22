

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

const roomSkillShop = {
            fisico: [
                { nome: 'Servente', req: { s: 1000, o: 0, c: 0, p: 0 } }, { nome: 'Pulo duplo?', req: { s: 1000, o: 0, c: 0, p: 0 } },
                { nome: 'Casca Grossa', req: { s: 2000, o: 0, c: 0, p: 0 } }, { nome: 'Esquentadinho', req: { s: 2500, o: 0, c: 0, p: 0 } },
                { nome: 'Equilibrista', req: { s: 0, o: 1000, c: 2000, p: 0 } }, { nome: 'Parkour!', req: { s: 3000, o: 1000, c: 0, p: 0 } },
                { nome: 'Maromba', req: { s: 4500, o: 0, c: 0, p: 0 } }, { nome: 'Try Harder', req: { s: 2000, o: 5000, c: 0, p: 0 } },
                { nome: 'Sobrevivente Final', req: { s: 6000, o: 0, c: 0, p: 0 } }, { nome: "You Can't See Me!", req: { s: 0, o: 0, c: -8000, p: 0 } },
                { nome: 'Antivirus', req: { s: 6000, o: 0, c: 0, p: 0 } }, { nome: 'Radiofóbio', req: { s: 7500, o: 0, c: 0, p: 0 } }
            ],
            tecnica: [
                { nome: 'Piloto', req: { s: 0, o: 1200, c: 0, p: 0 } }, { nome: 'Pistoleiro', req: { s: 0, o: 3000, c: 0, p: 0 } },
                { nome: 'Ladino', req: { s: 1000, o: 3000, c: 0, p: 0 } }, { nome: 'Medicina', req: { s: 0, o: 3000, c: 0, p: 500 } },
                { nome: 'Químico', req: { s: 0, o: 3000, c: 0, p: 3000 } }, { nome: 'Armeiro', req: { s: 0, o: 3500, c: 0, p: 500 } },
                { nome: 'Engenheiro', req: { s: 0, o: 3500, c: 0, p: 1000 } }, { nome: 'Mecânico', req: { s: 1000, o: 3500, c: 0, p: 0 } },
                { nome: 'Psicólogo', req: { s: 0, o: 1500, c: 2500, p: 5000 } }, { nome: 'Mafioso', req: { s: 0, o: 5000, c: 1500, p: 500 } },
                { nome: 'Hacker', req: { s: 0, o: 4000, c: 0, p: 5000 } }, { nome: 'Detetive', req: { s: 0, o: 5000, c: 500, p: 1500 } }
            ],
            social: [
                { nome: 'Análise', req: { s: 0, o: 0, c: 1500, p: 500 } }, { nome: 'Extroverso', req: { s: 0, o: 0, c: 2500, p: 0 } },
                { nome: 'Ambiverso', req: { s: 0, o: 0, c: 2500, p: 2500 } }, { nome: 'Líder Nato', req: { s: 0, o: 0, c: 3500, p: 500 } },
                { nome: 'Olhar de Sargento', req: { s: 0, o: 0, c: 3000, p: 0 } }, { nome: 'Diplomata', req: { s: 0, o: 0, c: 3000, p: 3500 } },
                { nome: 'Sensual', req: { s: 0, o: 0, c: 2500, p: 2500 } }, { nome: 'Persuasivo', req: { s: 0, o: 0, c: 3000, p: 3500 } },
                { nome: 'Ousado', req: { s: 0, o: 0, c: 4000, p: 4000 } }, { nome: 'Manipulador', req: { s: 0, o: 0, c: 3500, p: 3500 } },
                { nome: 'Moralista', req: { s: 0, o: 100, c: 2500, p: 4000 } }, { nome: 'Sortudo', req: { s: 0, o: 5000, c: 5000, p: 5000 } }
            ],
            mental: [
                { nome: 'Sagaz', req: { s: 0, o: 0, c: 500, p: 1500 } }, { nome: 'Foca na Foca', req: { s: 0, o: 0, c: 0, p: 3500 } },
                { nome: 'NERD', req: { s: 0, o: 0, c: 0, p: 999 } }, { nome: 'Olho de Escopeta', req: { s: 0, o: 500, c: 0, p: 1500 } },
                { nome: 'Pensa Rápido!', req: { s: 0, o: 1000, c: 0, p: 3000 } }, { nome: 'Ágil na Queimada', req: { s: 2500, o: 0, c: 0, p: 3000 } },
                { nome: 'CDF', req: { s: 0, o: 1400, c: 1500, p: 3000 } }, { nome: 'Veterano', req: { s: 0, o: 0, c: 500, p: 6500 } },
                { nome: 'Memória de Elefante', req: { s: 0, o: 0, c: 0, p: 5000 } }, { nome: 'Frio é Psicólogico', req: { s: 4000, o: 0, c: 0, p: 4000 } },
                { nome: 'Homem Mosca', req: { s: 1000, o: 0, c: 0, p: 7500 } }, { nome: 'Jogada Desiciva', req: { s: 0, o: 0, c: 1000, p: 9000 } }
            ]
        };
function roomNumber(value){const n=Number(value);return Number.isFinite(n)?n:0}
function roomText(value){return value===undefined||value===null||value===""?"—":typeof value==="object"?Array.isArray(value)?value.join(", "):Object.entries(value).map(([k,v])=>k+": "+String(v??"—")).join("\n"):String(value)}
function roomSkillCost(req){return [["S",req.s],["O",req.o],["C",req.c],["P",req.p]].filter(([,v])=>Number(v)!==0).map(([k,v])=>k+v).join(" · ")||"Sem custo"}
function renderSheetValue(value,fallbackName,characterId){
 const data=value&&typeof value==="object"&&!Array.isArray(value)?value:{},summary=data.resumo&&typeof data.resumo==="object"?data.resumo:data,status=data.status&&typeof data.status==="object"?data.status:data,inventory=data.inv&&typeof data.inv==="object"?data.inv:data,skills=data.skills&&typeof data.skills==="object"?data.skills:{};
 const pick=(group,key)=>group?.[key]!==undefined&&group?.[key]!==null?group[key]:data[key];
 const root=document.createElement("article");root.className="sheet-card";root.dataset.characterId=characterId||"";
 const header=document.createElement("header");header.className="sheet-header";const fontClass=typeof data.classFont==="string"&&/^char-[a-z0-9-]{1,40}$/i.test(data.classFont)?data.classFont:"char-Custom";
 const title=document.createElement("div");title.className="sheet-name "+fontClass;title.textContent=String(data.nome||data.name||fallbackName||"Personagem");
 const id=document.createElement("div");id.className="sheet-id "+fontClass;id.textContent=String(data.id||"ANITOPE");header.append(title,id);root.append(header);
 const section=name=>{const el=document.createElement("section");el.className="sheet-section";const heading=document.createElement("div");heading.className="sheet-section-title";heading.textContent=name;el.append(heading);root.append(el);return el};
 const line=(parent,label,val)=>{if(val===undefined||val===null||val==="")return;const item=document.createElement("div");item.className="sheet-summary-line";const strong=document.createElement("strong");strong.textContent=label+":";const span=document.createElement("span");span.textContent=roomText(val);item.append(strong,span);parent.append(item)};
 const summarySection=section("RESUMO"),summaryGrid=document.createElement("div");summaryGrid.className="sheet-summary-grid";
 const atk=pick(summary,"atk"),def=pick(summary,"def"),extraAtk=pick(summary,"extraAtk"),extraDef=pick(summary,"extraDef");
 [["HP",pick(summary,"hp")!==undefined?roomText(pick(summary,"hp"))+"/"+roomText(pick(summary,"hpMax")):undefined],["ATK",atk!==undefined?roomText(atk)+(roomNumber(extraAtk)!==0?" (+ "+roomText(extraAtk)+")":""):undefined],["IQ",pick(summary,"iq")],["STA",pick(summary,"sta")!==undefined?roomText(pick(summary,"sta"))+"/"+roomText(pick(summary,"staMax")):undefined],["DEF",def!==undefined?roomText(def)+(roomNumber(extraDef)!==0?" (+ "+roomText(extraDef)+")":""):undefined],["AGI",pick(summary,"agi")]].forEach(([label,val])=>line(summaryGrid,label,val));summarySection.append(summaryGrid);
 const statusSection=section("STATUS"),statusLine=document.createElement("div");statusLine.className="sheet-status-line";
 [["COND.",pick(status,"cond")],["NEU",pick(status,"neu")!==undefined?roomText(pick(status,"neu"))+"/"+roomText(pick(status,"neuMax")):undefined],["TEMP",pick(status,"temp")],["O₂",pick(status,"o2")!==undefined?roomText(pick(status,"o2"))+"/"+roomText(pick(status,"o2Max")):undefined]].forEach(([label,val])=>{if(val===undefined||val===null||val==="")return;const item=document.createElement("span");item.textContent=label+": "+roomText(val);statusLine.append(item)});statusSection.append(statusLine);
 const invSection=section("INVENTÁRIO"),invGrid=document.createElement("div");invGrid.className="sheet-inventory-grid";
 [["CABEÇA","cabeca"],["MÃO E.","maoe"],["TORSO","torso"],["MÃO D.","maod"],["PERNAS","pernas"],["PESO","peso"]].forEach(([label,key])=>{const val=pick(inventory,key);if(val===undefined||val===null||val==="")return;const item=document.createElement("div");item.className="sheet-inventory-item";const strong=document.createElement("strong");strong.textContent=label+":";const span=document.createElement("span");span.textContent=roomText(val);item.append(strong,span);invGrid.append(item)});
 const items=pick(inventory,"itens");if(items!==undefined&&items!==null&&items!==""){const item=document.createElement("div");item.className="sheet-inventory-item sheet-inventory-wide";const strong=document.createElement("strong");strong.textContent="ITENS:";const span=document.createElement("span");span.textContent=roomText(items);item.append(strong,span);invGrid.append(item)}
 [["AMZ.","amizade"],["DINHEIRO","dinheiro"]].forEach(([label,key])=>{const val=pick(inventory,key);if(val===undefined||val===null||val==="")return;const item=document.createElement("div");item.className="sheet-inventory-item";const strong=document.createElement("strong");strong.textContent=label+":";const span=document.createElement("span");span.textContent=key==="dinheiro"&&typeof val==="number"?val.toFixed(2).replace(".",","):roomText(val);item.append(strong,span);invGrid.append(item)});invSection.append(invGrid);
 const skillSection=section("SKILL TABLE"),points=document.createElement("div");points.className="sheet-skill-points";["s","o","c","p"].forEach(key=>{const span=document.createElement("span");span.textContent=key.toUpperCase()+": "+roomText(pick(skills,key));points.append(span)});skillSection.append(points);
 const table=document.createElement("table");table.className="sheet-skill-table";const head=document.createElement("tr");["NAT","APR","APD"].forEach(label=>{const th=document.createElement("th");th.textContent=label;head.append(th)});const thead=document.createElement("thead");thead.append(head);table.append(thead);const row=document.createElement("tr");["nat","apr","apd"].forEach(key=>{const td=document.createElement("td");td.textContent=roomText(pick(skills,key)||"");row.append(td)});const tbody=document.createElement("tbody");tbody.append(row);table.append(tbody);skillSection.append(table);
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
 if(!campaignId||campaignSheetRefreshInFlight)return;campaignSheetRefreshInFlight=true;try{const response=await fetch("/api/campaigns/"+encodeURIComponent(campaignId)+"/characters",{credentials:"same-origin"});const payload=await response.json().catch(()=>({}));if(!response.ok)throw new Error(payload.error||"Não foi possível carregar sua ficha.");const characters=Array.isArray(payload.characters)?payload.characters:[];const isCampaignOwner=campaignInfo?.is_owner===true;const visibleCharacters=isCampaignOwner?characters.filter(character=>character.assigned_player_id===campaignUser.id):characters;$("campaignSheetData").replaceChildren();if(!visibleCharacters.length)$("campaignSheetStatus").textContent=isCampaignOwner?"Nenhuma ficha foi atribuída à sua conta nesta campanha. Atribua uma ficha a você pelo menu da campanha.":"Nenhuma ficha foi atribuída a esta conta nesta campanha.";else{for(const character of visibleCharacters){$("campaignSheetData").append(renderSheetValue(character.data,character.name,character.id))}$("campaignSheetStatus").textContent=visibleCharacters.length+" ficha(s) vinculada(s) · verificado "+new Date().toLocaleTimeString("pt-BR")}}catch(error){$("campaignSheetStatus").textContent=error.message}finally{campaignSheetRefreshInFlight=false}
}

let roomSkillPurchaseBusy=false;
async function refreshRoomSkillPath(){
 if(!campaignId)return;$("roomSkillPathStatus").textContent="Atualizando fichas e pontos...";
 try{const response=await fetch("/api/campaigns/"+encodeURIComponent(campaignId)+"/characters",{credentials:"same-origin"}),payload=await response.json().catch(()=>({}));if(!response.ok)throw new Error(payload.error||"Não foi possível carregar as fichas.");
 const owned=(payload.characters||[]).filter(character=>character.assigned_player_id===campaignUser?.id);const host=$("roomSkillPathData");host.replaceChildren();
 if(!owned.length){$("roomSkillPathStatus").textContent="Nenhuma ficha atribuída à sua conta nesta campanha.";return}
 owned.forEach(character=>{const skills=character.data?.skills&&typeof character.data.skills==="object"?character.data.skills:{},card=document.createElement("section");card.className="sheet-card";const title=document.createElement("h3");title.className="sheet-name";title.textContent=character.data?.nome||character.name||"Personagem";card.append(title);
 const points=document.createElement("div");points.className="sheet-skill-points";["s","o","c","p"].forEach(key=>{const item=document.createElement("span");item.textContent=key.toUpperCase()+": "+roomText(skills[key]);points.append(item)});card.append(points);
 const shop=document.createElement("div");shop.className="sheet-skill-path";
 Object.entries(roomSkillShop).forEach(([category,list])=>{const group=document.createElement("section");group.className="sheet-skill-category";const heading=document.createElement("h3");heading.textContent=category.toUpperCase();group.append(heading);const grid=document.createElement("div");grid.className="sheet-skill-grid";
 list.forEach(skill=>{const item=document.createElement("div");item.className="sheet-skill-card";const name=document.createElement("strong");name.textContent=skill.nome;const cost=document.createElement("span");cost.className="sheet-skill-cost";cost.textContent="REQ.: "+roomSkillCost(skill.req);const current={s:roomNumber(skills.s),o:roomNumber(skills.o),c:roomNumber(skills.c),p:roomNumber(skills.p)};let canBuy=current.s>=skill.req.s&&current.o>=skill.req.o&&current.c>=skill.req.c&&current.p>=skill.req.p;if(skill.nome==="NERD")canBuy=canBuy&&current.c===0;if(skill.nome==="You Can't See Me!")canBuy=canBuy&&current.c===-8000;const btn=document.createElement("button");btn.type="button";btn.textContent="COMPRAR";btn.disabled=!canBuy||roomSkillPurchaseBusy;btn.addEventListener("click",()=>purchaseRoomSkill(character.id,skill.nome));item.append(name,cost,btn);grid.append(item)});group.append(grid);shop.append(group)});card.append(shop);host.append(card)});
 $("roomSkillPathStatus").textContent="Selecione uma habilidade. A compra será salva na ficha atribuída à sua conta.";
 }catch(error){$("roomSkillPathStatus").textContent=error.message||"Não foi possível carregar o Skill Path."}
}
async function purchaseRoomSkill(characterId,skillName){
 if(roomSkillPurchaseBusy)return;roomSkillPurchaseBusy=true;let purchased=false;$("roomSkillPathStatus").textContent="Validando compra no servidor...";
 try{const response=await fetch("/api/characters/"+encodeURIComponent(characterId)+"/skills/purchase",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({skillName})}),payload=await response.json().catch(()=>({}));if(!response.ok)throw new Error(payload.error||"Não foi possível comprar a habilidade.");purchased=true;$("roomSkillPathStatus").textContent=skillName+" comprada e adicionada a APR.";await refreshCampaignSheet()}catch(error){$("roomSkillPathStatus").textContent=error.message||"Falha ao comprar habilidade."}finally{roomSkillPurchaseBusy=false;if(purchased&&document.getElementById("roomPaneSkillPath")&&!document.getElementById("roomPaneSkillPath").classList.contains("hidden"))await refreshRoomSkillPath()}
}
function activateRoomTab(tabName){
 const allowed=new Set(["data","sheet","skillpath","chat","tabletop"]);if(!allowed.has(tabName))return;
 document.querySelectorAll("[data-room-tab]").forEach(button=>{const active=button.dataset.roomTab===tabName;button.classList.toggle("active",active);button.setAttribute("aria-selected",String(active));button.tabIndex=active?0:-1});
 document.querySelectorAll(".room-tab-pane").forEach(pane=>pane.classList.toggle("hidden",pane.id!=="roomPane"+tabName.charAt(0).toUpperCase()+tabName.slice(1)));
 if(tabName==="sheet"&&room)refreshCampaignSheet();if(tabName==="skillpath"&&room)refreshRoomSkillPath();
}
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
 initializeCampaignContext();
})();

