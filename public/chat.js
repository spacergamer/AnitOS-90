(()=>{"use strict";
const $=id=>document.getElementById(id);
const enc=new TextEncoder(),dec=new TextDecoder();
let me=null,contacts=[],groups=[],activeGroup=null,activeGroupMembers=[],activeGlobal=false,globalMembers=[],active=null,conversationSwitchToken=0,identity=null,privateMessagingInit=null,messengerReadyResolve=null,messengerReady=new Promise(resolve=>{messengerReadyResolve=resolve;}),deviceRegistry=[],privateHistoryEnvelopes=new Map(),groupHistoryEnvelopes=new Map(),privateArchiveEnvelopes=new Map(),groupArchiveEnvelopes=new Map(),pendingPrivateArchive=new Map(),pendingGroupArchive=new Map(),conversationRows=[],pollTimer=null,contactTimer=null,groupTimer=null,messengerSocket=null;
const b64u={
 encode(buffer){return btoa(String.fromCharCode(...new Uint8Array(buffer))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");},
 decode(value){const s=String(value).replace(/-/g,"+").replace(/_/g,"/");return Uint8Array.from(atob(s+"=".repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));}
};
// Registra os controles da janela antes de qualquer inicialização que possa falhar.
setupMessengerWindow();
function showNotice(message,error=false){const n=$("notice");n.textContent=message;n.classList.toggle("error",error);n.hidden=false;}
function hideNotice(){$("notice").hidden=true;}
function ensureMsnDialogStyles(){
 if(document.getElementById("msnDialogStyles"))return;
 const style=document.createElement("style");style.id="msnDialogStyles";style.textContent=`
 .msn-dialog-overlay{position:fixed;inset:0;z-index:10050;isolation:isolate;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.72);font-family:'VT323',monospace;font-size:22px;color:#111}
 .msn-dialog-overlay::before,.msn-dialog-overlay::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(rgba(18,16,16,0) 50%,rgba(0,0,0,.25) 50%);background-size:100% 4px}
 .msn-dialog-overlay::before{z-index:2;animation:scroll-lines 8s linear infinite}
 .msn-dialog-overlay::after{z-index:3}
 .msn-dialog{position:relative;z-index:1;isolation:isolate;width:min(460px,100%);max-height:min(90vh,720px);overflow:auto;background:#c0c0c0;border:3px solid;border-color:#fff #000 #000 #fff;box-shadow:5px 5px 0 rgba(0,0,0,.55);font:22px 'VT323',monospace;color:#111}
 .msn-dialog-titlebar{position:relative;z-index:1;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:4px 7px;background:linear-gradient(90deg,#000080,#008080);color:#fff;font-weight:bold;text-shadow:1px 1px #000}
 .msn-dialog-close{width:25px;height:24px;padding:0;border:2px solid;border-color:#fff #000 #000 #fff;background:#c0c0c0;color:#000;font: bold 18px Arial}
 .msn-dialog-content{position:relative;z-index:1;padding:12px;background:#c0c0c0}
 .msn-dialog-description{margin:0 0 12px;line-height:1.15}
 .msn-dialog-field{display:block;margin:0 0 10px;font-weight:bold}
 .msn-dialog-field span{display:block;margin-bottom:3px}
 .msn-dialog-field input,.msn-dialog-field textarea{box-sizing:border-box;width:100%;padding:5px 7px;border:2px inset #808080;border-radius:0;background:#fff;color:#111;font:22px 'VT323',monospace;outline:none}
 .msn-dialog-field input:focus,.msn-dialog-field textarea:focus{outline:1px solid #008080}
 .msn-dialog-field textarea{min-height:58px;resize:vertical}
 .msn-dialog-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:12px}
 .msn-dialog-actions button,.msn-dialog-button{min-width:82px;padding:3px 12px;border:2px solid;border-color:#fff #000 #000 #fff;border-radius:0;background:#c0c0c0;color:#111;font:22px 'VT323',monospace;cursor:pointer}
 .msn-dialog-actions button:active,.msn-dialog-button:active{border-color:#000 #fff #fff #000}
 .msn-dialog-actions .msn-dialog-primary{font-weight:bold;outline:1px dotted #111;outline-offset:-5px}
 .msn-dialog-create{width:min(650px,100%)}
 .msn-dialog-participants-head{display:flex;align-items:center;gap:8px;margin:8px 0 5px;font-weight:bold}
 .msn-dialog-participants-head span{flex:1}
 .msn-dialog-add-contact{min-width:34px;width:34px;height:30px;padding:0;font:bold 25px 'VT323',monospace;line-height:22px}
 .msn-dialog-dropzone{min-height:70px;padding:7px;border:2px dashed #008080;background:#dce8e8}
 .msn-dialog-dropzone.is-over{background:#b7dddd;border-color:#000080}
 .msn-dialog-drop-hint{margin:4px;color:#444}
 .msn-dialog-selected{display:flex;flex-wrap:wrap;gap:6px}
 .msn-dialog-chip{display:flex;align-items:center;gap:6px;padding:3px 6px;border:1px solid #006060;background:#008080;color:#fff}
 .msn-dialog-chip button{border:1px solid #fff;background:#c0c0c0;color:#000;font:18px 'VT323',monospace}
 .msn-dialog-contact-picker{margin-top:7px;padding:7px;border:2px inset #808080;background:#b5c5c5}
 .msn-dialog-contact-search{box-sizing:border-box;width:100%;padding:4px 6px;margin-bottom:6px;border:2px inset #808080;background:#000;color:#05ffa1;font:21px 'VT323',monospace}
 .msn-dialog-contact-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;max-height:190px;overflow:auto}
 .msn-dialog-contact{display:flex;align-items:center;gap:7px;min-width:0;padding:4px;border:1px solid #777;background:#c0c0c0;color:#111;text-align:left;font:20px 'VT323',monospace;cursor:grab}
 .msn-dialog-contact img{width:30px;height:30px;object-fit:cover;border:1px solid #000}
 .msn-dialog-contact span{min-width:0;overflow:hidden;text-overflow:ellipsis}
 .msn-dialog-contact small{display:block;color:#444;font-size:16px}
 .msn-dialog-contact:disabled{opacity:.45;cursor:default}
 .msn-dialog-empty{margin:4px;color:#444}
 .msn-group-menu-wrap{position:relative;display:inline-flex;vertical-align:middle;margin-left:8px}
 .msn-group-menu-trigger{min-width:30px;width:30px;height:28px;padding:0;font:bold 24px 'VT323',monospace;line-height:20px}
 .msn-group-menu{position:absolute;z-index:10020;right:0;top:calc(100% + 3px);min-width:190px;padding:4px;background:#c0c0c0;border:2px solid;border-color:#fff #000 #000 #fff;box-shadow:3px 3px 0 #0008}
 .msn-group-menu button{display:block;width:100%;padding:4px 9px;border:0;background:transparent;color:#111;text-align:left;font:21px 'VT323',monospace;cursor:pointer}
 .msn-group-menu button:hover,.msn-group-menu button:focus{background:#000080;color:#fff;outline:0}
 .msn-group-manager{width:min(760px,100%)}
 .msn-group-manager-columns{display:grid;grid-template-columns:1fr 1fr;gap:10px}
 .msn-group-manager-pane{min-width:0;padding:7px;border:2px inset #808080;background:#dce8e8}
 .msn-group-manager-pane h3{margin:0 0 6px;font-size:22px}
 .msn-group-manager-list{display:flex;flex-direction:column;gap:5px;max-height:300px;overflow:auto}
 .msn-group-manager-row{display:flex;align-items:center;gap:5px;padding:5px;border:1px solid #888;background:#c0c0c0}
 .msn-group-manager-row>span{flex:1;min-width:0;overflow-wrap:anywhere}
 .msn-group-manager-row button{padding:2px 5px;font:18px 'VT323',monospace}
 .msn-group-invite-card{margin-top:5px;padding:8px;border:2px solid #008080;background:#dce8e8;color:#111}
 .msn-group-invite-actions{display:flex;gap:7px;margin-top:7px}
 .msn-group-invite-actions button{padding:3px 10px;border:2px solid;border-color:#fff #000 #000 #fff;background:#c0c0c0;color:#111;font:20px 'VT323',monospace}
 @media(max-width:560px){.msn-group-manager-columns{grid-template-columns:1fr}.msn-group-manager-list{max-height:180px}}
 @media(max-width:520px){.msn-dialog-overlay{align-items:flex-end;padding:6px}.msn-dialog{width:100%;max-height:88vh}.msn-dialog-contact-list{grid-template-columns:1fr}}
 `;document.head.append(style);
}
function msnDialog(title,{description="",fields=[],confirmLabel="OK",cancelLabel="Cancelar",danger=false}={}){
 ensureMsnDialogStyles();
 return new Promise(resolve=>{
  const overlay=document.createElement("div");overlay.className="msn-dialog-overlay";
  const dialog=document.createElement("section");dialog.className="msn-dialog";dialog.setAttribute("role","dialog");dialog.setAttribute("aria-modal","true");dialog.setAttribute("aria-label",title);
  const bar=document.createElement("div");bar.className="msn-dialog-titlebar";const heading=document.createElement("span");heading.textContent=title;
  const close=document.createElement("button");close.type="button";close.className="msn-dialog-close";close.textContent="×";close.setAttribute("aria-label","Fechar");bar.append(heading,close);
  const form=document.createElement("form");form.className="msn-dialog-content";form.noValidate=true;
  if(description){const p=document.createElement("p");p.className="msn-dialog-description";p.textContent=description;form.append(p);}
  const controls=[];
  fields.forEach(field=>{
   const label=document.createElement("label");label.className="msn-dialog-field";const caption=document.createElement("span");caption.textContent=field.label;label.append(caption);
   const control=document.createElement(field.multiline?"textarea":"input");if(!field.multiline)control.type=field.type==="password"?"password":"text";control.value=field.value||"";control.maxLength=field.maxLength||500;control.required=!!field.required;control.placeholder=field.placeholder||"";control.autocomplete=field.type==="password"?"current-password":"off";label.append(control);form.append(label);controls.push({name:field.name,control,type:field.type||"text"});
  });
  const actions=document.createElement("div");actions.className="msn-dialog-actions";const cancel=document.createElement("button");cancel.type="button";cancel.textContent=cancelLabel;const submit=document.createElement("button");submit.type="submit";submit.className="msn-dialog-primary";submit.textContent=confirmLabel;if(danger)submit.style.color="#8b0000";actions.append(cancel,submit);form.append(actions);dialog.append(bar,form);overlay.append(dialog);document.body.append(overlay);
  let settled=false;const finish=value=>{if(settled)return;settled=true;document.removeEventListener("keydown",onKey);overlay.remove();resolve(value);};
  const onKey=event=>{if(event.key==="Escape"){event.preventDefault();finish(null);}else if(event.key==="Tab"){const items=[...dialog.querySelectorAll("button,input,textarea")].filter(item=>!item.disabled);if(!items.length)return;const first=items[0],last=items[items.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}};
  close.addEventListener("click",()=>finish(null));cancel.addEventListener("click",()=>finish(null));overlay.addEventListener("mousedown",event=>{if(event.target===overlay)finish(null);});
  form.addEventListener("submit",event=>{event.preventDefault();if(controls.some(item=>item.control.required&&!(item.type==="password"?item.control.value:item.control.value.trim()))){controls.find(item=>item.control.required&&!(item.type==="password"?item.control.value:item.control.value.trim())).control.focus();return;}finish(Object.fromEntries(controls.map(item=>[item.name,item.type==="password"?item.control.value:item.control.value.trim()])));});
  document.addEventListener("keydown",onKey);(controls[0]?.control||cancel).focus();
 });
}

async function api(url,options={}){const headers={"Content-Type":"application/json",...(options.headers||{})};if(String(url).startsWith("/api/chat/")&&!String(url).startsWith("/api/chat/global"))headers["X-Anitope-Protocol"]="3";const response=await fetch(url,{credentials:"same-origin",cache:"no-store",...options,headers});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"Falha na comunicação com o servidor.");return data;}
function openKeyStore(){return new Promise((resolve,reject)=>{const request=indexedDB.open("anitope-msn-e2ee",1);request.onupgradeneeded=()=>request.result.createObjectStore("identity");request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});}
async function keyStore(mode,operation){const db=await openKeyStore();return new Promise((resolve,reject)=>{const tx=db.transaction("identity",mode),store=tx.objectStore("identity"),req=operation(store);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);tx.oncomplete=()=>db.close();tx.onerror=()=>reject(tx.error);});}
async function fingerprintLegacy(jwk){const raw=new Uint8Array([...b64u.decode(jwk.x),...b64u.decode(jwk.y)]);const hash=await crypto.subtle.digest("SHA-256",raw);return [...new Uint8Array(hash)].map(v=>v.toString(16).padStart(2,"0")).join("");}
async function fingerprint(jwk,signingJwk){const raw=new Uint8Array([...b64u.decode(jwk.x),...b64u.decode(jwk.y),...b64u.decode(signingJwk.x),...b64u.decode(signingJwk.y)]);const hash=await crypto.subtle.digest("SHA-256",raw);return [...new Uint8Array(hash)].map(v=>v.toString(16).padStart(2,"0")).join("");}
function stableJson(value){
 if(value===null||typeof value!=="object")return JSON.stringify(value);
 if(Array.isArray(value))return "["+value.map(stableJson).join(",")+"]";
 return "{"+Object.keys(value).sort().map(key=>JSON.stringify(key)+":"+stableJson(value[key])).join(",")+"}";
}
async function deriveDeviceMessageWrapKey(privateKey,publicJwk,conversationId,userId,deviceId){
 const publicKey=await crypto.subtle.importKey("jwk",publicJwk,{name:"ECDH",namedCurve:"P-256"},false,[]);
 const bits=await crypto.subtle.deriveBits({name:"ECDH",public:publicKey},privateKey,256);
 const material=await crypto.subtle.importKey("raw",bits,"HKDF",false,["deriveKey"]);
 const info="ANITOPE MSN EDWARD DEVICE MESSAGE V3|"+userId+"|"+deviceId;
 return crypto.subtle.deriveKey({name:"HKDF",hash:"SHA-256",salt:enc.encode(conversationId),info:enc.encode(info)},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
function deviceSignedPayload(p,senderId,recipientId){return stableJson({senderId,recipientId,version:p.version,senderDeviceId:p.senderDeviceId,ephemeralPublicKey:p.ephemeralPublicKey,iv:p.iv,ciphertext:p.ciphertext,recipients:p.recipients.slice().sort((a,b)=>((a.userId+"|"+a.deviceId)<(b.userId+"|"+b.deviceId)?-1:(a.userId+"|"+a.deviceId)>(b.userId+"|"+b.deviceId)?1:0))});}
function groupDeviceSignedPayload(p,senderId){return stableJson({senderId,version:p.version,groupId:p.groupId,senderDeviceId:p.senderDeviceId,ephemeralPublicKey:p.ephemeralPublicKey,iv:p.iv,ciphertext:p.ciphertext,recipients:p.recipients.slice().sort((a,b)=>((a.userId+"|"+a.deviceId)<(b.userId+"|"+b.deviceId)?-1:(a.userId+"|"+a.deviceId)>(b.userId+"|"+b.deviceId)?1:0))});}
async function deriveHistoryWrapKey(privateKey,publicJwk,messageId){
 const publicKey=await crypto.subtle.importKey("jwk",publicJwk,{name:"ECDH",namedCurve:"P-256"},false,[]);
 const bits=await crypto.subtle.deriveBits({name:"ECDH",public:publicKey},privateKey,256);
 const material=await crypto.subtle.importKey("raw",bits,"HKDF",false,["deriveKey"]);
 return crypto.subtle.deriveKey({name:"HKDF",hash:"SHA-256",salt:enc.encode(messageId),info:enc.encode("ANITOPE MSN PRIVATE HISTORY KEY V1")},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
async function extractPrivateContentKey(row,contact){
 const archived=privateArchiveEnvelopes.get(row.id);
 if(archived&&archiveKeyForVersion(archived.key_version))return openAccountArchiveEnvelope(archived,row.id);
 const p=row.payload,own=row.sender_id===me.id;
 if(p?.version===3){
  const senderSigningKey=row.sender_signing_jwk||(own&&p.senderDeviceId===identity.deviceId?identity.signingPublicKey:null);
  if(!senderSigningKey||!p.senderSignature)throw new Error("Assinatura do dispositivo remetente ausente.");
  const verifyKey=await crypto.subtle.importKey("jwk",senderSigningKey,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
  const valid=await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},verifyKey,b64u.decode(p.senderSignature),enc.encode(deviceSignedPayload(p,row.sender_id,row.recipient_id)));
  if(!valid)throw new Error("Assinatura EDWARD da mensagem inválida.");
  const recipient=p.recipients.find(item=>item.userId===me.id&&item.deviceId===identity.deviceId);
  if(!recipient)throw new Error("A mensagem não possui envelope para este dispositivo.");
  const wrapKey=await deriveDeviceMessageWrapKey(identity.privateKey,p.ephemeralPublicKey,pairContext(me.username,contact.username),me.id,identity.deviceId);
  return crypto.subtle.decrypt({name:"AES-GCM",iv:b64u.decode(recipient.wrapIv)},wrapKey,b64u.decode(recipient.wrappedKey));
 }
 if(!p||p.version!==1)throw new Error("Formato legado não suportado.");
 const primary=deviceRegistry.find(device=>device.device_id==="legacy-primary");
 const senderSigningKey=own?(identity.deviceId==="legacy-primary"?identity.signingPublicKey:primary?.signing_jwk):contact.signingPublicKey;
 if(!senderSigningKey||!p.senderSignature)throw new Error("Assinatura digital ausente.");
 const verifyKey=await crypto.subtle.importKey("jwk",senderSigningKey,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
 const valid=await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},verifyKey,b64u.decode(p.senderSignature),enc.encode(signedPayload(p,row.sender_id,row.recipient_id)));
 if(!valid)throw new Error("Assinatura da mensagem inválida.");
 if(identity.deviceId!=="legacy-primary"){
  const sidecar=privateHistoryEnvelopes.get(row.id);
  if(!sidecar)throw new Error("Esta mensagem ainda não foi sincronizada para este dispositivo.");
  const source=deviceRegistry.find(device=>device.device_id===sidecar.sourceDeviceId);
  if(!source?.signing_jwk)throw new Error("A chave de assinatura do dispositivo de origem não está disponível.");
  const document={action:"ANITOPE_MSN_PRIVATE_HISTORY_ENVELOPE_V1",userId:me.id,messageId:row.id,targetDeviceId:identity.deviceId,ephemeralPublicKey:sidecar.ephemeralPublicKey,iv:sidecar.iv,ciphertext:sidecar.ciphertext};
  const sidecarVerify=await crypto.subtle.importKey("jwk",source.signing_jwk,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
  const sidecarValid=await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},sidecarVerify,b64u.decode(sidecar.signature),enc.encode(stableJson(document)));
  if(!sidecarValid)throw new Error("Assinatura do envelope de histórico inválida.");
  const historyKey=await deriveHistoryWrapKey(identity.privateKey,sidecar.ephemeralPublicKey,row.id);
  return crypto.subtle.decrypt({name:"AES-GCM",iv:b64u.decode(sidecar.iv)},historyKey,b64u.decode(sidecar.ciphertext));
 }
 const wrapIv=b64u.decode(own?p.senderWrapIv:p.recipientWrapIv),wrapped=b64u.decode(own?p.senderWrappedKey:p.recipientWrappedKey);
 const wrapKey=await deriveWrapKey(identity.privateKey,p.ephemeralPublicKey,pairContext(me.username,contact.username));
 return crypto.subtle.decrypt({name:"AES-GCM",iv:wrapIv},wrapKey,wrapped);
}

async function createPrivateHistoryEnvelope(row,rawKey,targetDeviceId,targetPublicJwk){
 const ephemeral=await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},true,["deriveBits"]);
 const ephemeralPublicKey=await crypto.subtle.exportKey("jwk",ephemeral.publicKey);
 const wrapKey=await deriveHistoryWrapKey(ephemeral.privateKey,targetPublicJwk,row.id);
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const ciphertext=await crypto.subtle.encrypt({name:"AES-GCM",iv},wrapKey,rawKey);
 const document={action:"ANITOPE_MSN_PRIVATE_HISTORY_ENVELOPE_V1",userId:me.id,messageId:row.id,targetDeviceId,ephemeralPublicKey,iv:b64u.encode(iv),ciphertext:b64u.encode(ciphertext)};
 const signature=b64u.encode(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},identity.signingPrivateKey,enc.encode(stableJson(document))));
 return {messageId:row.id,version:1,ephemeralPublicKey,iv:b64u.encode(iv),ciphertext:b64u.encode(ciphertext),signature};
}
async function deriveGroupHistoryWrapKey(privateKey,publicJwk,messageId){
 const publicKey=await crypto.subtle.importKey("jwk",publicJwk,{name:"ECDH",namedCurve:"P-256"},false,[]);
 const bits=await crypto.subtle.deriveBits({name:"ECDH",public:publicKey},privateKey,256);
 const material=await crypto.subtle.importKey("raw",bits,"HKDF",false,["deriveKey"]);
 return crypto.subtle.deriveKey({name:"HKDF",hash:"SHA-256",salt:enc.encode(messageId),info:enc.encode("ANITOPE MSN GROUP HISTORY KEY V1")},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
async function extractGroupContentKey(row,groupId,members){
 const archived=groupArchiveEnvelopes.get(row.id);
 if(archived&&archiveKeyForVersion(archived.key_version))return openAccountArchiveEnvelope(archived,row.id,groupId);
 const p=row.payload;
 if(p?.version===3&&p.groupId===groupId){
  const senderSigningKey=row.sender_signing_jwk||(p.senderDeviceId===identity.deviceId?identity.signingPublicKey:null);
  if(!senderSigningKey||!p.senderSignature)throw new Error("Assinatura do dispositivo remetente ausente.");
  const verifyKey=await crypto.subtle.importKey("jwk",senderSigningKey,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
  const valid=await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},verifyKey,b64u.decode(p.senderSignature),enc.encode(groupDeviceSignedPayload(p,row.sender_id)));
  if(!valid)throw new Error("Assinatura EDWARD da mensagem de grupo inválida.");
  const recipient=p.recipients.find(item=>item.userId===me.id&&item.deviceId===identity.deviceId);
  if(!recipient)throw new Error("A mensagem de grupo não possui envelope para este dispositivo.");
  const wrapKey=await deriveDeviceMessageWrapKey(identity.privateKey,p.ephemeralPublicKey,groupId,me.id,identity.deviceId);
  return crypto.subtle.decrypt({name:"AES-GCM",iv:b64u.decode(recipient.wrapIv)},wrapKey,b64u.decode(recipient.wrappedKey));
 }
 if(!p||p.version!==2||p.groupId!==groupId)throw new Error("Formato de grupo não suportado.");
 const sender=members.find(member=>member.id===row.sender_id);
 if(!sender?.signing_jwk||!p.senderSignature)throw new Error("Assinatura do remetente ausente.");
 const verifyKey=await crypto.subtle.importKey("jwk",sender.signing_jwk,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
 const valid=await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},verifyKey,b64u.decode(p.senderSignature),enc.encode(groupSignedPayload(p,row.sender_id)));
 if(!valid)throw new Error("Assinatura da mensagem de grupo inválida.");
 if(identity.deviceId!=="legacy-primary"){
  const sidecar=groupHistoryEnvelopes.get(row.id);
  if(!sidecar)throw new Error("Esta mensagem de grupo ainda não foi sincronizada para este dispositivo.");
  const source=deviceRegistry.find(device=>device.device_id===sidecar.sourceDeviceId);
  if(!source?.signing_jwk)throw new Error("A chave de assinatura do dispositivo de origem não está disponível.");
  const document={action:"ANITOPE_MSN_GROUP_HISTORY_ENVELOPE_V1",userId:me.id,groupId,messageId:row.id,targetDeviceId:identity.deviceId,ephemeralPublicKey:sidecar.ephemeralPublicKey,iv:sidecar.iv,ciphertext:sidecar.ciphertext};
  const sidecarVerify=await crypto.subtle.importKey("jwk",source.signing_jwk,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
  const sidecarValid=await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},sidecarVerify,b64u.decode(sidecar.signature),enc.encode(stableJson(document)));
  if(!sidecarValid)throw new Error("Assinatura do envelope de histórico do grupo inválida.");
  const historyKey=await deriveGroupHistoryWrapKey(identity.privateKey,sidecar.ephemeralPublicKey,row.id);
  return crypto.subtle.decrypt({name:"AES-GCM",iv:b64u.decode(sidecar.iv)},historyKey,b64u.decode(sidecar.ciphertext));
 }
 const recipient=p.recipients.find(item=>item.userId===me.id);
 if(!recipient)throw new Error("A mensagem não foi criptografada para esta conta.");
 const wrapKey=await deriveGroupWrapKey(identity.privateKey,p.ephemeralPublicKey,groupId);
 return crypto.subtle.decrypt({name:"AES-GCM",iv:b64u.decode(recipient.wrapIv)},wrapKey,b64u.decode(recipient.wrappedKey));
}

