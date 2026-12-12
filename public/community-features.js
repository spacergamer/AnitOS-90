"use strict";
(() => {
  const parts=location.pathname.split("/").filter(Boolean);
  if(parts.length!==2||parts[0]!=="community")return;
  const id=decodeURIComponent(parts[1]),$=name=>document.getElementById(name);
  async function api(url,options={}){
    const response=await fetch(url,{credentials:"same-origin",cache:"no-store",...options,headers:{"Accept":"application/json",...(options.body?{"Content-Type":"application/json"}:{}),...(options.headers||{})}});
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(data.error||"Não foi possível concluir a operação.");
    return data;
  }
  function el(tag,cls,text){const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;}
  function action(label,fn){const node=el("button","win-button",label);node.type="button";node.addEventListener("click",fn);return node;}
  function empty(host,message){host.replaceChildren(el("p","community-feature-empty",message));}
  function dateLabel(value){const date=new Date(value);return Number.isNaN(date.getTime())?"Data não informada":new Intl.DateTimeFormat("pt-BR",{dateStyle:"short",timeStyle:"short"}).format(date);}
  function feedback(form,message){const node=form.querySelector(".community-feature-feedback");if(node)node.textContent=message||"";}
  function addPanelHeading(host,title,description){host.append(el("h2","section-heading",title));if(description)host.append(el("p","community-feature-muted",description));}
  function makeForm(host,title){const form=el("form","community-feature-form");form.append(el("strong","",title));host.append(form);return form;}
  function addInput(form,labelText,options={}){const label=el("label","",labelText),input=document.createElement(options.multiline?"textarea":"input");if(options.type)input.type=options.type;if(options.placeholder)input.placeholder=options.placeholder;if(options.maxLength)input.maxLength=options.maxLength;if(options.required)input.required=true;if(options.min)input.min=options.min;label.append(input);form.append(label);return input;}
  async function loadEvents(canInteract,ownerId,userId){
    const panel=$("communityEventsPanel"),host=panel?.querySelector(".orkut-box-content");if(!host)return;
    host.replaceChildren();addPanelHeading(host,"Eventos da comunidade","Organize encontros, sessões e atividades com os participantes.");
    if(canInteract){
      const form=makeForm(host,"Criar evento"),title=addInput(form,"Nome do evento",{placeholder:"Ex.: Encontro da comunidade",maxLength:120,required:true}),when=addInput(form,"Data e horário",{type:"datetime-local",required:true}),place=addInput(form,"Local ou plataforma",{placeholder:"Opcional",maxLength:180}),description=addInput(form,"Descrição",{multiline:true,placeholder:"Informações sobre o evento",maxLength:2000});
      const submit=el("button","primary-button","Criar evento"),feedbackNode=el("p","community-feature-feedback");submit.type="submit";form.append(submit,feedbackNode);
      form.addEventListener("submit",async event=>{event.preventDefault();submit.disabled=true;try{await api("/api/communities/"+encodeURIComponent(id)+"/events",{method:"POST",body:JSON.stringify({title:title.value,startsAt:new Date(when.value).toISOString(),location:place.value,description:description.value})});await loadEvents(canInteract,ownerId,userId);}catch(error){feedback(form,error.message);submit.disabled=false;}});
    }
    const list=el("div","community-feature-stack");host.append(list);
    try{
      const result=await api("/api/communities/"+encodeURIComponent(id)+"/events");
      if(!result.events?.length)return empty(list,"Nenhum evento foi agendado por enquanto.");
      result.events.forEach(item=>{
        const card=el("article","community-feature-card");card.append(el("h3","",item.title),el("p","community-feature-event-date",dateLabel(item.starts_at)),el("p","community-feature-meta",(item.author_name||item.username||"Membro")+(item.location?" · "+item.location:"")));
        if(item.description)card.append(el("p","",item.description));
        const controls=el("div","community-feature-form-actions");
        const going=action(item.my_status==="going"?"Você vai participar":"Vou participar",async()=>{going.disabled=true;try{await api("/api/communities/"+encodeURIComponent(id)+"/events/"+encodeURIComponent(item.id)+"/rsvp",{method:"POST",body:JSON.stringify({status:"going"})});await loadEvents(canInteract,ownerId,userId);}catch(error){going.title=error.message;going.disabled=false;}});
        const interested=action(item.my_status==="interested"?"Você tem interesse":"Tenho interesse",async()=>{interested.disabled=true;try{await api("/api/communities/"+encodeURIComponent(id)+"/events/"+encodeURIComponent(item.id)+"/rsvp",{method:"POST",body:JSON.stringify({status:"interested"})});await loadEvents(canInteract,ownerId,userId);}catch(error){interested.title=error.message;interested.disabled=false;}});
        const cancel=action("Cancelar presença",async()=>{cancel.disabled=true;try{await api("/api/communities/"+encodeURIComponent(id)+"/events/"+encodeURIComponent(item.id)+"/rsvp",{method:"POST",body:JSON.stringify({status:"not_going"})});await loadEvents(canInteract,ownerId,userId);}catch(error){cancel.title=error.message;cancel.disabled=false;}});
        going.disabled=!canInteract;interested.disabled=!canInteract;cancel.disabled=!canInteract||!item.my_status;
        controls.append(going,interested,cancel,el("span","community-feature-pill",Number(item.going_count||0)+" confirmado(s)"));card.append(controls);
        if(canInteract&&(item.is_creator||ownerId===userId)){card.append(action("Excluir evento",async()=>{if(!window.confirm("Excluir este evento?"))return;try{await api("/api/communities/"+encodeURIComponent(id)+"/events/"+encodeURIComponent(item.id),{method:"DELETE"});await loadEvents(canInteract,ownerId,userId);}catch(error){window.alert(error.message);}}));}
        list.append(card);
      });
    }catch(error){empty(list,error.message);}
  }
  async function loadTestimonials(canInteract){
    const panel=$("communityTestimonialsPanel"),host=panel?.querySelector(".orkut-box-content");if(!host)return;
    host.replaceChildren();addPanelHeading(host,"Depoimentos da comunidade","Deixe uma mensagem para registrar sua experiência com este espaço.");
    if(canInteract){
      const form=makeForm(host,"Escrever depoimento"),content=addInput(form,"Sua mensagem",{multiline:true,placeholder:"O que esta comunidade representa para você?",maxLength:1000,required:true}),submit=el("button","primary-button","Publicar depoimento"),feedbackNode=el("p","community-feature-feedback");submit.type="submit";form.append(submit,feedbackNode);
      form.addEventListener("submit",async event=>{event.preventDefault();submit.disabled=true;try{await api("/api/communities/"+encodeURIComponent(id)+"/testimonials",{method:"POST",body:JSON.stringify({content:content.value})});await loadTestimonials(canInteract);}catch(error){feedback(form,error.message);submit.disabled=false;}});
    }
    const list=el("div","community-feature-stack");host.append(list);
    try{
      const result=await api("/api/communities/"+encodeURIComponent(id)+"/testimonials");
      if(!result.testimonials?.length)return empty(list,"Ainda não há depoimentos nesta comunidade.");
      result.testimonials.forEach(item=>{const card=el("article","community-feature-testimonial");card.append(el("p","",item.content),el("small","",item.author_name||item.username||"Membro"),el("small","community-feature-meta",dateLabel(item.created_at)));list.append(card);});
    }catch(error){empty(list,error.message);}
  }
  async function init(){
    try{
      const [me,info]=await Promise.all([api("/api/auth/me"),api("/api/communities/"+encodeURIComponent(id))]);
      const community=info.community||{},userId=me.user?.id||null,canInteract=!!(community.is_member||community.is_owner);
      await Promise.all([loadEvents(canInteract,community.owner_id,userId),loadTestimonials(canInteract)]);
    }catch(error){
      ["communityEventsPanel","communityTestimonialsPanel"].forEach(id=>{const host=$(id)?.querySelector(".orkut-box-content");if(host)empty(host,error.message);});
    }
  }
  init();
})();