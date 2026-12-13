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
  const response=await fetch(url,{credentials:"same-origin",cache:"no-store",...options,headers:{"Content-Type":"application/json",...(options.headers||{})}});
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
 document.querySelectorAll("[data-settings-tab]").forEach(button=>button.addEventListener("click",()=>{
  if(button.disabled)return;
  const target=button.dataset.settingsTab;
  document.querySelectorAll("[data-settings-tab]").forEach(tab=>{const active=tab===button;tab.classList.toggle("active",active);tab.setAttribute("aria-selected",String(active));});
  document.querySelectorAll("[data-settings-panel]").forEach(panel=>{panel.hidden=panel.dataset.settingsPanel!==target;});
 }));
 document.querySelectorAll("[data-setting]").forEach(input=>input.addEventListener("change",()=>{updateDirty();setFeedback(dirty?"Existem alterações não salvas.":"Todas as alterações estão salvas.");}));
 save.addEventListener("click",saveSettings);
 $("settingsReset").addEventListener("click",()=>{render(clone(defaults));setFeedback("Padrões restaurados localmente. Salve para aplicar à conta.");});
 window.addEventListener("beforeunload",event=>{if(dirty){event.preventDefault();event.returnValue="";}});
 void load();
})();