async function createGroupHistoryEnvelope(row,groupId,rawKey,targetDeviceId,targetPublicJwk){
 const ephemeral=await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},true,["deriveBits"]);
 const ephemeralPublicKey=await crypto.subtle.exportKey("jwk",ephemeral.publicKey);
 const wrapKey=await deriveGroupHistoryWrapKey(ephemeral.privateKey,targetPublicJwk,row.id);
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const ciphertext=await crypto.subtle.encrypt({name:"AES-GCM",iv},wrapKey,rawKey);
 const document={action:"ANITOPE_MSN_GROUP_HISTORY_ENVELOPE_V1",userId:me.id,groupId,messageId:row.id,targetDeviceId,ephemeralPublicKey,iv:b64u.encode(iv),ciphertext:b64u.encode(ciphertext)};
 const signature=b64u.encode(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},identity.signingPrivateKey,enc.encode(stableJson(document))));
 return {messageId:row.id,version:1,ephemeralPublicKey,iv:b64u.encode(iv),ciphertext:b64u.encode(ciphertext),signature};
}
async function syncGroupHistoryToDevice(pairing,targetDeviceId){
 const targetPublicJwk=pairing.public_jwk;
 let saved=0,skipped=0;
 for(let index=0;index<groups.length;index++){
  const group=groups[index];
  let details;
  try{details=await api("/api/chat/groups/"+encodeURIComponent(group.id));}catch{skipped++;continue;}
  const members=details.members||[];
  let cursor=null,hasMore=true;
  while(hasMore){
   const query=new URLSearchParams({limit:"200"});
   if(cursor){query.set("beforeAt",cursor.beforeAt);query.set("beforeId",cursor.beforeId);}
   let messages;
   try{messages=await api("/api/chat/groups/"+encodeURIComponent(group.id)+"/messages?"+query.toString());}catch{skipped++;break;}
   const batch=[],archiveBatch=[];
   for(const row of messages.messages||[]){
    try{
     const rawKey=await extractGroupContentKey(row,group.id,members);
     batch.push(await createGroupHistoryEnvelope(row,group.id,rawKey,targetDeviceId,targetPublicJwk));
     if(!groupArchiveEnvelopes.has(row.id))archiveBatch.push(await createAccountArchiveEnvelope(row.id,rawKey,group.id));
    }catch{skipped++;}
   }
   if(archiveBatch.length)await persistGroupArchiveEnvelopes(group.id,archiveBatch);
   for(let offset=0;offset<batch.length;offset+=50){
    const envelopes=batch.slice(offset,offset+50);
    await api("/api/chat/device-envelopes/groups/"+encodeURIComponent(group.id),{method:"POST",body:JSON.stringify({deviceId:targetDeviceId,sourceDeviceId:identity.deviceId,envelopes})});
    saved+=envelopes.length;
    showNotice("Sincronizando histórico de grupos: "+saved+" mensagens preparadas. Grupo "+(index+1)+"/"+groups.length+".");
    await new Promise(resolve=>setTimeout(resolve,3200));
   }
   hasMore=messages.hasMore===true;cursor=messages.nextCursor||null;
   if(hasMore&&!cursor){skipped++;break;}
  }
 }
 showNotice("Histórico de grupos preparado: "+saved+" mensagens. "+skipped+" mensagens não puderam ser reprocessadas.");
}
async function syncAllHistoryToDevice(pairing,targetDeviceId){
 const document={action:"ANITOPE_MSN_HISTORY_IMPORT_ENABLE_V1",userId:me.id,sourceDeviceId:identity.deviceId,targetDeviceId};
 const signature=b64u.encode(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},identity.signingPrivateKey,enc.encode(stableJson(document))));
 await api("/api/chat/devices/"+encodeURIComponent(targetDeviceId)+"/history-import",{method:"POST",body:JSON.stringify({sourceDeviceId:identity.deviceId,signature})});
 await syncPrivateHistoryToDevice(pairing,targetDeviceId);
 await syncGroupHistoryToDevice(pairing,targetDeviceId);
 showNotice("Histórico privado e de grupos preparado para "+pairing.label+".");
}
async function syncPrivateHistoryToDevice(pairing,targetDeviceId){
 const targetPublicJwk=pairing.public_jwk;
 let saved=0,skipped=0,requests=0;
 showNotice("Preparando o histórico privado para "+pairing.label+"...");
 for(let index=0;index<contacts.length;index++){
  const contact=contacts[index];
  if(!contact.publicKey||!contact.signingPublicKey)continue;
  let cursor=null,hasMore=true;
  while(hasMore){
   const query=new URLSearchParams({limit:"200"});
   if(cursor){query.set("beforeAt",cursor.beforeAt);query.set("beforeId",cursor.beforeId);}
   let data;
   try{data=await api("/api/chat/messages/"+encodeURIComponent(contact.username)+"?"+query.toString());}catch{skipped++;break;}
   const batch=[],archiveBatch=[];
   for(const row of data.messages||[]){
    try{
     const rawKey=await extractPrivateContentKey(row,contact);
     batch.push(await createPrivateHistoryEnvelope(row,rawKey,targetDeviceId,targetPublicJwk));
     if(!privateArchiveEnvelopes.has(row.id))archiveBatch.push(await createAccountArchiveEnvelope(row.id,rawKey));
    }catch{skipped++;}
   }
   if(archiveBatch.length)await persistPrivateArchiveEnvelopes(archiveBatch);
   for(let offset=0;offset<batch.length;offset+=50){
    const envelopes=batch.slice(offset,offset+50);
    await api("/api/chat/device-envelopes/private",{method:"POST",body:JSON.stringify({deviceId:targetDeviceId,sourceDeviceId:identity.deviceId,envelopes})});
    saved+=envelopes.length;requests++;
    showNotice("Sincronizando histórico privado: "+saved+" mensagens preparadas. Conversa "+(index+1)+"/"+contacts.length+".");
    await new Promise(resolve=>setTimeout(resolve,3200));
   }
   hasMore=data.hasMore===true;cursor=data.nextCursor||null;
   if(hasMore&&!cursor){skipped++;break;}
  }
 }
 showNotice("Histórico privado preparado: "+saved+" mensagens. "+skipped+" mensagens não puderam ser reprocessadas.");
}
async function deriveVaultDeviceWrapKey(privateKey,publicJwk,userId,keyVersion){
 const publicKey=await crypto.subtle.importKey("jwk",publicJwk,{name:"ECDH",namedCurve:"P-256"},false,[]);
 const bits=await crypto.subtle.deriveBits({name:"ECDH",public:publicKey},privateKey,256);
 const material=await crypto.subtle.importKey("raw",bits,"HKDF",false,["deriveKey"]);
 return crypto.subtle.deriveKey({name:"HKDF",hash:"SHA-256",salt:enc.encode(userId+"|"+keyVersion),info:enc.encode("ANITOPE ACCOUNT VAULT DEVICE WRAP V1")},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
async function createVaultDeviceEnvelope(rawKey,targetPublicJwk,userId,keyVersion){
 const ephemeral=await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},true,["deriveBits"]);
 const ephemeralPublicKey=await crypto.subtle.exportKey("jwk",ephemeral.publicKey);
 const wrapKey=await deriveVaultDeviceWrapKey(ephemeral.privateKey,targetPublicJwk,userId,keyVersion);
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const ciphertext=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:enc.encode("ANITOPE ACCOUNT VAULT KEY V1|"+userId+"|"+keyVersion)},wrapKey,rawKey);
 return {version:1,ephemeralPublicKey,iv:b64u.encode(iv),ciphertext:b64u.encode(ciphertext)};
}
async function openVaultDeviceEnvelope(envelope,privateKey,userId,keyVersion){
 const wrapKey=await deriveVaultDeviceWrapKey(privateKey,envelope.ephemeralPublicKey,userId,keyVersion);
 return crypto.subtle.decrypt({name:"AES-GCM",iv:b64u.decode(envelope.iv),additionalData:enc.encode("ANITOPE ACCOUNT VAULT KEY V1|"+userId+"|"+keyVersion)},wrapKey,b64u.decode(envelope.ciphertext));
}
async function accountVaultRecoveryProof(rawKey){
 const key=await crypto.subtle.importKey("raw",rawKey,{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 return b64u.encode(await crypto.subtle.sign("HMAC",key,enc.encode("ANITOPE ACCOUNT VAULT RECOVERY ENROLLMENT V1|"+me.id)));
}
async function createVaultRecoveryWrap(rawKey,accountPassword){
 const password=String(accountPassword||"");
 if(password.length<8||password.length>200)throw new Error("Informe a senha atual da conta para proteger o Account Vault.");
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 const material=await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveKey"]);
 const wrappingKey=await crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt,iterations:600000},material,{name:"AES-GCM",length:256},false,["encrypt"]);
 const ciphertext=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:enc.encode("ANITOPE ACCOUNT VAULT RECOVERY V1")},wrappingKey,rawKey);
 return {version:1,kdf:"ACCOUNT-PASSWORD-PBKDF2-SHA256",iterations:600000,salt:b64u.encode(salt),iv:b64u.encode(iv),ciphertext:b64u.encode(ciphertext)};
}
async function openVaultRecoveryWrap(recoveryWrap,secret){
 const material=await crypto.subtle.importKey("raw",enc.encode(String(secret||"")),"PBKDF2",false,["deriveKey"]);
 const wrappingKey=await crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt:b64u.decode(recoveryWrap.salt),iterations:recoveryWrap.iterations},material,{name:"AES-GCM",length:256},false,["decrypt"]);
 return crypto.subtle.decrypt({name:"AES-GCM",iv:b64u.decode(recoveryWrap.iv),additionalData:enc.encode("ANITOPE ACCOUNT VAULT RECOVERY V1")},wrappingKey,b64u.decode(recoveryWrap.ciphertext));
}
async function saveVaultDeviceEnvelope(saved,keyVersion,rawKey){
 const envelope=await createVaultDeviceEnvelope(rawKey,saved.publicKey,me.id,keyVersion);
 const document={action:"ANITOPE_ACCOUNT_VAULT_DEVICE_ENVELOPE_V1",userId:me.id,deviceId:saved.deviceId,keyVersion,envelope};
 const signature=b64u.encode(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},saved.signingPrivateKey,enc.encode(stableJson(document))));
 await api("/api/chat/account-vault/device-envelope",{method:"POST",body:JSON.stringify({deviceId:saved.deviceId,keyVersion,envelope,signature})});
}
async function verifyAccountPassword(password){
 await api("/api/auth/verify-password",{method:"POST",body:JSON.stringify({password})});
}
async function ensureAccountVault(saved=identity){
 if(!saved?.deviceId||!saved.privateKey||!saved.signingPrivateKey)throw new Error("Dispositivo E2EE não está pronto para abrir o Account Vault.");
 const data=await api("/api/chat/account-vault?deviceId="+encodeURIComponent(saved.deviceId));
 if(!data.exists){
  const rawKey=crypto.getRandomValues(new Uint8Array(32));
  const credentials=await msnDialog("Vincular criptografia EDWARD-EE2E à conta",{
   description:"A chave de recuperação será protegida pela senha desta conta. A senha nunca será enviada ao servidor como chave.",
   fields:[{name:"accountPassword",label:"Senha atual da conta",type:"password",required:true,maxLength:200}],
   confirmLabel:"Vincular à conta",cancelLabel:"Cancelar"
  });
  if(!credentials?.accountPassword)throw new Error("A configuração do Account Vault foi cancelada; nenhuma chave foi enviada.");
  const accountPassword=credentials.accountPassword;
  await verifyAccountPassword(accountPassword);
  const recoveryWrap=await createVaultRecoveryWrap(rawKey,accountPassword);
  const recoveryProof=await accountVaultRecoveryProof(rawKey);
  const deviceEnvelope=await createVaultDeviceEnvelope(rawKey,saved.publicKey,me.id,1);
  const document={action:"ANITOPE_ACCOUNT_VAULT_BOOTSTRAP_V1",userId:me.id,deviceId:saved.deviceId,keyVersion:1,recoveryWrap,deviceEnvelope,recoveryProof};
  const signature=b64u.encode(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},saved.signingPrivateKey,enc.encode(stableJson(document))));
  await api("/api/chat/account-vault/bootstrap",{method:"POST",body:JSON.stringify({deviceId:saved.deviceId,keyVersion:1,recoveryWrap,deviceEnvelope,recoveryProof,signature})});
  const key=await crypto.subtle.importKey("raw",rawKey,{name:"AES-GCM"},true,["encrypt","decrypt"]);
  saved.archiveKeys=[{version:1,key}];saved.archiveKey=key;saved.archiveKeyVersion=1;
  await keyStore("readwrite",store=>store.put(saved,"identity"));
  return saved.archiveKey;
 }
 const versions=data.keyVersions||[{keyVersion:data.keyVersion,recoveryWrap:data.recoveryWrap,deviceEnvelope:data.deviceEnvelope}];
 const known=new Map((saved.archiveKeys||[]).map(item=>[item.version,item.key]));
 if(saved.archiveKey&&Number.isSafeInteger(saved.archiveKeyVersion))known.set(saved.archiveKeyVersion,saved.archiveKey);
 const recoverySecrets={legacy:null,password:null};
 for(const version of versions){
  if(known.has(version.keyVersion)){
   if(!version.deviceEnvelope)await saveVaultDeviceEnvelope(saved,version.keyVersion,await crypto.subtle.exportKey("raw",known.get(version.keyVersion)));
   continue;
  }
  let rawKey;
  if(version.deviceEnvelope){
   rawKey=await openVaultDeviceEnvelope(version.deviceEnvelope,saved.privateKey,me.id,version.keyVersion);
  }else{
   const legacy=version.recoveryWrap?.kdf==="PBKDF2-SHA256",secretType=legacy?"legacy":"password";
   if(!recoverySecrets[secretType]){
    const response=await msnDialog(legacy?"Migrar proteção EDWARD":"Recuperar Account Vault",{
     description:legacy
      ?"Este arquivo foi criado pela versão anterior. Informe o código EDWARD antigo para abrir as épocas legadas."
      :"Este dispositivo não possui todos os envelopes de chave. Informe a senha atual da conta para recuperar as épocas do arquivo.",
     fields:[{name:"secret",label:legacy?"Código antigo EDWARD":"Senha da conta",type:"password",required:true,maxLength:200}],
     confirmLabel:"Recuperar"
    });
    if(!response?.secret)throw new Error("A recuperação do Account Vault foi cancelada.");
    recoverySecrets[secretType]=response.secret;
   }
   try{rawKey=await openVaultRecoveryWrap(version.recoveryWrap,recoverySecrets[secretType]);}
   catch{throw new Error(version.recoveryWrap?.kdf==="PBKDF2-SHA256"?"Código antigo incorreto ou arquivo legado inválido.":"Senha incorreta ou arquivo de recuperação inválido.");}
  }
  const key=await crypto.subtle.importKey("raw",rawKey,{name:"AES-GCM"},true,["encrypt","decrypt"]);
  known.set(version.keyVersion,key);
  if(!version.deviceEnvelope)await saveVaultDeviceEnvelope(saved,version.keyVersion,rawKey);
 }
 if(versions.some(item=>item.recoveryWrap?.kdf==="PBKDF2-SHA256")&&versions.every(item=>known.has(item.keyVersion))){
  const credentials=await msnDialog("Atualizar recuperação EDWARD",{
   description:"Este Vault ainda possui proteção do formato antigo. Vincule todas as épocas à senha da conta agora; depois disso, o código EDWARD antigo deixará de ser necessário.",
   fields:[{name:"accountPassword",label:"Senha atual da conta",type:"password",required:true,maxLength:200}],
   confirmLabel:"Vincular todas as chaves",cancelLabel:"Agora não"
  });
  if(credentials?.accountPassword){
   await verifyAccountPassword(credentials.accountPassword);
   const wraps=await Promise.all(versions.map(async item=>({keyVersion:item.keyVersion,recoveryWrap:await createVaultRecoveryWrap(await crypto.subtle.exportKey("raw",known.get(item.keyVersion)),credentials.accountPassword)})));
   const currentRaw=await crypto.subtle.exportKey("raw",known.get(data.keyVersion));
   const recoveryProof=await accountVaultRecoveryProof(currentRaw);
   const document={action:"ANITOPE_ACCOUNT_VAULT_PASSWORD_MIGRATE_V1",userId:me.id,deviceId:saved.deviceId,wraps,recoveryProof};
   const signature=b64u.encode(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},saved.signingPrivateKey,enc.encode(stableJson(document))));
   await api("/api/chat/account-vault/password-wraps",{method:"POST",body:JSON.stringify({deviceId:saved.deviceId,wraps,recoveryProof,signature})});
  }
 }
 saved.archiveKeys=[...known.entries()].sort((a,b)=>a[0]-b[0]).map(([version,key])=>({version,key}));
 const current=known.get(data.keyVersion);
 if(!current)throw new Error("A época atual do Account Vault não pôde ser recuperada.");
 saved.archiveKey=current;saved.archiveKeyVersion=data.keyVersion;
 await keyStore("readwrite",store=>store.put(saved,"identity"));
 return saved.archiveKey;
}
function archiveKeyForVersion(version){
 const found=(identity?.archiveKeys||[]).find(item=>item.version===version);
 if(found)return found.key;
 if(identity?.archiveKeyVersion===version)return identity.archiveKey;
 return null;
}
async function createAccountArchiveEnvelope(messageId,rawKey,groupId=null){
 const keyVersion=identity.archiveKeyVersion,iv=crypto.getRandomValues(new Uint8Array(12));
 const scope=groupId?"GROUP|"+groupId:"PRIVATE";
 const aad="ANITOPE ACCOUNT VAULT MESSAGE KEY V1|"+me.id+"|"+scope+"|"+messageId+"|"+keyVersion;
 const ciphertext=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:enc.encode(aad)},identity.archiveKey,rawKey);
 const document={action:groupId?"ANITOPE_ACCOUNT_VAULT_GROUP_ARCHIVE_ENVELOPE_V1":"ANITOPE_ACCOUNT_VAULT_PRIVATE_ARCHIVE_ENVELOPE_V1",userId:me.id,...(groupId?{groupId}:{}),messageId,keyVersion,iv:b64u.encode(iv),ciphertext:b64u.encode(ciphertext)};
 const signature=b64u.encode(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},identity.signingPrivateKey,enc.encode(stableJson(document))));
 return {messageId,keyVersion,iv:b64u.encode(iv),ciphertext:b64u.encode(ciphertext),signature};
}
async function openAccountArchiveEnvelope(item,messageId,groupId=null){
 const envelope=item.envelope,scope=groupId?"GROUP|"+groupId:"PRIVATE";
 const aad="ANITOPE ACCOUNT VAULT MESSAGE KEY V1|"+me.id+"|"+scope+"|"+messageId+"|"+item.key_version;
 const key=archiveKeyForVersion(item.key_version);
 if(!key)throw new Error("A chave da época "+item.key_version+" do Account Vault não está disponível.");
 return crypto.subtle.decrypt({name:"AES-GCM",iv:b64u.decode(envelope.iv),additionalData:enc.encode(aad)},key,b64u.decode(envelope.ciphertext));
}
async function persistPrivateArchiveEnvelopes(envelopes){
 if(!Array.isArray(envelopes)||!envelopes.length)return;
 for(let offset=0;offset<envelopes.length;offset+=50){
  const batch=envelopes.slice(offset,offset+50);
  await api("/api/chat/account-vault/archive/private",{method:"POST",body:JSON.stringify({deviceId:identity.deviceId,envelopes:batch})});
  for(const item of batch)privateArchiveEnvelopes.set(item.messageId,{key_version:item.keyVersion,envelope:{version:1,keyVersion:item.keyVersion,iv:item.iv,ciphertext:item.ciphertext,sourceDeviceId:identity.deviceId,signature:item.signature}});
 }
}
async function persistGroupArchiveEnvelopes(groupId,envelopes){
 if(!Array.isArray(envelopes)||!envelopes.length)return;
 for(let offset=0;offset<envelopes.length;offset+=50){
  const batch=envelopes.slice(offset,offset+50);
  await api("/api/chat/account-vault/archive/groups/"+encodeURIComponent(groupId),{method:"POST",body:JSON.stringify({deviceId:identity.deviceId,envelopes:batch})});
  for(const item of batch)groupArchiveEnvelopes.set(item.messageId,{key_version:item.keyVersion,envelope:{version:1,keyVersion:item.keyVersion,iv:item.iv,ciphertext:item.ciphertext,sourceDeviceId:identity.deviceId,signature:item.signature}});
 }
}
async function archivePrivateContentKey(row,rawKey){
 if(privateArchiveEnvelopes.get(row.id)?.key_version===identity.archiveKeyVersion)return;
 try{
  const envelope=await createAccountArchiveEnvelope(row.id,rawKey);
  await api("/api/chat/account-vault/archive/private",{method:"POST",body:JSON.stringify({deviceId:identity.deviceId,envelopes:[envelope]})});
  privateArchiveEnvelopes.set(row.id,{key_version:envelope.keyVersion,envelope:{version:1,keyVersion:envelope.keyVersion,iv:envelope.iv,ciphertext:envelope.ciphertext,sourceDeviceId:identity.deviceId,signature:envelope.signature}});
  pendingPrivateArchive.delete(row.id);
 }catch{pendingPrivateArchive.set(row.id,{row,rawKey});}
}
async function archiveGroupContentKey(row,groupId,rawKey){
 if(groupArchiveEnvelopes.get(row.id)?.key_version===identity.archiveKeyVersion)return;
 try{
  const envelope=await createAccountArchiveEnvelope(row.id,rawKey,groupId);
  await api("/api/chat/account-vault/archive/groups/"+encodeURIComponent(groupId),{method:"POST",body:JSON.stringify({deviceId:identity.deviceId,envelopes:[envelope]})});
  groupArchiveEnvelopes.set(row.id,{key_version:envelope.keyVersion,envelope:{version:1,keyVersion:envelope.keyVersion,iv:envelope.iv,ciphertext:envelope.ciphertext,sourceDeviceId:identity.deviceId,signature:envelope.signature}});
  pendingGroupArchive.delete(row.id);
 }catch{pendingGroupArchive.set(row.id,{row,groupId,rawKey});}
}
async function retryPendingArchive(){
 if(!identity?.archiveKey)return;
 const privateBatch=[...pendingPrivateArchive.entries()].slice(0,50);
 if(privateBatch.length){
  try{
   const envelopes=await Promise.all(privateBatch.map(([,item])=>createAccountArchiveEnvelope(item.row.id,item.rawKey)));
   await persistPrivateArchiveEnvelopes(envelopes);
   for(let i=0;i<privateBatch.length;i++){const [id]=privateBatch[i],e=envelopes[i];privateArchiveEnvelopes.set(id,{key_version:e.keyVersion,envelope:{version:1,keyVersion:e.keyVersion,iv:e.iv,ciphertext:e.ciphertext,sourceDeviceId:identity.deviceId,signature:e.signature}});pendingPrivateArchive.delete(id);}
  }catch{}
 }
 const groupBatch=[...pendingGroupArchive.entries()].slice(0,50);
 for(const [groupId,items] of new Map(groupBatch.map(([id,item])=>[item.groupId,[]]))){
  const rows=groupBatch.filter(([,item])=>item.groupId===groupId);
  try{
   const envelopes=await Promise.all(rows.map(([,item])=>createAccountArchiveEnvelope(item.row.id,item.rawKey,groupId)));
   await persistGroupArchiveEnvelopes(groupId,envelopes);
   for(let i=0;i<rows.length;i++){const [id]=rows[i],e=envelopes[i];groupArchiveEnvelopes.set(id,{key_version:e.keyVersion,envelope:{version:1,keyVersion:e.keyVersion,iv:e.iv,ciphertext:e.ciphertext,sourceDeviceId:identity.deviceId,signature:e.signature}});pendingGroupArchive.delete(id);}
  }catch{}
 }
}
async function deriveDeviceTransferKey(privateKey,publicJwk,pairingId){
 const publicKey=await crypto.subtle.importKey("jwk",publicJwk,{name:"ECDH",namedCurve:"P-256"},false,[]);
 const bits=await crypto.subtle.deriveBits({name:"ECDH",public:publicKey},privateKey,256);
 const material=await crypto.subtle.importKey("raw",bits,"HKDF",false,["deriveKey"]);
 return crypto.subtle.deriveKey({name:"HKDF",hash:"SHA-256",salt:enc.encode(pairingId),info:enc.encode("ANITOPE MSN DEVICE TRANSFER V1")},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
async function createLocalDeviceIdentity(){
 const pair=await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},true,["deriveBits"]);
 const publicKey=await crypto.subtle.exportKey("jwk",pair.publicKey),privateJwk=await crypto.subtle.exportKey("jwk",pair.privateKey);
 const privateKey=await crypto.subtle.importKey("jwk",privateJwk,{name:"ECDH",namedCurve:"P-256"},false,["deriveBits"]);
 const signingPair=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},true,["sign","verify"]);
 const signingPublicKey=await crypto.subtle.exportKey("jwk",signingPair.publicKey),signingPrivateJwk=await crypto.subtle.exportKey("jwk",signingPair.privateKey);
 const signingPrivateKey=await crypto.subtle.importKey("jwk",signingPrivateJwk,{name:"ECDSA",namedCurve:"P-256"},false,["sign"]);
 return {publicKey,privateKey,signingPublicKey,signingPrivateKey,accountId:me.id};
}
async function finishDevicePairing(saved){
 const pairingId=saved.pendingPairingId;
 showNotice("Solicitação de pareamento criada. No navegador original, abra Dispositivos e aprove esta solicitação. O código expira em cinco minutos.");
 const started=Date.now();
 while(Date.now()-started<5*60_000){
  const data=await api("/api/chat/devices/pairings/"+encodeURIComponent(pairingId));
  const pairing=data.pairing;
  if(pairing.status==="approved"){
   if(!pairing.new_device_id||!pairing.encrypted_transfer)throw new Error("O servidor aprovou o dispositivo sem um pacote de confirmação válido.");
   const transfer=pairing.encrypted_transfer;
   const wrapKey=await deriveDeviceTransferKey(saved.privateKey,transfer.ephemeralPublicKey,pairingId);
   const clear=await crypto.subtle.decrypt({name:"AES-GCM",iv:b64u.decode(transfer.iv)},wrapKey,b64u.decode(transfer.ciphertext));
   const proof=JSON.parse(dec.decode(clear));
   if(proof.version!==1||proof.pairingId!==pairingId||proof.nonce!==pairing.nonce||proof.importHistory!==(pairing.import_history===true))throw new Error("A confirmação criptográfica do pareamento não corresponde a esta solicitação.");
   if(typeof proof.archiveKey!=="string"||!Number.isSafeInteger(proof.archiveKeyVersion)||proof.archiveKeyVersion<1||!Array.isArray(proof.archiveKeys))throw new Error("O dispositivo original não transferiu as chaves do Account Vault.");
   saved.archiveKeys=[];
   for(const item of proof.archiveKeys){
    if(!Number.isSafeInteger(item.version)||item.version<1||typeof item.key!=="string")throw new Error("Uma época transferida do Account Vault é inválida.");
    saved.archiveKeys.push({version:item.version,key:await crypto.subtle.importKey("raw",b64u.decode(item.key),{name:"AES-GCM"},true,["encrypt","decrypt"])});
   }
   saved.archiveKey=saved.archiveKeys.find(item=>item.version===proof.archiveKeyVersion)?.key;
   if(!saved.archiveKey)throw new Error("A época atual do Account Vault não foi transferida.");
   saved.archiveKeyVersion=proof.archiveKeyVersion;
   saved.importHistory=proof.importHistory===true;
   const expected=await fingerprint(saved.publicKey,saved.signingPublicKey);
   if(expected!==pairing.fingerprint)throw new Error("A identidade aprovada não corresponde às chaves locais deste navegador.");
   saved.deviceId=pairing.new_device_id;
   delete saved.pendingPairingId;
   const registry=await api("/api/chat/devices");deviceRegistry=registry.devices||[];
   await keyStore("readwrite",s=>s.put(saved,"identity"));
   for(const item of saved.archiveKeys)await saveVaultDeviceEnvelope(saved,item.version,await crypto.subtle.exportKey("raw",item.key));
   hideNotice();
   return saved;
  }
  if(pairing.status==="expired"||pairing.status==="rejected"){delete saved.pendingPairingId;await keyStore("readwrite",s=>s.put(saved,"identity"));throw new Error("A solicitação expirou ou foi recusada. Recarregue o ANITOPE MSN para gerar um novo pedido.");}
  await new Promise(resolve=>setTimeout(resolve,1800));
 }
 delete saved.pendingPairingId;await keyStore("readwrite",s=>s.put(saved,"identity"));throw new Error("O pareamento não foi aprovado em cinco minutos. Recarregue o ANITOPE MSN para gerar um novo pedido.");
}
function normalizePairingPublicJwk(value,label){
 if(!value||value.kty!=="EC"||value.crv!=="P-256"||typeof value.x!=="string"||typeof value.y!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(value.x)||!/^[A-Za-z0-9_-]{43}$/.test(value.y)||value.d!==undefined)throw new Error("A chave pública "+label+" deste navegador não está em um formato P-256 válido.");
 return {kty:"EC",crv:"P-256",x:value.x,y:value.y};
}
async function beginDevicePairing(saved){
 const choice=await msnDialog("Importar conversas da conta?",{description:"Ao escolher Sim, o dispositivo original preparará o histórico privado e dos grupos para este navegador. Ao escolher Não, o histórico anterior não será importado; novas mensagens continuarão disponíveis neste dispositivo.",confirmLabel:"Sim",cancelLabel:"Não"});
 saved.importHistory=!!choice;
 const publicKey=normalizePairingPublicJwk(saved.publicKey,"ECDH"),signingPublicKey=normalizePairingPublicJwk(saved.signingPublicKey,"ECDSA");
 const created=await api("/api/chat/devices/pairings",{method:"POST",body:JSON.stringify({publicKey,signingPublicKey,label:(navigator.userAgent||"Novo navegador").slice(0,70),importHistory:saved.importHistory})});
 saved.pendingPairingId=created.pairing.id;
 await keyStore("readwrite",s=>s.put(saved,"identity"));
 return finishDevicePairing(saved);
}
async function approvePendingDevice(pairing,deviceId){
 await ensureAccountVault(identity);
 const archiveKey=b64u.encode(await crypto.subtle.exportKey("raw",identity.archiveKey));
 const archiveKeyVersion=identity.archiveKeyVersion;
 const ephemeral=await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},true,["deriveBits"]);
 const ephemeralPublicKey=await crypto.subtle.exportKey("jwk",ephemeral.publicKey);
 const wrapKey=await deriveDeviceTransferKey(ephemeral.privateKey,pairing.public_jwk,pairing.id);
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const archiveKeys=[];
 const keyMap=new Map((identity.archiveKeys||[]).map(item=>[item.version,item.key]));
 keyMap.set(archiveKeyVersion,identity.archiveKey);
 for(const [version,key] of [...keyMap.entries()].sort((a,b)=>a[0]-b[0]))archiveKeys.push({version,key:b64u.encode(await crypto.subtle.exportKey("raw",key))});
 const proof={version:1,pairingId:pairing.id,nonce:pairing.nonce,importHistory:pairing.import_history===true,archiveKey,archiveKeyVersion,archiveKeys,approvedAt:new Date().toISOString()};
 const ciphertext=await crypto.subtle.encrypt({name:"AES-GCM",iv},wrapKey,enc.encode(JSON.stringify(proof)));
 const encryptedTransfer={version:1,ephemeralPublicKey,iv:b64u.encode(iv),ciphertext:b64u.encode(ciphertext)};
 const encryptedTransferHash=[...new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(stableJson(encryptedTransfer))))].map(v=>v.toString(16).padStart(2,"0")).join("");
 const document={action:"ANITOPE_MSN_DEVICE_PAIR_V1",userId:me.id,challengeId:pairing.id,nonce:pairing.nonce,publicKey:pairing.public_jwk,signingPublicKey:pairing.signing_jwk,fingerprint:pairing.fingerprint,label:pairing.label,expiresAt:new Date(pairing.expires_at).toISOString(),importHistory:pairing.import_history===true,encryptedTransferHash};
 const signature=b64u.encode(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},identity.signingPrivateKey,enc.encode(stableJson(document))));
 await api("/api/chat/devices/pairings/"+encodeURIComponent(pairing.id)+"/approve",{method:"POST",body:JSON.stringify({deviceId,signature,encryptedTransfer})});
}
function deviceBrowserName(userAgent){
 const ua=String(userAgent||"");
 if(/Edg\//i.test(ua))return "Microsoft Edge";
 if(/Firefox\//i.test(ua))return "Firefox";
 if(/OPR\//i.test(ua))return "Opera";
 if(/SamsungBrowser\//i.test(ua))return "Samsung Internet";
 if(/CriOS\//i.test(ua))return "Chrome (iOS)";
 if(/FxiOS\//i.test(ua))return "Firefox (iOS)";
 if(/Chrome\//i.test(ua))return "Google Chrome";
 if(/Safari\//i.test(ua))return "Safari";
 return ua.slice(0,70)||"Navegador desconhecido";
}
async function revokeAccountVaultDevice(){
 if(!identity?.deviceId){showNotice("Este navegador ainda não possui um dispositivo E2EE autorizado.",true);return;}
 try{
  const data=await api("/api/chat/devices?deviceId="+encodeURIComponent(identity.deviceId));
  const targets=(data.devices||[]).filter(item=>item.status==="active"&&item.device_id!==identity.deviceId);
  if(!targets.length){showNotice("Não há outros dispositivos ativos para revogar.");return;}
  const listing=targets.map(item=>{
   const browser=deviceBrowserName(item.label);
   const ip=item.last_ip||"Não registrado";
   const date=new Date(item.last_seen_at||item.created_at).toLocaleString();
   return browser+"\nIP: "+ip+"\nData: "+date;
  }).join("\n\n");
  const confirmed=await msnDialog("Revogar dispositivos",{
   description:listing+"\n\nTem certeza?",
   confirmLabel:"Sim",cancelLabel:"Não",danger:true
  });
  if(!confirmed)return;
  await ensureAccountVault(identity);
  const current=await api("/api/chat/account-vault?deviceId="+encodeURIComponent(identity.deviceId));
  const currentEpoch=(current.keyVersions||[]).find(item=>item.keyVersion===current.keyVersion);
  if(!currentEpoch)throw new Error("A versão atual do Vault não foi encontrada.");
  const legacy=currentEpoch.recoveryWrap?.kdf==="PBKDF2-SHA256";
  const password=await msnDialog("Confirmar senha da conta",{
   description:"Para concluir a revogação, confirme a senha que protege a chave EDWARD."+(legacy?"\nEste Vault antigo também exige o código EDWARD legado.":""),
   fields:[
    {name:"accountPassword",label:"Senha atual da conta",type:"password",required:true,maxLength:200},
    ...(legacy?[{name:"legacyCode",label:"Código EDWARD antigo",type:"password",required:true,maxLength:100}]:[])
   ],
   confirmLabel:"Continuar",cancelLabel:"Cancelar"
  });
  if(!password?.accountPassword)return;
  await verifyAccountPassword(password.accountPassword);
  const recoverySecret=legacy?password.legacyCode.trim():password.accountPassword;
  let recovered;
  try{recovered=await openVaultRecoveryWrap(currentEpoch.recoveryWrap,recoverySecret);}
  catch{throw new Error(legacy?"O código EDWARD antigo está incorreto.":"A senha da conta está incorreta.");}
  const localRaw=await crypto.subtle.exportKey("raw",identity.archiveKey);
  if(b64u.encode(recovered)!==b64u.encode(localRaw))throw new Error("A proteção de recuperação não corresponde à chave de arquivo deste dispositivo.");
  const revokedDeviceIds=targets.map(item=>item.device_id).sort();
  const nextVersion=current.keyVersion+1,rawKey=crypto.getRandomValues(new Uint8Array(32));
  const recoveryWrap=await createVaultRecoveryWrap(rawKey,password.accountPassword);
  const recoveryProof=await accountVaultRecoveryProof(rawKey),previousRecoveryProof=await accountVaultRecoveryProof(localRaw);
  const deviceEnvelopes=[{deviceId:identity.deviceId,envelope:await createVaultDeviceEnvelope(rawKey,identity.publicKey,me.id,nextVersion)}];
  const document={action:"ANITOPE_ACCOUNT_VAULT_ROTATE_V1",userId:me.id,deviceId:identity.deviceId,keyVersion:nextVersion,recoveryWrap,deviceEnvelopes,revokedDeviceIds,recoveryProof,previousRecoveryProof};
  const signature=b64u.encode(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},identity.signingPrivateKey,enc.encode(stableJson(document))));
  await api("/api/chat/account-vault/rotate",{method:"POST",body:JSON.stringify({deviceId:identity.deviceId,expectedKeyVersion:current.keyVersion,keyVersion:nextVersion,recoveryWrap,deviceEnvelopes,revokedDeviceIds,recoveryProof,previousRecoveryProof,signature})});
  const newKey=await crypto.subtle.importKey("raw",rawKey,{name:"AES-GCM"},true,["encrypt","decrypt"]);
  const archiveKeys=new Map((identity.archiveKeys||[]).map(item=>[item.version,item.key]));
  archiveKeys.set(identity.archiveKeyVersion,identity.archiveKey);archiveKeys.set(nextVersion,newKey);
  identity.archiveKeys=[...archiveKeys.entries()].sort((a,b)=>a[0]-b[0]).map(([version,key])=>({version,key}));
  identity.archiveKey=newKey;identity.archiveKeyVersion=nextVersion;
  await keyStore("readwrite",store=>store.put(identity,"identity"));
  const refreshed=await api("/api/chat/devices?deviceId="+encodeURIComponent(identity.deviceId));deviceRegistry=refreshed.devices||[];
  showNotice("Os outros dispositivos foram revogados. A chave de arquivo foi rotacionada para a época "+nextVersion+".");
 }catch(error){showNotice(error.message,true);}
}
async function fetchAccountArchivePages(path){
 const envelopes=new Map();let cursor=null,hasMore=true;
 while(hasMore){
  const query=new URLSearchParams({limit:"200"});
  if(cursor){query.set("beforeAt",cursor.beforeAt);query.set("beforeId",cursor.beforeId);query.set("beforeVersion",String(cursor.beforeVersion));}
  const data=await api(path+"&"+query.toString());
  for(const item of data.envelopes||[])envelopes.set(item.message_id,item);
  hasMore=data.hasMore===true;cursor=data.nextCursor||null;
  if(hasMore&&!cursor)throw new Error("O servidor retornou um cursor incompleto para o arquivo EDWARD.");
 }
 return envelopes;
}
async function fetchPrivateArchiveMap(contact){
 const document={action:"ANITOPE_ACCOUNT_VAULT_ARCHIVE_READ_PRIVATE_V1",userId:me.id,deviceId:identity.deviceId,conversationUserId:contact.id};
 const signature=b64u.encode(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},identity.signingPrivateKey,enc.encode(stableJson(document))));
 return fetchAccountArchivePages("/api/chat/account-vault/archive/private/"+encodeURIComponent(contact.username)+"/"+encodeURIComponent(identity.deviceId)+"?signature="+encodeURIComponent(signature));
}
async function fetchGroupArchiveMap(groupId){
 const document={action:"ANITOPE_ACCOUNT_VAULT_ARCHIVE_READ_GROUP_V1",userId:me.id,deviceId:identity.deviceId,groupId};
 const signature=b64u.encode(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},identity.signingPrivateKey,enc.encode(stableJson(document))));
 return fetchAccountArchivePages("/api/chat/account-vault/archive/groups/"+encodeURIComponent(groupId)+"/"+encodeURIComponent(identity.deviceId)+"?signature="+encodeURIComponent(signature));
}
async function archiveAllAccountHistory(){
 if(!identity?.archiveKey)return;
 let archived=0,skipped=0;
 for(const contact of contacts){
  if(!contact.publicKey||!contact.signingPublicKey)continue;
  try{privateArchiveEnvelopes=await fetchPrivateArchiveMap(contact);}catch{skipped++;continue;}
  let cursor=null,hasMore=true;
  while(hasMore){
   const query=new URLSearchParams({limit:"200"});
   if(cursor){query.set("beforeAt",cursor.beforeAt);query.set("beforeId",cursor.beforeId);}
   let data;
   try{data=await api("/api/chat/messages/"+encodeURIComponent(contact.username)+"?"+query.toString());}
   catch{skipped++;break;}
   const batch=[];
   for(const row of data.messages||[]){
    if(privateArchiveEnvelopes.get(row.id)?.key_version===identity.archiveKeyVersion)continue;
    try{const raw=await extractPrivateContentKey(row,contact);batch.push(await createAccountArchiveEnvelope(row.id,raw));}
    catch{skipped++;}
   }
   for(let offset=0;offset<batch.length;offset+=50){
    const chunk=batch.slice(offset,offset+50);
    try{
     await persistPrivateArchiveEnvelopes(chunk);
     for(const item of chunk)privateArchiveEnvelopes.set(item.messageId,{key_version:item.keyVersion,envelope:{version:1,keyVersion:item.keyVersion,iv:item.iv,ciphertext:item.ciphertext,sourceDeviceId:identity.deviceId,signature:item.signature}});
     archived+=chunk.length;
    }catch{skipped+=chunk.length;}
   }
   hasMore=data.hasMore===true;cursor=data.nextCursor||null;
   if(hasMore&&!cursor){skipped++;break;}
   if(hasMore)await new Promise(resolve=>setTimeout(resolve,180));
  }
 }
 for(const group of groups){
  try{groupArchiveEnvelopes=await fetchGroupArchiveMap(group.id);}catch{skipped++;continue;}
  let cursor=null,hasMore=true;
  while(hasMore){
   const query=new URLSearchParams({limit:"200"});
   if(cursor){query.set("beforeAt",cursor.beforeAt);query.set("beforeId",cursor.beforeId);}
   let data,details;
   try{
    details=await api("/api/chat/groups/"+encodeURIComponent(group.id));
    data=await api("/api/chat/groups/"+encodeURIComponent(group.id)+"/messages?"+query.toString());
   }catch{skipped++;break;}
   const batch=[];
   for(const row of data.messages||[]){
    if(groupArchiveEnvelopes.get(row.id)?.key_version===identity.archiveKeyVersion)continue;
    try{const raw=await extractGroupContentKey(row,group.id,details.members||[]);batch.push(await createAccountArchiveEnvelope(row.id,raw,group.id));}
    catch{skipped++;}
   }
   for(let offset=0;offset<batch.length;offset+=50){
    const chunk=batch.slice(offset,offset+50);
    try{
     await persistGroupArchiveEnvelopes(group.id,chunk);
     for(const item of chunk)groupArchiveEnvelopes.set(item.messageId,{key_version:item.keyVersion,envelope:{version:1,keyVersion:item.keyVersion,iv:item.iv,ciphertext:item.ciphertext,sourceDeviceId:identity.deviceId,signature:item.signature}});
     archived+=chunk.length;
    }catch{skipped+=chunk.length;}
   }
   hasMore=data.hasMore===true;cursor=data.nextCursor||null;
   if(hasMore&&!cursor){skipped++;break;}
   if(hasMore)await new Promise(resolve=>setTimeout(resolve,180));
  }
 }
 if(archived)showNotice("Arquivo EDWARD atualizado: "+archived+" chaves de mensagens protegidas. "+skipped+" itens aguardam sincronização.");
}
async function manageChatDevices(){
 if(!identity?.deviceId){showNotice("Este navegador ainda não possui um dispositivo E2EE autorizado.",true);return;}
 try{
  await ensureAccountVault(identity);
  const data=await api("/api/chat/devices"),devices=data.devices||[],pending=data.pendingPairings||[];
  const activeDevices=devices.filter(d=>d.status==="active");
  if(!pending.length){
   const targets=activeDevices.filter(d=>d.device_id!==identity.deviceId);
   if(!targets.length){showNotice("Este é o único dispositivo autorizado.");return;}
   for(const target of targets){
    const answer=await msnDialog("Re-sincronizar histórico?",{description:"Dispositivo: "+target.label+"\nFingerprint: "+target.fingerprint+"\n\nIsso reenvia envelopes criptografados para as mensagens recentes.",confirmLabel:"Sincronizar"});
    if(answer)await syncAllHistoryToDevice(target,target.device_id);
   }
   return;
  }
  const historyTargets=[];let declinedHistoryImport=false;
  for(const pairing of pending){
   const answer=await msnDialog("Autorizar novo dispositivo?",{description:"Dispositivo: "+pairing.label+"\nFingerprint: "+pairing.fingerprint+"\nImportar histórico: "+(pairing.import_history?"Sim":"Não")+"\n\nA solicitação expira em cinco minutos. Só aprove se você iniciou o pareamento no outro navegador.",confirmLabel:"Aprovar"});
   if(!answer)continue;
   await approvePendingDevice(pairing,identity.deviceId);
   const status=await api("/api/chat/devices/pairings/"+encodeURIComponent(pairing.id));
   showNotice("Dispositivo "+pairing.label+" autorizado. Iniciando a preparação do histórico privado...");
   if(pairing.import_history===true)historyTargets.push({pairing,deviceId:status.pairing.new_device_id});
   else declinedHistoryImport=true;
  }
  const refreshed=await api("/api/chat/devices");
  if(historyTargets.length){
   void (async()=>{for(const target of historyTargets)await syncAllHistoryToDevice(target.pairing,target.deviceId);})().catch(error=>showNotice("O pareamento foi concluído, mas a sincronização do histórico falhou: "+error.message,true));
  }else if(declinedHistoryImport)showNotice("Dispositivo autorizado. O histórico anterior não será importado, conforme a escolha feita no novo navegador.");
  else if(!(refreshed.pendingPairings||[]).length)showNotice("Pareamentos pendentes concluídos.");
 }catch(error){showNotice(error.message,true);}
}
function setupDeviceControls(){
 const toolbar=document.querySelector("#anitopeChatWindow .toolbar");
 if(!toolbar||$("chatDevicesButton"))return;
 const button=document.createElement("a");button.href="#";button.id="chatDevicesButton";button.textContent="Dispositivos";button.addEventListener("click",event=>{event.preventDefault();manageChatDevices();});toolbar.append(button);
 const revoke=document.createElement("a");revoke.href="#";revoke.id="chatVaultRevokeButton";revoke.textContent="Revogar dispositivo";revoke.addEventListener("click",event=>{event.preventDefault();revokeAccountVaultDevice();});toolbar.append(revoke);
}
async function recoverAccountVaultDevice(saved){
 const vault=await api("/api/chat/account-vault/recovery");
 if(!vault.exists||!Array.isArray(vault.keyVersions)||!vault.keyVersions.length)throw new Error("Esta conta ainda não possui um Account Vault recuperável.");
 const hasLegacy=vault.keyVersions.some(item=>item.recoveryWrap?.kdf==="PBKDF2-SHA256");
 const answer=await msnDialog("Recuperar conta EDWARD",{
  description:"Informe a senha atual da conta. Se o arquivo possuir épocas do formato antigo, informe também o código EDWARD anterior para preservar o histórico legado.",
  fields:[{name:"accountPassword",label:"Senha atual da conta",type:"password",required:true,maxLength:200},
   ...(hasLegacy?[{name:"legacyCode",label:"Código EDWARD antigo",type:"password",required:true,maxLength:100}]:[])],
  confirmLabel:"Recuperar e substituir dispositivos"
 });
 if(!answer?.accountPassword)throw new Error("A recuperação da conta foi cancelada.");
 const accountPassword=answer.accountPassword,legacyCode=answer.legacyCode?.trim(),archiveKeys=[];
 await verifyAccountPassword(accountPassword);
 for(const item of vault.keyVersions){
  const secret=item.recoveryWrap?.kdf==="PBKDF2-SHA256"?legacyCode:accountPassword;
  if(!secret)throw new Error("O código EDWARD antigo é necessário para abrir o histórico legado.");
  const raw=await openVaultRecoveryWrap(item.recoveryWrap,secret);
  archiveKeys.push({version:item.keyVersion,raw});
 }
 const current=archiveKeys.find(item=>item.version===vault.keyVersion);
 if(!current)throw new Error("A chave atual do arquivo não foi encontrada.");
 const nextVersion=vault.keyVersion+1,nextRaw=crypto.getRandomValues(new Uint8Array(32));
 const recoveryWrap=await createVaultRecoveryWrap(nextRaw,accountPassword);
 const deviceId=crypto.randomUUID(),label=(navigator.userAgent||"Dispositivo recuperado").replace(/[\x00-\x1f\x7f]/g," ").slice(0,80)||"Dispositivo recuperado";
 const allKeys=[...archiveKeys,{version:nextVersion,raw:nextRaw}],deviceEnvelopes=[];
 for(const item of allKeys)deviceEnvelopes.push({keyVersion:item.version,envelope:await createVaultDeviceEnvelope(item.raw,saved.publicKey,me.id,item.version)});
 const fingerprintValue=await fingerprint(saved.publicKey,saved.signingPublicKey);
 const recoveryProof=await accountVaultRecoveryProof(current.raw),nextRecoveryProof=await accountVaultRecoveryProof(nextRaw);
 const document={action:"ANITOPE_ACCOUNT_VAULT_RECOVER_DEVICE_V1",userId:me.id,deviceId,publicKey:saved.publicKey,signingPublicKey:saved.signingPublicKey,label,fingerprint:fingerprintValue,expectedKeyVersion:vault.keyVersion,keyVersion:nextVersion,recoveryProof,nextRecoveryProof,recoveryWrap,deviceEnvelopes};
 const signature=b64u.encode(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},saved.signingPrivateKey,enc.encode(stableJson(document))));
 await api("/api/chat/account-vault/recover-device",{method:"POST",body:JSON.stringify({deviceId,publicKey:saved.publicKey,signingPublicKey:saved.signingPublicKey,label,fingerprint:fingerprintValue,expectedKeyVersion:vault.keyVersion,keyVersion:nextVersion,recoveryProof,nextRecoveryProof,recoveryWrap,deviceEnvelopes,signature})});
 saved.deviceId=deviceId;saved.accountId=me.id;saved.archiveKeys=[];
 for(const item of allKeys)saved.archiveKeys.push({version:item.version,key:await crypto.subtle.importKey("raw",item.raw,{name:"AES-GCM"},true,["encrypt","decrypt"])});
 saved.archiveKey=saved.archiveKeys.find(item=>item.version===nextVersion).key;saved.archiveKeyVersion=nextVersion;
 await keyStore("readwrite",store=>store.put(saved,"identity"));
 const registry=await api("/api/chat/devices");deviceRegistry=registry.devices||[];
 showNotice("Conta EDWARD recuperada. Os dispositivos anteriores foram revogados e o arquivo foi preservado.");
 return saved;
}
async function getIdentity(serverKey){
 let saved=await keyStore("readonly",s=>s.get("identity"));
 if(saved){
  if(!saved.signingPrivateKey){
   const signingPair=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},true,["sign","verify"]);
   const signingPublicKey=await crypto.subtle.exportKey("jwk",signingPair.publicKey),signingPrivateJwk=await crypto.subtle.exportKey("jwk",signingPair.privateKey);
   saved.signingPrivateKey=await crypto.subtle.importKey("jwk",signingPrivateJwk,{name:"ECDSA",namedCurve:"P-256"},false,["sign"]);
   saved.signingPublicKey=signingPublicKey;
   await keyStore("readwrite",s=>s.put(saved,"identity"));
  }
  if(saved.accountId&&saved.accountId!==me.id)throw new Error("A identidade E2EE local pertence a outra conta. Ela foi preservada e não será reutilizada.");
  if(saved.deviceId==="legacy-primary"){
   const registry=await api("/api/chat/devices");deviceRegistry=registry.devices||[];
   const legacy=deviceRegistry.find(item=>item.device_id==="legacy-primary"&&item.status==="active");
   if(!legacy){
    const recovery=await api("/api/chat/account-vault/recovery").catch(()=>null);
    if(recovery?.exists){
     const choice=await msnDialog("Dispositivo original revogado",{
      description:"O dispositivo original não está mais autorizado. Você pode recuperar a conta com a senha da conta; isso revogará os dispositivos restantes e cadastrará este navegador novamente.",
      confirmLabel:"Recuperar conta",cancelLabel:"Cancelar"
     });
     if(choice)return recoverAccountVaultDevice(await createLocalDeviceIdentity());
    }
    throw new Error("O dispositivo original foi revogado e não há uma recuperação EDWARD disponível.");
   }
  }
  if(saved.pendingPairingId)return finishDevicePairing(saved);
  if(saved.deviceId&&saved.deviceId!=="legacy-primary"){
   const registry=await api("/api/chat/devices");deviceRegistry=registry.devices||[];
   const device=deviceRegistry.find(d=>d.device_id===saved.deviceId&&d.status==="active");
   if(!device||device.fingerprint!==await fingerprint(saved.publicKey,saved.signingPublicKey)){
    const recovery=await api("/api/chat/account-vault/recovery").catch(()=>null);
    if(recovery?.exists){
     const choice=await msnDialog("Dispositivo não autorizado",{
      description:"Este dispositivo não está mais autorizado. Você pode recuperar a conta com a senha da conta; isso revogará todos os dispositivos restantes e cadastrará este navegador novamente.",
      confirmLabel:"Recuperar conta",cancelLabel:"Cancelar"
     });
     if(choice)return recoverAccountVaultDevice(await createLocalDeviceIdentity());
    }
    throw new Error("Este dispositivo não está mais autorizado. A identidade local foi preservada.");
   }
   return saved;
  }
  if(serverKey){
   const legacyFp=await fingerprintLegacy(saved.publicKey);
   const fullFp=await fingerprint(saved.publicKey,saved.signingPublicKey);
   if(legacyFp===serverKey.fingerprint||fullFp===serverKey.fingerprint){
    saved.deviceId="legacy-primary";saved.accountId=me.id;
    if(!serverKey.signingPublicKey)await api("/api/chat/keys",{method:"PUT",body:JSON.stringify({publicKey:saved.publicKey,signingPublicKey:saved.signingPublicKey})});
    await keyStore("readwrite",s=>s.put(saved,"identity"));
    return saved;
   }
   const registry=await api("/api/chat/devices");deviceRegistry=registry.devices||[];
   const device=deviceRegistry.find(d=>d.status==="active"&&d.fingerprint===fullFp);
   if(device){saved.deviceId=device.device_id;saved.accountId=me.id;await keyStore("readwrite",s=>s.put(saved,"identity"));return saved;}
   if(saved.accountId===me.id||saved.accountId==null)return beginDevicePairing(saved);
   throw new Error("As chaves locais não correspondem a um dispositivo autorizado desta conta. Não substituí nenhuma chave.");
  }
  if(!serverKey){
   if(saved.accountId!==me.id)throw new Error("Não foi possível confirmar a conta desta identidade local. Nenhuma chave foi alterada.");
   saved.deviceId=saved.deviceId||"legacy-primary";
   await api("/api/chat/keys",{method:"PUT",body:JSON.stringify({publicKey:saved.publicKey,signingPublicKey:saved.signingPublicKey})});
   await keyStore("readwrite",s=>s.put(saved,"identity"));
   return saved;
  }
  if(saved.deviceId)return saved;
 }
 const fresh=await createLocalDeviceIdentity();
 if(serverKey){
  let recovery=null;
  try{recovery=await api("/api/chat/account-vault/recovery");}
  catch(error){
   if(!String(error.message||"").includes("não foi inicializado"))throw error;
  }
  if(recovery?.exists){
   const registry=await api("/api/chat/devices");
   const activeDevices=(registry.devices||[]).filter(item=>item.status==="active");
   if(!activeDevices.length)return recoverAccountVaultDevice(fresh);
   const choice=await msnDialog("Recuperar ou parear dispositivo?",{
    description:"Você pode parear com um dispositivo ativo ou recuperar a conta usando o código EDWARD. A recuperação revogará todos os dispositivos cadastrados. Escolha Recuperar somente se não tiver acesso confiável a nenhum deles.",
    confirmLabel:"Recuperar conta",cancelLabel:"Parear"
   });
   if(choice)return recoverAccountVaultDevice(fresh);
  }
  return beginDevicePairing(fresh);
 }
 try{
  const recovery=await api("/api/chat/account-vault/recovery");
  if(recovery.exists)return recoverAccountVaultDevice(fresh);
 }catch{}
 fresh.deviceId="legacy-primary";
 await keyStore("readwrite",s=>s.put(fresh,"identity"));
 await api("/api/chat/keys",{method:"PUT",body:JSON.stringify({publicKey:fresh.publicKey,signingPublicKey:fresh.signingPublicKey})});
 return fresh;
}
async function deriveWrapKey(privateKey,publicJwk,conversationId){
 const publicKey=await crypto.subtle.importKey("jwk",publicJwk,{name:"ECDH",namedCurve:"P-256"},false,[]);
 const bits=await crypto.subtle.deriveBits({name:"ECDH",public:publicKey},privateKey,256);
 const material=await crypto.subtle.importKey("raw",bits,"HKDF",false,["deriveKey"]);
 return crypto.subtle.deriveKey({name:"HKDF",hash:"SHA-256",salt:enc.encode(conversationId),info:enc.encode("ANITOPE MSN E2EE v1")},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
function pairContext(a,b){return [a.toLowerCase(),b.toLowerCase()].sort().join(":");}
function signedPayload(p,senderId,recipientId){return JSON.stringify({senderId,recipientId,version:p.version,ephemeralPublicKey:{kty:p.ephemeralPublicKey.kty,crv:p.ephemeralPublicKey.crv,x:p.ephemeralPublicKey.x,y:p.ephemeralPublicKey.y},iv:p.iv,ciphertext:p.ciphertext,senderWrapIv:p.senderWrapIv,senderWrappedKey:p.senderWrappedKey,recipientWrapIv:p.recipientWrapIv,recipientWrappedKey:p.recipientWrappedKey});}
async function encryptMessage(text,contact){
 const registry=await api("/api/chat/keys/devices/"+encodeURIComponent(contact.username));
 const devices=[...(registry.senderDevices||[]),...(registry.recipientDevices||[])];
 if(!devices.some(device=>device.user_id===me.id&&device.device_id===identity.deviceId))throw new Error("Este dispositivo não está ativo no registro EDWARD.");
 if(devices.length<2||devices.length>16)throw new Error("A conversa precisa ter entre dois e dezesseis dispositivos E2EE ativos.");
 const contentKey=await crypto.subtle.generateKey({name:"AES-GCM",length:256},true,["encrypt","decrypt"]);
 const rawKey=await crypto.subtle.exportKey("raw",contentKey),iv=crypto.getRandomValues(new Uint8Array(12));
 const ciphertext=await crypto.subtle.encrypt({name:"AES-GCM",iv},contentKey,enc.encode(text));
 const ephemeral=await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},true,["deriveBits"]);
 const ephemeralPublicKey=await crypto.subtle.exportKey("jwk",ephemeral.publicKey);
 const context=pairContext(me.username,contact.username),recipients=[];
 for(const device of devices){
  const wrapKey=await deriveDeviceMessageWrapKey(ephemeral.privateKey,device.public_jwk,context,device.user_id,device.device_id);
  const wrapIv=crypto.getRandomValues(new Uint8Array(12));
  const wrappedKey=await crypto.subtle.encrypt({name:"AES-GCM",iv:wrapIv},wrapKey,rawKey);
  recipients.push({userId:device.user_id,deviceId:device.device_id,wrapIv:b64u.encode(wrapIv),wrappedKey:b64u.encode(wrappedKey)});
 }
 recipients.sort((a,b)=>((a.userId+"|"+a.deviceId)<(b.userId+"|"+b.deviceId)?-1:(a.userId+"|"+a.deviceId)>(b.userId+"|"+b.deviceId)?1:0));
 const payload={version:3,senderDeviceId:identity.deviceId,ephemeralPublicKey,iv:b64u.encode(iv),ciphertext:b64u.encode(ciphertext),recipients};
 payload.senderSignature=b64u.encode(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},identity.signingPrivateKey,enc.encode(deviceSignedPayload(payload,me.id,contact.id))));
 return payload;
}
async function decryptMessage(row,contact=active){
 const raw=await extractPrivateContentKey(row,contact);
 await archivePrivateContentKey(row,raw);
 const contentKey=await crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["decrypt"]);
 const clear=await crypto.subtle.decrypt({name:"AES-GCM",iv:b64u.decode(row.payload.iv)},contentKey,b64u.decode(row.payload.ciphertext));
 return dec.decode(clear);
}

