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
  function saoPauloDateTimeToIso(value){
    const match=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(String(value||""));
    if(!match)throw new Error("Informe uma data e horário válidos.");
    const [year,month,day,hour,minute]=match.slice(1).map(Number);
    const targetUtc=Date.UTC(year,month-1,day,hour,minute,0);
    let utc=targetUtc;
    const formatter=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"});
    for(let attempt=0;attempt<3;attempt++){
      const parts=Object.fromEntries(formatter.formatToParts(new Date(utc)).filter(part=>part.type!=="literal").map(part=>[part.type,Number(part.value)]));
      const representedUtc=Date.UTC(parts.year,parts.month-1,parts.day,parts.hour,parts.minute,parts.second);
      const correction=targetUtc-representedUtc;
      if(correction===0)break;
      utc+=correction;
    }
    const check=Object.fromEntries(formatter.formatToParts(new Date(utc)).filter(part=>part.type!=="literal").map(part=>[part.type,Number(part.value)]));
    if(check.year!==year||check.month!==month||check.day!==day||check.hour!==hour||check.minute!==minute)throw new Error("Esse horário não existe no fuso de Brasília.");
    return new Date(utc).toISOString();
  }
  function dateLabel(value){const date=new Date(value);return Number.isNaN(date.getTime())?"Data não informada":new Intl.DateTimeFormat("pt-BR",{dateStyle:"short",timeStyle:"short",timeZone:"America/Sao_Paulo"}).format(date)+" (horário de Brasília)";}
  function testimonialAvatarFallback(name){
    const initials=String(name||"M").trim().split(/\s+/).slice(0,2).map(part=>part[0]||"").join("").toUpperCase()||"M";
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" fill="#008080"/><rect x="7" y="7" width="82" height="82" fill="#c0c0c0" stroke="#fff" stroke-width="3"/><circle cx="48" cy="35" r="16" fill="#000080"/><path d="M19 80c2-18 14-27 29-27s27 9 29 27" fill="#000080"/><text x="48" y="91" text-anchor="middle" font-family="monospace" font-size="9" fill="#fff">'+initials+'</text></svg>';
    return "data:image/svg+xml;charset=UTF-8,"+encodeURIComponent(svg);
  }
  function testimonialDateLabel(value){
    const date=new Date(value);
    if(Number.isNaN(date.getTime()))return "";
    return [String(date.getDate()).padStart(2,"0"),String(date.getMonth()+1).padStart(2,"0"),date.getFullYear()].join("-")+" "+[String(date.getHours()).padStart(2,"0"),String(date.getMinutes()).padStart(2,"0")].join(":");
  }
  function feedback(form,message){const node=form.querySelector(".community-feature-feedback");if(node)node.textContent=message||"";}
  function addPanelHeading(host,title,description){host.append(el("h2","section-heading",title));if(description)host.append(el("p","community-feature-muted",description));}
  function makeForm(host,title){const form=el("form","community-feature-form");form.append(el("strong","",title));host.append(form);return form;}
  function addInput(form,labelText,options={}){const label=el("label","",labelText),input=document.createElement(options.multiline?"textarea":"input");if(options.type)input.type=options.type;if(options.placeholder)input.placeholder=options.placeholder;if(options.maxLength)input.maxLength=options.maxLength;if(options.required)input.required=true;if(options.min)input.min=options.min;label.append(input);form.append(label);return input;}
  async function loadEvents(canInteract,ownerId,userId){
    const dateLabel=value=>{const date=new Date(value);return Number.isNaN(date.getTime())?"Data não informada":new Intl.DateTimeFormat("pt-BR",{dateStyle:"short",timeStyle:"short",timeZone:"America/Sao_Paulo"}).format(date)+" (horário de Brasília)";};
    const panel=$("communityEventsPanel"),host=panel?.querySelector(".orkut-box-content");if(!host)return;
    host.replaceChildren();addPanelHeading(host,"Eventos da comunidade","Organize encontros, sessões e atividades com os participantes.");
    if(canInteract){
      let form=null;
      const createButton=action("Criar evento",()=>{
        if(form)return;
        form=makeForm(host,"Novo evento");
        const title=addInput(form,"Nome do evento",{placeholder:"Ex.: Encontro da comunidade",maxLength:120,required:true});
        const when=addInput(form,"Data e horário (horário de Brasília)",{type:"datetime-local",required:true});
        const place=addInput(form,"Local ou plataforma",{placeholder:"Ex.: Sala 2, Discord ou Google Meet",maxLength:180});
        const description=addInput(form,"Descrição",{multiline:true,placeholder:"Informações sobre o evento",maxLength:2000});
        const actions=el("div","community-feature-form-actions");
        const submit=el("button","primary-button","Publicar evento"),cancel=action("Cancelar",()=>{form?.remove();form=null;createButton.disabled=false;});
        const feedbackNode=el("p","community-feature-feedback");
        submit.type="submit";actions.append(submit,cancel);form.append(actions,feedbackNode);createButton.disabled=true;
        form.addEventListener("submit",async event=>{
          event.preventDefault();submit.disabled=true;cancel.disabled=true;
          try{
            const startsAt=saoPauloDateTimeToIso(when.value);
            await api("/api/communities/"+encodeURIComponent(id)+"/events",{method:"POST",body:JSON.stringify({title:title.value,startsAt,location:place.value,description:description.value})});
            await loadEvents(canInteract,ownerId,userId);
          }catch(error){feedback(form,error.message);submit.disabled=false;cancel.disabled=false;}
        });
        title.focus();
      });
      host.append(createButton);
    }
    const list=el("div","community-feature-stack");host.append(list);
    try{
      const result=await api("/api/communities/"+encodeURIComponent(id)+"/events");
      if(!result.events?.length)return empty(list,"Nenhum evento foi agendado por enquanto.");
      result.events.forEach(item=>{
        const card=el("article","community-feature-card");
        card.append(el("h3","",item.title),el("p","community-feature-event-date",dateLabel(item.starts_at)),el("p","community-feature-meta",(item.author_name||item.username||"Membro")+(item.location?" · "+item.location:"")));
        if(item.description)card.append(el("p","",item.description));
        const controls=el("div","community-feature-form-actions");
        const going=action(item.my_status==="going"?"Você vai participar":"Vou participar",async()=>{going.disabled=true;try{await api("/api/communities/"+encodeURIComponent(id)+"/events/"+encodeURIComponent(item.id)+"/rsvp",{method:"POST",body:JSON.stringify({status:"going"})});await loadEvents(canInteract,ownerId,userId);}catch(error){going.title=error.message;going.disabled=false;}});
        const interested=action(item.my_status==="interested"?"Você tem interesse":"Tenho interesse",async()=>{interested.disabled=true;try{await api("/api/communities/"+encodeURIComponent(id)+"/events/"+encodeURIComponent(item.id)+"/rsvp",{method:"POST",body:JSON.stringify({status:"interested"})});await loadEvents(canInteract,ownerId,userId);}catch(error){interested.title=error.message;interested.disabled=false;}});
        const cancel=action("Cancelar presença",async()=>{cancel.disabled=true;try{await api("/api/communities/"+encodeURIComponent(id)+"/events/"+encodeURIComponent(item.id)+"/rsvp",{method:"POST",body:JSON.stringify({status:"not_going"})});await loadEvents(canInteract,ownerId,userId);}catch(error){cancel.title=error.message;cancel.disabled=false;}});
        going.disabled=!canInteract;interested.disabled=!canInteract;cancel.disabled=!canInteract||!item.my_status;
        controls.append(going,interested,cancel,el("span","community-feature-pill",Number(item.going_count||0)+" vão"),el("span","community-feature-pill",Number(item.interested_count||0)+" interessados"));
        card.append(controls);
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
      result.testimonials.forEach(item=>{
        const card=el("article","community-feature-testimonial");
        const head=el("div","community-feature-testimonial-head");
        const avatar=el("img","community-feature-testimonial-avatar");
        avatar.src=item.profile_photo_url||testimonialAvatarFallback(item.author_name||item.username);
        avatar.alt="Foto de "+(item.author_name||"membro");
        avatar.loading="lazy";
        avatar.addEventListener("error",()=>{avatar.src=testimonialAvatarFallback(item.author_name||item.username);},{once:true});
        const identity=el("div","community-feature-testimonial-identity");
        const author=el("a","community-feature-testimonial-author",item.author_name||item.username||"Membro");
        if(item.username)author.href="/profiles/"+encodeURIComponent(item.username);
        else author.removeAttribute("href");
        identity.append(author,el("small","community-feature-meta",testimonialDateLabel(item.created_at)));
        head.append(avatar,identity);
        card.append(head,el("p","community-feature-testimonial-content",item.content));
        if(item.is_author||item.is_owner){
          const remove=action("Excluir depoimento",async()=>{
            if(!window.confirm("Excluir este depoimento?"))return;
            remove.disabled=true;
            try{await api("/api/communities/"+encodeURIComponent(id)+"/testimonials/"+encodeURIComponent(item.id),{method:"DELETE"});await loadTestimonials(canInteract);}
            catch(error){window.alert(error.message);remove.disabled=false;}
          });
          card.append(remove);
        }
        list.append(card);
      });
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