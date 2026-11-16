"use strict";
(() => {
 const parts=location.pathname.split("/").filter(Boolean);
 if(parts.length!==2||parts[0]!=="community")return;
 const id=decodeURIComponent(parts[1]),$=name=>document.getElementById(name);
 const fallback="data:image/svg+xml;charset=UTF-8,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="116" height="116"><rect width="116" height="116" fill="#008080"/><rect x="12" y="12" width="92" height="92" fill="#c0c0c0" stroke="#fff" stroke-width="4"/><text x="58" y="70" text-anchor="middle" font-family="monospace" font-size="42" fill="#000080">C</text></svg>');
 async function api(url){const response=await fetch(url,{credentials:"same-origin",cache:"no-store",headers:{"Accept":"application/json"}});const data=await response.json().catch(()=>({}));if(!response.ok){const error=new Error(data.error||"Não foi possível carregar as informações da comunidade.");error.status=response.status;throw error;}return data;}
 function link(username,label){const text=String(label||username||"").trim();if(!text)return document.createTextNode("—");if(!username)return document.createTextNode(text);const a=document.createElement("a");a.href="/profiles/"+encodeURIComponent(username);a.textContent=text;return a;}
 function empty(host,message){if(!host)return;host.replaceChildren();const p=document.createElement("p");p.className="empty-state";p.textContent=message;host.append(p);}
 function miniMember(member){const card=document.createElement("div");card.className="community-mini-person";const image=document.createElement("img");image.src=member.profile_photo_url||fallback;image.alt="Foto de "+(member.display_name||member.username||"membro");card.append(image,link(member.username,member.display_name));return card;}
 function formatDate(value){const date=new Date(value);return Number.isNaN(date.getTime())?"Não informado":new Intl.DateTimeFormat("pt-BR",{day:"2-digit",month:"2-digit",year:"numeric",timeZone:"America/Sao_Paulo"}).format(date);}
 function renderRecent(members){
  const host=$("newMemberGrid"),count=$("newMemberCount");if(!host||!count)return;
  const key="anitope:community:last-visit:"+id;let previous=0;try{previous=Number(localStorage.getItem(key))||0;}catch{}
  const started=Date.now(),recent=previous?members.filter(member=>{const joined=new Date(member.joined_at).getTime();return Number.isFinite(joined)&&joined>previous;}).sort((a,b)=>new Date(b.joined_at)-new Date(a.joined_at)):[];
  count.textContent=String(recent.length);host.replaceChildren();
  if(!recent.length)empty(host,previous?"Nenhum membro novo desde a sua última visita.":"Sua próxima visita mostrará quem entrou na comunidade.");
  else recent.slice(0,9).forEach(member=>host.append(miniMember(member)));
  window.addEventListener("pagehide",()=>{try{localStorage.setItem(key,String(started));}catch{}},{once:true});
 }
 async function renderRelated(community){
  const host=$("communityRelatedGrid");if(!host)return;
  try{const result=await api("/api/communities?view=public"),items=(result.communities||[]).filter(item=>item.id!==community.id&&item.visibility==="public"&&item.category===community.category).slice(0,9);host.replaceChildren();if(!items.length)return empty(host,"Nenhuma comunidade relacionada encontrada.");items.forEach(item=>{const card=document.createElement("div");card.className="community-mini-person";const image=document.createElement("img");image.src=item.image_url||fallback;image.alt="Imagem de "+item.name;const a=document.createElement("a");a.href="/community/"+encodeURIComponent(item.id);a.textContent=item.name;card.append(image,a);host.append(card);});}
  catch(error){empty(host,error.message);}
 }
 async function render(){
  try{
   const result=await api("/api/communities/"+encodeURIComponent(id)),community=result.community||{};document.title=community.name+" | Anitope Network";
   const image=$("communityProfileImage");if(image){image.src=community.image_url||fallback;image.alt="Imagem de "+(community.name||"comunidade");image.onerror=()=>{image.src=fallback;};}
   const name=$("communityProfileName");if(name)name.textContent=community.name||"Comunidade";
   const handle=$("communityProfileHandle");if(handle)handle.textContent=(community.category||"Comunidade")+" · "+({public:"Pública",private:"Privada",secret:"Secreta"}[community.visibility]||"Acesso");
   const count=$("communityProfileMemberCount");if(count)count.textContent="("+(Number(community.member_count)||0)+" membros)";
   $("detailCategory").textContent=community.category||"—";$("detailVisibility").textContent=({public:"Pública",private:"Privada",secret:"Secreta"})[community.visibility]||"—";$("detailCreatedAt").textContent=formatDate(community.created_at);
   $("detailOwner").replaceChildren(link(community.owner_username,community.owner_display_name));
   const moderators=$("detailModerators"),list=Array.isArray(community.moderators)?community.moderators:[];moderators.replaceChildren();
   if(!list.length)moderators.textContent="nenhum";else list.forEach((person,index)=>{if(index)moderators.append(document.createTextNode(", "));moderators.append(link(person.username,person.display_name));});
   const share=$("shareCommunity");if(share)share.dataset.communityUrl=location.origin+"/community/"+encodeURIComponent(community.id||id);
   if(community.visibility==="public"||community.is_member||community.is_owner){try{const members=await api("/api/communities/"+encodeURIComponent(id)+"/members");renderRecent(members.members||[]);}catch(error){empty($("newMemberGrid"),error.message);}}
   else empty($("newMemberGrid"),"A atividade dos membros é visível apenas para participantes.");
   await renderRelated(community);
  }catch(error){if(error.status===401){location.replace("/login.html");return;}const status=$("detailStatus");if(status){status.hidden=false;status.textContent=error.message;}}
 }
 $("shareCommunity")?.addEventListener("click",async event=>{
  const button=event.currentTarget,url=button.dataset.communityUrl||location.href,data={title:document.title,text:"Confira esta comunidade na Anitope Network.",url};button.disabled=true;
  try{if(navigator.share){await navigator.share(data);button.textContent="Compartilhado";}else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(url);button.textContent="Link copiado!";}else{window.prompt("Copie o link da comunidade:",url);button.textContent="Link pronto";}}
  catch(error){if(error.name!=="AbortError"){try{await navigator.clipboard.writeText(url);button.textContent="Link copiado!";}catch{button.textContent="Não foi possível compartilhar";}}}
  finally{button.disabled=false;window.setTimeout(()=>{button.textContent="compartilhar";},2200);}
 });
 render();
})();