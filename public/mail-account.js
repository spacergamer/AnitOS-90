(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const escapeText = value => String(value ?? "");
  function node(tag, className, text) {
    const el=document.createElement(tag);
    if(className)el.className=className;
    if(text!==undefined)el.textContent=text;
    return el;
  }
  async function loadAccount() {
    const status=byId("mailAccountStatus"),contact=byId("mailSiteContact");
    if(!status)return;
    try {
      const data=await api("/api/mail/account",{cache:"no-store"});
      const a=data.account||{};
      status.replaceChildren();
      const rows=[
        ["Usuário","@"+escapeText(a.username)],
        ["Situação",a.status==="active"?"Ativa":a.status==="suspended"?"Suspensa":a.status==="banned"?"Banida":escapeText(a.status)],
        ["Cadastro",a.createdAt?new Date(a.createdAt).toLocaleDateString("pt-BR"):"Indisponível"],
        ["Credenciais","username e senha "+(a.credentialsReady?"configurados":"pendentes")],
        ["Login externo",a.externalLogin?.available?"Vinculado":a.externalLogin?.message||"Não informado"]
      ];
      rows.forEach(([label,value])=>{
        const p=node("p","mail-update-meta");
        const strong=node("strong","",label+": ");
        p.append(strong,document.createTextNode(value));
        status.append(p);
      });
      if(a.suspendedUntil)status.append(node("p","mail-update-meta","Suspensão até: "+new Date(a.suspendedUntil).toLocaleString("pt-BR")));
      if(data.siteContact){
        contact.hidden=false;
        contact.textContent="Contato do site: "+data.siteContact;
      }else contact.hidden=true;
    } catch(error) {
      status.replaceChildren(node("p","error","Não foi possível carregar os dados da conta: "+(error.message||"erro desconhecido")));
    }
  }
  async function loadMessages() {
    const host=byId("mailPrivateMessages");
    if(!host)return;
    try {
      const data=await api("/api/mail/messages",{cache:"no-store"});
      const messages=Array.isArray(data.messages)?data.messages:[];
      host.replaceChildren();
      if(!messages.length){host.append(node("p","empty-state","Você ainda não recebeu mensagens privadas."));return;}
      messages.forEach(message=>{
        const item=node("article","mail-update");
        const title=node("h3","mail-update-title",message.title);
        const meta=node("p","mail-update-meta",(message.message_type==="security"?"SEGURANÇA":message.message_type==="account"?"CONTA":"GERAL")+" · "+new Date(message.created_at).toLocaleString("pt-BR")+" · "+(message.read_at?"Lida":"Não lida"));
        const body=node("p","mail-update-body",message.content);
        item.append(title,meta,body);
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
    } catch(error) {
      host.replaceChildren(node("p","error","Não foi possível carregar suas mensagens: "+(error.message||"erro desconhecido")));
    }
  }
  const passwordForm=byId("mailPasswordForm");
  if(passwordForm){
    passwordForm.addEventListener("submit",async event=>{
      event.preventDefault();
      const button=passwordForm.querySelector('button[type="submit"]'),feedback=byId("mailPasswordFeedback");
      button.disabled=true;feedback.textContent="Atualizando senha...";
      try{
        const result=await api("/api/auth/password/change",{method:"POST",body:JSON.stringify({
          currentPassword:byId("mailCurrentPassword").value,
          newPassword:byId("mailNewPassword").value,
          confirmPassword:byId("mailConfirmPassword").value
        })});
        passwordForm.reset();
        feedback.textContent=result.message||"Senha alterada.";
      }catch(error){feedback.textContent=error.message||"Não foi possível alterar a senha.";}
      finally{button.disabled=false;}
    });
  }
  const form=byId("mailPrivateForm");
  if(form){
    if(typeof currentUser!=="undefined"&&currentUser?.dev)byId("mailPrivateComposer").hidden=false;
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
        form.reset();feedback.textContent="Mensagem enviada.";
      }catch(error){feedback.textContent=error.message||"Não foi possível enviar a mensagem.";}
      finally{button.disabled=false;}
    });
  }
  loadAccount();
  loadMessages();
})();
