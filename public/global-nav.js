(()=>{"use strict";
const routes={friends:"/friends",community:"/community",campaigns:"/campaigns"};
let extensionPromise=null;
function addNavigationControls(){
 const header=document.querySelector(".site-header");
 if(header){
  let actions=header.querySelector(".mobile-header-actions");
  if(!actions){actions=document.createElement("div");actions.className="mobile-header-actions";actions.setAttribute("aria-label","Atalhos");header.append(actions);}
  if(!document.getElementById("openChatHeaderButton")){
   const oldLink=actions.querySelector('a[href="/chat"]');
   const button=document.createElement("button");button.type="button";button.id="openChatHeaderButton";button.className="messenger-header-button";
   button.setAttribute("aria-label","Abrir Anitope Live Messenger");button.title="Bate-papo";
   button.innerHTML=oldLink?.innerHTML||'<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"></path></svg>';
   button.style.cssText="display:grid;place-items:center;width:30px;height:32px;padding:0;border:0;background:transparent;color:inherit;cursor:pointer";
   if(oldLink)oldLink.replaceWith(button);else actions.prepend(button);
  }
  const chatButton=document.getElementById("openChatHeaderButton");
  if(chatButton){
   chatButton.classList.add("messenger-header-button");
   chatButton.setAttribute("aria-label","Abrir Anitope Live Messenger");
   chatButton.title="Bate-papo";
   chatButton.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"></path></svg>';
   chatButton.removeAttribute("style");
  }
 }
 const nav=document.querySelector(".site-nav .site-nav-left,.site-nav .site-nav-group");
 if(nav&&!nav.querySelector('a[href="/chat"]')){
  const link=document.createElement("a");link.className="site-tab";link.href="/chat";link.textContent="Bate-papo";nav.append(link);
 }
}

async function applyUserPreferences(preferences){
 const value=preferences||{};
 const appearance=value.appearance||{},home=value.home||{};
 const crtEnabled=appearance.crtEnabled!==false;
 document.documentElement.classList.toggle("anitope-crt-disabled",!crtEnabled);
 document.body.classList.toggle("anitope-crt-disabled",!crtEnabled);
 try{localStorage.setItem("anitope.crtEnabled",String(crtEnabled));}catch{}
 if(location.pathname!=="/home")return;
 const setVisible=(id,visible)=>{const element=document.getElementById(id);if(element)element.hidden=!visible;};
 setVisible("summaryPanel",home.summary!==false);
 setVisible("dailyPhraseRow",home.dailyPhrase!==false);
 const feedVisible=home.feed!==false;
 setVisible("postComposerOpen",feedVisible);
 setVisible("postFeedback",feedVisible);
 setVisible("homePostFeed",feedVisible);
 setVisible("friendsPanel",home.friends!==false);
 setVisible("campaignsPanel",home.campaigns!==false);
}
async function loadUserPreferences(){
 if(document.body.dataset.settingsPage==="true")return;
 try{
  const response=await fetch("/api/settings",{credentials:"same-origin",cache:"no-store"});
  if(!response.ok)return;
  const data=await response.json();
  await applyUserPreferences(data.preferences);
 }catch(error){console.warn("[AnitOS settings] Não foi possível aplicar as preferências:",error.message);}
}
document.addEventListener("anitope:settings-updated",event=>{if(event.detail?.preferences)void applyUserPreferences(event.detail.preferences);});
function loadExtension(){
 if(window.AnitopeMessenger)return Promise.resolve(window.AnitopeMessenger);
 if(!extensionPromise){
  extensionPromise=new Promise((resolve,reject)=>{
   const script=document.createElement("script");script.src="/anitope-messenger.js";script.async=false;
   script.onload=()=>window.AnitopeMessenger?resolve(window.AnitopeMessenger):reject(new Error("A extensão do Messenger não foi registrada."));
   script.onerror=()=>{extensionPromise=null;reject(new Error("Não foi possível carregar a extensão do Anitope Live Messenger."));};
   document.body.append(script);
  });
 }
 return extensionPromise;
}
window.openAnitopeMessenger=async()=>{
 try{const messenger=await loadExtension();await messenger.open();}
 catch(error){console.error("[AnitOS Messenger]",error);window.alert(error.message||"Não foi possível abrir o bate-papo.");}
};
addNavigationControls();
void loadUserPreferences();
void loadExtension().catch(error=>console.error("[AnitOS Messenger]",error));
document.addEventListener("click",async event=>{
 const chatLink=event.target.closest('a[href="/chat"],[data-open-messenger]');
 if(chatLink){event.preventDefault();event.stopImmediatePropagation();void window.openAnitopeMessenger();return;}
 const action=event.target.closest("[data-nav]");
 if(action){const target=routes[action.dataset.nav];if(target){event.preventDefault();location.assign(target);}return;}
 const logout=event.target.closest("#navLogout");
 if(logout){event.preventDefault();event.stopImmediatePropagation();logout.disabled=true;try{await fetch("/api/auth/logout",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:"{}"});}catch{}location.replace("/login.html");}
},true);
})();