(()=>{"use strict";
const state={installPromise:null};
function loadScript(src){
 return new Promise((resolve,reject)=>{
  const existing=[...document.scripts].find(item=>new URL(item.src,location.href).pathname===src);
  if(existing){if(existing.dataset.loaded==="true"){resolve();return;}existing.addEventListener("load",resolve,{once:true});existing.addEventListener("error",()=>reject(new Error("Não foi possível carregar "+src)),{once:true});return;}
  const script=document.createElement("script");script.src=src;script.async=false;
  script.onload=()=>{script.dataset.loaded="true";resolve();};
  script.onerror=()=>reject(new Error("Não foi possível carregar "+src));
  document.body.append(script);
 });
}
function loadStylesheet(href,attribute){
 return new Promise((resolve,reject)=>{
  const existing=document.querySelector('link['+attribute+']');
  if(existing){if(existing.dataset.loaded==="true"||existing.sheet){resolve();return;}existing.addEventListener("load",resolve,{once:true});existing.addEventListener("error",()=>reject(new Error("Não foi possível carregar "+href)),{once:true});return;}
  const link=document.createElement("link");link.rel="stylesheet";link.href=href;link.setAttribute(attribute,"true");
  link.onload=()=>{link.dataset.loaded="true";resolve();};
  link.onerror=()=>reject(new Error("Não foi possível carregar "+href));
  document.head.append(link);
 });
}
async function install(){
 await loadStylesheet("https://fonts.googleapis.com/css2?family=VT323&display=swap","data-anitope-messenger-font").catch(()=>{});
 await loadStylesheet("/messenger.css","data-anitope-messenger-css");
 if(!document.getElementById("anitopeChatWindow")){
  const response=await fetch("/messenger-shell.html",{credentials:"same-origin",cache:"no-store"});
  if(!response.ok)throw new Error("Não foi possível carregar a interface original do Anitope Live Messenger.");
  const template=document.createElement("template");template.innerHTML=(await response.text()).trim();
  if(!template.content.querySelector("#anitopeChatWindow")||!template.content.querySelector("#restoreChatWindow"))throw new Error("A estrutura original do Messenger está incompleta.");
  document.body.append(template.content);
 }
 if(typeof window.io!=="function")await loadScript("/socket.io/socket.io.js");
 const engine=[...document.scripts].some(item=>new URL(item.src,location.href).pathname==="/chat.js");
 if(!engine)await loadScript("/chat.js");
 if(!document.getElementById("anitopeChatWindow")||!document.getElementById("chatWindowTitlebar"))throw new Error("A janela do Messenger não foi inicializada.");
 return true;
}
function ready(){
 if(!state.installPromise)state.installPromise=install().catch(error=>{state.installPromise=null;console.error("[AnitOpe Messenger Extension]",error);throw error;});
 return state.installPromise;
}
window.AnitopeMessenger={
 ready,
 open:async()=>{
  await ready();
  const opener=document.getElementById("openChatHeaderButton")||document.getElementById("openChatButton");
  if(!opener)throw new Error("O atalho para abrir o Messenger não está disponível nesta página.");
  opener.click();
 }
};
void ready();
})();