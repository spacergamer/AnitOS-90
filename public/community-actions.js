(function(){
  const actions=document.getElementById("detailActions");
  if(!actions)return;
  const addDeleteButton=()=>{
    const isOwner=[...actions.querySelectorAll("span")].some(node=>node.textContent==="Você é o criador desta comunidade.");
    if(!isOwner||actions.querySelector("[data-delete-community]"))return;
    const button=document.createElement("button");
    button.className="win-button";
    button.type="button";
    button.dataset.deleteCommunity="true";
    button.textContent="Excluir comunidade";
    button.addEventListener("click",async()=>{
      if(!window.confirm("Tem certeza de que deseja excluir esta comunidade? Esta ação é permanente e remove todos os membros e solicitações de entrada."))return;
      button.disabled=true;
      try{
        const id=decodeURIComponent(location.pathname.split("/")[2]||"");
        const response=await fetch("/api/communities/"+encodeURIComponent(id),{method:"DELETE",credentials:"same-origin",headers:{"Content-Type":"application/json"}});
        const result=await response.json().catch(()=>({}));
        if(!response.ok)throw new Error(result.error||"Não foi possível excluir a comunidade.");
        location.replace("/community");
      }catch(error){
        const status=document.getElementById("detailStatus");
        if(status){status.hidden=false;status.textContent=error.message;}
        button.disabled=false;
      }
    });
    actions.append(button);
  };
  new MutationObserver(addDeleteButton).observe(actions,{childList:true,subtree:true,characterData:true});
  addDeleteButton();
})();