async function encryptGroupMessage(text){
 if(!activeGroup||!identity)throw new Error("Abra um grupo válido.");
 const registry=await api("/api/chat/groups/"+encodeURIComponent(activeGroup.id)+"/devices"),devices=registry.devices||[];
 if(!devices.some(device=>device.user_id===me.id&&device.device_id===identity.deviceId))throw new Error("Este dispositivo não está autorizado neste grupo.");
 if(devices.length<2||devices.length>400)throw new Error("O grupo precisa ter entre dois e quatrocentos dispositivos E2EE ativos.");
 const contentKey=await crypto.subtle.generateKey({name:"AES-GCM",length:256},true,["encrypt","decrypt"]);
 const rawKey=await crypto.subtle.exportKey("raw",contentKey),iv=crypto.getRandomValues(new Uint8Array(12));
 const style=getGroupMessageStyle(),messageEnvelope=JSON.stringify({anitopeMessage:1,text,style});
 const ciphertext=await crypto.subtle.encrypt({name:"AES-GCM",iv},contentKey,enc.encode(messageEnvelope));
 const ephemeral=await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},true,["deriveBits"]);
 const ephemeralPublicKey=await crypto.subtle.exportKey("jwk",ephemeral.publicKey),recipients=[];
 for(const device of devices){
  const wrapKey=await deriveDeviceMessageWrapKey(ephemeral.privateKey,device.public_jwk,activeGroup.id,device.user_id,device.device_id);
  const wrapIv=crypto.getRandomValues(new Uint8Array(12));
  const wrappedKey=await crypto.subtle.encrypt({name:"AES-GCM",iv:wrapIv},wrapKey,rawKey);
  recipients.push({userId:device.user_id,deviceId:device.device_id,wrapIv:b64u.encode(wrapIv),wrappedKey:b64u.encode(wrappedKey)});
 }
 recipients.sort((a,b)=>((a.userId+"|"+a.deviceId)<(b.userId+"|"+b.deviceId)?-1:(a.userId+"|"+a.deviceId)>(b.userId+"|"+b.deviceId)?1:0));
 const payload={version:3,groupId:activeGroup.id,senderDeviceId:identity.deviceId,ephemeralPublicKey,iv:b64u.encode(iv),ciphertext:b64u.encode(ciphertext),recipients};
 payload.senderSignature=b64u.encode(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},identity.signingPrivateKey,enc.encode(groupDeviceSignedPayload(payload,me.id))));
 return payload;
}
async function decryptGroupMessage(row,groupId=activeGroup?.id,members=activeGroupMembers){
 const raw=await extractGroupContentKey(row,groupId,members);
 await archiveGroupContentKey(row,groupId,raw);
 const contentKey=await crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["decrypt"]);
 const clear=await crypto.subtle.decrypt({name:"AES-GCM",iv:b64u.decode(row.payload.iv)},contentKey,b64u.decode(row.payload.ciphertext));
 return dec.decode(clear);
}

