(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const labels = {mail:"CORREIO",system:"SISTEMA",moderation:"MODERAÇÃO / DEV"};
  function node(tag,className,text){
    const el=document.createElement(tag);
    if(className)el.className=className;
    if(text!==undefined)el.textContent=String(text);
    return el;
  }
  function formatSentDate(value){
    const date=new Date(value);
    if(Number.isNaN(date.getTime()))return "data indisponível";
    const now=new Date();
    const dayStart=new Date(now.getFullYear(),now.getMonth(),now.getDate());
    const dateStart=new Date(date.getFullYear(),date.getMonth(),date.getDate());
    const days=Math.max(0,Math.round((dayStart-dateStart)/86400000));
    const relative=days===0?"hoje":days===1?"ontem":"há "+days+" dias";
    return String(date.getDate()).padStart(2,"0")+"/"+String(date.getMonth()+1).padStart(2,"0")+" "+String(date.getHours()).padStart(2,"0")+":"+String(date.getMinutes()).padStart(2,"0")+" ("+relative+")";
  }
  let accountMessages=[];
  let accountPage=1;
  let sitePage=1;
  const selectedMessages=new Set();
  const pageSize=10;
  function paginate(items,page,host,pager,render){
    const pages=Math.max(1,Math.ceil(items.length/pageSize));
    page=Math.min(Math.max(1,page),pages);
    host.replaceChildren();
    const slice=items.slice((page-1)*pageSize,page*pageSize);
    if(!slice.length)host.append(node("p","empty-state","Ainda não há correspondências nesta pasta."));
    else slice.forEach(render);
    pager.replaceChildren();
    const add=(label,target,disabled)=>{const b=node("button","",label);b.type="button";b.disabled=disabled;b.addEventListener("click",()=>{if(host.id==="mailAccountMessages"){accountPage=target;renderAccount();}else{sitePage=target;renderSite();}});pager.append(b);};
    add("<<",1,page===1);add("< anterior",page-1,page===1);
    pager.append(node("span","mail-page-status",page+" / "+pages));
    add("próxima >",page+1,page===pages);add(">>",pages,page===pages);
  }
  function renderAccount(){
    const host=byId("mailAccountMessages"),pager=byId("mailAccountPagination");
    if(!host||!pager)return;
    byId("mailAccountCount").textContent=String(accountMessages.length);
    paginate(accountMessages,accountPage,host,pager,message=>{
      const item=node("article","mail-update");
      const date=new Date(message.created_at);
      const meta=node("p","mail-update-meta",(message.message_type==="system"?"SISTEMA":message.message_type==="moderation"?"MODERAÇÃO":"CORREIO")+" · "+(Number.isNaN(date.getTime())?"":date.toLocaleString("pt-BR"))+" · "+(message.read_at?"Lida":"Não lida"));
      const sender=node("p","mail-update-meta","Remetente: "+(message.sender_name||"@anitope.network"));
      const heading=node("div","mail-message-heading");
      const checkbox=node("input","mail-message-select");checkbox.type="checkbox";checkbox.value=message.id;checkbox.checked=selectedMessages.has(message.id);checkbox.disabled=message.can_delete===false;checkbox.setAttribute("aria-label","Selecionar "+message.title);checkbox.addEventListener("change",()=>{if(checkbox.disabled)return;if(checkbox.checked)selectedMessages.add(message.id);else selectedMessages.delete(message.id);updateBulkControls();});
      heading.append(checkbox,node("h3","mail-update-title",message.title));item.append(heading,meta,sender);
      const body=node("div","mail-update-body");body.innerHTML=message.content||"";item.append(body);
      if(message.message_type==="report"){
        item.append(node("p","mail-update-meta","Conta denunciada: @"+message.report_target_username));
        item.append(node("p","mail-update-meta","Motivo: "+message.report_reason));
        if(message.report_status==="resolved"){
          item.append(node("p","mail-update-meta","Status: Revisada · Decisão: "+(message.report_resolution||"Revisada")));
          if(message.report_review_note)item.append(node("p","mail-update-body","Nota da moderação: "+message.report_review_note));
        }else{
          const note=node("textarea","","");note.maxLength=1000;note.placeholder="Observação da moderação (opcional)";item.append(note);
          const moderation=node("div","mail-update-actions");
          [["ban","Banir"],["suspend","Suspender"],["warn","Avisar"],["dismiss","Arquivar"]].forEach(([action,label])=>{
            const button=node("button","",label);button.type="button";
            button.addEventListener("click",async()=>{
              let days=7;
              if(action==="ban"&&!window.confirm("Banir permanentemente @"+message.report_target_username+"?"))return;
              if(action==="suspend"){const value=window.prompt("Duração da suspensão em dias:","7");if(value===null)return;days=Number.parseInt(value,10);if(!Number.isInteger(days)||days<1||days>365){window.alert("Informe um prazo entre 1 e 365 dias.");return;}}
              button.disabled=true;
              try{await api("/api/reports/"+encodeURIComponent(message.report_id)+"/review",{method:"POST",body:JSON.stringify({action,days,note:note.value})});await loadMessages();}
              catch(error){button.disabled=false;window.alert(error.message||"Não foi possível revisar a denúncia.");}
            });
            moderation.append(button);
          });
          item.append(moderation);
        }
      }
      const actions=node("div","mail-update-actions");
      if(!message.read_at){
        const read=node("button","","Marcar como lida");read.type="button";read.addEventListener("click",async()=>{read.disabled=true;try{await api("/api/mail/messages/"+encodeURIComponent(message.id)+"/read",{method:"POST",body:"{}"});await loadMessages();}catch(error){read.disabled=false;window.alert(error.message);}});actions.append(read);
      }
      if(message.message_type!=="report"){
        const del=node("button","","Apagar");del.type="button";del.addEventListener("click",async()=>{if(!window.confirm("Apagar esta correspondência da sua caixa?"))return;del.disabled=true;try{await api("/api/mail/messages/"+encodeURIComponent(message.id),{method:"DELETE"});await loadMessages();}catch(error){del.disabled=false;window.alert(error.message||"Não foi possível apagar.");}});actions.append(del);
      }
      if(actions.childNodes.length)item.append(actions);
      host.append(item);
    });
    updateBulkControls();
  }
  function updateBulkControls(){const button=byId("mailDeleteSelected");if(button)button.disabled=selectedMessages.size===0;}
  async function loadSummaryUnreadCount(){
    const counter=byId("summaryMailUnreadCount");
    if(!counter)return;
    try{
      const data=await api("/api/mail/messages",{cache:"no-store"});
      const messages=Array.isArray(data.messages)?data.messages:[];
      counter.textContent=String(Number.isFinite(Number(data.unreadCount))?Number(data.unreadCount):messages.filter(message=>!message.read_at).length);
    }catch{
      counter.textContent="—";
    }
  }
  window.addEventListener("focus",loadSummaryUnreadCount);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)loadSummaryUnreadCount();});
  async function loadMessages(){
    const host=byId("mailPrivateMessages");if(!host)return;
    try{const data=await api("/api/mail/messages",{cache:"no-store"});accountMessages=Array.isArray(data.messages)?data.messages:[];accountPage=1;selectedMessages.clear();renderAccount();}
    catch(error){byId("mailAccountMessages").replaceChildren(node("p","error","Não foi possível carregar sua correspondência: "+(error.message||"erro desconhecido")));}
  }
  async function loadSentMessages(){
    const host=byId("mailSentMessages");
    if(!host)return;
    try{
      const data=await api("/api/mail/sent",{cache:"no-store"});
      const messages=Array.isArray(data.messages)?data.messages:[];
      host.replaceChildren();
      if(!messages.length){host.append(node("p","empty-state","Você ainda não enviou mensagens."));return;}
      messages.forEach(message=>{
        const item=node("article","mail-update");
        item.dataset.createdAt=message.created_at||"";
        const title=node("h3","mail-update-title",message.title);
        const type=labels[message.message_type]||"CORREIO";
        const meta=node("p","mail-update-meta",type+" · "+formatSentDate(message.created_at)+" · "+(message.read_at?"Lida pelo destinatário":"Ainda não lida"));
        const recipient=node("p","mail-update-meta","Destinatário: @"+message.recipient_username);
        const body=node("p","mail-update-body",message.content);
        const actions=node("div","mail-update-actions");
        const remove=node("button","","Apagar");remove.type="button";
        remove.addEventListener("click",async()=>{
          if(!window.confirm("Apagar esta mensagem da pasta Enviados? A cópia do destinatário será preservada."))return;
          remove.disabled=true;
          try{await api("/api/mail/sent/"+encodeURIComponent(message.id),{method:"DELETE"});await loadSentMessages();}
          catch(error){remove.disabled=false;window.alert(error.message||"Não foi possível apagar a mensagem.");}
        });
        actions.append(remove);
        item.append(title,meta,recipient,body,actions);
        host.append(item);
      });
    }catch(error){
      host.replaceChildren(node("p","error","Não foi possível carregar as mensagens enviadas: "+(error.message||"erro desconhecido")));
    }
  }
  let siteUpdates=[];
  function renderSite(){
    const host=byId("mailSiteUpdates"),pager=byId("mailSitePagination");if(!host||!pager)return;
    if(!siteUpdates.length){host.replaceChildren(node("p","empty-state","Ainda não há atualizações publicadas no Anitope Network."));pager.replaceChildren(node("span","mail-page-status","0 atualizações"));return;}
    paginate(siteUpdates,sitePage,host,pager,update=>{
      const item=node("article","mail-update");
      const head=node("div","mail-update-head");
      head.append(node("h3","mail-update-title",update.title));
      const date=new Date(update.edited_at||update.created_at);
      head.append(node("p","mail-update-meta","Atualização do Site · "+(update.author_name||"ANITOPE NETWORK")+" · "+(Number.isNaN(date.getTime())?"":date.toLocaleString("pt-BR"))));
      const body=node("div","mail-update-body");body.innerHTML=update.content||"";item.append(head,body);
      if(window.currentUser?.dev===true){
        const actions=node("div","mail-update-actions");
        const edit=node("button","","Editar");edit.type="button";edit.addEventListener("click",()=>{
          const sendTab=byId("mailMainTabs")?.querySelector('[data-mail-folder="send"]');
          if(!sendTab)return;
          sendTab.click();
          byId("mailComposerHeading").textContent="Editar atualização";
          byId("mailUpdateSubmit").textContent="Salvar edição";
          byId("mailUpdateCancel").hidden=false;
          byId("mailUpdateCategory").value=update.category||"site";
          byId("mailUpdateTitle").value=update.title||"";
          byId("mailUpdateContent").innerHTML=update.content||"";
          byId("mailUpdateFeedback").textContent="Editando comunicado.";
          if(typeof editingMailUpdateId!=="undefined")editingMailUpdateId=update.id;
          byId("mailDevComposer").scrollIntoView({behavior:"smooth",block:"start"});
        });
        const del=node("button","","Excluir");del.type="button";del.addEventListener("click",async()=>{if(!window.confirm("Excluir esta atualização do site para todos?"))return;del.disabled=true;try{await api("/api/mail/updates/"+encodeURIComponent(update.id),{method:"DELETE"});await loadSiteUpdates();}catch(error){del.disabled=false;window.alert(error.message);}});
        actions.append(edit,del);item.append(actions);
      }
    });
  }
  async function loadSiteUpdates(){
    try{const data=await api("/api/mail/updates",{cache:"no-store"});siteUpdates=Array.isArray(data.updates)?data.updates:[];sitePage=Math.min(sitePage,Math.max(1,Math.ceil(siteUpdates.length/pageSize)));renderSite();}
    catch(error){byId("mailSiteUpdates").replaceChildren(node("p","error",error.message||"Não foi possível carregar as atualizações do site."));}
  }
  function setupBulkSelection(){
    byId("mailSelectAll")?.addEventListener("click",()=>{accountMessages.forEach(message=>{if(message.can_delete!==false)selectedMessages.add(message.id);});renderAccount();});
    byId("mailSelectNone")?.addEventListener("click",()=>{selectedMessages.clear();renderAccount();});
    byId("mailDeleteSelected")?.addEventListener("click",async()=>{
      const ids=[...selectedMessages];if(!ids.length)return;
      if(!window.confirm("Apagar "+ids.length+" correspondência(s) selecionada(s) da sua caixa?"))return;
      const button=byId("mailDeleteSelected");button.disabled=true;
      try{for(const id of ids)await api("/api/mail/messages/"+encodeURIComponent(id),{method:"DELETE"});selectedMessages.clear();await loadMessages();}
      catch(error){window.alert(error.message||"Não foi possível apagar todas as correspondências.");await loadMessages();}
      finally{updateBulkControls();}
    });
  }
  function setupMainTabs(){
    const tabs=byId("mailMainTabs");if(!tabs||tabs.dataset.bound==="true")return;tabs.dataset.bound="true";
    const selectTab=folder=>{
      const tab=tabs.querySelector('[data-mail-folder="'+folder+'"]');
      if(!tab||tab.hidden)return;
      tabs.querySelectorAll("[data-mail-folder]").forEach(button=>{
        const active=button===tab;
        button.classList.toggle("active",active);
        button.setAttribute("aria-selected",String(active));
      });
      document.querySelectorAll("[data-mail-folder-panel]").forEach(panel=>{
        panel.hidden=panel.dataset.mailFolderPanel!==folder;
      });
      const sending=folder==="send";
      ["mailPrivateComposer","mailDevComposer"].forEach(id=>{
        const composer=byId(id);
        if(composer)composer.open=sending;
      });
      if(folder==="sent")loadSentMessages();
    };
    const requestedFolder=new URLSearchParams(location.search).get("folder");
    tabs.addEventListener("click",event=>{
      const button=event.target.closest("[data-mail-folder]");
      if(button){selectTab(button.dataset.mailFolder);if(button.dataset.mailFolder==="site")loadSiteUpdates();}
    });
    tabs.addEventListener("click",event=>{
      const button=event.target.closest("[data-mail-folder='send']");
      if(button)byId("mailDevComposer")?.scrollIntoView({behavior:"smooth",block:"start"});
    });
    byId("mailUpdatesList")?.addEventListener("click",event=>{
      const button=event.target.closest("button");
      if(button&&button.textContent.trim()==="Editar")selectTab("send");
    });
    selectTab("account");
    if(requestedFolder==="site")selectTab("site");
    window.selectMailFolder=selectTab;
  }
  async function revealDevComposer(){
    try{
      const session=await api("/api/auth/me",{cache:"no-store"});
      if(session.user?.dev){
        if(byId("mailPrivateComposer"))byId("mailPrivateComposer").hidden=false;
        if(byId("mailDevComposer"))byId("mailDevComposer").hidden=false;
        ["sent","send"].forEach(folder=>{
          const tab=byId("mailMainTabs")?.querySelector('[data-mail-folder="'+folder+'"]');
          if(tab)tab.hidden=false;
        });
      }
    }catch{}
  }
  const form=byId("mailPrivateForm");
  if(form){
    form.addEventListener("submit",async event=>{
      event.preventDefault();
      const button=form.querySelector('button[type="submit"]'),feedback=byId("mailPrivateFeedback");
      button.disabled=true;feedback.textContent="Enviando...";
      try{
        await api("/api/mail/messages",{method:"POST",body:JSON.stringify({
          recipientUsername:byId("mailPrivateRecipient").value,
          title:byId("mailPrivateTitle").value,
          content:byId("mailPrivateContent").value,
          messageType:byId("mailPrivateType").value
        })});
        form.reset();feedback.textContent="Mensagem enviada.";await loadSentMessages();
      }catch(error){feedback.textContent=error.message||"Não foi possível enviar a mensagem.";}
      finally{button.disabled=false;}
    });
  }
  window.reloadMailSiteUpdates=loadSiteUpdates;
  window.showPublishedMailUpdate=update=>{
    if(!update||typeof update.id!=="string")return false;
    siteUpdates=[update,...siteUpdates.filter(item=>item.id!==update.id)];
    siteUpdates.sort((a,b)=>new Date(b.edited_at||b.created_at||0)-new Date(a.edited_at||a.created_at||0));
    sitePage=1;
    renderSite();
    window.selectMailFolder?.("site");
    return true;
  };
  setupMainTabs();
  setupBulkSelection();
  loadSiteUpdates();
  revealDevComposer();
  loadMessages();
  loadSummaryUnreadCount();
})();
