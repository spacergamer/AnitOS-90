"use strict";
(() => {
  const form=document.getElementById("supportForm");
  const feedback=document.getElementById("supportFeedback");
  const submit=document.getElementById("supportSubmit");
  if(!form||!feedback||!submit)return;
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    if(!form.reportValidity())return;
    const payload={
      name:form.elements.namedItem("name").value,
      email:form.elements.namedItem("email").value,
      subject:form.elements.namedItem("subject").value,
      message:form.elements.namedItem("message").value,
      website:form.elements.namedItem("website").value
    };
    submit.disabled=true;
    feedback.className="support-feedback";
    feedback.textContent="Enviando solicitação...";
    try{
      const response=await fetch("/api/support/requests",{
        method:"POST",
        credentials:"same-origin",
        cache:"no-store",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify(payload)
      });
      const result=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(result.error||"Não foi possível enviar a solicitação.");
      form.reset();
      feedback.classList.add("success");
      feedback.textContent=result.message||"Solicitação recebida. Obrigado por entrar em contato.";
    }catch(error){
      feedback.classList.add("error");
      feedback.textContent=error.message||"Falha de conexão. Tente novamente.";
    }finally{
      submit.disabled=false;
    }
  });
})();