function readStyledGroupMessage(clearText){try{const value=JSON.parse(clearText);if(value&&value.anitopeMessage===1&&typeof value.text==="string")return {text:value.text,style:value.style||{}};}catch{}return {text:String(clearText||""),style:{}};}
function groupSignedPayload(p,senderId){return JSON.stringify({senderId,version:p.version,groupId:p.groupId,ephemeralPublicKey:{kty:p.ephemeralPublicKey.kty,crv:p.ephemeralPublicKey.crv,x:p.ephemeralPublicKey.x,y:p.ephemeralPublicKey.y},iv:p.iv,ciphertext:p.ciphertext,recipients:p.recipients.slice().sort((a,b)=>a.userId.localeCompare(b.userId)).map(r=>({userId:r.userId,wrapIv:r.wrapIv,wrappedKey:r.wrappedKey}))});}

async function deriveGroupWrapKey(privateKey,publicJwk,groupId){const publicKey=await crypto.subtle.importKey("jwk",publicJwk,{name:"ECDH",namedCurve:"P-256"},false,[]);const bits=await crypto.subtle.deriveBits({name:"ECDH",public:publicKey},privateKey,256);const material=await crypto.subtle.importKey("raw",bits,"HKDF",false,["deriveKey"]);return crypto.subtle.deriveKey({name:"HKDF",hash:"SHA-256",salt:enc.encode(groupId),info:enc.encode("ANITOPE MSN GROUP E2EE v1")},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);}

