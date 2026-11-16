"use strict";
(() => {
 const parts=location.pathname.split("/").filter(Boolean);
 if(parts.length!==2||parts[0]!=="community")return;
 const grid=document.querySelector(".dashboard-grid"),community=document.getElementById("communityProfilePanel"),user=document.getElementById("userProfilePanel"),main=document.getElementById("communityDetail"),collection=document.getElementById("communityCollection"),explore=document.getElementById("communityExploreSidebar"),sidebar=document.getElementById("communityDetailSidebar");
 if(!grid||!community||!user||!main||!collection||!sidebar)return;
 grid.classList.add("community-detail-layout");user.hidden=true;community.hidden=false;main.hidden=false;collection.hidden=true;sidebar.hidden=false;if(explore)explore.hidden=true;
 const status=document.getElementById("detailStatus");
 const notice=message=>{if(status){status.hidden=false;status.textContent=message;}};
 document.getElementById("inviteCommunityFriends")?.addEventListener("click",()=>notice("O convite de amigos será disponibilizado em uma próxima etapa."));
 document.getElementById("reportCommunityAbuse")?.addEventListener("click",()=>notice("A denúncia de comunidades será disponibilizada em uma próxima etapa."));
 const actions=document.getElementById("detailActions");
 if(actions){const normalize=()=>actions.querySelectorAll("button").forEach(button=>{if(button.textContent.trim()==="Sair da comunidade")button.textContent="deixar comunidade";});new MutationObserver(normalize).observe(actions,{childList:true,subtree:true,characterData:true});normalize();}
 const members=document.getElementById("detailMembers"),showAll=document.getElementById("showAllCommunityMembers"),count=document.getElementById("detailMemberCount");
 function updatePreview(){
  if(!members||!showAll)return;
  const cards=[...members.children].filter(node=>node.classList?.contains("album-item")),expanded=members.classList.contains("is-expanded");
  cards.forEach((card,index)=>{card.hidden=!expanded&&index>=9;});
  showAll.hidden=cards.length<=9;
  showAll.textContent=expanded?"mostrar menos":"ver todos ("+(count?.textContent.replace(/\D/g,"")||cards.length)+") >>";
 }
 showAll?.addEventListener("click",()=>{members.classList.toggle("is-expanded");updatePreview();});
 if(members){new MutationObserver(updatePreview).observe(members,{childList:true});updatePreview();}
 const anchors=[...community.querySelectorAll("[data-community-anchor]")];
 anchors.forEach(anchor=>anchor.addEventListener("click",()=>anchors.forEach(item=>item.classList.toggle("active",item===anchor))));
})();