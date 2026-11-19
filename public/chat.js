(()=>{"use strict";
const $=id=>document.getElementById(id);
const enc=new TextEncoder(),dec=new TextDecoder();
let me=null,contacts=[],groups=[],activeGroup=null,activeGroupMembers=[],activeGlobal=false,globalMembers=[],active=null,identity=null,conversationRows=[],pollTimer=null,contactTimer=null,groupTimer=null;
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
 .msn-dialog-overlay{position:fixed;inset:0;z-index:10050;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.72);font-family:'VT323',monospace;font-size:22px;color:#111}
 .msn-dialog{position:relative;isolation:isolate;width:min(460px,100%);max-height:min(90vh,720px);overflow:auto;background:#c0c0c0;border:3px solid;border-color:#fff #000 #000 #fff;box-shadow:5px 5px 0 rgba(0,0,0,.55);font:22px 'VT323',monospace;color:#111}
 .msn-dialog::after{content:"";position:absolute;inset:0;z-index:5;pointer-events:none;background:repeating-linear-gradient(to bottom,transparent 0,transparent 2px,rgba(0,0,0,.13) 3px,transparent 4px);opacity:.55}
 .msn-dialog-titlebar{position:relative;z-index:1;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:4px 7px;background:linear-gradient(90deg,#000080,#008080);color:#fff;font-weight:bold;text-shadow:1px 1px #000}
 .msn-dialog-close{width:25px;height:24px;padding:0;border:2px solid;border-color:#fff #000 #000 #fff;background:#c0c0c0;color:#000;font: bold 18px Arial}
 .msn-dialog-content{position:relative;z-index:1;padding:12px;background:#c0c0c0}
 .msn-dialog-description{margin:0 0 12px;line-height:1.15}
 .msn-dialog-field{display:block;margin:0 0 10px;font-weight:bold}
 .msn-dialog-field span{display:block;margin-bottom:3px}
 .msn-dialog-field input,.msn-dialog-field textarea{box-sizing:border-box;width:100%;padding:5px 7px;border:2px inset #808080;border-radius:0;background:#000;color:#05ffa1;font:22px 'VT323',monospace;outline:none}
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
 @media(max-width:520px){.msn-dialog-overlay{align-items:flex-end;padding:6px}.msn-dialog{width:100%;max-height:88vh}.msn-dialog-contact-list{grid-template-columns:1fr}}
 `;document.head.append(style);
}
function msnDialog(title,{description="",fields=[],confirmLabel="OK",danger=false}={}){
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
   const control=document.createElement(field.multiline?"textarea":"input");if(!field.multiline)control.type="text";control.value=field.value||"";control.maxLength=field.maxLength||500;control.required=!!field.required;control.placeholder=field.placeholder||"";control.autocomplete="off";label.append(control);form.append(label);controls.push({name:field.name,control});
  });
  const actions=document.createElement("div");actions.className="msn-dialog-actions";const cancel=document.createElement("button");cancel.type="button";cancel.textContent="Cancelar";const submit=document.createElement("button");submit.type="submit";submit.className="msn-dialog-primary";submit.textContent=confirmLabel;if(danger)submit.style.color="#8b0000";actions.append(cancel,submit);form.append(actions);dialog.append(bar,form);overlay.append(dialog);document.body.append(overlay);
  let settled=false;const finish=value=>{if(settled)return;settled=true;document.removeEventListener("keydown",onKey);overlay.remove();resolve(value);};
  const onKey=event=>{if(event.key==="Escape"){event.preventDefault();finish(null);}else if(event.key==="Tab"){const items=[...dialog.querySelectorAll("button,input,textarea")].filter(item=>!item.disabled);if(!items.length)return;const first=items[0],last=items[items.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}};
  close.addEventListener("click",()=>finish(null));cancel.addEventListener("click",()=>finish(null));overlay.addEventListener("mousedown",event=>{if(event.target===overlay)finish(null);});
  form.addEventListener("submit",event=>{event.preventDefault();if(controls.some(item=>item.control.required&&!item.control.value.trim())){controls.find(item=>item.control.required&&!item.control.value.trim()).control.focus();return;}finish(Object.fromEntries(controls.map(item=>[item.name,item.control.value.trim()])));});
  document.addEventListener("keydown",onKey);(controls[0]?.control||cancel).focus();
 });
}

async function api(url,options={}){const response=await fetch(url,{credentials:"same-origin",cache:"no-store",...options,headers:{"Content-Type":"application/json",...(options.headers||{})}});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"Falha na comunicação com o servidor.");return data;}
function openKeyStore(){return new Promise((resolve,reject)=>{const request=indexedDB.open("anitope-msn-e2ee",1);request.onupgradeneeded=()=>request.result.createObjectStore("identity");request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});}
async function keyStore(mode,operation){const db=await openKeyStore();return new Promise((resolve,reject)=>{const tx=db.transaction("identity",mode),store=tx.objectStore("identity"),req=operation(store);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);tx.oncomplete=()=>db.close();tx.onerror=()=>reject(tx.error);});}
async function fingerprintLegacy(jwk){const raw=new Uint8Array([...b64u.decode(jwk.x),...b64u.decode(jwk.y)]);const hash=await crypto.subtle.digest("SHA-256",raw);return [...new Uint8Array(hash)].map(v=>v.toString(16).padStart(2,"0")).join("");}
async function fingerprint(jwk,signingJwk){const raw=new Uint8Array([...b64u.decode(jwk.x),...b64u.decode(jwk.y),...b64u.decode(signingJwk.x),...b64u.decode(signingJwk.y)]);const hash=await crypto.subtle.digest("SHA-256",raw);return [...new Uint8Array(hash)].map(v=>v.toString(16).padStart(2,"0")).join("");}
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
  const fp=await fingerprint(saved.publicKey,saved.signingPublicKey);
  if(serverKey&&!serverKey.signingPublicKey){const legacyFp=await fingerprintLegacy(saved.publicKey);if(legacyFp!==serverKey.fingerprint)throw new Error("A chave deste navegador não corresponde à chave pública da conta.");}
  else if(serverKey&&fp!==serverKey.fingerprint)throw new Error("As chaves deste navegador não correspondem às chaves públicas da conta. Não gerei outras chaves para evitar perder acesso às conversas.");
  if(!serverKey||!serverKey.signingPublicKey)await api("/api/chat/keys",{method:"PUT",body:JSON.stringify({publicKey:saved.publicKey,signingPublicKey:saved.signingPublicKey})});
  return saved;
 }
 if(serverKey)throw new Error("Esta conta já possui chaves E2EE criadas em outro navegador. A recuperação/importação de chave será necessária; não substitua as chaves antigas.");
 const pair=await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},true,["deriveBits"]);
 const publicKey=await crypto.subtle.exportKey("jwk",pair.publicKey),privateJwk=await crypto.subtle.exportKey("jwk",pair.privateKey);
 const privateKey=await crypto.subtle.importKey("jwk",privateJwk,{name:"ECDH",namedCurve:"P-256"},false,["deriveBits"]);
 const signingPair=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},true,["sign","verify"]);
 const signingPublicKey=await crypto.subtle.exportKey("jwk",signingPair.publicKey),signingPrivateJwk=await crypto.subtle.exportKey("jwk",signingPair.privateKey);
 const signingPrivateKey=await crypto.subtle.importKey("jwk",signingPrivateJwk,{name:"ECDSA",namedCurve:"P-256"},false,["sign"]);
 const savedIdentity={publicKey,privateKey,signingPublicKey,signingPrivateKey};
 await keyStore("readwrite",s=>s.put(savedIdentity,"identity"));
 await api("/api/chat/keys",{method:"PUT",body:JSON.stringify({publicKey,signingPublicKey})});
 return savedIdentity;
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
 const contentKey=await crypto.subtle.generateKey({name:"AES-GCM",length:256},true,["encrypt","decrypt"]);
 const rawKey=await crypto.subtle.exportKey("raw",contentKey),iv=crypto.getRandomValues(new Uint8Array(12));
 const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},contentKey,enc.encode(text));
 const ephemeral=await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},true,["deriveBits"]);
 const ephemeralPublicKey=await crypto.subtle.exportKey("jwk",ephemeral.publicKey);
 const context=pairContext(me.username,contact.username);
 const senderWrap=await deriveWrapKey(ephemeral.privateKey,identity.publicKey,context);
 const recipientWrap=await deriveWrapKey(ephemeral.privateKey,contact.publicKey,context);
 const senderWrapIv=crypto.getRandomValues(new Uint8Array(12)),recipientWrapIv=crypto.getRandomValues(new Uint8Array(12));
 const [senderWrappedKey,recipientWrappedKey]=await Promise.all([
  crypto.subtle.encrypt({name:"AES-GCM",iv:senderWrapIv},senderWrap,rawKey),
  crypto.subtle.encrypt({name:"AES-GCM",iv:recipientWrapIv},recipientWrap,rawKey)
 ]);
 const payload={version:1,ephemeralPublicKey,iv:b64u.encode(iv),ciphertext:b64u.encode(cipher),senderWrapIv:b64u.encode(senderWrapIv),senderWrappedKey:b64u.encode(senderWrappedKey),recipientWrapIv:b64u.encode(recipientWrapIv),recipientWrappedKey:b64u.encode(recipientWrappedKey)};
 payload.senderSignature=b64u.encode(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},identity.signingPrivateKey,enc.encode(signedPayload(payload,me.id,contact.id))));
 return payload;
}
async function decryptMessage(row){
 const p=row.payload,own=row.sender_id===me.id;
 const senderSigningKey=own?identity.signingPublicKey:active.signingPublicKey;
 if(!senderSigningKey||!p.senderSignature)throw new Error("Assinatura digital ausente.");
 const verifyKey=await crypto.subtle.importKey("jwk",senderSigningKey,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
 const valid=await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},verifyKey,b64u.decode(p.senderSignature),enc.encode(signedPayload(p,row.sender_id,row.recipient_id)));
 if(!valid)throw new Error("Assinatura inválida: a mensagem pode ter sido alterada ou forjada.");
 const wrapIv=b64u.decode(own?p.senderWrapIv:p.recipientWrapIv),wrapped=b64u.decode(own?p.senderWrappedKey:p.recipientWrappedKey);
 const wrapKey=await deriveWrapKey(identity.privateKey,p.ephemeralPublicKey,pairContext(me.username,active.username));
 const raw=await crypto.subtle.decrypt({name:"AES-GCM",iv:wrapIv},wrapKey,wrapped);
 const contentKey=await crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["decrypt"]);
 const clear=await crypto.subtle.decrypt({name:"AES-GCM",iv:b64u.decode(p.iv)},contentKey,b64u.decode(p.ciphertext));
 return dec.decode(clear);
}
function groupSignedPayload(p,senderId){return JSON.stringify({senderId,version:p.version,groupId:p.groupId,ephemeralPublicKey:{kty:p.ephemeralPublicKey.kty,crv:p.ephemeralPublicKey.crv,x:p.ephemeralPublicKey.x,y:p.ephemeralPublicKey.y},iv:p.iv,ciphertext:p.ciphertext,recipients:p.recipients.slice().sort((a,b)=>a.userId.localeCompare(b.userId)).map(r=>({userId:r.userId,wrapIv:r.wrapIv,wrappedKey:r.wrappedKey}))});}
async function deriveGroupWrapKey(privateKey,publicJwk,groupId){const publicKey=await crypto.subtle.importKey("jwk",publicJwk,{name:"ECDH",namedCurve:"P-256"},false,[]);const bits=await crypto.subtle.deriveBits({name:"ECDH",public:publicKey},privateKey,256);const material=await crypto.subtle.importKey("raw",bits,"HKDF",false,["deriveKey"]);return crypto.subtle.deriveKey({name:"HKDF",hash:"SHA-256",salt:enc.encode(groupId),info:enc.encode("ANITOPE MSN GROUP E2EE v1")},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);}
async function encryptGroupMessage(text){if(!activeGroup||!identity)throw new Error("Abra um grupo válido.");const members=activeGroupMembers;if(members.length<2||members.some(m=>!m.public_jwk||!m.signing_jwk))throw new Error("Todos os participantes precisam ter chaves E2EE válidas.");const contentKey=await crypto.subtle.generateKey({name:"AES-GCM",length:256},true,["encrypt","decrypt"]);const rawKey=await crypto.subtle.exportKey("raw",contentKey),iv=crypto.getRandomValues(new Uint8Array(12));const style=getGroupMessageStyle();const messageEnvelope=JSON.stringify({anitopeMessage:1,text,style});const ciphertext=await crypto.subtle.encrypt({name:"AES-GCM",iv},contentKey,enc.encode(messageEnvelope));const ephemeral=await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},true,["deriveBits"]);const ephemeralPublicKey=await crypto.subtle.exportKey("jwk",ephemeral.publicKey);const recipients=[];for(const member of members){const wrapKey=await deriveGroupWrapKey(ephemeral.privateKey,member.id===me.id?identity.publicKey:member.public_jwk,activeGroup.id);const wrapIv=crypto.getRandomValues(new Uint8Array(12));const wrappedKey=await crypto.subtle.encrypt({name:"AES-GCM",iv:wrapIv},wrapKey,rawKey);recipients.push({userId:member.id,wrapIv:b64u.encode(wrapIv),wrappedKey:b64u.encode(wrappedKey)});}recipients.sort((a,b)=>a.userId.localeCompare(b.userId));const payload={version:2,groupId:activeGroup.id,ephemeralPublicKey,iv:b64u.encode(iv),ciphertext:b64u.encode(ciphertext),recipients};payload.senderSignature=b64u.encode(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},identity.signingPrivateKey,enc.encode(groupSignedPayload(payload,me.id))));return payload;}
async function decryptGroupMessage(row){const p=row.payload;if(!activeGroup||p.version!==2||p.groupId!==activeGroup.id||!Array.isArray(p.recipients))throw new Error("Envelope de grupo inválido.");const sender=activeGroupMembers.find(m=>m.id===row.sender_id);if(!sender?.signing_jwk||!p.senderSignature)throw new Error("Chave de assinatura do remetente ausente.");const verifyKey=await crypto.subtle.importKey("jwk",sender.signing_jwk,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);const valid=await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},verifyKey,b64u.decode(p.senderSignature),enc.encode(groupSignedPayload(p,row.sender_id)));if(!valid)throw new Error("Assinatura inválida: a mensagem pode ter sido alterada ou forjada.");const recipient=p.recipients.find(r=>r.userId===me.id);if(!recipient)throw new Error("Esta mensagem não foi criptografada para este participante.");const wrapKey=await deriveGroupWrapKey(identity.privateKey,p.ephemeralPublicKey,activeGroup.id);const raw=await crypto.subtle.decrypt({name:"AES-GCM",iv:b64u.decode(recipient.wrapIv)},wrapKey,b64u.decode(recipient.wrappedKey));const contentKey=await crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["decrypt"]);const clear=await crypto.subtle.decrypt({name:"AES-GCM",iv:b64u.decode(p.iv)},contentKey,b64u.decode(p.ciphertext));return dec.decode(clear);}
function avatar(url){return url||"/img/as.png";}
function favoriteKey(){return "anitope-msn-favorites:"+String(me?.username||"guest").toLowerCase();}
function getFavorites(){try{return JSON.parse(localStorage.getItem(favoriteKey())||"[]").filter(x=>typeof x==="string");}catch{return [];}}
function saveFavorites(ids){try{localStorage.setItem(favoriteKey(),JSON.stringify([...new Set(ids)]));}catch{}}
function contactButton(c){const button=document.createElement("button");button.type="button";button.className="contact"+(active?.id===c.id?" active":"");button.draggable=true;button.dataset.username=c.username;button.addEventListener("dragstart",event=>{event.dataTransfer.setData("text/plain",c.username);event.dataTransfer.effectAllowed="copy";});const presence=c.presence||c.chat_status||"available";const offline=!c.online||presence==="busy"||presence==="invisible";const state=offline?"offline":presence;const avatarWrap=document.createElement("span");avatarWrap.className="contact-avatar-wrap";avatarWrap.dataset.presence=state;const img=document.createElement("img");img.className="avatar presence-avatar";img.src=avatar(c.profile_photo_url);img.alt="";const avatarDot=document.createElement("i");avatarDot.className="presence-indicator";avatarWrap.append(img,avatarDot);const info=document.createElement("span");info.className="contact-info";const name=document.createElement("span");name.className="contact-name";name.textContent=c.display_name||c.username;const status=document.createElement("span");status.className="contact-status";const dot=document.createElement("i");dot.className="dot presence-"+state;const presenceLabels={available:"Disponível",away:"Ausente",gaming:"Jogando",busy:"Offline",dnd:"Não perturbe",invisible:"Offline"};status.append(dot,document.createTextNode(offline?"Offline":(presenceLabels[presence]||"Disponível")));info.append(name,status);button.append(avatarWrap,info);button.addEventListener("click",()=>openConversation(c));return button;}
function renderContacts(){const host=$("contactList"),favoritesHost=$("chatFavorites"),query=$("contactSearch").value.trim().toLocaleLowerCase("pt-BR"),favorites=getFavorites();host.replaceChildren();favoritesHost.replaceChildren();const shown=contacts.filter(c=>(c.display_name+" "+c.username).toLocaleLowerCase("pt-BR").includes(query));const favoriteContacts=contacts.filter(c=>favorites.includes(c.username));$("chatContactCount").textContent="("+contacts.length+")";$("chatFavoriteCount").textContent="("+favoriteContacts.length+")";if(!shown.length){const e=document.createElement("p");e.className="msn-empty";e.textContent=query?"Nenhum contato encontrado.":"Você ainda não tem contatos. Adicione um amigo para começar.";host.append(e);}else shown.forEach(c=>host.append(contactButton(c)));if(!favoriteContacts.length){const e=document.createElement("p");e.className="msn-empty";e.textContent="Arraste aqui seus contatos favoritos, ou adicione-os da sua lista de contatos.";favoritesHost.append(e);}else favoriteContacts.forEach(c=>favoritesHost.append(contactButton(c)));}
function renderGroups(){
 const host=$("chatGroupList");if(!host)return;host.replaceChildren();
 $("chatGroupCount").textContent="("+(groups.length+1)+")";
 if(!groups.length){const empty=document.createElement("p");empty.className="msn-empty";empty.textContent="Você ainda não criou grupos.";host.append(empty);return;}
 groups.forEach(group=>{const button=document.createElement("button");button.type="button";button.className="msn-global-room msn-group-button"+(activeGroup?.id===group.id?" active":"");button.innerHTML='<img class="msn-group-icon" src="/img/as.png" alt=""><span><strong></strong><small></small></span>';button.querySelector("strong").textContent=group.name;button.querySelector("small").textContent=group.member_count+" participantes";button.addEventListener("click",()=>openGroup(group));host.append(button);});
}
async function refreshGroups(){try{const data=await api("/api/chat/groups");groups=data.groups||[];renderGroups();}catch(error){showNotice(error.message,true);}}
async function openGroup(group){
 activeGlobal=false;
 try{
  const data=await api("/api/chat/groups/"+encodeURIComponent(group.id));
  active=null;activeGroup=data.group;activeGroupMembers=data.members||[];conversationRows=[];renderContacts();renderGroups();
  $("activeName").textContent=data.group.name;
  $("activeStatus").textContent=(data.members.length+" participantes")+(data.group.topic?" · "+data.group.topic:"");
  $("activeAvatar").src="/img/as.png";$("activeAvatarWrap").dataset.presence="offline";
  const groupReady=!!identity&&activeGroupMembers.length>=2&&activeGroupMembers.every(m=>m.public_jwk&&m.signing_jwk);$("messageInput").disabled=!groupReady;$("sendButton").disabled=!groupReady;
  activeGroupMembers=activeGroupMembers.map(member=>{const contact=contacts.find(item=>item.username.toLowerCase()===member.username.toLowerCase());return {...member,online:member.id===me.id||!!contact?.online,presence:member.id===me.id?(me.presence||"available"):(contact?.presence||"offline")};});
  $("activeName").textContent=data.group.name+" ("+data.members.length+")";
  $("activeStatus").textContent=data.members.length+" participantes";
  $("roomTopic").textContent=data.group.topic||"Esta sala ainda não tem um tópico.";
  $("roomTopic").hidden=false;
  renderGroupRoster();
  $("groupRoster").hidden=false;
  $("activeAvatar").src="/img/as.png";$("activeAvatarWrap").dataset.presence="offline";
  
  $("groupMessageTools").hidden=false;
  const host=$("messages");host.replaceChildren();
  const tools=document.createElement("div");tools.className="message-system group-management-tools";
   if(data.group.owner_id===me.id){
    const add=document.createElement("button");add.type="button";add.textContent="Adicionar participante";add.addEventListener("click",async()=>{const values=await msnDialog("Adicionar participante",{description:"Informe o nome de usuário de alguém que já ativou o ANITOPE MSN.",fields:[{name:"username",label:"Nome de usuário",placeholder:"ex.: usuario",required:true,maxLength:40}],confirmLabel:"Adicionar"});if(!values)return;try{await api("/api/chat/groups/"+encodeURIComponent(activeGroup.id)+"/members",{method:"POST",body:JSON.stringify({username:values.username})});await openGroup(activeGroup);await refreshGroups();showNotice("Participante adicionado. Ele receberá as novas mensagens, mas não o histórico anterior.");}catch(error){showNotice(error.message,true);}});tools.append(add);
    const edit=document.createElement("button");edit.type="button";edit.textContent="Editar sala";edit.addEventListener("click",async()=>{const values=await msnDialog("Editar sala",{fields:[{name:"name",label:"Nome do grupo",value:activeGroup.name,required:true,maxLength:60},{name:"topic",label:"Tópico",value:activeGroup.topic||"",multiline:true,maxLength:240}],confirmLabel:"Salvar"});if(!values)return;try{await api("/api/chat/groups/"+encodeURIComponent(activeGroup.id),{method:"PUT",body:JSON.stringify(values)});await refreshGroups();await openGroup(activeGroup);showNotice("Informações do grupo atualizadas.");}catch(error){showNotice(error.message,true);}});tools.append(edit);
    const remove=document.createElement("button");remove.type="button";remove.textContent="Remover participante";remove.addEventListener("click",async()=>{const values=await msnDialog("Remover participante",{description:"Informe o nome de usuário do participante que deseja remover.",fields:[{name:"username",label:"Nome de usuário",placeholder:"ex.: usuario",required:true,maxLength:40}],confirmLabel:"Continuar"});if(!values)return;const target=activeGroupMembers.find(m=>m.username.toLowerCase()===values.username.replace(/^@/,"").toLowerCase());if(!target){showNotice("Participante não encontrado.",true);return;}const confirmed=await msnDialog("Confirmar remoção",{description:"Remover @"+target.username+" do grupo? Essa pessoa não receberá as próximas mensagens.",confirmLabel:"Remover",danger:true});if(!confirmed)return;try{await api("/api/chat/groups/"+encodeURIComponent(activeGroup.id)+"/members/"+encodeURIComponent(target.id),{method:"DELETE"});await openGroup(activeGroup);await refreshGroups();showNotice("Participante removido. As próximas mensagens serão criptografadas para os membros atuais.");}catch(error){showNotice(error.message,true);}});tools.append(remove);
   }
   host.append(tools);
   const notice=document.createElement("div");notice.className="message-system";notice.textContent=groupReady?"Mensagens criptografadas de ponta a ponta.":"A sala precisa que todos os participantes registrem suas chaves E2EE.";host.append(notice);if(groupReady)await refreshGroupMessages();
  hideNotice();
 }catch(error){showNotice(error.message,true);}
}
async function openGlobalRoom(){
 try{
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
 ensureMsnDialogStyles();
 return new Promise(resolve=>{
  const overlay=document.createElement("div");overlay.className="msn-dialog-overlay";
  const dialog=document.createElement("section");dialog.className="msn-dialog msn-dialog-create";dialog.setAttribute("role","dialog");dialog.setAttribute("aria-modal","true");dialog.setAttribute("aria-label","Criar grupo");
  const titlebar=document.createElement("div");titlebar.className="msn-dialog-titlebar";const title=document.createElement("span");title.textContent="Criar grupo";
  const close=document.createElement("button");close.type="button";close.className="msn-dialog-close";close.textContent="×";close.setAttribute("aria-label","Fechar");titlebar.append(title,close);
  const form=document.createElement("form");form.className="msn-dialog-content";form.noValidate=true;
  const makeField=(labelText,name,multiline=false,maxLength=240)=>{const label=document.createElement("label");label.className="msn-dialog-field";const caption=document.createElement("span");caption.textContent=labelText;const input=document.createElement(multiline?"textarea":"input");if(!multiline)input.type="text";input.name=name;input.maxLength=maxLength;input.required=name==="name";label.append(caption,input);form.append(label);return input;};
  const nameInput=makeField("Nome do grupo","name",false,60);
  const topicInput=makeField("Descrição do grupo","topic",true,240);
  const participantHead=document.createElement("div");participantHead.className="msn-dialog-participants-head";const participantLabel=document.createElement("span");participantLabel.textContent="Participantes";const addContact=document.createElement("button");addContact.type="button";addContact.className="msn-dialog-button msn-dialog-add-contact";addContact.textContent="+";addContact.title="Adicionar contato";addContact.setAttribute("aria-label","Adicionar contato");participantHead.append(participantLabel,addContact);form.append(participantHead);
  const dropzone=document.createElement("div");dropzone.className="msn-dialog-dropzone";dropzone.setAttribute("aria-label","Arraste contatos para esta área");
  const selectedHost=document.createElement("div");selectedHost.className="msn-dialog-selected";const hint=document.createElement("p");hint.className="msn-dialog-drop-hint";hint.textContent="Arraste um de seus contatos para cá ou use o botão +.";dropzone.append(selectedHost,hint);form.append(dropzone);
  const picker=document.createElement("section");picker.className="msn-dialog-contact-picker";picker.hidden=true;
  const search=document.createElement("input");search.type="search";search.className="msn-dialog-contact-search";search.placeholder="Pesquisar contatos...";search.setAttribute("aria-label","Pesquisar contatos");
  const contactList=document.createElement("div");contactList.className="msn-dialog-contact-list";picker.append(search,contactList);form.append(picker);
  const actions=document.createElement("div");actions.className="msn-dialog-actions";const cancel=document.createElement("button");cancel.type="button";cancel.textContent="Cancelar";const done=document.createElement("button");done.type="submit";done.className="msn-dialog-primary";done.textContent="Pronto";actions.append(cancel,done);form.append(actions);
  dialog.append(titlebar,form);overlay.append(dialog);document.body.append(overlay);
  const chosen=new Map();
  const drawSelected=()=>{selectedHost.replaceChildren();hint.hidden=chosen.size>0;chosen.forEach(contact=>{const chip=document.createElement("span");chip.className="msn-dialog-chip";const label=document.createElement("span");label.textContent=contact.display_name||contact.username;const remove=document.createElement("button");remove.type="button";remove.textContent="×";remove.setAttribute("aria-label","Remover "+contact.username);remove.addEventListener("click",()=>{chosen.delete(contact.username.toLowerCase());drawSelected();drawPicker();});chip.append(label,remove);selectedHost.append(chip);});};
  const add=(username)=>{const contact=contacts.find(item=>item.username.toLowerCase()===String(username).toLowerCase());if(!contact||chosen.has(contact.username.toLowerCase()))return;chosen.set(contact.username.toLowerCase(),contact);drawSelected();drawPicker();};
  const drawPicker=()=>{contactList.replaceChildren();const query=search.value.trim().toLocaleLowerCase("pt-BR");const available=contacts.filter(contact=>!chosen.has(contact.username.toLowerCase())&&(contact.display_name+" "+contact.username).toLocaleLowerCase("pt-BR").includes(query));if(!available.length){const empty=document.createElement("p");empty.className="msn-dialog-empty";empty.textContent=contacts.length?"Nenhum contato disponível com esse filtro.":"Você ainda não possui contatos.";contactList.append(empty);return;}available.forEach(contact=>{const item=document.createElement("button");item.type="button";item.className="msn-dialog-contact";item.draggable=true;const photo=document.createElement("img");photo.src=avatar(contact.profile_photo_url);photo.alt="";const copy=document.createElement("span");const display=document.createElement("span");display.textContent=contact.display_name||contact.username;const username=document.createElement("small");username.textContent="@"+contact.username;copy.append(display,username);item.append(photo,copy);item.addEventListener("click",()=>add(contact.username));item.addEventListener("dragstart",event=>{event.dataTransfer.setData("text/plain",contact.username);event.dataTransfer.effectAllowed="copy";});contactList.append(item);});};
  addContact.addEventListener("click",()=>{picker.hidden=!picker.hidden;addContact.setAttribute("aria-expanded",String(!picker.hidden));if(!picker.hidden){drawPicker();search.focus();}});
  search.addEventListener("input",drawPicker);
  dropzone.addEventListener("dragover",event=>{event.preventDefault();dropzone.classList.add("is-over");event.dataTransfer.dropEffect="copy";});
  dropzone.addEventListener("dragleave",event=>{if(!dropzone.contains(event.relatedTarget))dropzone.classList.remove("is-over");});
  dropzone.addEventListener("drop",event=>{event.preventDefault();dropzone.classList.remove("is-over");add(event.dataTransfer.getData("text/plain"));});
  let settled=false;const finish=value=>{if(settled)return;settled=true;document.removeEventListener("keydown",onKey);overlay.remove();resolve(value);};
  const onKey=event=>{if(event.key==="Escape"){event.preventDefault();finish(null);}else if(event.key==="Tab"){const items=[...dialog.querySelectorAll("button,input,textarea")].filter(item=>!item.disabled&&!item.hidden);if(!items.length)return;const first=items[0],last=items[items.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}};
  close.addEventListener("click",()=>finish(null));cancel.addEventListener("click",()=>finish(null));overlay.addEventListener("mousedown",event=>{if(event.target===overlay)finish(null);});
  form.addEventListener("submit",async event=>{event.preventDefault();const name=nameInput.value.trim();if(!name){nameInput.focus();return;}done.disabled=true;try{const data=await api("/api/chat/groups",{method:"POST",body:JSON.stringify({name,topic:topicInput.value.trim(),members:[...chosen.values()].map(contact=>contact.username)})});finish(data);await refreshGroups();await openGroup(data.group);showNotice("Grupo criado. A conversa será habilitada após a etapa de criptografia de grupo.");}catch(error){showNotice(error.message,true);done.disabled=false;}});
  document.addEventListener("keydown",onKey);nameInput.focus();
 });
}

function renderMessages(rows){const host=$("messages");host.replaceChildren();if(!rows.length){const e=document.createElement("div");e.className="message-system";e.textContent="Esta conversa está vazia. Envie um olá!";host.append(e);return;}rows.forEach(row=>{const item=document.createElement("article");item.className="message"+(row.sender_id===me.id?" own":"");const meta=document.createElement("div");meta.className="message-meta";const who=document.createElement("strong");who.textContent=row.sender_id===me.id?"Você":active.display_name;const time=document.createElement("span");time.textContent=" · "+new Date(row.created_at).toLocaleString("pt-BR",{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"});meta.append(who,time);const body=document.createElement("div");body.className="message-body";body.textContent=row.clearText||"Mensagem criptografada indisponível.";item.append(meta,body);host.append(item);});host.scrollTop=host.scrollHeight;}
function readStyledGroupMessage(clearText){try{const value=JSON.parse(clearText);if(value&&value.anitopeMessage===1&&typeof value.text==="string")return {text:value.text,style:value.style||{}};}catch{}return {text:String(clearText||""),style:{}};}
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
async function refreshGroupMessages(){if(!activeGroup)return;try{const data=await api("/api/chat/groups/"+encodeURIComponent(activeGroup.id)+"/messages");const rows=data.messages||[];const known=new Map(conversationRows.map(r=>[r.id,r]));for(const row of rows){if(!known.has(row.id)){try{row.clearText=await decryptGroupMessage(row);}catch{row.clearText="[Não foi possível verificar ou descriptografar esta mensagem]";}known.set(row.id,row);}}conversationRows=rows.map(r=>known.get(r.id));renderGroupMessages(conversationRows);}catch(error){showNotice(error.message,true);}}
async function refreshMessages(){if(!active)return;try{const data=await api("/api/chat/messages/"+encodeURIComponent(active.username));const rows=data.messages||[];const known=new Map(conversationRows.map(r=>[r.id,r]));for(const row of rows){if(!known.has(row.id)){try{row.clearText=await decryptMessage(row);}catch{row.clearText="[Não foi possível descriptografar esta mensagem]";}known.set(row.id,row);}}conversationRows=rows.map(r=>known.get(r.id));renderMessages(conversationRows);}catch(err){showNotice(err.message,true);}}
async function openConversation(contact){activeGlobal=false;activeGroup=null;activeGroupMembers=[];conversationRows=[];$("groupRoster").hidden=true;$("roomTopic").hidden=true;$("groupMessageTools").hidden=true;$("messageInput").disabled=false;$("sendButton").disabled=false;renderGroups();if(!contact.publicKey||!contact.signingPublicKey){showNotice("Este contato ainda não ativou o ANITOPE MSN neste navegador. Peça que entre no Bate-papo para registrar a chave E2EE.",true);return;}active=contact;conversationRows=[];renderContacts();$("activeName").textContent=contact.display_name||contact.username;const presenceLabels={available:"Disponível",away:"Ausente",gaming:"Jogando",busy:"Indisponível",dnd:"Não perturbe",invisible:"Invisível"};$("activeStatus").textContent="@"+contact.username+" · "+(contact.online?(presenceLabels[contact.presence]||"Disponível"):"Offline");$("activeAvatar").src=avatar(contact.profile_photo_url);const activeState=!contact.online||contact.presence==="busy"||contact.presence==="invisible"?"offline":(contact.presence||"available");$("activeAvatarWrap").dataset.presence=activeState;$("messageInput").disabled=false;$("sendButton").disabled=false;hideNotice();await refreshMessages();}
async function refreshContacts(){try{const data=await api("/api/chat/contacts");me.presence=data.presence||me.presence||"available";contacts=(data.contacts||[]).map(c=>({...c,publicKey:c.public_jwk,signingPublicKey:c.signing_jwk}));if(active){const newer=contacts.find(c=>c.id===active.id);if(newer){active={...active,...newer};const labels={available:"Disponível",away:"Ausente",gaming:"Jogando",busy:"Indisponível",dnd:"Não perturbe",invisible:"Invisível"};$("activeStatus").textContent="@"+active.username+" · "+(active.online&&active.presence!=="busy"&&active.presence!=="invisible"?(labels[active.presence]||"Disponível"):"Offline");const activeState=!active.online||active.presence==="busy"||active.presence==="invisible"?"offline":(active.presence||"available");$("activeAvatarWrap").dataset.presence=activeState;}}if(activeGroup){activeGroupMembers=activeGroupMembers.map(member=>{const contact=contacts.find(item=>item.username.toLowerCase()===member.username.toLowerCase());return {...member,online:member.id===me.id||!!contact?.online,presence:member.id===me.id?(me.presence||"available"):(contact?.presence||"offline")};});renderGroupRoster();}renderContacts();$("connectionStatus").textContent="Conectado ao ANITOPE NETWORK";const onlineCount=contacts.filter(c=>c.online).length;const onlineLabel=$("chatOnlineCount");if(onlineLabel)onlineLabel.textContent=String(onlineCount);}catch(err){$("connectionStatus").textContent="Desconectado";showNotice(err.message,true);}}
$("contactSearch").addEventListener("input",renderContacts);
$("openGlobalRoom").addEventListener("click",openGlobalRoom);
$("composer").addEventListener("submit",async event=>{event.preventDefault();if(!active&&!activeGroup&&!activeGlobal)return;const field=$("messageInput"),text=field.value.trim();if(!text)return;const button=$("sendButton");button.disabled=true;try{if(activeGlobal){await sendGlobalMessage(text);field.value="";}else if(activeGroup){const payload=await encryptGroupMessage(text);await api("/api/chat/groups/"+encodeURIComponent(activeGroup.id)+"/messages",{method:"POST",body:JSON.stringify({payload})});field.value="";await refreshGroupMessages();}else{const payload=await encryptMessage(text,active);await api("/api/chat/messages",{method:"POST",body:JSON.stringify({recipientUsername:active.username,payload})});field.value="";await refreshMessages();}}catch(err){showNotice(err.message,true);}finally{button.disabled=!(active||activeGroup||activeGlobal);field.focus();}});
$("messageInput").addEventListener("keydown",event=>{if(event.key==="Enter"&&!event.shiftKey){event.preventDefault();$("composer").requestSubmit();}});
function setupMsnSidebar(){const status=$("chatPresence"),display=$("chatPresenceDisplay"),labels={available:"Disponível",away:"Ausente",gaming:"Jogando",busy:"Indisponível",dnd:"Não perturbe",invisible:"Invisível"};function renderPresence(){const value=labels[status.value]?status.value:"available";status.value=value;status.title=labels[value];const state=value==="busy"||value==="invisible"?"offline":value;const avatarWrap=$("chatProfileAvatarWrap");if(avatarWrap)avatarWrap.dataset.presence=state;if(display){display.dataset.presence=state;display.textContent="● "+(state==="offline"?"Offline":labels[value]);}}status.value=labels[me.presence]?me.presence:"available";status.dataset.savedPresence=status.value;renderPresence();status.addEventListener("change",async()=>{const previous=status.dataset.savedPresence||"available";renderPresence();status.disabled=true;try{const result=await api("/api/chat/presence",{method:"PUT",body:JSON.stringify({presence:status.value})});me.presence=result.presence;status.dataset.savedPresence=result.presence;await refreshContacts();}catch(error){status.value=previous;renderPresence();showNotice(error.message,true);}finally{status.disabled=false;}});document.querySelectorAll("#anitopeChatWindow .msn-section-toggle").forEach(button=>button.addEventListener("click",()=>{const section=$(button.dataset.section==="groups"?"chatGroupsSection":button.dataset.section==="favorites"?"chatFavoritesSection":"chatContactsSection");const expanded=button.getAttribute("aria-expanded")==="true";button.setAttribute("aria-expanded",String(!expanded));section.hidden=expanded;}));const drop=$("chatFavorites");drop.addEventListener("dragover",event=>{event.preventDefault();drop.classList.add("drag-over");});drop.addEventListener("dragleave",event=>{if(!drop.contains(event.relatedTarget))drop.classList.remove("drag-over");});drop.addEventListener("drop",event=>{event.preventDefault();drop.classList.remove("drag-over");const username=event.dataTransfer.getData("text/plain");if(!contacts.some(c=>c.username===username))return;saveFavorites([...getFavorites(),username]);renderContacts();});$("createChatGroup").addEventListener("click",createGroup);}
function renderOwnMsnProfile(){const user=me||{};$("chatProfileName").textContent=user.displayName||user.username||"Usuário";$("chatProfileHandle").textContent=user.username?"@"+user.username:"";$("chatProfileAvatar").src=user.profilePhoto||"/img/as.png";const banner=$("chatProfileBanner");if(user.profileBanner){banner.src=user.profileBanner;banner.alt="Banner do perfil";}else{banner.removeAttribute("src");banner.alt="";}}
function setupMessengerWindow(){
 const shell=$("anitopeChatWindow"),bar=$("chatWindowTitlebar");
 const open=$("openChatButton"),min=$("minimizeChatWindow"),max=$("maximizeChatWindow");
 const close=$("closeChatWindow"),restore=$("restoreChatWindow"),restoreBtn=$("restoreChatButton");
 if(!shell||!bar)return;
 const desktop=()=>window.matchMedia("(min-width: 761px)").matches;
 let drag=null;
 function show(){shell.hidden=false;restore.classList.remove("is-visible");restore.setAttribute("aria-hidden","true");shell.classList.remove("is-minimized");}
 function hide(){shell.hidden=true;shell.classList.remove("is-maximized","is-minimized");restore.classList.remove("is-visible");restore.setAttribute("aria-hidden","true");drag=null;}
 function minimize(){shell.hidden=true;shell.classList.add("is-minimized");restore.classList.add("is-visible");restore.setAttribute("aria-hidden","false");drag=null;}
 function toggleMaximize(){
  if(!desktop())return;
  const maximize=!shell.classList.contains("is-maximized");
  shell.classList.toggle("is-maximized",maximize);
  shell.style.left="";shell.style.top="";shell.style.right="";shell.style.bottom="";
 }
 open?.addEventListener("click",show);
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
   shell.style.left="";shell.style.top="";shell.style.right="6px";shell.style.bottom="6px";
  }
 });
 if(new URLSearchParams(location.search).get("openChat")==="1"){
  show();history.replaceState(null,"",location.pathname+location.hash);
 }
}
async function start(){try{const auth=await api("/api/auth/me");me=auth.user;if(!me?.username)throw new Error("Entre em sua conta para usar o ANITOPE MSN.");renderOwnMsnProfile();await refreshContacts();setupMsnSidebar();setupGroupComposerTools();contactTimer=setInterval(refreshContacts,10000);await refreshGroups();groupTimer=setInterval(refreshGroups,15000);try{if(!crypto.subtle||!indexedDB)throw new Error("Este navegador não oferece os recursos necessários para criptografia segura.");const mine=await api("/api/chat/keys/me");identity=await getIdentity(mine.publicKey?{publicKey:mine.publicKey,signingPublicKey:mine.signingPublicKey,fingerprint:mine.fingerprint}:null);if(activeGroup)await openGroup(activeGroup);}catch(keyError){identity=null;showNotice("A Sala Global continua disponível. Recursos de conversas privadas E2EE indisponíveis: "+keyError.message,true);}pollTimer=setInterval(()=>{if(active)refreshMessages();else if(activeGroup)refreshGroupMessages();else if(activeGlobal)refreshGlobalRoom();},2500);}catch(err){showNotice(err.message,true);$("connectionStatus").textContent="Mensagens não disponíveis";}}
window.addEventListener("beforeunload",()=>{clearInterval(pollTimer);clearInterval(contactTimer);clearInterval(groupTimer);});
start();
})();