function avatar(url){return url||"/img/as.png";}

function favoriteKey(){return "anitope-msn-favorites:"+String(me?.username||"guest").toLowerCase();}

function getFavorites(){try{return JSON.parse(localStorage.getItem(favoriteKey())||"[]").filter(x=>typeof x==="string");}catch{return [];}}

function saveFavorites(ids){try{localStorage.setItem(favoriteKey(),JSON.stringify([...new Set(ids)]));}catch{}}

function setMobileChatView(view){const shell=$("anitopeChatWindow"),layout=shell?.querySelector(".chat-shell");if(!layout)return;const conversation=view==="conversation";layout.classList.toggle("mobile-list-view",!conversation);layout.classList.toggle("mobile-conversation-view",conversation);}

function contactButton(c){const button=document.createElement("button");button.type="button";button.className="contact"+(active?.id===c.id?" active":"");button.draggable=true;button.dataset.username=c.username;button.addEventListener("dragstart",event=>{event.dataTransfer.setData("text/plain",c.username);event.dataTransfer.effectAllowed="copy";});const presence=c.presence||c.chat_status||"available";const offline=!c.online||presence==="busy"||presence==="invisible";const state=offline?"offline":presence;const avatarWrap=document.createElement("span");avatarWrap.className="contact-avatar-wrap";avatarWrap.dataset.presence=state;const img=document.createElement("img");img.className="avatar presence-avatar";img.src=avatar(c.profile_photo_url);img.alt="";const avatarDot=document.createElement("i");avatarDot.className="presence-indicator";avatarWrap.append(img,avatarDot);const info=document.createElement("span");info.className="contact-info";const name=document.createElement("span");name.className="contact-name";name.textContent=c.display_name||"Usuário";info.append(name);button.append(avatarWrap,info);button.addEventListener("click",()=>openConversation(c));return button;}

