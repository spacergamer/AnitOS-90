"use strict";
(()=>{
 const defaults={appearance:{crtEnabled:true},home:{summary:true,dailyPhrase:true,feed:true,friends:true,campaigns:true},privacy:{profileVisibility:"public",postsVisibility:"public",testimonialsVisibility:"public",friendsVisibility:"public",campaignsVisibility:"public",presenceVisibility:"friends",messagesFrom:"friends",friendRequestsFrom:"everyone",mentionsFrom:"everyone",trackProfileVisits:true}};
 const fields={"appearance.crtEnabled":["appearance","crtEnabled"],"home.summary":["home","summary"],"home.dailyPhrase":["home","dailyPhrase"],"home.feed":["home","feed"],"home.friends":["home","friends"],"home.campaigns":["home","campaigns"],"privacy.profileVisibility":["privacy","profileVisibility"],"privacy.postsVisibility":["privacy","postsVisibility"],"privacy.testimonialsVisibility":["privacy","testimonialsVisibility"],"privacy.friendsVisibility":["privacy","friendsVisibility"],"privacy.campaignsVisibility":["privacy","campaignsVisibility"],"privacy.presenceVisibility":["privacy","presenceVisibility"],"privacy.messagesFrom":["privacy","messagesFrom"],"privacy.friendRequestsFrom":["privacy","friendRequestsFrom"],"privacy.mentionsFrom":["privacy","mentionsFrom"],"privacy.trackProfileVisits":["privacy","trackProfileVisits"]};
 const $=id=>document.getElementById(id);
 const feedback=$("settingsFeedback"),save=$("settingsSave"),retry=$("settingsRetry");
 let saved=clone(defaults),dirty=false,loading=true,saving=false,loadFailed=false;
 function clone(value){return JSON.parse(JSON.stringify(value));}
 function setFeedback(message,type=""){feedback.textContent=message;feedback.className="settings-feedback"+(type?" "+type:"");}
 function readControls(){
  const value=clone(defaults);
  for(const [key,[group,field]] of Object.entries(fields)){
   const input=document.querySelector('[data-setting="'+key+'"]');
   if(input)value[group][field]=input.type==="checkbox"?input.checked:input.value;
  }
  return value;
 }
 function render(value){
  for(const [key,[group,field]] of Object.entries(fields)){
   const input=document.querySelector('[data-setting="'+key+'"]');
   if(input){if(input.type==="checkbox")input.checked=value[group][field];else input.value=value[group][field];}
  }
  updateDirty();
 }
 function updateDirty(){
  dirty=JSON.stringify(readControls())!==JSON.stringify(saved);
  save.disabled=loading||saving||loadFailed||!dirty;
  $("settingsReset").disabled=loading||saving||loadFailed;
  retry.disabled=loading||saving;
  document.querySelectorAll("[data-setting]").forEach(input=>{input.disabled=loading||saving||loadFailed;});
 }
 function applyLocal(value){
  const crtEnabled=value.appearance.crtEnabled!==false;
  document.documentElement.classList.toggle("anitope-crt-disabled",!crtEnabled);
  document.body.classList.toggle("anitope-crt-disabled",!crtEnabled);
  try{localStorage.setItem("anitope.crtEnabled",String(crtEnabled));}catch{}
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
  loading=true;
  retry.hidden=true;
  updateDirty();
  setFeedback("Carregando preferências...");
  try{
   const data=await request("/api/settings");
   loadFailed=false;
   saved={appearance:{...defaults.appearance,...data.preferences?.appearance},home:{...defaults.home,...data.preferences?.home},privacy:{...defaults.privacy,...data.preferences?.privacy}};
   render(saved);applyLocal(saved);setFeedback("Preferências carregadas.");
  }catch(error){loadFailed=true;retry.hidden=false;setFeedback(error.message||"Não foi possível carregar suas preferências.","error");}
  finally{loading=false;updateDirty();}
 }
 async function saveSettings(){
  if(loading||loadFailed||!dirty)return;
  saving=true;updateDirty();setFeedback("Salvando preferências...");
  try{
   const preferences=readControls();
   const data=await request("/api/settings",{method:"PUT",body:JSON.stringify({preferences})});
   saved={appearance:{...defaults.appearance,...data.preferences?.appearance},home:{...defaults.home,...data.preferences?.home},privacy:{...defaults.privacy,...data.preferences?.privacy}};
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


 const passwordForm=$("passwordChangeForm"),passwordStatus=$("passwordChangeStatus"),passwordSubmit=$("passwordChangeSubmit");
 function setPasswordStatus(message,type=""){passwordStatus.textContent=message;passwordStatus.className="password-change-status"+(type?" "+type:"");}
 function openVaultStore(){return new Promise((resolve,reject)=>{const req=indexedDB.open("anitope-msn-e2ee",1);req.onupgradeneeded=()=>req.result.createObjectStore("identity");req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
 async function readVaultIdentity(){const db=await openVaultStore();return new Promise((resolve,reject)=>{const tx=db.transaction("identity","readonly"),req=tx.objectStore("identity").get("identity");req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);tx.oncomplete=()=>db.close();tx.onerror=()=>reject(tx.error);});}
 const b64u={encode(value){return btoa(String.fromCharCode(...new Uint8Array(value))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");},decode(value){const s=String(value).replace(/-/g,"+").replace(/_/g,"/");return Uint8Array.from(atob(s+"=".repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));}};
 const enc=new TextEncoder();
 function stableJson(value){if(value===null||typeof value!=="object")return JSON.stringify(value);if(Array.isArray(value))return "["+value.map(stableJson).join(",")+"]";return "{"+Object.keys(value).sort().map(key=>JSON.stringify(key)+":"+stableJson(value[key])).join(",")+"}";}
 async function deriveVaultWrapKey(privateKey,publicJwk,userId,keyVersion){const publicKey=await crypto.subtle.importKey("jwk",publicJwk,{name:"ECDH",namedCurve:"P-256"},false,[]);const bits=await crypto.subtle.deriveBits({name:"ECDH",public:publicKey},privateKey,256);const material=await crypto.subtle.importKey("raw",bits,"HKDF",false,["deriveKey"]);return crypto.subtle.deriveKey({name:"HKDF",hash:"SHA-256",salt:enc.encode(userId+"|"+keyVersion),info:enc.encode("ANITOPE ACCOUNT VAULT DEVICE WRAP V1")},material,{name:"AES-GCM",length:256},false,["decrypt"]);}
 async function openVaultDeviceKey(envelope,privateKey,userId,keyVersion){const wrapKey=await deriveVaultWrapKey(privateKey,envelope.ephemeralPublicKey,userId,keyVersion);return crypto.subtle.decrypt({name:"AES-GCM",iv:b64u.decode(envelope.iv),additionalData:enc.encode("ANITOPE ACCOUNT VAULT KEY V1|"+userId+"|"+keyVersion)},wrapKey,b64u.decode(envelope.ciphertext));}
 async function openPasswordRecoveryKey(wrap,password){const material=await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveKey"]);const wrappingKey=await crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt:b64u.decode(wrap.salt),iterations:wrap.iterations},material,{name:"AES-GCM",length:256},false,["decrypt"]);return crypto.subtle.decrypt({name:"AES-GCM",iv:b64u.decode(wrap.iv),additionalData:enc.encode("ANITOPE ACCOUNT VAULT RECOVERY V1")},wrappingKey,b64u.decode(wrap.ciphertext));}
 async function createPasswordRecoveryWrap(rawKey,password){const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));const material=await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveKey"]);const wrappingKey=await crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt,iterations:600000},material,{name:"AES-GCM",length:256},false,["encrypt"]);const ciphertext=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:enc.encode("ANITOPE ACCOUNT VAULT RECOVERY V1")},wrappingKey,rawKey);return {version:1,kdf:"ACCOUNT-PASSWORD-PBKDF2-SHA256",iterations:600000,salt:b64u.encode(salt),iv:b64u.encode(iv),ciphertext:b64u.encode(ciphertext)};}
 async function makeVaultRecoveryProof(rawKey,userId){const key=await crypto.subtle.importKey("raw",rawKey,{name:"HMAC",hash:"SHA-256"},false,["sign"]);return b64u.encode(await crypto.subtle.sign("HMAC",key,enc.encode("ANITOPE ACCOUNT VAULT RECOVERY ENROLLMENT V1|"+userId)));}
 async function prepareVaultPasswordChange(currentPassword,newPassword){
  const saved=await readVaultIdentity();
  if(!saved?.deviceId)return null;
  const meData=await request("/api/auth/me"),userId=meData.user?.id;
  if(!userId||(saved.accountId&&saved.accountId!==userId))throw new Error("A identidade EDWARD local não corresponde à conta conectada.");
  const data=await request("/api/chat/account-vault?deviceId="+encodeURIComponent(saved.deviceId));
  if(!data.exists)return null;
  if(!saved.privateKey||!saved.signingPrivateKey)throw new Error("As chaves deste dispositivo EDWARD não estão disponíveis. Abra o Messenger e conclua a inicialização antes de alterar a senha.");
  const versions=data.keyVersions||[],known=new Map((saved.archiveKeys||[]).map(item=>[item.version,item.key]));
  if(saved.archiveKey&&Number.isSafeInteger(saved.archiveKeyVersion))known.set(saved.archiveKeyVersion,saved.archiveKey);
  for(const version of versions){
   if(known.has(version.keyVersion))continue;
   let rawKey;
   if(version.deviceEnvelope)rawKey=await openVaultDeviceKey(version.deviceEnvelope,saved.privateKey,userId,version.keyVersion);
   else if(version.recoveryWrap?.kdf==="ACCOUNT-PASSWORD-PBKDF2-SHA256"){
    try{rawKey=await openPasswordRecoveryKey(version.recoveryWrap,currentPassword);}
    catch{throw new Error("Não foi possível recuperar uma época do Account Vault com a senha atual. Abra o ANITOPE LIVE MESSENGER e sincronize o Vault antes de tentar novamente.");}
   }else throw new Error("O Account Vault ainda possui uma época legada sem envelope neste dispositivo. Abra o ANITOPE LIVE MESSENGER para migrar a recuperação antes de alterar a senha.");
   known.set(version.keyVersion,await crypto.subtle.importKey("raw",rawKey,{name:"AES-GCM"},true,["encrypt","decrypt"]));
  }
  if(!versions.length||versions.some(item=>!known.has(item.keyVersion)))throw new Error("Não foi possível recuperar todas as épocas do Account Vault. A senha não foi alterada.");
  const wraps=await Promise.all(versions.map(async item=>({keyVersion:item.keyVersion,recoveryWrap:await createPasswordRecoveryWrap(await crypto.subtle.exportKey("raw",known.get(item.keyVersion)),newPassword)})));
  const current=known.get(data.keyVersion);
  if(!current)throw new Error("A chave atual do Account Vault não está disponível. A senha não foi alterada.");
  const recoveryProof=await makeVaultRecoveryProof(await crypto.subtle.exportKey("raw",current),userId);
  const document={action:"ANITOPE_ACCOUNT_VAULT_PASSWORD_CHANGE_V1",userId,deviceId:saved.deviceId,wraps:wraps.slice().sort((a,b)=>a.keyVersion-b.keyVersion),recoveryProof};
  const signature=b64u.encode(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},saved.signingPrivateKey,enc.encode(stableJson(document))));
  return {deviceId:saved.deviceId,wraps,recoveryProof,signature};
 }
 async function changeAccountPassword(event){
  event.preventDefault();if(passwordSubmit.disabled)return;
  const currentPassword=$("currentAccountPassword").value,newPassword=$("newAccountPassword").value,confirmPassword=$("confirmAccountPassword").value;
  if(currentPassword.length<8||currentPassword.length>200||newPassword.length<8||newPassword.length>200){setPasswordStatus("As senhas devem ter entre 8 e 200 caracteres.","error");return;}
  if(newPassword!==confirmPassword){setPasswordStatus("A confirmação da nova senha não coincide.","error");$("confirmAccountPassword").focus();return;}
  if(currentPassword===newPassword){setPasswordStatus("A nova senha precisa ser diferente da senha atual.","error");return;}
  passwordSubmit.disabled=true;setPasswordStatus("Validando credenciais e preparando a proteção EDWARD...");
  try{
   const vault=await prepareVaultPasswordChange(currentPassword,newPassword);
   await request("/api/auth/change-password",{method:"POST",body:JSON.stringify({currentPassword,newPassword,confirmPassword,...(vault||{})})});
   passwordForm.reset();
   setPasswordStatus(vault?"Senha alterada. Todas as épocas do Account Vault foram re protegidas e as outras sessões foram encerradas.":"Senha alterada com sucesso. As outras sessões foram encerradas.","success");
  }catch(error){setPasswordStatus(error.message||"Não foi possível alterar a senha.","error");}
  finally{passwordSubmit.disabled=false;}
 }


 const deactivateForm=$("accountDeactivateForm"),deleteForm=$("accountDeleteForm");
 const deactivateStatus=$("accountDeactivateStatus"),deleteStatus=$("accountDeleteStatus");
 const deactivateSubmit=$("accountDeactivateSubmit"),deleteSubmit=$("accountDeleteSubmit");
 function setAccountStatus(element,message,type=""){element.textContent=message;element.className="account-action-status"+(type?" "+type:"");}
 async function submitAccountDeactivation(event){
  event.preventDefault();if(deactivateSubmit.disabled)return;
  const currentPassword=$("deactivateAccountPassword").value;
  if(currentPassword.length<8||currentPassword.length>200){setAccountStatus(deactivateStatus,"Informe sua senha atual.","error");return;}
  if(!window.confirm("Desativar temporariamente sua conta? Você poderá reativá-la entrando novamente com sua senha."))return;
  deactivateSubmit.disabled=true;setAccountStatus(deactivateStatus,"Validando senha e encerrando sessões...");
  try{
   await request("/api/auth/deactivate-account",{method:"POST",body:JSON.stringify({currentPassword})});
   deactivateForm.reset();
   window.alert("Conta desativada. Para reativá-la, entre novamente com seu nome de usuário e senha.");
   window.location.replace("/login.html");
  }catch(error){setAccountStatus(deactivateStatus,error.message||"Não foi possível desativar a conta.","error");}
  finally{deactivateSubmit.disabled=false;}
 }
 async function submitAccountDeletion(event){
  event.preventDefault();if(deleteSubmit.disabled)return;
  const currentPassword=$("deleteAccountPassword").value,confirmUsername=$("deleteAccountUsername").value;
  if(currentPassword.length<8||currentPassword.length>200||confirmUsername.length<2||confirmUsername.length>32){setAccountStatus(deleteStatus,"Informe sua senha atual e seu nome de usuário.","error");return;}
  if(!window.confirm("ATENÇÃO: esta ação excluirá permanentemente sua conta. Espaços compartilhados poderão ser transferidos ou removidos conforme a disponibilidade de membros ativos. Deseja continuar?"))return;
  deleteSubmit.disabled=true;setAccountStatus(deleteStatus,"Validando credenciais e preparando a exclusão...");
  try{
   const result=await request("/api/auth/delete-account",{method:"POST",body:JSON.stringify({currentPassword,confirmUsername})});
   deleteForm.reset();
   const transfers=result.ownershipTransfers||{};
   window.alert("Conta excluída permanentemente. Espaços transferidos: "+(transfers.campaigns||0)+" campanha(s), "+(transfers.communities||0)+" comunidade(s) e "+(transfers.groups||0)+" grupo(s).");
   window.location.replace("/login.html");
  }catch(error){setAccountStatus(deleteStatus,error.message||"Não foi possível excluir a conta.","error");}
  finally{deleteSubmit.disabled=false;}
 }


 let visitorsLoading=false;
 async function loadProfileVisitors(){
  if(visitorsLoading)return;visitorsLoading=true;
  const list=$("profileVisitorsList"),status=$("profileVisitorsStatus");list.replaceChildren();status.textContent="Carregando visitantes...";
  try{
   const data=await request("/api/profile/visitors");
   if(!data.trackingEnabled){status.textContent="O registro de visitantes está desativado.";return;}
   const visitors=Array.isArray(data.visitors)?data.visitors:[];
   if(!visitors.length){status.textContent="Nenhum visitante registrado recentemente.";return;}
   status.textContent=visitors.length+" visitante(s) recente(s).";
   for(const visitor of visitors){const item=document.createElement("article");item.className="privacy-visitor-card";const link=document.createElement("a");link.href="/profiles?user="+encodeURIComponent(visitor.username);link.textContent=(visitor.display_name||visitor.username)+" (@"+visitor.username+")";const date=document.createElement("time");date.dateTime=visitor.visited_at;date.textContent=new Date(visitor.visited_at).toLocaleString("pt-BR");item.append(link,date);list.append(item);}
  }catch(error){status.textContent=error.message||"Não foi possível carregar visitantes.";}
  finally{visitorsLoading=false;}
 }

 let mentionsLoading=false;
 async function loadProfileMentions(){
  if(mentionsLoading)return;mentionsLoading=true;
  const list=$("profileMentionsList"),status=$("profileMentionsStatus");list.replaceChildren();status.textContent="Carregando menções...";
  try{
   const data=await request("/api/mentions"),mentions=Array.isArray(data.mentions)?data.mentions:[];
   if(!mentions.length){status.textContent="Nenhuma menção recente.";return;}
   status.textContent=mentions.length+" menção(ões) recente(s).";
   for(const mention of mentions){
    const item=document.createElement("article");item.className="privacy-mention-card"+(mention.read_at?" read":"");
    const actor=document.createElement("a");actor.href="/profiles?user="+encodeURIComponent(mention.username);actor.textContent=(mention.display_name||mention.username)+" (@"+mention.username+")";
    const preview=document.createElement("p");preview.textContent=mention.content_preview||"Você foi mencionado(a) em uma publicação ou resposta.";
    const meta=document.createElement("time");meta.dateTime=mention.created_at;meta.textContent=new Date(mention.created_at).toLocaleString("pt-BR");
    item.append(actor,preview,meta);
    if(!mention.read_at){const mark=document.createElement("button");mark.type="button";mark.className="win-button secondary";mark.textContent="Marcar como lida";mark.addEventListener("click",async()=>{mark.disabled=true;try{await request("/api/mentions/"+encodeURIComponent(mention.id)+"/read",{method:"POST",body:"{}"});item.classList.add("read");mark.remove();}catch(error){mark.disabled=false;status.textContent=error.message||"Não foi possível atualizar a menção.";} });item.append(mark);}
    list.append(item);
   }
  }catch(error){status.textContent=error.message||"Não foi possível carregar menções.";}
  finally{mentionsLoading=false;}
 }
 document.querySelectorAll("[data-settings-tab]").forEach(button=>{
  button.addEventListener("keydown",event=>{
   const tabs=[...document.querySelectorAll("[data-settings-tab]")],current=tabs.indexOf(button);
   let next=current;
   if(event.key==="ArrowDown"||event.key==="ArrowRight")next=(current+1)%tabs.length;
   else if(event.key==="ArrowUp"||event.key==="ArrowLeft")next=(current-1+tabs.length)%tabs.length;
   else if(event.key==="Home")next=0;
   else if(event.key==="End")next=tabs.length-1;
   else return;
   event.preventDefault();tabs[next].focus();tabs[next].click();
  });
  button.addEventListener("click",()=>{
  if(button.disabled)return;
  const target=button.dataset.settingsTab;
  document.querySelectorAll("[data-settings-tab]").forEach(tab=>{const active=tab===button;tab.classList.toggle("active",active);tab.setAttribute("aria-selected",String(active));tab.tabIndex=active?0:-1;});
  document.querySelectorAll("[data-settings-panel]").forEach(panel=>{panel.hidden=panel.dataset.settingsPanel!==target;});
  $("settingsActions").hidden=!["general","home","privacy"].includes(target);
  if(target==="blocked")void loadBlockedUsers();
  if(target==="privacy"){void loadProfileVisitors();void loadProfileMentions();}
  });
 });
 document.querySelectorAll("[data-setting]").forEach(input=>input.addEventListener("change",()=>{updateDirty();setFeedback(dirty?"Existem alterações não salvas.":"Todas as alterações estão salvas.");}));
 save.addEventListener("click",saveSettings);
 retry.addEventListener("click",()=>{if(!loading&&!saving)void load();});
 passwordForm.addEventListener("submit",changeAccountPassword);
 deactivateForm.addEventListener("submit",submitAccountDeactivation);
 deleteForm.addEventListener("submit",submitAccountDeletion);
 blockedRefresh.addEventListener("click",()=>{if(!blockedLoading)void loadBlockedUsers();});
 blockedList.addEventListener("click",event=>{const button=event.target.closest("button[data-unblock-username]");if(button)void unblockUser(button);});
 $("settingsReset").addEventListener("click",()=>{render(clone(defaults));setFeedback("Padrões restaurados localmente. Salve para aplicar à conta.");});
 window.addEventListener("beforeunload",event=>{if(dirty){event.preventDefault();event.returnValue="";}});
 void load();
})();

const accountLogoutButton=document.getElementById("accountLogoutButton");
if(accountLogoutButton){
 accountLogoutButton.addEventListener("click",async()=>{
  if(accountLogoutButton.disabled)return;
  accountLogoutButton.disabled=true;
  accountLogoutButton.textContent="Saindo...";
  try{await request("/api/auth/logout",{method:"POST",body:"{}"});}
  catch(error){accountLogoutButton.disabled=false;accountLogoutButton.textContent="Sair";return;}
  window.location.replace("/login.html");
 });
}
