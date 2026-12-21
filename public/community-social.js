"use strict";
(() => {
 const parts=location.pathname.split("/").filter(Boolean);
 if(parts.length!==2||parts[0]!=="community")return;
 const id=decodeURIComponent(parts[1]),$=name=>document.getElementById(name);
 const fallback="data:image/svg+xml;charset=UTF-8,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#008080"/><text x="32" y="42" text-anchor="middle" font-family="monospace" font-size="30" fill="#fff">?</text></svg>');
 const style=document.createElement("style");
 style.textContent=`
 .community-post-composer{display:grid;gap:7px;margin:10px 0 16px;padding:10px;background:#e5e5e5;border:2px inset #fff}
 .community-poll-card{display:grid;gap:9px;margin:10px 0;padding:11px;background:#dedede;border:1px solid #999}
 .community-poll-question{font-size:25px;font-weight:bold;line-height:1.15;overflow-wrap:anywhere}
 .community-poll-image{display:block;max-width:min(100%,520px);max-height:320px;object-fit:contain;border:1px solid #aaa;background:#fff}
 .community-poll-choice{display:grid;gap:5px;width:100%;padding:7px;text-align:left;background:#f4f4f4;border:1px solid #999}
 .community-poll-choice[aria-pressed="true"]{border:2px solid #000080;background:#e8efff}
 .community-poll-choice img{display:block;max-width:100%;max-height:180px;object-fit:contain}
 .community-poll-progress{height:8px;background:#c4c4c4;border:1px solid #999;overflow:hidden}
 .community-poll-progress span{display:block;height:100%;background:#008080}
 .community-poll-options{display:grid;gap:6px}
 .community-poll-editor-options{display:grid;gap:7px}
 .community-poll-editor-option{display:grid;gap:4px;padding:7px;background:#ddd;border:1px solid #aaa}
 .community-poll-editor-option input[type="text"]{width:100%;padding:6px;border:2px inset #888;background:#fff;color:#111;font:20px 'VT323',monospace}
 .community-poll-form label{display:grid;gap:4px;font-weight:bold}
 .community-poll-form input[type="text"],.community-poll-form input[type="datetime-local"]{width:100%;padding:6px;border:2px inset #888;background:#fff;color:#111;font:20px 'VT323',monospace}
 .community-poll-meta{font-size:17px;color:#555}
 .community-post-composer textarea{width:100%;min-height:76px;resize:vertical;padding:7px;border:2px inset #fff;background:#fff;color:#111;font:20px 'VT323',monospace}
 .community-post-composer button,.community-social-modal button,.community-post-card button{font:20px 'VT323',monospace;cursor:pointer}
 .community-post-list{display:grid;gap:12px}
 .community-post-card{padding:10px;background:#f2f2f2;border:2px solid;border-color:#fff #888 #888 #fff;box-shadow:1px 1px #777}
 .community-post-subject{margin:9px 0 0;font-size:25px;line-height:1.1;color:#000080;overflow-wrap:anywhere}
 .community-post-content{white-space:normal}
 .community-post-content p{margin:0 0 8px}.community-post-content p:last-child{margin-bottom:0}
 .community-post-edited{font-size:16px;color:#666;font-style:italic}
  .community-post-reply-head{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:18px}
 .community-post-reply-head a{font-weight:bold;color:#000080}
 .community-post-reply-time{color:#666;font-size:16px}
 .community-post-reply-content{overflow-wrap:anywhere;white-space:pre-wrap;margin-top:3px}
 .community-post-reply-form{display:flex;gap:6px;align-items:stretch}
 .community-post-reply-form button{flex:0 0 auto}
 
 .community-post-head{display:flex;align-items:center;gap:8px;padding-bottom:7px;border-bottom:1px solid #aaa}
 .community-post-avatar{width:42px;height:42px;object-fit:cover;border:1px solid #888}
 .community-post-author{font-weight:bold;color:#000080;text-decoration:none}
 .community-post-time{font-size:17px;color:#555}
 .community-post-content{padding:9px 0;overflow-wrap:anywhere;line-height:1.25}
 .community-post-content img{max-width:100%;height:auto}
 .post-card-actions{position:relative;display:flex;align-items:center;gap:16px;border-top:1px solid #888;padding-top:7px}
 .post-card-actions button{border:0;background:none;color:#000080;text-decoration:underline;font:19px 'VT323',monospace;cursor:pointer;padding:0}
 .post-card-actions button:disabled{opacity:.55;cursor:default}
 .post-reaction-bar{display:flex;align-items:center;gap:10px;margin:0 0 8px;font:16px 'VT323',monospace}
 .post-reaction-item{display:inline-flex;align-items:center;gap:3px;color:#333}
 .post-reaction-item img{width:19px;height:19px;object-fit:contain}
 .post-reaction-own{display:inline-flex;align-items:center;justify-content:center;width:23px;height:23px;margin-right:-9px;border:0;background:transparent;cursor:pointer}
 .post-reaction-own img{width:21px;height:21px;object-fit:contain}
 .post-reaction-own[hidden]{display:none}
 .post-reaction-picker{position:absolute;z-index:50;display:flex;flex-wrap:nowrap;gap:7px;padding:5px 7px;background:#c0c0c0;border:2px outset #eee;box-shadow:3px 3px #000}
 .post-reaction-picker button{display:flex;align-items:center;justify-content:center;width:30px;height:30px;padding:0;background:transparent;border:0;cursor:pointer}
 .post-reaction-picker button:hover{background:#eee;outline:1px dotted #555}
 .post-reaction-picker img{width:25px;height:25px;object-fit:contain}
 .community-post-replies{display:grid;gap:7px;margin-top:8px;padding:8px;background:#e5e5e5}
 .community-post-reply{padding:6px;background:#fff;border:1px solid #aaa}
 .community-post-reply{display:flex;align-items:flex-start;gap:8px}
 .community-post-reply-avatar{width:34px;height:34px;flex:0 0 34px;object-fit:cover;border:1px solid #777}
 .community-post-reply-copy{min-width:0;flex:1;overflow-wrap:anywhere}

 .community-post-reply-list{display:grid;gap:7px}
 .community-post-reply-children{display:grid;gap:7px;margin:7px 0 0 18px;padding-left:10px;border-left:2px solid #aaa}
 .community-post-reply-tools{display:flex;align-items:center;gap:12px;margin-top:4px}
 .community-post-reply-tools button{border:0;background:none;padding:0;color:#000080;font:17px 'VT323',monospace;text-decoration:underline;cursor:pointer}
 .community-post-reply-tools button:disabled{opacity:.55;cursor:default}
 .community-post-reply-tools .post-reaction-own{display:inline-flex;width:23px;height:23px;padding:0;align-items:center;justify-content:center;text-decoration:none}
 .community-post-reply-tools .post-reaction-own img{width:21px;height:21px}
 .community-post-reply-form{display:flex;gap:6px}
 .community-post-reply-form input{flex:1;min-width:0;padding:5px;font:19px 'VT323',monospace}
 .community-social-modal-backdrop{position:fixed;inset:0;z-index:10010;background:#000b;display:flex;align-items:center;justify-content:center;padding:12px}
 .community-social-modal{width:min(520px,100%);max-height:90vh;overflow:auto;background:#c0c0c0;border:3px solid;border-color:#fff #000 #000 #fff;box-shadow:5px 5px #000;font:21px 'VT323',monospace;color:#111}
 .community-social-title{display:flex;justify-content:space-between;align-items:center;padding:6px 9px;background:linear-gradient(90deg,#000080,#1084d0);color:#fff;font-size:25px}
 .community-social-content{padding:12px}
 .community-social-friends{display:grid;gap:5px;max-height:48vh;overflow:auto;margin:10px 0}
 .community-social-friend{display:flex;align-items:center;gap:8px;padding:6px;background:#eee;border:1px solid #aaa}
 .community-social-friend img{width:38px;height:38px;object-fit:cover}
 .community-social-friend input{width:18px;height:18px}
 .community-social-modal textarea{width:100%;min-height:75px;padding:6px;font:19px 'VT323',monospace}
 .community-social-feedback{min-height:22px;margin:8px 0;color:#800}
 .community-social-actions{display:flex;justify-content:flex-end;gap:7px;flex-wrap:wrap}
 .community-social-modal[hidden],.community-social-modal-backdrop[hidden],.community-post-composer[hidden]{display:none!important}\n\n #inviteCommunityFriends[hidden],#reportCommunityAbuse[hidden]{display:none!important}
 `;
 style.textContent+=`
 .post-replies{margin-top:9px;padding:9px;background:#dedede;border:2px inset #888}
 .post-reply-list{display:grid;gap:7px;margin-bottom:8px}
 .post-reply-item{display:flex;gap:8px;align-items:flex-start}
 .post-reply-avatar{width:34px;height:34px;flex:0 0 34px;object-fit:cover;border:1px solid #777}
 .post-reply-copy{background:#fff;padding:5px 7px;min-width:0;overflow-wrap:anywhere}
 .post-reply-form{display:flex;gap:6px}
 .post-reply-input{flex:1;min-width:0;padding:5px;border:2px inset #888;font:18px 'VT323',monospace}
 .reply-thread{margin-left:22px;padding-left:10px;border-left:2px solid #aaa}
 .post-reply-tools{display:flex;align-items:center;gap:12px;margin-top:4px}
 .post-reply-reaction-bar{margin:4px 0 0;gap:9px}
 .post-reply-tools .post-reaction-own{margin-right:-8px}
 .post-reply-tools .post-reaction-own img{width:21px;height:21px}
 .post-reply-tools button{border:0;background:none;padding:0;color:#000080;font:17px 'VT323',monospace;text-decoration:underline;cursor:pointer}
 .post-reply-children{display:grid;gap:7px;margin-top:7px}
 .post-reply-copy .profile-link{border:0;background:none;padding:0;color:#000080;font:inherit;font-weight:bold;cursor:pointer}
`;
 document.head.append(style);
 async function api(url,options={}){const response=await fetch(url,{credentials:"same-origin",cache:"no-store",...options,headers:{"Accept":"application/json",...(options.body?{"Content-Type":"application/json"}:{}),...(options.headers||{})}});const data=await response.json().catch(()=>({}));if(!response.ok){const error=new Error(data.error||"Não foi possível concluir a operação.");error.status=response.status;throw error;}return data;}
 function notice(message){const node=$("detailStatus");if(node){node.hidden=false;node.textContent=message;}}
 function communityPollDateLabel(value){const date=new Date(value);return Number.isNaN(date.getTime())?"Data não informada":new Intl.DateTimeFormat("pt-BR",{dateStyle:"short",timeStyle:"short",timeZone:"America/Sao_Paulo"}).format(date)+" (horário de Brasília)";}
 function button(label,fn){const b=document.createElement("button");b.type="button";b.className="win-button";b.textContent=label;b.addEventListener("click",fn);return b;}
 function modal(title,content){const backdrop=document.createElement("div");backdrop.className="community-social-modal-backdrop";const window=document.createElement("section");window.className="community-social-modal";window.setAttribute("role","dialog");window.setAttribute("aria-modal","true");const bar=document.createElement("div");bar.className="community-social-title";const heading=document.createElement("strong");heading.textContent=title;const close=button("×",()=>backdrop.remove());bar.append(heading,close);window.append(bar,content);backdrop.append(window);backdrop.addEventListener("click",e=>{if(e.target===backdrop)backdrop.remove();});document.body.append(backdrop);return {backdrop,window};}
 function statusLine(host,message){host.textContent=message;}
 const COMMUNITY_POST_REACTIONS=["smile","heart","LMAO","wub","cool","cry","shocked","wassat","VERY-ANGRY"];
 function openCommunityPostReactionPicker(card,trigger,postId){
  document.querySelectorAll(".post-reaction-picker").forEach(node=>node.remove());
  const picker=document.createElement("div");picker.className="post-reaction-picker";
  COMMUNITY_POST_REACTIONS.forEach(name=>{
   const option=document.createElement("button");option.type="button";option.title=ANITOPE_EMOJI_NAMES?.[name]||name;
   const img=makeAnitopeEmoji(name);img.alt=name;option.append(img);
   option.addEventListener("click",async()=>{option.disabled=true;try{await api("/api/posts/"+encodeURIComponent(postId)+"/react",{method:"POST",body:JSON.stringify({reaction:name})});picker.remove();await loadPosts();}catch(error){option.title=error.message;option.disabled=false;}});
   picker.append(option);
  });
  const actions=trigger.parentElement;actions.append(picker);
  const maxLeft=Math.max(0,actions.clientWidth-picker.offsetWidth);
  picker.style.left=Math.max(0,Math.min(trigger.offsetLeft+(trigger.offsetWidth-picker.offsetWidth)/2,maxLeft))+"px";
  picker.style.top=(trigger.offsetTop-picker.offsetHeight-6)+"px";
  const close=event=>{if(!picker.contains(event.target)&&event.target!==trigger){picker.remove();document.removeEventListener("pointerdown",close);}};
  setTimeout(()=>document.addEventListener("pointerdown",close),0);
 }
 async function inviteFriends(){
  const content=document.createElement("div");content.className="community-social-content";const intro=document.createElement("p");intro.textContent="Selecione os amigos que deseja convidar para esta comunidade.";const list=document.createElement("div");list.className="community-social-friends";const feedback=document.createElement("p");feedback.className="community-social-feedback";const actions=document.createElement("div");actions.className="community-social-actions";const send=button("Enviar convites",async()=>{const ids=[...list.querySelectorAll('input[type="checkbox"]:checked')].map(input=>input.value);if(!ids.length){statusLine(feedback,"Selecione pelo menos um amigo.");return;}send.disabled=true;try{const result=await api("/api/communities/"+encodeURIComponent(id)+"/invitations",{method:"POST",body:JSON.stringify({friendIds:ids})});statusLine(feedback,result.sent+" convite(s) enviado(s) pelo Correio.");send.textContent="Enviado";}catch(error){statusLine(feedback,error.message);send.disabled=false;}});const cancel=button("Fechar",()=>backdrop.remove());actions.append(cancel,send);content.append(intro,list,feedback,actions);const {backdrop}=modal("convidar amigos",content);
  try{const result=await api("/api/communities/"+encodeURIComponent(id)+"/friends");if(!result.friends?.length){statusLine(feedback,"Você ainda não tem amigos disponíveis para convidar.");return;}result.friends.forEach(friend=>{const label=document.createElement("label");label.className="community-social-friend";const check=document.createElement("input");check.type="checkbox";check.value=friend.id;const image=document.createElement("img");image.src=friend.profile_photo_url||fallback;image.alt="";const name=document.createElement("span");name.textContent=friend.display_name+" (@"+friend.username+")";label.append(check,image,name);list.append(label);});}catch(error){statusLine(feedback,error.message);}
 }
 async function reportCommunity(){
  const content=document.createElement("div");content.className="community-social-content";const intro=document.createElement("p");intro.textContent="A denúncia será encaminhada à equipe de moderação.";const select=document.createElement("select");select.style.cssText="width:100%;padding:6px;font:20px 'VT323',monospace";["Ofensivo ou discurso de ódio","Assédio ou ameaça","Spam ou propaganda","Conteúdo impróprio","Violência","Outro motivo"].forEach(reason=>{const option=document.createElement("option");option.value=reason;option.textContent=reason;select.append(option);});const details=document.createElement("textarea");details.maxLength=1500;details.placeholder="Detalhes adicionais (opcional)";const feedback=document.createElement("p");feedback.className="community-social-feedback";const actions=document.createElement("div");actions.className="community-social-actions";const {backdrop}=modal("denunciar comunidade",content);const close=button("Cancelar",()=>backdrop.remove());const send=button("Enviar denúncia",async()=>{send.disabled=true;try{const result=await api("/api/communities/"+encodeURIComponent(id)+"/reports",{method:"POST",body:JSON.stringify({reason:select.value,details:details.value})});statusLine(feedback,result.message||"Denúncia enviada.");send.textContent="Enviada";}catch(error){statusLine(feedback,error.message);send.disabled=false;}});actions.append(close,send);content.append(intro,select,details,feedback,actions);
 }
 async function loadPosts(){
  const host=$("communityPostList");if(!host)return;host.replaceChildren();const loading=document.createElement("p");loading.className="empty-state";loading.textContent="Carregando publicações...";host.append(loading);
  try{const result=await api("/api/posts?community_id="+encodeURIComponent(id));host.replaceChildren();if(!result.posts?.length){const empty=document.createElement("p");empty.className="empty-state";empty.textContent="Ainda não há publicações nesta comunidade.";host.append(empty);return;}result.posts.forEach(post=>host.append(renderPost(post)));}
  catch(error){host.replaceChildren();const empty=document.createElement("p");empty.className="empty-state";empty.textContent=error.message;host.append(empty);}
 }
 function renderCommunityPoll(poll,communityId){
  if(!poll)return null;
  const card=document.createElement("section");card.className="community-poll-card";
  const question=document.createElement("strong");question.className="community-poll-question";question.textContent=poll.question||"Enquete";card.append(question);
  if(poll.question_image){const image=document.createElement("img");image.className="community-poll-image";image.src=poll.question_image;image.alt="Imagem da pergunta";card.append(image);}
  const counts=Array.isArray(poll.vote_counts)?poll.vote_counts:[],total=counts.reduce((sum,item)=>sum+Number(item.votes||0),0);
  const voted=poll.my_vote!==null&&poll.my_vote!==undefined,closed=!!(poll.ends_at&&new Date(poll.ends_at)<=new Date());
  const options=document.createElement("div");options.className="community-poll-options";
  (Array.isArray(poll.options)?poll.options:[]).forEach((raw,index)=>{
   const option=typeof raw==="string"?{text:raw,image:null}:raw||{text:"",image:null};
   const count=Number(counts.find(item=>Number(item.option_index)===index)?.votes||0),percent=total?Math.round(count/total*100):0;
   const choice=document.createElement("button");choice.type="button";choice.className="community-poll-choice";choice.setAttribute("aria-pressed",String(voted&&Number(poll.my_vote)===index));
   const label=document.createElement("span");label.textContent=option.text||("Opção "+(index+1));choice.append(label);
   if(option.image){const image=document.createElement("img");image.src=option.image;image.alt="Imagem da opção "+(index+1);choice.append(image);}
   const stat=document.createElement("small");stat.textContent=count+" voto(s) · "+percent+"%";choice.append(stat);
   const progress=document.createElement("div");progress.className="community-poll-progress";const fill=document.createElement("span");fill.style.width=percent+"%";progress.append(fill);choice.append(progress);
   choice.disabled=!window.communityCanPost||closed||voted;
   choice.addEventListener("click",async()=>{choice.disabled=true;try{await api("/api/communities/"+encodeURIComponent(communityId)+"/polls/"+encodeURIComponent(poll.id)+"/vote",{method:"POST",body:JSON.stringify({optionIndex:index})});await loadPosts();}catch(error){choice.title=error.message;choice.disabled=false;}});
   options.append(choice);
  });
  card.append(options);
  const meta=document.createElement("small");meta.className="community-poll-meta";meta.textContent=total+" voto(s) no total"+(closed?" · encerrada":poll.ends_at?" · até "+communityPollDateLabel(poll.ends_at):"")+(voted?" · voto registrado":"");card.append(meta);
  return card;
 }
 function renderPost(post){
  const card=document.createElement("article");card.className="community-post-card";
  const head=document.createElement("div");head.className="community-post-head";
  const avatar=document.createElement("img");avatar.className="community-post-avatar";avatar.src=post.profile_photo_url||fallback;avatar.alt="";
  const identity=document.createElement("div");
  const author=document.createElement("a");author.className="community-post-author";author.href="/profiles/"+encodeURIComponent(post.username||"");author.textContent=post.display_name||post.username||"Usuário";
  const time=document.createElement("div");time.className="community-post-time";
  const created=post.created_at?new Date(post.created_at):null;time.textContent=created&&!Number.isNaN(created.getTime())?created.toLocaleString("pt-BR"):"";
  if(post.edited_at){const edited=document.createElement("span");edited.className="community-post-edited";edited.textContent=" · editada";time.append(edited);}
  identity.append(author,time);head.append(avatar,identity);
  if(post.subject){const subject=document.createElement("h3");subject.className="community-post-subject";subject.textContent=post.subject;card.append(head,subject);}else card.append(head);
  const body=document.createElement("div");body.className="community-post-content";body.innerHTML=post.poll?"":post.content||"";if(post.poll)body.hidden=true;card.append(body);
  if(post.poll){const pollCard=renderCommunityPoll(post.poll,post.community_id);if(pollCard)card.append(pollCard);}
  const reactionBar=document.createElement("div");reactionBar.className="post-reaction-bar";
  (post.reaction_summary||[]).forEach(item=>{const entry=document.createElement("span");entry.className="post-reaction-item";const image=makeAnitopeEmoji(item.reaction);image.alt=item.reaction;const count=document.createElement("span");count.textContent=String(item.count);entry.append(image,count);reactionBar.append(entry);});
  const actions=document.createElement("div");actions.className="post-card-actions";
  const reply=document.createElement("button");reply.type="button";reply.dataset.action="reply";reply.textContent="Responder";reply.addEventListener("click",()=>toggleReplies(card,post));
  const ownReaction=document.createElement("button");ownReaction.type="button";ownReaction.className="post-reaction-own";ownReaction.title="Remover sua reação";ownReaction.hidden=!post.user_reaction;ownReaction.dataset.action="remove-reaction";
  if(post.user_reaction){const ownImage=makeAnitopeEmoji(post.user_reaction);ownImage.alt=post.user_reaction;ownReaction.append(ownImage);}
  ownReaction.addEventListener("click",async()=>{if(!post.user_reaction)return;ownReaction.disabled=true;try{await api("/api/posts/"+encodeURIComponent(post.id)+"/react",{method:"POST",body:JSON.stringify({reaction:post.user_reaction})});await loadPosts();}catch(error){notice(error.message);ownReaction.disabled=false;}});
  const react=document.createElement("button");react.type="button";react.dataset.action="react";react.textContent="Reagir";react.addEventListener("click",()=>openCommunityPostReactionPicker(card,react,post.id));
  actions.append(reply,ownReaction,react);
  if(reactionBar.childElementCount)card.append(reactionBar);
  if(post.user_id===window.communityCurrentUserId&&!post.poll)actions.append(button("Editar",()=>openPostEditor(post)));
  if(post.user_id===window.communityCurrentUserId||post.can_delete===true){
   actions.append(button("Excluir",async()=>{if(!confirm("Excluir esta publicação?"))return;try{await api("/api/posts/"+encodeURIComponent(post.id),{method:"DELETE"});await loadPosts();}catch(error){notice(error.message);}}));
  }
  card.append(actions);return card;
 }
 async function fileToPollImage(file){
  if(!file)return null;
  if(!["image/jpeg","image/png","image/webp","image/gif"].includes(file.type))throw new Error("Use uma imagem JPG, PNG, WEBP ou GIF.");
  if(file.size>10*1024*1024)throw new Error("A imagem original deve ter até 10 MB.");
  const source=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error("Não foi possível ler a imagem."));reader.readAsDataURL(file);});
  const image=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error("Imagem inválida."));img.src=source;});
  const scale=Math.min(1,900/Math.max(image.naturalWidth,image.naturalHeight)),canvas=document.createElement("canvas");
  canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
  const context=canvas.getContext("2d");if(!context)throw new Error("Não foi possível processar a imagem.");
  context.drawImage(image,0,0,canvas.width,canvas.height);
  let quality=.78,data=canvas.toDataURL("image/jpeg",quality);
  while(data.length>200000&&quality>.35){quality-=.08;data=canvas.toDataURL("image/jpeg",quality);}
  if(data.length>220000)throw new Error("A imagem ficou muito grande. Escolha outra imagem.");
  return data;
 }
 async function openPostEditor(post=null){
  const backdrop=document.createElement("div");backdrop.className="post-modal-backdrop";
  const win=document.createElement("section");win.className="post-modal orkut-box";win.setAttribute("role","dialog");win.setAttribute("aria-modal","true");
  const bar=document.createElement("div");bar.className="post-modal-titlebar";
  const heading=document.createElement("strong");heading.textContent=post?"Editar publicação":"Novo Post";
  const close=document.createElement("button");close.type="button";close.className="post-modal-close";close.setAttribute("aria-label","Fechar");close.textContent="×";bar.append(heading,close);
  const form=document.createElement("form");form.className="post-modal-content";
  const typeLabel=document.createElement("label");typeLabel.textContent="Tipo de publicação";
  const type=document.createElement("select");type.innerHTML='<option value="text">Publicação comum</option><option value="poll">Enquete</option>';type.value="text";typeLabel.append(type);
  const subjectLabel=document.createElement("label");subjectLabel.textContent="Assunto:";
  const subject=document.createElement("input");subject.type="text";subject.maxLength=50;subject.value=post?.subject||"";subject.placeholder="Título da publicação";subjectLabel.htmlFor="communityPostSubject";subject.id="communityPostSubject";subjectLabel.append(subject);
  const toolbar=document.createElement("div");toolbar.className="post-rich-toolbar";toolbar.setAttribute("role","toolbar");toolbar.setAttribute("aria-label","Formatação da publicação");
  const editor=document.createElement("div");editor.className="post-rich-editor";editor.contentEditable="true";editor.setAttribute("role","textbox");editor.setAttribute("aria-label","Texto da publicação");editor.setAttribute("aria-multiline","true");editor.dataset.placeholder="Escreva sua publicação...";editor.innerHTML=post?.content||"";
  const pollForm=document.createElement("div");pollForm.className="community-poll-form";pollForm.hidden=true;
  const questionLabel=document.createElement("label");questionLabel.textContent="Pergunta";
  const question=document.createElement("input");question.type="text";question.maxLength=300;question.placeholder="O que você quer perguntar?";questionLabel.append(question);
  const questionImageLabel=document.createElement("label");questionImageLabel.textContent="Imagem da pergunta (opcional)";
  const questionImage=document.createElement("input");questionImage.type="file";questionImage.accept="image/png,image/jpeg,image/webp,image/gif";questionImageLabel.append(questionImage);
  const optionsHost=document.createElement("div");optionsHost.className="community-poll-editor-options";
  const addOption=button("Adicionar opção",()=>{if(optionsHost.children.length<20)addPollOption();});
  const endLabel=document.createElement("label");endLabel.textContent="Encerrar em (opcional)";
  const end=document.createElement("input");end.type="datetime-local";endLabel.append(end);
  function addPollOption(){const row=document.createElement("div");row.className="community-poll-editor-option";const input=document.createElement("input");input.type="text";input.maxLength=100;input.placeholder="Opção "+(optionsHost.children.length+1);const image=document.createElement("input");image.type="file";image.accept="image/png,image/jpeg,image/webp,image/gif";image.setAttribute("aria-label","Imagem opcional da opção "+(optionsHost.children.length+1));row.append(input,image);if(optionsHost.children.length>=2)row.append(button("Remover opção",()=>row.remove()));optionsHost.append(row);}
  addPollOption();addPollOption();pollForm.append(questionLabel,questionImageLabel,optionsHost,addOption,endLabel);
  const footer=document.createElement("div");footer.className="post-modal-footer";
  const hint=document.createElement("span");hint.className="post-modal-hint";hint.setAttribute("role","status");
  const counter=document.createElement("span");counter.className="post-char-count";
  const save=document.createElement("button");save.type="submit";save.className="primary-button post-publish-button";save.textContent=post?"Salvar edição":"Publicar";
  footer.append(hint,counter,save);
  let savedRange=null,picker=null;
  const saveSelection=()=>{const selection=window.getSelection();if(selection?.rangeCount&&editor.contains(selection.anchorNode))savedRange=selection.getRangeAt(0).cloneRange();};
  const restoreSelection=()=>{editor.focus();const selection=window.getSelection();if(savedRange){selection.removeAllRanges();selection.addRange(savedRange);return selection.getRangeAt(0);}return null;};
  const updateCount=()=>{if(type.value==="poll"){counter.textContent="Enquete";counter.style.color="";save.disabled=false;return;}const count=Array.from(editor.innerText||"").length;counter.textContent=count+"/500";counter.style.color=count>500?"#8b0000":"";save.disabled=count>500;};
  const insertNode=node=>{const selection=window.getSelection();editor.focus();if(savedRange){selection.removeAllRanges();selection.addRange(savedRange);const range=selection.getRangeAt(0);range.deleteContents();range.insertNode(node);range.setStartAfter(node);range.collapse(true);selection.removeAllRanges();selection.addRange(range);savedRange=range.cloneRange();}else editor.append(node);updateCount();};
  const tool=(label,title,fn)=>{const control=document.createElement("button");control.type="button";control.innerHTML=label;control.title=title;control.addEventListener("mousedown",saveSelection);control.addEventListener("click",fn);toolbar.append(control);return control;};
  [["<strong>B</strong>","Negrito","bold"],["<em>I</em>","Itálico","italic"],["<u>U</u>","Sublinhado","underline"],["<s>S</s>","Riscado","strikeThrough"],["&lt;&lt;","Alinhar à esquerda","justifyLeft"],["&lt;&gt;","Centralizar","justifyCenter"],["&gt;&gt;","Alinhar à direita","justifyRight"],["==","Justificar","justifyFull"]].forEach(([label,title,command])=>tool(label,title,()=>{restoreSelection();document.execCommand(command,false,null);saveSelection();updateCount();}));
  const colorLabel=document.createElement("label");colorLabel.className="post-color-control";colorLabel.append("Cor ");const color=document.createElement("input");color.type="color";color.value="#111111";color.setAttribute("aria-label","Cor do texto");colorLabel.append(color);toolbar.append(colorLabel);color.addEventListener("mousedown",saveSelection);color.addEventListener("input",()=>{const range=restoreSelection();if(!range||range.collapsed){hint.textContent="Selecione um trecho para aplicar a cor.";return;}const span=document.createElement("span");span.style.color=color.value;span.append(range.extractContents());range.insertNode(span);saveSelection();});
  const emojiButton=tool("","Emojis",()=>{if(!picker){picker=document.createElement("div");picker.className="emoji-picker";picker.hidden=true;fillCommunityEmojiPicker(picker,file=>{restoreSelection();insertNode(makeAnitopeEmoji(file));saveSelection();picker.hidden=true;});document.body.append(picker);}picker.hidden=!picker.hidden;if(!picker.hidden){const rect=emojiButton.getBoundingClientRect();picker.style.left=Math.max(8,Math.min(rect.left,innerWidth-300))+"px";picker.style.top=Math.max(8,Math.min(rect.bottom+4,innerHeight-260))+"px";}});
  emojiButton.classList.add("emoji-picker-trigger");const emojiImage=document.createElement("img");emojiImage.src="/img/emojo/smile.png";emojiImage.alt="";emojiButton.append(emojiImage);
  const addMediaButton=(label,title,type,accept,maxBytes,build)=>{const input=document.createElement("input");input.type="file";input.accept=accept;input.hidden=true;const control=tool(label,title,()=>input.click());control.addEventListener("click",()=>{});input.addEventListener("change",async()=>{const file=input.files?.[0];if(!file)return;try{if(!type.includes(file.type))throw new Error("Formato de arquivo não aceito.");if(file.size>maxBytes)throw new Error("O arquivo excede o limite permitido.");const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error("Não foi possível ler o arquivo."));reader.readAsDataURL(file);});insertNode(build(data,file));hint.textContent=label==="Imagem"?"Imagem inserida.":"Áudio inserido.";}catch(error){hint.textContent=error.message;}finally{input.value="";}});toolbar.append(input);return control;};
  addMediaButton("Imagem","Inserir imagem",["image/png","image/jpeg","image/webp"],"image/png,image/jpeg,image/webp",12*1024*1024,(data,file)=>{const image=document.createElement("img");image.src=data;image.alt=file.name.slice(0,120);image.className="post-media-item";return image;});
  addMediaButton("Áudio","Inserir áudio",["audio/mpeg","audio/ogg","audio/wav","audio/mp4","audio/webm"],"audio/mpeg,audio/ogg,audio/wav,audio/mp4,audio/webm",500000,data=>{const audio=document.createElement("audio");audio.controls=true;audio.preload="none";audio.src=data;return audio;});
  tool("URL YouTube","Inserir vídeo do YouTube",()=>{const url=prompt("Cole a URL do vídeo do YouTube:");if(!url)return;const match=url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([A-Za-z0-9_-]{11})/);if(!match){hint.textContent="URL do YouTube inválida.";return;}const frame=document.createElement("iframe");frame.src="https://www.youtube-nocookie.com/embed/"+match[1];frame.title="Vídeo do YouTube";frame.loading="lazy";frame.width="560";frame.height="315";frame.allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";frame.allowFullscreen=true;insertNode(frame);});
  editor.addEventListener("keyup",saveSelection);editor.addEventListener("mouseup",saveSelection);editor.addEventListener("input",()=>{if(typeof convertAnitopeEmojiText==="function")convertAnitopeEmojiText(editor);saveSelection();updateCount();});
  if(post){typeLabel.hidden=true;type.disabled=true;}
  type.addEventListener("change",()=>{const poll=type.value==="poll";subjectLabel.hidden=poll;toolbar.hidden=poll;editor.hidden=poll;pollForm.hidden=!poll;question.required=poll;optionsHost.querySelectorAll('input[type="text"]').forEach(input=>input.required=poll);updateCount();});
  form.append(typeLabel,subjectLabel,toolbar,editor,pollForm,footer);win.append(bar,form);
  const closeEditor=()=>{document.removeEventListener("keydown",onKey);document.removeEventListener("click",onDocumentClick);picker?.remove();backdrop.remove();win.remove();document.body.style.overflow="";};
  const onKey=event=>{if(event.key==="Escape")closeEditor();};
  const onDocumentClick=event=>{if(picker&&!picker.hidden&&!event.target.closest(".emoji-picker")&&!event.target.closest(".emoji-picker-trigger"))picker.hidden=true;};
  close.addEventListener("click",closeEditor);backdrop.addEventListener("click",event=>{if(event.target===backdrop)closeEditor();});
  document.addEventListener("keydown",onKey);document.addEventListener("click",onDocumentClick);
  form.addEventListener("submit",async event=>{
   event.preventDefault();save.disabled=true;
   try{
    let payload;
    if(type.value==="poll"&&!post){
     const questionText=question.value.trim(),rows=[...optionsHost.querySelectorAll(".community-poll-editor-option")];
     if(questionText.length<3||rows.length<2)throw new Error("Informe uma pergunta e pelo menos duas opções.");
     const options=[];
     for(const row of rows){const text=row.querySelector('input[type="text"]').value.trim();if(!text)throw new Error("Preencha todas as opções ou remova as que não serão usadas.");options.push({text,image:await fileToPollImage(row.querySelector('input[type="file"]').files[0])});}
     const questionImageData=await fileToPollImage(questionImage.files[0]);
     payload={postType:"poll",subject:"Enquete",content:" ",communityId:id,poll:{question:questionText,questionImage:questionImageData,options,endsAt:end.value?new Date(end.value).toISOString():null}};
    }else{
     const html=editor.innerHTML.trim(),plain=editor.innerText.replace(/\u00a0/g," ").trim();
     if(!plain&&!/<(img|audio|iframe|video)\b/i.test(html))throw new Error("Escreva algo ou adicione uma mídia antes de publicar.");
     if(Array.from(plain).length>500)throw new Error("A publicação deve ter no máximo 500 caracteres.");
     payload={subject:subject.value.trim(),content:html};if(!post)payload.communityId=id;
    }
    hint.textContent=post?"Salvando edição...":"Publicando...";
    if(post)await api("/api/posts/"+encodeURIComponent(post.id),{method:"PATCH",body:JSON.stringify(payload)});
    else await api("/api/posts",{method:"POST",body:JSON.stringify(payload)});
    closeEditor();await loadPosts();
   }catch(error){hint.textContent=error.message;save.disabled=false;}
  });
  document.body.append(backdrop,win);document.body.style.overflow="hidden";updateCount();editor.focus();
 }
 function escapeHtml(value){return String(value).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));}
 async function openReplyReactionPicker(postId,replyId,trigger){
  document.querySelectorAll(".post-reaction-picker").forEach(node=>node.remove());
  const picker=document.createElement("div");picker.className="post-reaction-picker";
  COMMUNITY_POST_REACTIONS.forEach(name=>{
   const option=document.createElement("button");option.type="button";option.title=ANITOPE_EMOJI_NAMES?.[name]||name;
   const image=makeAnitopeEmoji(name);image.alt=name;option.append(image);
   option.addEventListener("click",async()=>{
    option.disabled=true;
    try{await api("/api/posts/"+encodeURIComponent(postId)+"/replies/"+encodeURIComponent(replyId)+"/react",{method:"POST",body:JSON.stringify({reaction:name})});picker.remove();await toggleReplies(trigger.closest(".community-post-card"),{id:postId},true);}
    catch(error){option.title=error.message;option.disabled=false;}
   });
   picker.append(option);
  });
  const rect=trigger.getBoundingClientRect();picker.style.position="fixed";
  picker.style.left=Math.max(8,Math.min(rect.left,innerWidth-300))+"px";
  picker.style.top=Math.max(8,Math.min(rect.bottom+4,innerHeight-60))+"px";
  document.body.append(picker);
  const close=event=>{if(!picker.contains(event.target)&&event.target!==trigger){picker.remove();document.removeEventListener("pointerdown",close);}};
  setTimeout(()=>document.addEventListener("pointerdown",close),0);
 }
 async function toggleReplies(card,post,forceOpen=false,focusInput=false){
  let panel=card.querySelector(".post-replies");
  if(panel&&!forceOpen){panel.remove();return;}
  if(!panel){
   panel=document.createElement("section");panel.className="post-replies";
   panel.innerHTML='<div class="post-reply-list"></div><form class="post-reply-form"><input class="post-reply-input" maxlength="1000" placeholder="Escreva uma resposta..." required><button class="primary-button" type="submit">Enviar</button></form>';
   card.append(panel);
   panel.querySelector("form").addEventListener("submit",async event=>{
    event.preventDefault();const input=panel.querySelector(".post-reply-input"),content=input.value.trim();if(!content)return;
    const send=panel.querySelector("form button");send.disabled=true;
    try{await api("/api/posts/"+encodeURIComponent(post.id)+"/replies",{method:"POST",body:JSON.stringify({content})});input.value="";await toggleReplies(card,post,true);}
    catch(error){input.setCustomValidity(error.message);input.reportValidity();input.setCustomValidity("");}
    finally{send.disabled=false;}
   });
  }
  const result=await api("/api/posts/"+encodeURIComponent(post.id)+"/replies");
  const list=panel.querySelector(".post-reply-list");list.replaceChildren();
  if(!result.replies?.length){const empty=document.createElement("p");empty.className="empty-state";empty.textContent="Ainda não há respostas.";list.append(empty);}
  const children=new Map();(result.replies||[]).forEach(reply=>{const key=reply.parent_reply_id||"";if(!children.has(key))children.set(key,[]);children.get(key).push(reply);});
  const renderLevel=(parent,host)=>{
   (children.get(parent)||[]).forEach(reply=>{
    const item=document.createElement("div");item.className="post-reply-item";item.dataset.replyId=reply.id;
    const img=document.createElement("img");img.className="post-reply-avatar";img.src=reply.profile_photo_url||fallback;img.alt="";
    const copy=document.createElement("div");copy.className="post-reply-copy";
    const name=document.createElement("button");name.type="button";name.className="profile-link";name.dataset.profile=reply.username||"";name.textContent=reply.display_name||"Usuário";
    name.addEventListener("click",()=>{if(name.dataset.profile)location.href="/profiles/"+encodeURIComponent(name.dataset.profile);});
    const text=document.createElement("span");text.textContent=" "+reply.content;copy.append(name,text);
    const reactionBar=document.createElement("div");reactionBar.className="post-reaction-bar post-reply-reaction-bar";
    Object.entries(reply.reaction_summary||{}).filter(([,count])=>Number(count)>0).forEach(([name,count])=>{
     const reaction=document.createElement("span");reaction.className="post-reaction-item";
     const emoji=makeAnitopeEmoji(name);emoji.alt=name;reaction.append(emoji,document.createTextNode(" "+count));reactionBar.append(reaction);
    });
    const tools=document.createElement("div");tools.className="post-reply-tools";
    const own=document.createElement("button");own.type="button";own.className="post-reaction-own";own.hidden=!reply.user_reaction;own.title="Remover sua reação";own.dataset.replyReact=reply.id;own.dataset.ownReaction=reply.user_reaction||"";
    if(reply.user_reaction)own.append(makeAnitopeEmoji(reply.user_reaction));
    const react=document.createElement("button");react.type="button";react.dataset.replyReactPicker=reply.id;react.textContent="Reagir";
    const answer=document.createElement("button");answer.type="button";answer.dataset.replyAnswer=reply.id;answer.textContent="Responder";
    tools.append(own,react,answer);copy.append(reactionBar,tools);item.append(img,copy);host.append(item);
    const nested=children.get(reply.id)||[];
    if(nested.length){const branch=document.createElement("div");branch.className="reply-thread post-reply-children";host.append(branch);renderLevel(reply.id,branch);}
   });
  };
  renderLevel("",list);
  list.querySelectorAll("[data-reply-answer]").forEach(button=>{
   button.addEventListener("click",()=>{
    const item=button.closest(".post-reply-item");let form=item.querySelector(":scope > .post-reply-copy > .post-reply-form");
    if(form){form.remove();return;}
    form=document.createElement("form");form.className="post-reply-form";
    form.innerHTML='<input class="post-reply-input" maxlength="1000" placeholder="Responder a este comentário..." required><button class="primary-button" type="submit">Enviar</button>';
    item.querySelector(".post-reply-copy").append(form);
    form.addEventListener("submit",async event=>{
     event.preventDefault();const input=form.querySelector("input"),content=input.value.trim();if(!content)return;
     const submit=form.querySelector("button");submit.disabled=true;
     try{await api("/api/posts/"+encodeURIComponent(post.id)+"/replies",{method:"POST",body:JSON.stringify({content,parentReplyId:button.dataset.replyAnswer})});await toggleReplies(card,post,true);}
     catch(error){input.setCustomValidity(error.message);input.reportValidity();input.setCustomValidity("");}
     finally{submit.disabled=false;}
    });
    form.querySelector("input").focus();
   });
  });
  list.querySelectorAll("[data-reply-react-picker]").forEach(button=>{
   button.addEventListener("click",()=>{
    const replyId=button.dataset.replyReactPicker,picker=document.createElement("div");picker.className="post-reaction-picker";
    COMMUNITY_POST_REACTIONS.forEach(name=>{
     const option=document.createElement("button");option.type="button";option.title=ANITOPE_EMOJI_NAMES[name]||name;option.append(makeAnitopeEmoji(name));
     option.addEventListener("click",async()=>{option.disabled=true;try{await api("/api/posts/"+encodeURIComponent(post.id)+"/replies/"+encodeURIComponent(replyId)+"/react",{method:"POST",body:JSON.stringify({reaction:name})});picker.remove();await toggleReplies(card,post,true);}catch(error){option.disabled=false;option.title=error.message;}});
     picker.append(option);
    });
    const rect=button.getBoundingClientRect();picker.style.position="fixed";picker.style.left=Math.max(8,Math.min(rect.left,innerWidth-300))+"px";picker.style.top=Math.max(8,Math.min(rect.bottom+4,innerHeight-60))+"px";document.body.append(picker);
    const close=event=>{if(!picker.contains(event.target)&&event.target!==button){picker.remove();document.removeEventListener("pointerdown",close);}};setTimeout(()=>document.addEventListener("pointerdown",close),0);
   });
  });
  list.querySelectorAll(".post-reply-tools [data-reply-react]").forEach(button=>button.addEventListener("click",async()=>{
   button.disabled=true;try{await api("/api/posts/"+encodeURIComponent(post.id)+"/replies/"+encodeURIComponent(button.dataset.replyReact)+"/react",{method:"POST",body:JSON.stringify({reaction:button.dataset.ownReaction||"smile"})});await toggleReplies(card,post,true);}
   catch(error){button.disabled=false;button.title=error.message;}
  }));
  if(focusInput)panel.querySelector(".post-reply-input").focus();
 }
 function installForum(){
  const panel=$("communityForumPanel");if(!panel)return;const content=panel.querySelector(".orkut-box-content");if(!content)return;content.replaceChildren();
  const heading=document.createElement("h2");heading.className="section-heading";heading.textContent="Publicações da comunidade";
  const composer=document.createElement("div");composer.className="community-post-composer";
  const create=button("Criar publicação",()=>openPostEditor());create.className="primary-button";create.dataset.forumOnlyPublish="true";composer.append(create);
  const list=document.createElement("div");list.id="communityPostList";list.className="community-post-list";content.append(heading,composer,list);composer.hidden=panel.hidden;loadPosts();
 }
 $("inviteCommunityFriends")?.addEventListener("click",inviteFriends);
 $("reportCommunityAbuse")?.addEventListener("click",reportCommunity);
 (async()=>{try{const me=await api("/api/auth/me");window.communityCurrentUserId=me.user?.id||null;const info=await api("/api/communities/"+encodeURIComponent(id));const community=info.community||{};const canPost=!!(community.is_member||community.is_owner);window.communityCanPost=canPost;installForum();const composer=$("communityForumPanel")?.querySelector(".community-post-composer");if(composer&&!canPost)composer.hidden=true;const invite=$("inviteCommunityFriends");if(invite)invite.hidden=!canPost;const report=$("reportCommunityAbuse");if(report)report.hidden=!!community.is_owner;if(!canPost){const host=$("communityForumPanel")?.querySelector(".orkut-box-content"),list=$("communityPostList");if(host&&list){const notice=document.createElement("p");notice.className="empty-state";notice.textContent="Participe da comunidade para publicar.";host.insertBefore(notice,list)};}}catch(error){notice(error.message);}})();
})();