function renderContacts(){const host=$("contactList"),favoritesHost=$("chatFavorites"),query=$("contactSearch").value.trim().toLocaleLowerCase("pt-BR"),favorites=getFavorites();host.replaceChildren();favoritesHost.replaceChildren();const shown=contacts.filter(c=>(c.display_name+" "+c.username).toLocaleLowerCase("pt-BR").includes(query));const favoriteContacts=contacts.filter(c=>favorites.includes(c.username));$("chatContactCount").textContent="("+contacts.length+")";$("chatFavoriteCount").textContent="("+favoriteContacts.length+")";if(!shown.length){const e=document.createElement("p");e.className="msn-empty";e.textContent=query?"Nenhum contato encontrado.":"Você ainda não tem contatos. Adicione um amigo para começar.";host.append(e);}else shown.forEach(c=>host.append(contactButton(c)));if(!favoriteContacts.length){const e=document.createElement("p");e.className="msn-empty";e.textContent="Arraste aqui seus contatos favoritos, ou adicione-os da sua lista de contatos.";favoritesHost.append(e);}else favoriteContacts.forEach(c=>favoritesHost.append(contactButton(c)));}

function renderGroups(){
 const host=$("chatGroupList");if(!host)return;host.replaceChildren();
 $("chatGroupCount").textContent="("+(groups.length+1)+")";
 if(!groups.length){const empty=document.createElement("p");empty.className="msn-empty";empty.textContent="Você ainda não criou grupos.";host.append(empty);return;}
 groups.forEach(group=>{const button=document.createElement("button");button.type="button";button.className="msn-global-room msn-group-button"+(activeGroup?.id===group.id?" active":"");button.innerHTML='<img class="msn-group-icon" src="/img/as.png" alt=""><span><strong></strong><small></small></span>';button.querySelector("strong").textContent=group.name;button.querySelector("small").textContent=group.member_count+" participantes";button.addEventListener("click",()=>openGroup(group));host.append(button);});
}

async function refreshGroups(){try{const data=await api("/api/chat/groups");groups=data.groups||[];renderGroups();}catch(error){showNotice(error.message,true);}}

function openGroupMemberPicker(){
 if(!activeGroup||activeGroup.owner_id!==me.id)return;
 ensureMsnDialogStyles();
 const overlay=document.createElement("div");overlay.className="msn-dialog-overlay";
 const dialog=document.createElement("section");dialog.className="msn-dialog";dialog.setAttribute("role","dialog");dialog.setAttribute("aria-modal","true");dialog.setAttribute("aria-label","Adicionar participantes");
 const bar=document.createElement("div");bar.className="msn-dialog-titlebar";const heading=document.createElement("span");heading.textContent="Adicionar participantes";
 const close=document.createElement("button");close.type="button";close.className="msn-dialog-close";close.textContent="×";bar.append(heading,close);
 const body=document.createElement("div");body.className="msn-dialog-content";
 const hint=document.createElement("p");hint.className="msn-dialog-description";hint.textContent="Arraste seus contatos para a lista ou clique para selecionar.";
 const drop=document.createElement("div");drop.className="msn-dialog-dropzone";const selectedHost=document.createElement("div");selectedHost.className="msn-dialog-selected";const empty=document.createElement("p");empty.className="msn-dialog-drop-hint";empty.textContent="Nenhum participante selecionado.";drop.append(selectedHost,empty);
 const picker=document.createElement("div");picker.className="msn-dialog-contact-list";
 const actions=document.createElement("div");actions.className="msn-dialog-actions";const cancel=document.createElement("button");cancel.type="button";cancel.textContent="Cancelar";const done=document.createElement("button");done.type="button";done.className="msn-dialog-primary";done.textContent="Pronto";actions.append(cancel,done);
 body.append(hint,drop,picker,actions);dialog.append(bar,body);overlay.append(dialog);document.body.append(overlay);
 const existing=new Set(activeGroupMembers.map(m=>m.username.toLowerCase()));const chosen=new Map();
 const draw=()=>{selectedHost.replaceChildren();empty.hidden=chosen.size>0;chosen.forEach(contact=>{const chip=document.createElement("span");chip.className="msn-dialog-chip";const label=document.createElement("span");label.textContent=contact.display_name||contact.username;const remove=document.createElement("button");remove.type="button";remove.textContent="×";remove.setAttribute("aria-label","Remover "+contact.username);remove.addEventListener("click",()=>{chosen.delete(contact.username.toLowerCase());draw();});chip.append(label,remove);selectedHost.append(chip);});};
 const add=username=>{const contact=contacts.find(c=>c.username.toLowerCase()===String(username).toLowerCase());if(!contact||existing.has(contact.username.toLowerCase())||chosen.has(contact.username.toLowerCase()))return;chosen.set(contact.username.toLowerCase(),contact);draw();};
 const available=contacts.filter(c=>!existing.has(c.username.toLowerCase()));
 if(!available.length){const none=document.createElement("p");none.className="msn-dialog-empty";none.textContent="Não há contatos disponíveis para adicionar.";picker.append(none);}
 available.forEach(contact=>{const item=document.createElement("button");item.type="button";item.className="msn-dialog-contact";item.draggable=true;const photo=document.createElement("img");photo.src=avatar(contact.profile_photo_url);photo.alt="";const copy=document.createElement("span");const name=document.createElement("span");name.textContent=contact.display_name||contact.username;const username=document.createElement("small");username.textContent="@"+contact.username;copy.append(name,username);item.append(photo,copy);item.addEventListener("click",()=>add(contact.username));item.addEventListener("dragstart",event=>{event.dataTransfer.setData("text/plain",contact.username);event.dataTransfer.effectAllowed="copy";});picker.append(item);});
 drop.addEventListener("dragover",event=>{event.preventDefault();drop.classList.add("is-over");event.dataTransfer.dropEffect="copy";});
 drop.addEventListener("dragleave",event=>{if(!drop.contains(event.relatedTarget))drop.classList.remove("is-over");});
 drop.addEventListener("drop",event=>{event.preventDefault();drop.classList.remove("is-over");add(event.dataTransfer.getData("text/plain"));});
 let settled=false;const finish=()=>{if(settled)return;settled=true;document.removeEventListener("keydown",onKey);overlay.remove();};
 const onKey=event=>{if(event.key==="Escape"){event.preventDefault();finish();}};
 close.addEventListener("click",finish);cancel.addEventListener("click",finish);overlay.addEventListener("mousedown",event=>{if(event.target===overlay)finish();});
 done.addEventListener("click",async()=>{if(!chosen.size){finish();return;}done.disabled=true;cancel.disabled=true;try{for(const contact of chosen.values()){await api("/api/chat/groups/"+encodeURIComponent(activeGroup.id)+"/members",{method:"POST",body:JSON.stringify({username:contact.username})});}finish();await openGroup(activeGroup);await refreshGroups();showNotice(chosen.size+" participante(s) adicionado(s). Eles receberão as novas mensagens, mas não o histórico anterior.");}catch(error){showNotice(error.message,true);done.disabled=false;cancel.disabled=false;}});
 document.addEventListener("keydown",onKey);draw();
}

function ensureGroupHeaderMenu(){
 const name=$("activeName");if(!name)return;
 const previous=document.getElementById("groupHeaderMenu");if(previous){if(previous._outsideHandler)document.removeEventListener("click",previous._outsideHandler);previous.remove();}
 if(!activeGroup)return;
 const role=activeGroupMembers.find(member=>member.id===me.id)?.role||"member";
 const canManage=role==="owner"||role==="moderator";
 const wrap=document.createElement("span");wrap.id="groupHeaderMenu";wrap.className="msn-group-menu-wrap";
 const trigger=document.createElement("button");trigger.type="button";trigger.className="msn-dialog-button msn-group-menu-trigger";trigger.textContent="⋯";trigger.title="Opções do grupo";trigger.setAttribute("aria-label","Opções do grupo");trigger.setAttribute("aria-expanded","false");
 const menu=document.createElement("div");menu.className="msn-group-menu";menu.hidden=true;menu.style.display="none";
 const add=(label,handler,allowed=true)=>{if(!allowed)return;const item=document.createElement("button");item.type="button";item.textContent=label;item.addEventListener("click",()=>{menu.hidden=true;menu.style.display="none";trigger.setAttribute("aria-expanded","false");handler();});menu.append(item);};
 add("Editar grupo",editActiveGroup,role==="owner");
 add("Convidar membros",openGroupInvitePicker,canManage);
 add("Gerenciar membros",openGroupManager,canManage);
 add("Sair",leaveActiveGroup,true);
 trigger.addEventListener("click",()=>{menu.hidden=!menu.hidden;menu.style.display=menu.hidden?"none":"block";trigger.setAttribute("aria-expanded",String(!menu.hidden));});
 wrap._outsideHandler=event=>{if(!wrap.contains(event.target)){menu.hidden=true;menu.style.display="none";trigger.setAttribute("aria-expanded","false");}};
 document.addEventListener("click",wrap._outsideHandler);
 wrap.append(trigger,menu);const header=name.closest(".conversation-head");if(header){header.style.position="relative";wrap.style.position="absolute";wrap.style.right="12px";wrap.style.top="50%";wrap.style.transform="translateY(-50%)";wrap.style.marginLeft="0";wrap.style.zIndex="5";name.parentElement.style.paddingRight="42px";header.append(wrap);}else{name.parentElement.append(wrap);}
}

async function editActiveGroup(){
 const values=await msnDialog("Editar grupo",{fields:[{name:"name",label:"Nome do grupo",value:activeGroup.name,required:true,maxLength:60},{name:"topic",label:"Descrição do grupo",value:activeGroup.topic||"",multiline:true,maxLength:240}],confirmLabel:"Salvar"});
 if(!values)return;
 try{await api("/api/chat/groups/"+encodeURIComponent(activeGroup.id),{method:"PUT",body:JSON.stringify(values)});await refreshGroups();await openGroup(activeGroup);showNotice("Grupo atualizado.");}catch(error){showNotice(error.message,true);}
}

async function leaveActiveGroup(){
 const isOwner=activeGroup.owner_id===me.id;
 const confirm=await msnDialog("Sair do grupo",{description:isOwner?"A propriedade será transferida para um moderador ou, se não houver, para o membro mais antigo. Se você for o único membro, o grupo será excluído.":"Você deixará de receber as próximas mensagens deste grupo.",confirmLabel:"Sair",danger:true});if(!confirm)return;
 try{await api("/api/chat/groups/"+encodeURIComponent(activeGroup.id)+"/membership",{method:"DELETE"});const id=activeGroup.id;activeGroup=null;activeGroupMembers=[];conversationRows=[];document.getElementById("groupHeaderMenu")?.remove();await refreshGroups();if(groups.length)await openGroup(groups[0]);else{ $("activeName").textContent="Selecione uma conversa";$("activeStatus").textContent="";$("messages").replaceChildren();}showNotice(isOwner?"Você saiu do grupo e a propriedade foi transferida ou o grupo foi encerrado.":"Você saiu do grupo.");}catch(error){showNotice(error.message,true);}
}

async function openGroupInvitePicker(){
 if(!activeGroup)return;
 const eligible=contacts.filter(contact=>contact.publicKey&&contact.signingPublicKey&&!activeGroupMembers.some(member=>member.id===contact.id));
 if(!eligible.length){showNotice("Não há contatos disponíveis para convidar.");return;}
 const selected=new Map();
 const overlay=document.createElement("div");overlay.className="msn-dialog-overlay";
 const dialog=document.createElement("section");dialog.className="msn-dialog";dialog.setAttribute("role","dialog");dialog.setAttribute("aria-modal","true");
 const bar=document.createElement("div");bar.className="msn-dialog-titlebar";const title=document.createElement("span");title.textContent="Convidar membros";const close=document.createElement("button");close.type="button";close.className="msn-dialog-close";close.textContent="×";bar.append(title,close);
 const body=document.createElement("div");body.className="msn-dialog-content";const hint=document.createElement("p");hint.className="msn-dialog-description";hint.textContent="Selecione até cinco contatos. Cada pessoa receberá um convite na conversa privada.";
 const search=document.createElement("input");search.className="msn-dialog-contact-search";search.placeholder="Pesquisar contatos";search.style.background="#fff";search.style.color="#111";
 const list=document.createElement("div");list.className="msn-dialog-contact-list";const chosenHost=document.createElement("div");chosenHost.className="msn-dialog-selected";
 const actions=document.createElement("div");actions.className="msn-dialog-actions";const cancel=document.createElement("button");cancel.type="button";cancel.textContent="Cancelar";const send=document.createElement("button");send.type="button";send.className="msn-dialog-primary";send.textContent="Enviar convites";actions.append(cancel,send);body.append(hint,search,list,chosenHost,actions);dialog.append(bar,body);overlay.append(dialog);document.body.append(overlay);
 const draw=()=>{list.replaceChildren();const q=search.value.trim().toLowerCase();eligible.filter(x=>(x.display_name+" "+x.username).toLowerCase().includes(q)).forEach(contact=>{const item=document.createElement("button");item.type="button";item.className="msn-dialog-contact";item.disabled=selected.has(contact.id)||selected.size>=5;const img=document.createElement("img");img.src=avatarUrl(contact.profile_photo_url);const label=document.createElement("span");label.textContent=(contact.display_name||contact.username)+" @"+contact.username;item.append(img,label);item.addEventListener("click",()=>{if(selected.size>=5)return;selected.set(contact.id,contact);drawSelected();draw();});list.append(item);});};
 const drawSelected=()=>{chosenHost.replaceChildren();selected.forEach(contact=>{const chip=document.createElement("span");chip.className="msn-dialog-chip";chip.textContent="@"+contact.username;const remove=document.createElement("button");remove.type="button";remove.textContent="×";remove.addEventListener("click",()=>{selected.delete(contact.id);drawSelected();draw();});chip.append(remove);chosenHost.append(chip);});};
 let done=false;const finish=()=>{if(done)return;done=true;document.removeEventListener("keydown",key);overlay.remove();};const key=e=>{if(e.key==="Escape")finish();};close.addEventListener("click",finish);cancel.addEventListener("click",finish);overlay.addEventListener("mousedown",e=>{if(e.target===overlay)finish();});search.addEventListener("input",draw);
 send.addEventListener("click",async()=>{if(!selected.size)return;send.disabled=true;try{const invitations=[];for(const contact of selected.values()){const inviteId=crypto.randomUUID();const envelope={anitopeInvite:1,inviteId,groupId:activeGroup.id,groupName:activeGroup.name,inviterName:me.displayName||me.username,text:"Seu amigo '"+(me.displayName||me.username)+"' te convidou para participar do grupo '"+activeGroup.name+"'."};const payload=await encryptMessage(JSON.stringify(envelope),contact);invitations.push({username:contact.username,inviteId,payload});}const result=await api("/api/chat/groups/"+encodeURIComponent(activeGroup.id)+"/invitations",{method:"POST",body:JSON.stringify({invitations})});finish();showNotice("Convites enviados: "+(result.sent||[]).length+".");}catch(error){showNotice(error.message,true);send.disabled=false;}});
 draw();drawSelected();
}

