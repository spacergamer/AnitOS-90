"use strict";
(()=>{
 const defaults={appearance:{crtEnabled:true},home:{summary:true,dailyPhrase:true,feed:true,friends:true,campaigns:true}};
 const fields={
  "appearance.crtEnabled":["appearance","crtEnabled"],
  "home.summary":["home","summary"],
  "home.dailyPhrase":["home","dailyPhrase"],
  "home.feed":["home","feed"],
  "home.friends":["home","friends"],
  "home.campaigns":["home","campaigns"]
 };
 const $=id=>document.getElementById(id);
 const feedback=$("settingsFeedback"),save=$("settingsSave");
 let saved={appearance:{...defaults.appearance},home:{...defaults.home}},dirty=false,loading=true,saving=false;
 function clone(value){return JSON.parse(JSON.stringify(value));}
 function setFeedback(message,type=""){feedback.textContent=message;feedback.className="settings-feedback"+(type?" "+type:"");}
 function readControls(){
  const value=clone(defaults);
  for(const [key,[group,field]] of Object.entries(fields)){
   const input=document.querySelector('[data-setting="'+key+'"]');
   if(input)value[group][field]=input.checked;
  }
  return value;
 }
 function render(value){
  for(const [key,[group,field]] of Object.entries(fields)){
   const input=document.querySelector('[data-setting="'+key+'"]');
   if(input)input.checked=value[group][field];
  }
  updateDirty();
 }
 function updateDirty(){
  dirty=JSON.stringify(readControls())!==JSON.stringify(saved);
  save.disabled=loading||saving||!dirty;
  $("settingsReset").disabled=loading||saving;
  document.querySelectorAll("[data-setting]").forEach(input=>{input.disabled=loading||saving;});
 }
 function applyLocal(value){
  document.body.classList.toggle("anitope-crt-disabled",!value.appearance.crtEnabled);
  document.dispatchEvent(new CustomEvent("anitope:settings-updated",{detail:{preferences:value}}));
 }
 async function request(url,options={}){
  const headers={"Content-Type":"application/json",...(options.headers||{})};
  if(String(url).startsWith("/api/chat/")&&!String(url).startsWith("/api/chat/global"))headers["X-Anitope-Protocol"]="3";
  const response=await fetch(url,{credentials:"same-origin",cache:"no-store",...options,headers});
  let data={};try{data=await response.json();}catch{}
  if(!response.ok)throw new Error(data.error||"Não foi possível salvar suas preferências.");
  return data;
 }
 async function load(){
  try{
   const data=await request("/api/settings");
   saved={appearance:{...defaults.appearance,...data.preferences?.appearance},home:{...defaults.home,...data.preferences?.home}};
   render(saved);applyLocal(saved);setFeedback("Preferências carregadas.");
  }catch(error){setFeedback(error.message,"error");}
  finally{loading=false;updateDirty();}
 }
 async function saveSettings(){
  if(loading||!dirty)return;
  saving=true;updateDirty();setFeedback("Salvando preferências...");
  try{
   const preferences=readControls();
   const data=await request("/api/settings",{method:"PUT",body:JSON.stringify({preferences})});
   saved={appearance:{...defaults.appearance,...data.preferences?.appearance},home:{...defaults.home,...data.preferences?.home}};
   render(saved);applyLocal(saved);setFeedback("Configurações salvas com sucesso.","success");
  }catch(error){setFeedback(error.message,"error");}
  finally{saving=false;updateDirty();}
 }

 let blockedRequestId=0,blockedLoading=false;
 const blockedList=$("blockedUsersList"),blockedStatus=$("blockedListStatus"),blockedRefresh=$("blockedRefresh");
 function setBlockedStatus(message,type=""){
  blockedStatus.textContent=message;
  blockedStatus.className="blocked-list-status"+(type?" "+type:"");
  blockedStatus.hidden=!message;
 }
 function safeAvatarSource(value){
  if(typeof value!=="string"||!value.trim())return "";
  try{
   const url=new URL(value,location.origin);
   if(url.protocol!=="https:"&&url.origin!==location.origin)return "";
   return url.href;
  }catch{return "";}
 }
 function renderBlockedUsers(users){
  blockedList.replaceChildren();
  if(!users.length){
   const empty=document.createElement("p");
   empty.className="blocked-empty-state";
   empty.textContent="Você ainda não bloqueou nenhuma conta.";
   blockedList.append(empty);
   return;
  }
  users.forEach(user=>{
   const username=String(user.username||"").trim();
   if(!username)return;
   const item=document.createElement("article");
   item.className="blocked-user-card";
   const avatar=document.createElement("img");
   avatar.className="blocked-user-avatar";
   avatar.alt="Foto de "+String(user.display_name||username);
   const fallback="data:image/svg+xml;charset=UTF-8,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72"><rect width="72" height="72" fill="#c0c0c0"/><circle cx="36" cy="25" r="13" fill="#000080"/><path d="M10 68c2-17 12-26 26-26s24 9 26 26" fill="#000080"/></svg>');
   avatar.src=safeAvatarSource(user.profile_photo_url)||fallback;
   avatar.onerror=()=>{avatar.onerror=null;avatar.src=fallback;};
   const copy=document.createElement("div");
   copy.className="blocked-user-copy";
   const displayName=document.createElement("strong");
   displayName.className="blocked-user-name";
   displayName.textContent=String(user.display_name||username);
   const handle=document.createElement("span");
   handle.className="blocked-user-handle";
   handle.textContent="@"+username;
   const actions=document.createElement("div");
   actions.className="blocked-user-actions";
   const unblock=document.createElement("button");
   unblock.type="button";
   unblock.className="win-button secondary";
   unblock.dataset.unblockUsername=username;
   unblock.textContent="Desbloquear";
   actions.append(unblock);
   copy.append(displayName,handle,actions);
   item.append(avatar,copy);
   blockedList.append(item);
  });
 }
 async function loadBlockedUsers(){
  const requestId=++blockedRequestId;
  blockedLoading=true;
  blockedRefresh.disabled=true;
  blockedList.replaceChildren();
  setBlockedStatus("Carregando contas bloqueadas...");
  try{
   const data=await request("/api/friends?view=blocked");
   if(requestId!==blockedRequestId)return;
   const users=Array.isArray(data.users)?data.users:[];
   renderBlockedUsers(users);
   setBlockedStatus(users.length===1?"1 conta bloqueada.":users.length+" contas bloqueadas.");
   return true;
  }catch(error){
   if(requestId!==blockedRequestId)return;
   setBlockedStatus(error.message||"Não foi possível carregar a lista de bloqueados.","error");
   return false;
  }finally{
   if(requestId===blockedRequestId){
    blockedLoading=false;
    blockedRefresh.disabled=false;
   }
  }
 }
 async function unblockUser(button){
  if(blockedLoading||button.disabled)return;
  const username=button.dataset.unblockUsername;
  if(!username)return;
  button.disabled=true;
  button.textContent="Desbloqueando...";
  try{
   const result=await request("/api/blocks/"+encodeURIComponent(username),{method:"DELETE"});
   if(result.blocked!==false)throw new Error("O servidor não confirmou o desbloqueio.");
   const refreshed=await loadBlockedUsers();
   const relationship=result.relationship==="friends"?"A amizade anterior foi restaurada.":"O bloqueio foi removido.";
   setBlockedStatus(refreshed?"@"+username+" foi desbloqueado. "+relationship:"@"+username+" foi desbloqueado, mas a lista não pôde ser atualizada.",refreshed?"success":"error");
  }catch(error){
   button.disabled=false;
   button.textContent="Desbloquear";
   setBlockedStatus(error.message||"Não foi possível desbloquear esta conta.","error");
  }
 }

 document.querySelectorAll("[data-settings-tab]").forEach(button=>button.addEventListener("click",()=>{
  if(button.disabled)return;
  const target=button.dataset.settingsTab;
  document.querySelectorAll("[data-settings-tab]").forEach(tab=>{const active=tab===button;tab.classList.toggle("active",active);tab.setAttribute("aria-selected",String(active));});
  document.querySelectorAll("[data-settings-panel]").forEach(panel=>{panel.hidden=panel.dataset.settingsPanel!==target;});
  if(target==="blocked")void loadBlockedUsers();
 }));
 document.querySelectorAll("[data-setting]").forEach(input=>input.addEventListener("change",()=>{updateDirty();setFeedback(dirty?"Existem alterações não salvas.":"Todas as alterações estão salvas.");}));
 save.addEventListener("click",saveSettings);
 blockedRefresh.addEventListener("click",()=>{if(!blockedLoading)void loadBlockedUsers();});
 blockedList.addEventListener("click",event=>{const button=event.target.closest("button[data-unblock-username]");if(button)void unblockUser(button);});
 $("settingsReset").addEventListener("click",()=>{render(clone(defaults));setFeedback("Padrões restaurados localmente. Salve para aplicar à conta.");});
 window.addEventListener("beforeunload",event=>{if(dirty){event.preventDefault();event.returnValue="";}});
 void load();
})();