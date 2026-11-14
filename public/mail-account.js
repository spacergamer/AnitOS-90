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
  async function loadMessages(){
    const host=byId("mailPrivateMessages");
    if(!host)return;
    try{
      const data=await api("/api/mail/messages",{cache:"no-store"});
      const messages=Array.isArray(data.messages)?data.messages:[];
      host.replaceChildren();
      if(!messages.length){host.append(node("p","empty-state","Sua caixa de entrada está vazia."));return;}
      messages.forEach(message=>{
        const item=node("article","mail-update");
        item.dataset.createdAt=message.created_at||"";
        const title=node("h3","mail-update-title",message.title);
        const type=labels[message.message_type]||(message.message_type==="report"?"DENÚNCIA":"CORREIO");
        const date=new Date(message.created_at).toLocaleString("pt-BR");
        const meta=node("p","mail-update-meta",type+" · "+date+" · "+(message.read_at?"Lida":"Não lida"));
        const sender=node("p","mail-update-meta","Remetente: "+(message.sender_name||"ANITOPE NETWORK"));
        const body=node("p","mail-update-body",message.content);
        item.append(title,meta,sender,body);
        if(message.message_type==="report"){
          item.append(node("p","mail-update-meta","Conta denunciada: @"+message.report_target_username));
          item.append(node("p","mail-update-meta","Motivo: "+message.report_reason));
          if(message.report_status==="resolved"){
            const resolution={ban:"Banimento",suspend:"Suspensão",warn:"Aviso",dismiss:"Arquivada"}[message.report_resolution]||message.report_resolution||"Revisada";
            item.append(node("p","mail-update-meta","Status: Revisada · Decisão: "+resolution+(message.report_reviewer_username?" · DEV: @"+message.report_reviewer_username:"")));
            if(message.report_review_note)item.append(node("p","mail-update-body","Nota da moderação: "+message.report_review_note));
          }else{
            const note=node("textarea","","");
            note.maxLength=1000;note.placeholder="Observação da moderação (opcional)";note.setAttribute("aria-label","Observação da moderação");
            item.append(note);
            const actions=node("div","mail-update-actions");
            const run=async(action,days=7)=>{
              if(action==="ban"&&!window.confirm("Banir permanentemente @"+message.report_target_username+"?"))return;
              const buttons=[...actions.querySelectorAll("button")];buttons.forEach(button=>button.disabled=true);
              try{
                await api("/api/reports/"+encodeURIComponent(message.report_id)+"/review",{method:"POST",body:JSON.stringify({action,days,note:note.value})});
                await loadMessages();
              }catch(error){window.alert(error.message||"Não foi possível revisar a denúncia.");buttons.forEach(button=>button.disabled=false);}
            };
            [["ban","Banir"],["suspend","Suspender"],["warn","Avisar"],["dismiss","Arquivar"]].forEach(([action,label])=>{
              const button=node("button","",label);button.type="button";
              button.addEventListener("click",()=>{
                if(action!=="suspend")return run(action);
                const input=window.prompt("Duração da suspensão em dias:","7");
                if(input===null)return;
                const days=Number.parseInt(input,10);
                if(!Number.isInteger(days)||days<1||days>365){window.alert("Informe um prazo entre 1 e 365 dias.");return;}
                run(action,days);
              });
              actions.append(button);
            });
            item.append(actions);
          }
        }
        if(!message.read_at){
          const button=node("button","","Marcar como lida");
          button.type="button";
          button.addEventListener("click",async()=>{
            button.disabled=true;
            try{await api("/api/mail/messages/"+encodeURIComponent(message.id)+"/read",{method:"POST",body:"{}"});await loadMessages();}
            catch(error){button.disabled=false;window.alert(error.message||"Não foi possível atualizar a mensagem.");}
          });
          item.append(button);
        }
        host.append(item);
      });
    }catch(error){
      host.replaceChildren(node("p","error","Não foi possível carregar sua caixa de entrada: "+(error.message||"erro desconhecido")));
    }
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
        const date=new Date(message.created_at).toLocaleString("pt-BR");
        const type=labels[message.message_type]||"CORREIO";
        const meta=node("p","mail-update-meta",type+" · "+date+" · "+(message.read_at?"Lida pelo destinatário":"Ainda não lida"));
        const recipient=node("p","mail-update-meta","Destinatário: @"+message.recipient_username);
        const body=node("p","mail-update-body",message.content);
        item.append(title,meta,recipient,body);
        host.append(item);
      });
    }catch(error){
      host.replaceChildren(node("p","error","Não foi possível carregar as mensagens enviadas: "+(error.message||"erro desconhecido")));
    }
  }
  function reorderMailSectionsByNewest(){
    const publicSection=document.querySelector(".mail-public-updates");
    const mailPanel=byId("mailPanel");
    const publicCards=[...(byId("mailUpdatesList")?.querySelectorAll("article.mail-update")||[])];
    const inboxCards=[...(byId("mailPrivateMessages")?.querySelectorAll("article.mail-update")||[])];
    const newest=cards=>cards.reduce((latest,card)=>{
      const value=Date.parse(card.dataset.createdAt||card.querySelector("time")?.dateTime||"");
      return Number.isFinite(value)?Math.max(latest,value):latest;
    },0);
    const publicTime=newest(publicCards),inboxTime=newest(inboxCards);
    if(!publicSection||!mailPanel||!publicTime||!inboxTime)return;
    const parent=mailPanel.parentElement;
    if(parent!==publicSection.parentElement)return;
    if(publicTime>=inboxTime)parent.insertBefore(publicSection,mailPanel);
    else parent.insertBefore(mailPanel,publicSection);
  }
  function watchMailSectionOrder(){
    const targets=[byId("mailUpdatesList"),byId("mailPrivateMessages")].filter(Boolean);
    if(!targets.length||typeof MutationObserver==="undefined")return;
    const observer=new MutationObserver(reorderMailSectionsByNewest);
    targets.forEach(target=>observer.observe(target,{childList:true,subtree:true}));
    reorderMailSectionsByNewest();
  }
  watchMailSectionOrder();
  function setupDevTabs(){
    const tabs=byId("mailDevTabs");
    if(!tabs||tabs.dataset.bound==="true")return;
    tabs.dataset.bound="true";
    const selectTab=name=>{
      tabs.querySelectorAll("[data-mail-dev-tab]").forEach(button=>{
        const active=button.dataset.mailDevTab===name;
        button.classList.toggle("active",active);
        button.setAttribute("aria-selected",String(active));
      });
      document.querySelectorAll("[data-mail-dev-panel]").forEach(panel=>{
        panel.hidden=panel.dataset.mailDevPanel!==name;
      });
      const sending=name==="send";
      ["mailPrivateComposer","mailDevComposer"].forEach(id=>{
        const composer=byId(id);
        if(composer)composer.open=sending;
      });
      if(name==="sent")loadSentMessages();
    };
    tabs.addEventListener("click",event=>{
      const button=event.target.closest("[data-mail-dev-tab]");
      if(button)selectTab(button.dataset.mailDevTab);
    });
    byId("mailUpdatesList")?.addEventListener("click",event=>{
      const button=event.target.closest("button");
      if(button&&button.textContent.trim()==="Editar")selectTab("send");
    });
    selectTab("updates");
  }
  async function revealDevComposer(){
    try{
      const session=await api("/api/auth/me",{cache:"no-store"});
      if(session.user?.dev){
        if(byId("mailPrivateComposer"))byId("mailPrivateComposer").hidden=false;
        if(byId("mailDevComposer"))byId("mailDevComposer").hidden=false;
        if(byId("mailDevTabs"))byId("mailDevTabs").hidden=false;
        setupDevTabs();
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
  revealDevComposer();
  loadMessages();
})();