async function openGroupManager(){
 if(!activeGroup)return;
 const groupId=activeGroup.id;
 const overlay=document.createElement("div");overlay.className="msn-dialog-overlay";
 const dialog=document.createElement("section");dialog.className="msn-dialog msn-group-manager";dialog.setAttribute("role","dialog");dialog.setAttribute("aria-modal","true");
 const bar=document.createElement("div");bar.className="msn-dialog-titlebar";const title=document.createElement("span");title.textContent="Gerenciar membros";const close=document.createElement("button");close.type="button";close.className="msn-dialog-close";close.textContent="×";bar.append(title,close);
 const body=document.createElement("div");body.className="msn-dialog-content";const hint=document.createElement("p");hint.className="msn-dialog-description";hint.textContent="Arraste contatos para a lista de membros. Você também pode remover participantes e promover MOD.";
 const columns=document.createElement("div");columns.className="msn-group-manager-columns";
 const memberPane=document.createElement("section");memberPane.className="msn-group-manager-pane";const memberTitle=document.createElement("h3");memberTitle.textContent="Membros";const memberList=document.createElement("div");memberList.className="msn-group-manager-list";memberPane.append(memberTitle,memberList);
 const contactPane=document.createElement("section");contactPane.className="msn-group-manager-pane";const contactTitle=document.createElement("h3");contactTitle.textContent="Contatos";const contactSearch=document.createElement("input");contactSearch.className="msn-dialog-contact-search";contactSearch.placeholder="Pesquisar contatos";contactSearch.style.background="#fff";contactSearch.style.color="#111";const contactList=document.createElement("div");contactList.className="msn-group-manager-list";contactPane.append(contactTitle,contactSearch,contactList);columns.append(memberPane,contactPane);
 const actions=document.createElement("div");actions.className="msn-dialog-actions";const doneBtn=document.createElement("button");doneBtn.type="button";doneBtn.className="msn-dialog-primary";doneBtn.textContent="Pronto";actions.append(doneBtn);body.append(hint,columns,actions);dialog.append(bar,body);overlay.append(dialog);document.body.append(overlay);
 const isOwner=activeGroup.owner_id===me.id;
 const pendingAdd=new Map(),pendingRemove=new Set(),pendingRoles=new Map();
 const memberById=new Map(activeGroupMembers.map(m=>[m.id,{...m}]));
 const redraw=()=>{memberList.replaceChildren();for(const member of memberById.values()){if(pendingRemove.has(member.id))continue;const row=document.createElement("div");row.className="msn-group-manager-row";const label=document.createElement("span");label.textContent=(member.display_name||member.username)+" @"+member.username+" · "+(pendingRoles.get(member.id)||member.role).toUpperCase();row.append(label);if(member.id!==me.id&&member.role!=="owner"){if(isOwner){const role=document.createElement("button");role.type="button";role.textContent=(pendingRoles.get(member.id)||member.role)==="moderator"?"Rebaixar":"Promover MOD";role.addEventListener("click",()=>{pendingRoles.set(member.id,(pendingRoles.get(member.id)||member.role)==="moderator"?"member":"moderator");redraw();});row.append(role);}if(isOwner||member.role==="member"){const remove=document.createElement("button");remove.type="button";remove.textContent="Remover";remove.addEventListener("click",()=>{pendingRemove.add(member.id);pendingAdd.delete(member.id);redraw();});row.append(remove);}}memberList.append(row);}
 pendingAdd.forEach(contact=>{const row=document.createElement("div");row.className="msn-group-manager-row";const label=document.createElement("span");label.textContent=(contact.display_name||contact.username)+" @"+contact.username+" · ENTRADA PENDENTE";const remove=document.createElement("button");remove.type="button";remove.textContent="Desfazer";remove.addEventListener("click",()=>{pendingAdd.delete(contact.id);redraw();});row.append(label,remove);memberList.append(row);});
 contactList.replaceChildren();const q=contactSearch.value.trim().toLowerCase();contacts.filter(contact=>!memberById.has(contact.id)&&!pendingAdd.has(contact.id)&&(contact.username+" "+contact.display_name).toLowerCase().includes(q)).forEach(contact=>{const row=document.createElement("button");row.type="button";row.className="msn-dialog-contact";row.draggable=true;const label=document.createElement("span");label.textContent=(contact.display_name||contact.username)+" @"+contact.username;row.append(label);row.addEventListener("click",()=>{pendingAdd.set(contact.id,contact);redraw();});row.addEventListener("dragstart",e=>{e.dataTransfer.setData("text/plain",contact.id);e.dataTransfer.effectAllowed="copy";});contactList.append(row);});};
 memberPane.addEventListener("dragover",e=>{e.preventDefault();memberPane.classList.add("is-over");});memberPane.addEventListener("dragleave",e=>{if(!memberPane.contains(e.relatedTarget))memberPane.classList.remove("is-over");});memberPane.addEventListener("drop",e=>{e.preventDefault();memberPane.classList.remove("is-over");const id=e.dataTransfer.getData("text/plain");const contact=contacts.find(x=>x.id===id);if(contact){pendingAdd.set(id,contact);redraw();}});
 let closed=false;const finish=()=>{if(closed)return;closed=true;document.removeEventListener("keydown",key);overlay.remove();};const key=e=>{if(e.key==="Escape")finish();};close.addEventListener("click",finish);overlay.addEventListener("mousedown",e=>{if(e.target===overlay)finish();});contactSearch.addEventListener("input",redraw);
 doneBtn.addEventListener("click",async()=>{doneBtn.disabled=true;try{for(const id of pendingRemove)await api("/api/chat/groups/"+encodeURIComponent(groupId)+"/members/"+encodeURIComponent(id),{method:"DELETE"});for(const [id,role] of pendingRoles)if(!pendingRemove.has(id))await api("/api/chat/groups/"+encodeURIComponent(groupId)+"/members/"+encodeURIComponent(id)+"/role",{method:"PUT",body:JSON.stringify({role})});for(const contact of pendingAdd.values())await api("/api/chat/groups/"+encodeURIComponent(groupId)+"/members",{method:"POST",body:JSON.stringify({username:contact.username})});finish();await refreshGroups();await openGroup({id:groupId});showNotice("Membros atualizados.");}catch(error){showNotice(error.message,true);doneBtn.disabled=false;}});
 redraw();
}

async function openGroup(group){
 if(!identity?.archiveKey){const ready=await initializePrivateMessaging();if(!ready)return;}
 const token=++conversationSwitchToken;activeGlobal=false;active=null;activeGroup=group;activeGroupMembers=[];conversationRows=[];setMobileChatView("conversation");
 $("messages").replaceChildren();const loading=document.createElement("div");loading.className="message-system";loading.textContent="Carregando mensagens do grupo...";$("messages").append(loading);
 try{
  const data=await api("/api/chat/groups/"+encodeURIComponent(group.id));if(token!==conversationSwitchToken)return;
  active=null;activeGroup=data.group;activeGroupMembers=data.members||[];conversationRows=[];setMobileChatView("conversation");renderContacts();renderGroups();
  $("activeName").textContent=data.group.name;
  $("activeStatus").textContent=(data.members.length+" participantes")+(data.group.topic?" · "+data.group.topic:"");
  $("activeAvatar").src="/img/as.png";$("activeAvatarWrap").dataset.presence="offline";
  const groupReady=!!identity&&activeGroupMembers.length>=2&&activeGroupMembers.every(m=>m.public_jwk&&m.signing_jwk);$("messageInput").disabled=!groupReady;$("sendButton").disabled=!groupReady;
  activeGroupMembers=activeGroupMembers.map(member=>{const contact=contacts.find(item=>item.username.toLowerCase()===member.username.toLowerCase());return {...member,online:member.id===me.id||!!contact?.online,presence:member.id===me.id?(me.presence||"available"):(contact?.presence||"offline")};});
  $("activeName").textContent=data.group.name+" ("+data.members.length+")";
  ensureGroupHeaderMenu();
  $("activeStatus").textContent=data.members.length+" participantes";
  $("roomTopic").textContent=data.group.topic||"Esta sala ainda não tem um tópico.";
  $("roomTopic").hidden=false;
  renderGroupRoster();
  $("groupRoster").hidden=false;
  $("activeAvatar").src="/img/as.png";$("activeAvatarWrap").dataset.presence="offline";
  
  $("groupMessageTools").hidden=false;
  const host=$("messages");host.replaceChildren();
   const notice=document.createElement("div");notice.className="message-system";notice.textContent=groupReady?"Mensagens criptografadas de ponta a ponta.":"A sala precisa que todos os participantes registrem suas chaves E2EE.";host.append(notice);if(groupReady)await refreshGroupMessages();
  hideNotice();
 }catch(error){showNotice(error.message,true);}
}

async function openGlobalRoom(){
 const token=++conversationSwitchToken;
 try{
  setMobileChatView("conversation");
  document.getElementById("groupHeaderMenu")?.remove();
  active=null;activeGroup=null;activeGroupMembers=[];activeGlobal=true;conversationRows=[];
  renderContacts();renderGroups();
  $("activeName").textContent="Sala Global";
  $("activeStatus").textContent="Carregando participantes...";
  $("activeAvatar").src="/img/as.png";$("activeAvatarWrap").dataset.presence="offline";
  $("messageInput").disabled=false;$("sendButton").disabled=false;
  $("groupMessageTools").hidden=false;
  $("roomTopic").textContent="Uma sala para toda a comunidade ANITOPE NETWORK.";
  $("roomTopic").hidden=false;
  $("groupRoster").hidden=false;
  $("messages").replaceChildren();
  await refreshGlobalRoom();
  if(token!==conversationSwitchToken)return;
  hideNotice();
 }catch(error){showNotice(error.message,true);}
}

function renderGlobalRoster(){
 const host=$("groupRoster");host.replaceChildren();
 const visibleMembers=globalMembers.filter(member=>member.online);
 if(!visibleMembers.length){
  const empty=document.createElement("div");empty.className="message-system";empty.textContent="Ninguém está online na Sala Global no momento.";host.append(empty);
 }
 visibleMembers.forEach(member=>{
  const person=document.createElement("div");person.className="group-roster-person";
  const wrap=document.createElement("span");wrap.className="group-roster-avatar-wrap";wrap.dataset.presence=member.presence||"available";
  const photo=document.createElement("img");photo.src=avatarUrl(member.profile_photo_url);photo.alt="";photo.className="group-roster-avatar";
  const dot=document.createElement("i");dot.className="presence-indicator";wrap.append(photo,dot);
  const copy=document.createElement("span");copy.className="group-roster-copy";
  const name=document.createElement("strong");name.textContent=member.display_name||member.username;
  const status=document.createElement("small");status.textContent=({available:"Disponível",away:"Ausente",gaming:"Jogando",busy:"Indisponível",dnd:"Não perturbe",invisible:"Invisível"}[member.presence]||"Disponível");
  copy.append(name,status);person.append(wrap,copy);host.append(person);
 });
 $("activeStatus").textContent=visibleMembers.length+" online";
}

