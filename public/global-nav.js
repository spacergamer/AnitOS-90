(()=>{"use strict";
const routes={friends:"/friends",community:"/community",campaigns:"/campaigns",notifications:"/notifications"};
let messengerPromise=null;
function addMessengerControls(){
 const header=document.querySelector(".site-header");
 if(header){
  let actions=header.querySelector(".mobile-header-actions");
  if(!actions){actions=document.createElement("div");actions.className="mobile-header-actions";actions.setAttribute("aria-label","Atalhos");header.append(actions);}
  if(!document.getElementById("openChatHeaderButton")){
   const oldLink=actions.querySelector('a[href="/chat"]');
   const button=document.createElement("button");
   button.type="button";button.id="openChatHeaderButton";button.className="messenger-header-button";
   button.setAttribute("aria-label","Abrir Anitope Live Messenger");button.title="Bate-papo";
   button.innerHTML=oldLink?.innerHTML||'<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"></path></svg>';
   button.style.cssText="display:grid;place-items:center;width:30px;height:32px;padding:0;border:0;background:transparent;color:inherit;cursor:pointer";
   if(oldLink)oldLink.replaceWith(button);else actions.prepend(button);
  }
 }
 const nav=document.querySelector(".site-nav .site-nav-left");
 if(nav&&!nav.querySelector('a[href="/chat"]')){
  const link=document.createElement("a");link.className="site-tab";link.href="/chat";link.textContent="Bate-papo";nav.append(link);
 }
}
function loadScript(src){
 return new Promise((resolve,reject)=>{
  const script=document.createElement("script");script.src=src;script.async=false;
  script.onload=resolve;script.onerror=()=>reject(new Error("Não foi possível carregar "+src));
  document.body.append(script);
 });
}
async function initializeMessenger(){
 if(document.getElementById("anitopeChatWindow"))return;
 const response=await fetch("/messenger-shell.html",{credentials:"same-origin",cache:"no-store"});
 if(!response.ok)throw new Error("Não foi possível carregar a janela do Anitope Live Messenger.");
 const template=document.createElement("template");template.innerHTML=(await response.text()).trim();
 document.body.append(template.content);
 if(!document.querySelector('link[data-anitope-messenger-css]')){
  const css=document.createElement("link");css.rel="stylesheet";css.href="/messenger.css";css.dataset.anitopeMessengerCss="true";document.head.append(css);
 }
 if(typeof window.io!=="function")await loadScript("/socket.io/socket.io.js");
 if(!document.querySelector('script[data-anitope-chat-engine]')){
  const engine=document.createElement("script");engine.src="/chat.js";engine.defer=true;engine.dataset.anitopeChatEngine="true";
  await new Promise((resolve,reject)=>{engine.onload=resolve;engine.onerror=()=>reject(new Error("Não foi possível iniciar o Messenger."));document.body.append(engine);});
 }
}
function ensureMessenger(){
 if(!messengerPromise)messengerPromise=initializeMessenger().catch(error=>{messengerPromise=null;console.error("[AnitOS Messenger]",error);throw error;});
 return messengerPromise;
}
addMessengerControls();
if(!document.getElementById("anitopeChatWindow"))void ensureMessenger();
window.openAnitopeMessenger=async()=>{
 try{await ensureMessenger();document.getElementById("openChatHeaderButton")?.click();}
 catch(error){window.alert(error.message||"Não foi possível abrir o bate-papo.");}
};
document.addEventListener("click",async event=>{
 const chatLink=event.target.closest('a[href="/chat"],[data-open-messenger]');
 if(chatLink){event.preventDefault();event.stopImmediatePropagation();void window.openAnitopeMessenger();return;}
 const action=event.target.closest("[data-nav]");
 if(action){const target=routes[action.dataset.nav];if(target){event.preventDefault();location.assign(target);}return;}
 const logout=event.target.closest("#navLogout");
 if(logout){event.preventDefault();event.stopImmediatePropagation();logout.disabled=true;try{await fetch("/api/auth/logout",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:"{}"});}catch{}location.replace("/login.html");}
},true);
})();