function renderGlobalMessages(rows){
 const host=$("messages");host.replaceChildren();
 if(!rows.length){const empty=document.createElement("div");empty.className="message-system";empty.textContent="A Sala Global está vazia. Diga olá para a comunidade!";host.append(empty);return;}
 rows.forEach(row=>{
  const item=document.createElement("article");item.className="message"+(row.sender_id===me.id?" own":"");
  const meta=document.createElement("div");meta.className="message-meta";
  const who=document.createElement("strong");const sender=globalMembers.find(m=>m.id===row.sender_id);who.textContent=row.sender_id===me.id?"Você":(sender?.display_name||sender?.username||"Usuário");
  const style=row.style||{};if(/^#[0-9a-f]{6}$/i.test(style.nameColor||""))who.style.color=style.nameColor;
  const stamp=new Date(row.created_at);const date=document.createElement("span");date.className="message-date";date.textContent=stamp.toLocaleDateString("pt-BR");
  const time=document.createElement("span");time.className="message-time";time.textContent=stamp.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"});
  meta.append(who,date,time);const body=document.createElement("div");body.className="message-body";body.textContent=row.content;
  if(/^#[0-9a-f]{6}$/i.test(style.messageColor||""))body.style.color=style.messageColor;
  if(style.bold===true)body.style.fontWeight="bold";if(style.italic===true)body.style.fontStyle="italic";
  item.append(meta,body);host.append(item);
 });
 host.scrollTop=host.scrollHeight;
}

async function refreshGlobalRoom(){
 if(!activeGlobal)return;
 const data=await api("/api/chat/global");
 globalMembers=data.members||[];
 renderGlobalRoster();renderGlobalMessages(data.messages||[]);
}

async function sendGlobalMessage(content){
 const style=getGroupMessageStyle();
 await api("/api/chat/global/messages",{method:"POST",body:JSON.stringify({content,style})});
 await refreshGlobalRoom();
}

function avatarUrl(url){return url||"/img/as.png";}

async function createGroup(){
 const result=await msnDialog("Criar grupo",{
  fields:[
   {name:"name",label:"Nome do grupo",required:true,maxLength:60},
   {name:"topic",label:"Descrição do grupo",multiline:true,maxLength:240}
  ],
  confirmLabel:"Criar"
 });
 if(!result)return;
 try{
  const data=await api("/api/chat/groups",{method:"POST",body:JSON.stringify({name:result.name,topic:result.topic})});
  await refreshGroups();
  await openGroup(data.group);
  showNotice("Grupo criado.");
 }catch(error){showNotice(error.message,true);}
}

function renderMessages(rows){
 const host=$("messages");host.replaceChildren();
 if(!rows.length){const e=document.createElement("div");e.className="message-system";e.textContent="Esta conversa está vazia. Envie um olá!";host.append(e);return;}
 rows.forEach(row=>{
  const item=document.createElement("article");item.className="message"+(row.sender_id===me.id?" own":"");
  const meta=document.createElement("div");meta.className="message-meta";const who=document.createElement("strong");who.textContent=row.sender_id===me.id?"Você":active.display_name;
  const time=document.createElement("span");time.textContent=" · "+new Date(row.created_at).toLocaleString("pt-BR",{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"});meta.append(who,time);
  const body=document.createElement("div");body.className="message-body";let invite=null;
  try{const parsed=JSON.parse(row.clearText||"");if(parsed?.anitopeInvite===1&&typeof parsed.inviteId==="string")invite=parsed;}catch{}
  if(invite&&row.recipient_id===me.id){
   body.textContent=invite.text||("Seu amigo '"+invite.inviterName+"' te convidou para participar do grupo '"+invite.groupName+"'.");
   const card=document.createElement("div");card.className="msn-group-invite-card";const label=document.createElement("strong");label.textContent=invite.groupName;card.append(label);
   if(row.inviteStatus==="accepted"||row.inviteStatus==="declined"){const state=document.createElement("p");state.textContent=row.inviteStatus==="accepted"?"Convite aceito. O grupo foi adicionado à sua lista.":"Convite recusado.";card.append(state);}
   else{
    const actions=document.createElement("div");actions.className="msn-group-invite-actions";const accept=document.createElement("button");accept.type="button";accept.textContent="Aceitar";const decline=document.createElement("button");decline.type="button";decline.textContent="Recusar";
    const respond=async(action)=>{accept.disabled=true;decline.disabled=true;try{await api("/api/chat/group-invitations/"+encodeURIComponent(invite.inviteId)+"/"+action,{method:"POST",body:JSON.stringify({})});row.inviteStatus=action==="accept"?"accepted":"declined";renderMessages(conversationRows);if(action==="accept")await refreshGroups();}catch(error){showNotice(error.message,true);accept.disabled=false;decline.disabled=false;}};
    accept.addEventListener("click",()=>respond("accept"));decline.addEventListener("click",()=>respond("decline"));actions.append(accept,decline);card.append(actions);
   }
   item.append(meta,body,card);
  }else{body.textContent=invite?(invite.text||"Convite para grupo enviado."):row.clearText||"Mensagem criptografada indisponível.";item.append(meta,body);}
  host.append(item);
 });
 host.scrollTop=host.scrollHeight;
}

function renderGroupRoster(){
 const host=$("groupRoster");if(!host)return;host.replaceChildren();
 activeGroupMembers.forEach(member=>{
  const person=document.createElement("div");person.className="group-roster-person";
  const wrap=document.createElement("span");wrap.className="group-roster-avatar-wrap";const presence=member.online?(member.presence||"available"):"offline";wrap.dataset.presence=presence==="busy"||presence==="invisible"?"offline":presence;
  const photo=document.createElement("img");photo.src=avatarUrl(member.profile_photo_url);photo.alt="";photo.className="group-roster-avatar";
  const dot=document.createElement("i");dot.className="presence-indicator";wrap.append(photo,dot);
  const copy=document.createElement("span");copy.className="group-roster-copy";const name=document.createElement("strong");name.textContent=member.display_name||member.username;const status=document.createElement("small");status.textContent=member.online?({available:"Disponível",away:"Ausente",gaming:"Jogando",busy:"Indisponível",dnd:"Não perturbe",invisible:"Invisível"}[member.presence]||"Disponível"):"Offline";copy.append(name,status);person.append(wrap,copy);host.append(person);
 });
}
const groupStyleKey=()=>"anitope-msn-group-style:"+String(me?.username||"guest").toLowerCase();
function getGroupMessageStyle(){const defaults={nameColor:"#000080",messageColor:"#111111",bold:false,italic:false};try{return {...defaults,...JSON.parse(localStorage.getItem(groupStyleKey())||"{}")};}catch{return defaults;}}
function saveGroupMessageStyle(style){try{localStorage.setItem(groupStyleKey(),JSON.stringify(style));}catch{}}
function setupGroupComposerTools(){
 const tools=$("groupMessageTools");if(!tools)return;
 const style=getGroupMessageStyle();
 $("senderNameColor").value=style.nameColor;$("messageTextColor").value=style.messageColor;
 $("formatBold").setAttribute("aria-pressed",String(style.bold));$("formatItalic").setAttribute("aria-pressed",String(style.italic));
 $("senderNameColor").addEventListener("input",event=>saveGroupMessageStyle({...getGroupMessageStyle(),nameColor:event.target.value}));
 $("messageTextColor").addEventListener("input",event=>saveGroupMessageStyle({...getGroupMessageStyle(),messageColor:event.target.value}));
 $("formatBold").addEventListener("click",()=>{const next=!getGroupMessageStyle().bold;saveGroupMessageStyle({...getGroupMessageStyle(),bold:next});$("formatBold").setAttribute("aria-pressed",String(next));});
 $("formatItalic").addEventListener("click",()=>{const next=!getGroupMessageStyle().italic;saveGroupMessageStyle({...getGroupMessageStyle(),italic:next});$("formatItalic").setAttribute("aria-pressed",String(next));});
 tools.querySelectorAll("[data-emoji]").forEach(button=>button.addEventListener("click",()=>{const field=$("messageInput"),emoji=button.dataset.emoji,start=field.selectionStart,end=field.selectionEnd;field.setRangeText(emoji,start,end,"end");field.focus();}));
}
function renderGroupMessages(rows){const host=$("messages");host.replaceChildren();if(!rows.length){const empty=document.createElement("div");empty.className="message-system";empty.textContent="Esta sala ainda não tem mensagens. Envie a primeira!";host.append(empty);return;}rows.forEach(row=>{const item=document.createElement("article");item.className="message"+(row.sender_id===me.id?" own":"");const meta=document.createElement("div");meta.className="message-meta";const who=document.createElement("strong");const sender=activeGroupMembers.find(m=>m.id===row.sender_id);const styled=readStyledGroupMessage(row.clearText||"Mensagem criptografada indisponível.");who.textContent=row.sender_id===me.id?"Você":(sender?.display_name||sender?.username||"Participante");if(/^#[0-9a-f]{6}$/i.test(styled.style.nameColor||""))who.style.color=styled.style.nameColor;const stamp=new Date(row.created_at);const date=document.createElement("span");date.className="message-date";date.textContent=stamp.toLocaleDateString("pt-BR");const time=document.createElement("span");time.className="message-time";time.textContent=stamp.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"});meta.append(who,date,time);const body=document.createElement("div");body.className="message-body";body.textContent=styled.text;if(/^#[0-9a-f]{6}$/i.test(styled.style.messageColor||""))body.style.color=styled.style.messageColor;if(styled.style.bold===true)body.style.fontWeight="bold";if(styled.style.italic===true)body.style.fontStyle="italic";item.append(meta,body);host.append(item);});host.scrollTop=host.scrollHeight;}
async function refreshGroupMessages(){
 const group=activeGroup;if(!group||!identity?.deviceId)return;const switchToken=conversationSwitchToken;
 try{
  const data=await api("/api/chat/groups/"+encodeURIComponent(group.id)+"/messages");if(switchToken!==conversationSwitchToken||activeGroup?.id!==group.id)return;
  const rows=data.messages||[];
  if(identity.deviceId!=="legacy-primary"){const sidecars=await api("/api/chat/device-envelopes/groups/"+encodeURIComponent(group.id)+"/"+encodeURIComponent(identity.deviceId));if(switchToken!==conversationSwitchToken||activeGroup?.id!==group.id)return;groupHistoryEnvelopes=new Map((sidecars.envelopes||[]).map(item=>[item.message_id,item.envelope]));}else groupHistoryEnvelopes.clear();
  const archiveReadDocument={action:"ANITOPE_ACCOUNT_VAULT_ARCHIVE_READ_GROUP_V1",userId:me.id,deviceId:identity.deviceId,groupId:group.id};
  const archiveReadSignature=b64u.encode(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},identity.signingPrivateKey,enc.encode(stableJson(archiveReadDocument))));
  const archive=await api("/api/chat/account-vault/archive/groups/"+encodeURIComponent(group.id)+"/"+encodeURIComponent(identity.deviceId)+"?signature="+encodeURIComponent(archiveReadSignature));if(switchToken!==conversationSwitchToken||activeGroup?.id!==group.id)return;
  groupArchiveEnvelopes=new Map((archive.envelopes||[]).map(item=>[item.message_id,item]));
  const known=new Map(conversationRows.map(r=>[r.id,r]));
  const tasks=rows.map(async row=>{const previous=known.get(row.id);if(!previous||(identity.deviceId!=="legacy-primary"&&previous.clearText==="[Não foi possível verificar ou descriptografar esta mensagem]"&&(groupHistoryEnvelopes.has(row.id)||groupArchiveEnvelopes.has(row.id)))){try{row.clearText=await decryptGroupMessage(row,group.id,activeGroupMembers);}catch{row.clearText="[Não foi possível verificar ou descriptografar esta mensagem]";}known.set(row.id,row);}});
  await Promise.all(tasks);if(switchToken!==conversationSwitchToken||activeGroup?.id!==group.id)return;
  conversationRows=rows.map(r=>known.get(r.id));renderGroupMessages(conversationRows);
 }catch(error){if(switchToken===conversationSwitchToken&&activeGroup?.id===group.id)showNotice(error.message,true);}
}
async function refreshMessages(){
 const contact=active;if(!contact||!identity?.deviceId)return;const switchToken=conversationSwitchToken;
 try{
  const data=await api("/api/chat/messages/"+encodeURIComponent(contact.username));if(switchToken!==conversationSwitchToken||active?.id!==contact.id)return;
  const rows=data.messages||[];
  if(identity.deviceId!=="legacy-primary"){const sidecars=await api("/api/chat/device-envelopes/private/"+encodeURIComponent(contact.username)+"/"+encodeURIComponent(identity.deviceId));if(switchToken!==conversationSwitchToken||active?.id!==contact.id)return;privateHistoryEnvelopes=new Map((sidecars.envelopes||[]).map(item=>[item.message_id,item.envelope]));}else privateHistoryEnvelopes.clear();
  const archiveReadDocument={action:"ANITOPE_ACCOUNT_VAULT_ARCHIVE_READ_PRIVATE_V1",userId:me.id,deviceId:identity.deviceId,conversationUserId:contact.id};
  const archiveReadSignature=b64u.encode(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},identity.signingPrivateKey,enc.encode(stableJson(archiveReadDocument))));
  const archive=await api("/api/chat/account-vault/archive/private/"+encodeURIComponent(contact.username)+"/"+encodeURIComponent(identity.deviceId)+"?signature="+encodeURIComponent(archiveReadSignature));if(switchToken!==conversationSwitchToken||active?.id!==contact.id)return;
  privateArchiveEnvelopes=new Map((archive.envelopes||[]).map(item=>[item.message_id,item]));
  const known=new Map(conversationRows.map(r=>[r.id,r]));
  const tasks=rows.map(async row=>{
   const previous=known.get(row.id);
   if(!previous||(identity.deviceId!=="legacy-primary"&&previous.clearText==="[Não foi possível descriptografar esta mensagem]"&&(privateHistoryEnvelopes.has(row.id)||privateArchiveEnvelopes.has(row.id)))){
    try{row.clearText=await decryptMessage(row,contact);}catch{row.clearText="[Não foi possível descriptografar esta mensagem]";}known.set(row.id,row);
   }
  });
  await Promise.all(tasks);if(switchToken!==conversationSwitchToken||active?.id!==contact.id)return;
  conversationRows=rows.map(r=>known.get(r.id));
  for(const current of conversationRows){if(current.recipient_id===me.id&&!current.inviteStatusChecked){try{const parsed=JSON.parse(current.clearText||"");if(parsed?.anitopeInvite===1&&parsed.inviteId){const status=await api("/api/chat/group-invitations/"+encodeURIComponent(parsed.inviteId));if(switchToken!==conversationSwitchToken||active?.id!==contact.id)return;current.inviteStatus=status.invitation.status;}}catch{}current.inviteStatusChecked=true;}}
  if(switchToken===conversationSwitchToken&&active?.id===contact.id)renderMessages(conversationRows);
 }catch(err){if(switchToken===conversationSwitchToken&&active?.id===contact.id)showNotice(err.message,true);}
}
async function openConversation(contact){
 if(!contact.publicKey||!contact.signingPublicKey){showNotice("Este contato ainda não ativou o ANITOPE MSN neste navegador. Peça que entre no Bate-papo para registrar a chave E2EE.",true);return;}
 if(!identity?.archiveKey){const ready=await initializePrivateMessaging();if(!ready)return;}
 const token=++conversationSwitchToken;
 document.getElementById("groupHeaderMenu")?.remove();activeGlobal=false;activeGroup=null;activeGroupMembers=[];conversationRows=[];
 $("groupRoster").hidden=true;$("roomTopic").hidden=true;$("groupMessageTools").hidden=true;$("messageInput").disabled=false;$("sendButton").disabled=false;
 renderGroups();active=contact;setMobileChatView("conversation");renderContacts();
 $("activeName").textContent=contact.display_name||contact.username;
 const presenceLabels={available:"Disponível",away:"Ausente",gaming:"Jogando",busy:"Indisponível",dnd:"Não perturbe",invisible:"Invisível"};
 $("activeStatus").textContent="@"+contact.username+" · "+(contact.online?(presenceLabels[contact.presence]||"Disponível"):"Offline");
 $("activeAvatar").src=avatar(contact.profile_photo_url);
 const activeState=!contact.online||contact.presence==="busy"||contact.presence==="invisible"?"offline":(contact.presence||"available");
 $("activeAvatarWrap").dataset.presence=activeState;$("messageInput").disabled=false;$("sendButton").disabled=false;
 $("messages").replaceChildren();const loading=document.createElement("div");loading.className="message-system";loading.textContent="Carregando mensagens...";$("messages").append(loading);hideNotice();
 if(token===conversationSwitchToken)await refreshMessages();
}
async function refreshContacts(){try{const data=await api("/api/chat/contacts");me.presence=data.presence||me.presence||"available";contacts=(data.contacts||[]).map(c=>({...c,publicKey:c.public_jwk,signingPublicKey:c.signing_jwk}));if(active){const newer=contacts.find(c=>c.id===active.id);if(newer){active={...active,...newer};const labels={available:"Disponível",away:"Ausente",gaming:"Jogando",busy:"Indisponível",dnd:"Não perturbe",invisible:"Invisível"};$("activeStatus").textContent="@"+active.username+" · "+(active.online&&active.presence!=="busy"&&active.presence!=="invisible"?(labels[active.presence]||"Disponível"):"Offline");const activeState=!active.online||active.presence==="busy"||active.presence==="invisible"?"offline":(active.presence||"available");$("activeAvatarWrap").dataset.presence=activeState;}}if(activeGroup){activeGroupMembers=activeGroupMembers.map(member=>{const contact=contacts.find(item=>item.username.toLowerCase()===member.username.toLowerCase());return {...member,online:member.id===me.id||!!contact?.online,presence:member.id===me.id?(me.presence||"available"):(contact?.presence||"offline")};});renderGroupRoster();}renderContacts();$("connectionStatus").textContent="Conectado ao ANITOPE NETWORK";const onlineCount=contacts.filter(c=>c.online).length;const onlineLabel=$("chatOnlineCount");if(onlineLabel)onlineLabel.textContent=String(onlineCount);}catch(err){$("connectionStatus").textContent="Desconectado";showNotice(err.message,true);}}
$("contactSearch").addEventListener("input",renderContacts);
$("backToChatContacts").addEventListener("click",()=>setMobileChatView("list"));
$("openGlobalRoom").addEventListener("click",openGlobalRoom);
$("composer").addEventListener("submit",async event=>{event.preventDefault();if(!active&&!activeGroup&&!activeGlobal)return;const field=$("messageInput"),text=field.value.trim();if(!text)return;const button=$("sendButton");button.disabled=true;try{if(activeGlobal){await sendGlobalMessage(text);field.value="";}else if(activeGroup){const payload=await encryptGroupMessage(text);await api("/api/chat/groups/"+encodeURIComponent(activeGroup.id)+"/messages",{method:"POST",body:JSON.stringify({payload})});field.value="";await refreshGroupMessages();}else{const payload=await encryptMessage(text,active);await api("/api/chat/messages",{method:"POST",body:JSON.stringify({recipientUsername:active.username,payload})});field.value="";await refreshMessages();}}catch(err){showNotice(err.message,true);}finally{button.disabled=!(active||activeGroup||activeGlobal);field.focus();}});
$("messageInput").addEventListener("keydown",event=>{if(event.key==="Enter"&&!event.shiftKey){event.preventDefault();$("composer").requestSubmit();}});
function setupMsnSidebar(){const status=$("chatPresence"),display=$("chatPresenceDisplay"),labels={available:"Disponível",away:"Ausente",gaming:"Jogando",busy:"Indisponível",dnd:"Não perturbe",invisible:"Invisível"};function renderPresence(){const value=labels[status.value]?status.value:"available";status.value=value;status.title=labels[value];const state=value==="busy"||value==="invisible"?"offline":value;const avatarWrap=$("chatProfileAvatarWrap");if(avatarWrap)avatarWrap.dataset.presence=state;if(display){display.dataset.presence=state;display.textContent="● "+(state==="offline"?"Offline":labels[value]);}}status.value=labels[me.presence]?me.presence:"available";status.dataset.savedPresence=status.value;renderPresence();status.addEventListener("change",async()=>{const previous=status.dataset.savedPresence||"available";renderPresence();status.disabled=true;try{const result=await api("/api/chat/presence",{method:"PUT",body:JSON.stringify({presence:status.value})});me.presence=result.presence;status.dataset.savedPresence=result.presence;await refreshContacts();}catch(error){status.value=previous;renderPresence();showNotice(error.message,true);}finally{status.disabled=false;}});document.querySelectorAll("#anitopeChatWindow .msn-section-toggle").forEach(button=>button.addEventListener("click",()=>{const section=$(button.dataset.section==="groups"?"chatGroupsSection":button.dataset.section==="favorites"?"chatFavoritesSection":"chatContactsSection");const expanded=button.getAttribute("aria-expanded")==="true";button.setAttribute("aria-expanded",String(!expanded));section.hidden=expanded;}));const drop=$("chatFavorites");drop.addEventListener("dragover",event=>{event.preventDefault();drop.classList.add("drag-over");});drop.addEventListener("dragleave",event=>{if(!drop.contains(event.relatedTarget))drop.classList.remove("drag-over");});drop.addEventListener("drop",event=>{event.preventDefault();drop.classList.remove("drag-over");const username=event.dataTransfer.getData("text/plain");if(!contacts.some(c=>c.username===username))return;saveFavorites([...getFavorites(),username]);renderContacts();});$("createChatGroup").addEventListener("click",createGroup);}
function renderOwnMsnProfile(){const user=me||{};$("chatProfileName").textContent=user.displayName||user.username||"Usuário";$("chatProfileHandle").textContent=user.username?"@"+user.username:"";$("chatProfileAvatar").src=user.profilePhoto||"/img/as.png";const banner=$("chatProfileBanner");if(user.profileBanner){banner.src=user.profileBanner;banner.alt="Banner do perfil";}else{banner.removeAttribute("src");banner.alt="";}}
function setupMessengerWindow(){
 const shell=$("anitopeChatWindow"),bar=$("chatWindowTitlebar");
 const open=$("openChatButton"),headerOpen=$("openChatHeaderButton"),min=$("minimizeChatWindow"),max=$("maximizeChatWindow");
 const close=$("closeChatWindow"),restore=$("restoreChatWindow"),restoreBtn=$("restoreChatButton");
 if(!shell||!bar)return;
 const desktop=()=>window.matchMedia("(min-width: 761px)").matches;
 let drag=null;
 function show(){shell.hidden=false;restore.classList.remove("is-visible");restore.setAttribute("aria-hidden","true");shell.classList.remove("is-minimized");if(!desktop())setMobileChatView("list");void initializePrivateMessaging();}
 function hide(){shell.hidden=true;shell.classList.remove("is-maximized","is-minimized");restore.classList.remove("is-visible");restore.setAttribute("aria-hidden","true");drag=null;}
 function minimize(){shell.hidden=true;shell.classList.add("is-minimized");restore.classList.add("is-visible");restore.setAttribute("aria-hidden","false");drag=null;}
 function toggleMaximize(){
  if(!desktop())return;
  const maximize=!shell.classList.contains("is-maximized");
  shell.classList.toggle("is-maximized",maximize);
  shell.style.left="";shell.style.top="";shell.style.right="";shell.style.bottom="";
 }
 open?.addEventListener("click",show);
 headerOpen?.addEventListener("click",show);
 min?.addEventListener("click",minimize);
 restoreBtn?.addEventListener("click",show);
 max?.addEventListener("click",toggleMaximize);
 close?.addEventListener("click",hide);
 bar.addEventListener("pointerdown",event=>{
  if(!desktop()||event.button!==0||event.target.closest("button")||shell.classList.contains("is-maximized")||shell.hidden)return;
  const rect=shell.getBoundingClientRect();
  drag={pointerId:event.pointerId,offsetX:event.clientX-rect.left,offsetY:event.clientY-rect.top};
  shell.style.left=rect.left+"px";shell.style.top=rect.top+"px";
  shell.style.right="auto";shell.style.bottom="auto";
  bar.setPointerCapture(event.pointerId);
  event.preventDefault();
 });
 bar.addEventListener("pointermove",event=>{
  if(!drag||event.pointerId!==drag.pointerId)return;
  const maxLeft=Math.max(0,window.innerWidth-shell.offsetWidth);
  const maxTop=Math.max(0,window.innerHeight-48);
  shell.style.left=Math.max(0,Math.min(maxLeft,event.clientX-drag.offsetX))+"px";
  shell.style.top=Math.max(0,Math.min(maxTop,event.clientY-drag.offsetY))+"px";
  event.preventDefault();
 });
 const stopDrag=event=>{if(drag&&event.pointerId===drag.pointerId)drag=null;};
 bar.addEventListener("pointerup",stopDrag);
 bar.addEventListener("pointercancel",stopDrag);
 window.addEventListener("resize",()=>{
  if(!desktop()){
   shell.classList.remove("is-maximized");
   shell.style.left="";shell.style.top="";shell.style.right="0";shell.style.bottom="0";setMobileChatView("list");
  }
 });
 if(new URLSearchParams(location.search).get("openChat")==="1"){
  show();history.replaceState(null,"",location.pathname+location.hash);
 }
}
async function initializePrivateMessaging(){
 await messengerReady;
 if(identity?.deviceId&&identity?.archiveKey)return identity;
 if(privateMessagingInit)return privateMessagingInit;
 privateMessagingInit=(async()=>{
  try{
   if(!crypto.subtle||!indexedDB)throw new Error("Este navegador não oferece os recursos necessários para criptografia segura.");
   const mine=await api("/api/chat/keys/me");
   identity=await getIdentity(mine.publicKey?{publicKey:mine.publicKey,signingPublicKey:mine.signingPublicKey,fingerprint:mine.fingerprint}:null);
   await ensureAccountVault(identity);
   setupDeviceControls();
   void archiveAllAccountHistory().catch(error=>showNotice("A preparação do arquivo EDWARD será retomada: "+error.message,true));
   if(activeGroup)await openGroup(activeGroup);
   return identity;
  }catch(keyError){
   identity=null;
   showNotice("A Sala Global continua disponível. Recursos de conversas privadas E2EE indisponíveis: "+keyError.message,true);
   return null;
  }
 })();
 const result=await privateMessagingInit;
 if(!result)privateMessagingInit=null;
 return result;
}
async function start(){
 try{
  const auth=await api("/api/auth/me");me=auth.user;
  if(typeof window.io==="function"){
   messengerSocket=window.io({withCredentials:true,transports:["websocket","polling"]});
   messengerSocket.on("chat:private:new",event=>{if(active&&[me.id,active.id].includes(event.senderId)&&[me.id,active.id].includes(event.recipientId))void refreshMessages();});
   messengerSocket.on("chat:group:new",event=>{if(activeGroup&&activeGroup.id===event.groupId)void refreshGroupMessages();});
   messengerSocket.on("connect_error",()=>{$("connectionStatus").textContent="Sincronização em reconexão";});
   messengerSocket.on("connect",()=>{$("connectionStatus").textContent="Conectado ao ANITOPE NETWORK";if(active)void refreshMessages();else if(activeGroup)void refreshGroupMessages();});
  }
  if(!me?.username)throw new Error("Entre em sua conta para usar o ANITOPE MSN.");
  renderOwnMsnProfile();await refreshContacts();setupMsnSidebar();setupGroupComposerTools();
  contactTimer=setInterval(refreshContacts,10000);await refreshGroups();groupTimer=setInterval(refreshGroups,15000);
  pollTimer=setInterval(()=>{void retryPendingArchive();if(active)refreshMessages();else if(activeGroup)refreshGroupMessages();else if(activeGlobal)refreshGlobalRoom();},2500);
 }catch(err){showNotice(err.message,true);$("connectionStatus").textContent="Mensagens não disponíveis";}
 finally{messengerReadyResolve?.();}
}
window.addEventListener("beforeunload",()=>{clearInterval(pollTimer);clearInterval(contactTimer);clearInterval(groupTimer);});
start();
})();