"use strict";
(() => {
 const parts=location.pathname.split("/").filter(Boolean);
 if(parts.length!==2||parts[0]!=="community")return;
 const id=decodeURIComponent(parts[1]),$=name=>document.getElementById(name);
 const fallback="data:image/svg+xml;charset=UTF-8,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#008080"/><text x="32" y="42" text-anchor="middle" font-family="monospace" font-size="30" fill="#fff">?</text></svg>');
 const style=document.createElement("style");
 style.textContent=`
 .community-post-composer{display:grid;gap:7px;margin:10px 0 16px;padding:10px;background:#e5e5e5;border:2px inset #fff}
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
 .community-post-actions{display:flex;gap:7px;flex-wrap:wrap;padding-top:7px;border-top:1px solid #aaa}
 .community-post-replies{display:grid;gap:7px;margin-top:8px;padding:8px;background:#e5e5e5}
 .community-post-reply{padding:6px;background:#fff;border:1px solid #aaa}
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
 .community-social-modal[hidden],.community-social-modal-backdrop[hidden],.community-post-composer[hidden]{display:none!important}\n #inviteCommunityFriends[hidden],#reportCommunityAbuse[hidden]{display:none!important}
 `;
 document.head.append(style);
 async function api(url,options={}){const response=await fetch(url,{credentials:"same-origin",cache:"no-store",...options,headers:{"Accept":"application/json",...(options.body?{"Content-Type":"application/json"}:{}),...(options.headers||{})}});const data=await response.json().catch(()=>({}));if(!response.ok){const error=new Error(data.error||"Não foi possível concluir a operação.");error.status=response.status;throw error;}return data;}
 function notice(message){const node=$("detailStatus");if(node){node.hidden=false;node.textContent=message;}}
 function button(label,fn){const b=document.createElement("button");b.type="button";b.className="win-button";b.textContent=label;b.addEventListener("click",fn);return b;}
 function modal(title,content){const backdrop=document.createElement("div");backdrop.className="community-social-modal-backdrop";const window=document.createElement("section");window.className="community-social-modal";window.setAttribute("role","dialog");window.setAttribute("aria-modal","true");const bar=document.createElement("div");bar.className="community-social-title";const heading=document.createElement("strong");heading.textContent=title;const close=button("×",()=>backdrop.remove());bar.append(heading,close);window.append(bar,content);backdrop.append(window);backdrop.addEventListener("click",e=>{if(e.target===backdrop)backdrop.remove();});document.body.append(backdrop);return {backdrop,window};}
 function statusLine(host,message){host.textContent=message;}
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
  const body=document.createElement("div");body.className="community-post-content";body.innerHTML=post.content||"";card.append(body);
  const actions=document.createElement("div");actions.className="community-post-actions";
  const like=button("Curtir",async()=>{like.disabled=true;try{await api("/api/posts/"+encodeURIComponent(post.id)+"/react",{method:"POST",body:JSON.stringify({reaction:"heart"})});like.textContent="Curtido";}catch(error){notice(error.message);}finally{like.disabled=false;}});
  const replies=button("Respostas ("+(post.reply_count||0)+")",()=>toggleReplies(card,post));actions.append(like,replies);
  if(post.user_id===window.communityCurrentUserId){
   actions.append(button("Editar",()=>openPostEditor(post)),button("Excluir",async()=>{if(!confirm("Excluir esta publicação?"))return;try{await api("/api/posts/"+encodeURIComponent(post.id),{method:"DELETE"});await loadPosts();}catch(error){notice(error.message);}}));
  }
  card.append(actions);return card;
 }
 async function openPostEditor(post=null){
  const hasEmoji=typeof makeAnitopeEmoji==="function"&&typeof ANITOPE_EMOJI_FILES!=="undefined";
  const backdrop=document.createElement("div");backdrop.className="post-modal-backdrop";
  const win=document.createElement("section");win.className="post-modal orkut-box";win.setAttribute("role","dialog");win.setAttribute("aria-modal","true");
  const bar=document.createElement("div");bar.className="post-modal-titlebar";
  const heading=document.createElement("strong");heading.textContent=post?"Editar publicação":"Novo Post";
  const close=document.createElement("button");close.type="button";close.className="post-modal-close";close.setAttribute("aria-label","Fechar");close.textContent="×";
  bar.append(heading,close);
  const form=document.createElement("form");form.className="post-modal-content";
  const subjectLabel=document.createElement("label");subjectLabel.textContent="Assunto:";
  const subject=document.createElement("input");subject.type="text";subject.maxLength=50;subject.placeholder="Título da publicação (até 50 caracteres)";subject.value=post?.subject||"";
  subjectLabel.htmlFor="communityPostSubject";subject.id="communityPostSubject";
  const toolbar=document.createElement("div");toolbar.className="post-rich-toolbar";toolbar.setAttribute("role","toolbar");toolbar.setAttribute("aria-label","Formatação da publicação");
  const editor=document.createElement("div");editor.className="post-rich-editor";editor.contentEditable="true";editor.setAttribute("role","textbox");editor.setAttribute("aria-label","Texto da publicação");editor.setAttribute("aria-multiline","true");editor.dataset.placeholder="Escreva sua publicação...";editor.innerHTML=post?.content||"";
  const footer=document.createElement("div");footer.className="post-modal-footer";
  const hint=document.createElement("span");hint.className="post-modal-hint";hint.setAttribute("role","status");
  const counter=document.createElement("span");counter.className="post-char-count";
  const submit=document.createElement("button");submit.type="submit";submit.className="primary-button post-publish-button";submit.textContent=post?"Salvar edição":"Publicar";
  footer.append(hint,counter,submit);
  let savedRange=null,picker=null;
  const saveSelection=()=>{const selection=window.getSelection();if(selection?.rangeCount&&editor.contains(selection.anchorNode))savedRange=selection.getRangeAt(0).cloneRange();};
  const restoreSelection=()=>{const selection=window.getSelection();editor.focus();if(savedRange){selection.removeAllRanges();selection.addRange(savedRange);return selection.getRangeAt(0);}return null;};
  const updateCount=()=>{const count=Array.from(editor.innerText||"").length;counter.textContent=count+"/500";counter.style.color=count>500?"#8b0000":"";};
  const insertNode=node=>{const selection=window.getSelection();editor.focus();if(savedRange){selection.removeAllRanges();selection.addRange(savedRange);const range=selection.getRangeAt(0);range.deleteContents();range.insertNode(node);range.setStartAfter(node);range.collapse(true);selection.removeAllRanges();selection.addRange(range);savedRange=range.cloneRange();}else editor.append(node);};
  const insertMedia=media=>{const wrapper=document.createElement("div");wrapper.className="post-media-align";wrapper.style.textAlign="left";wrapper.append(media);insertNode(wrapper);const selection=window.getSelection(),range=document.createRange();range.selectNode(wrapper);selection.removeAllRanges();selection.addRange(range);savedRange=range.cloneRange();};
  const alignMedia=command=>{if(!savedRange)return false;const align=({justifyLeft:"left",justifyCenter:"center",justifyRight:"right",justifyFull:"justify"})[command];if(!align)return false;const range=savedRange.cloneRange();let wrapper=null;const candidates=[];for(const node of [range.startContainer,range.commonAncestorContainer]){if(node?.nodeType===Node.ELEMENT_NODE)candidates.push(node);if(node?.parentElement)candidates.push(node.parentElement);}for(const node of candidates){const element=node.closest?.(".post-media-align");if(element&&editor.contains(element)){wrapper=element;break;}}if(!wrapper&&range.collapsed){const container=range.startContainer,offset=range.startOffset;const nearby=container.nodeType===Node.ELEMENT_NODE?container.childNodes[offset-1]:container.parentElement;const element=nearby?.nodeType===Node.ELEMENT_NODE?nearby:nearby?.parentElement;wrapper=element?.closest?.(".post-media-align")||null;}if(!wrapper)return false;wrapper.style.textAlign=align;return true;};
  const tool=(html,title,handler)=>{const control=document.createElement("button");control.type="button";control.title=title;control.innerHTML=html;control.addEventListener("mousedown",saveSelection);control.addEventListener("click",handler);toolbar.append(control);return control;};
  [["bold","<strong>B</strong>","Negrito"],["italic","<em>I</em>","Itálico"],["underline","<u>U</u>","Sublinhado"],["strikeThrough","<s>S</s>","Riscado"],["justifyLeft","&lt;&lt;","Alinhar à esquerda"],["justifyCenter","&lt;&gt;","Centralizar"],["justifyRight","&gt;&gt;","Alinhar à direita"],["justifyFull","==","Justificar"]].forEach(([command,html,title])=>tool(html,title,()=>{if(!alignMedia(command)){restoreSelection();document.execCommand(command,false,null);}saveSelection();updateCount();}));
  const colorLabel=document.createElement("label");colorLabel.className="post-color-control";colorLabel.append("Cor ");
  const color=document.createElement("input");color.type="color";color.value="#111111";color.setAttribute("aria-label","Cor do texto");colorLabel.append(color);toolbar.append(colorLabel);
  color.addEventListener("mousedown",saveSelection);
  color.addEventListener("input",()=>{const range=restoreSelection();if(!range||range.collapsed){hint.textContent="Selecione um trecho para aplicar a cor.";return;}const span=document.createElement("span");span.style.color=color.value;span.append(range.extractContents());range.insertNode(span);range.setStartAfter(span);range.collapse(true);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);savedRange=null;});
  if(hasEmoji){
   const trigger=tool('<img src="/img/emojo/smile.png" alt="">',"Emojis",event=>{event.stopPropagation();if(picker&&!picker.hidden){picker.hidden=true;return;}if(!picker){picker=document.createElement("div");picker.className="emoji-picker";picker.hidden=true;ANITOPE_EMOJI_FILES.forEach(file=>{const choice=document.createElement("button");choice.type="button";choice.title=(typeof ANITOPE_EMOJI_NAMES!=="undefined"&&ANITOPE_EMOJI_NAMES[file])||file;choice.append(makeAnitopeEmoji(file));const label=document.createElement("span");label.textContent=choice.title;choice.append(label);choice.addEventListener("mousedown",e=>e.preventDefault());choice.addEventListener("click",()=>{editor.focus();insertNode(makeAnitopeEmoji(file));const last=editor.querySelectorAll("img.anitope-emoji"),node=last[last.length-1];if(node){const range=document.createRange();range.setStartAfter(node);range.collapse(true);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);}saveSelection();updateCount();picker.hidden=true;});picker.append(choice);});document.body.append(picker);}const rect=trigger.getBoundingClientRect();picker.style.left=Math.max(8,Math.min(rect.left,innerWidth-300))+"px";picker.style.top=Math.max(8,Math.min(rect.bottom+4,innerHeight-228))+"px";picker.hidden=false;});
   trigger.classList.add("emoji-picker-trigger");
  }
  const imageFile=document.createElement("input");imageFile.type="file";imageFile.accept="image/png,image/jpeg,image/webp";imageFile.hidden=true;
  const audioFile=document.createElement("input");audioFile.type="file";audioFile.accept="audio/mpeg,audio/ogg,audio/wav,audio/mp4,audio/webm";audioFile.hidden=true;
  tool("Imagem","Inserir imagem",()=>{saveSelection();imageFile.click();});
  tool("Áudio","Inserir áudio",()=>{saveSelection();audioFile.click();});
  tool("URL YouTube","Inserir vídeo do YouTube",()=>{const raw=prompt("Cole a URL do vídeo do YouTube:");if(!raw)return;let videoId="";try{const url=new URL(raw);if(url.hostname==="youtu.be")videoId=url.pathname.slice(1);else if(["youtube.com","www.youtube.com","m.youtube.com"].includes(url.hostname))videoId=url.searchParams.get("v")||url.pathname.split("/").filter(Boolean).pop();}catch{}if(!/^[A-Za-z0-9_-]{11}$/.test(videoId)){hint.textContent="URL do YouTube inválida.";return;}const frame=document.createElement("iframe");frame.src="https://www.youtube-nocookie.com/embed/"+videoId;frame.title="Vídeo do YouTube";frame.width="560";frame.height="315";frame.allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";frame.allowFullscreen=true;frame.className="post-media-item";insertMedia(frame);hint.textContent="Vídeo inserido.";});
  toolbar.append(imageFile,audioFile);
  imageFile.addEventListener("change",async()=>{const file=imageFile.files[0];if(!file)return;try{if(!["image/png","image/jpeg","image/webp"].includes(file.type))throw new Error("Use PNG, JPG ou WebP.");if(file.size>12000000)throw new Error("A imagem original deve ter no máximo 12 MB.");const source=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(new Error("Não foi possível ler a imagem."));reader.onload=()=>resolve(reader.result);reader.readAsDataURL(file);});const image=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error("Imagem inválida."));img.src=source;});const scale=Math.min(1,1400/Math.max(image.naturalWidth,image.naturalHeight)),canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));const context=canvas.getContext("2d");if(!context)throw new Error("Não foi possível processar a imagem.");context.drawImage(image,0,0,canvas.width,canvas.height);let quality=.76,data=canvas.toDataURL("image/jpeg",quality);while(data.length>520000&&quality>.4){quality-=.08;data=canvas.toDataURL("image/jpeg",quality);}if(data.length>520000)throw new Error("Imagem muito grande. Escolha uma imagem menor.");const node=document.createElement("img");node.src=data;node.alt=file.name.slice(0,120);node.className="post-media-item";insertMedia(node);hint.textContent="Imagem inserida.";updateCount();}catch(error){hint.textContent=error.message;}finally{imageFile.value="";}});
  audioFile.addEventListener("change",()=>{const file=audioFile.files[0];if(!file)return;const allowed=["audio/mpeg","audio/ogg","audio/wav","audio/mp4","audio/webm"];if(!allowed.includes(file.type)){hint.textContent="Use MP3, OGG, WAV, M4A ou WebM.";audioFile.value="";return;}if(file.size>500000){hint.textContent="O áudio deve ter no máximo 500 KB.";audioFile.value="";return;}const reader=new FileReader();reader.onerror=()=>{hint.textContent="Não foi possível ler o áudio.";};reader.onload=()=>{const audio=document.createElement("audio");audio.controls=true;audio.preload="none";audio.src=reader.result;insertNode(audio);hint.textContent="Áudio inserido.";audioFile.value="";};reader.readAsDataURL(file);});
  editor.addEventListener("keyup",saveSelection);editor.addEventListener("mouseup",saveSelection);
  editor.addEventListener("input",()=>{if(typeof convertAnitopeEmojiText==="function")convertAnitopeEmojiText(editor);saveSelection();updateCount();});
  form.append(subjectLabel,subject,toolbar,editor,footer);win.append(bar,form);
  const onKey=event=>{if(event.key==="Escape")closeEditor();};
  const onDocumentClick=event=>{if(picker&&!picker.hidden&&!event.target.closest(".emoji-picker")&&!event.target.closest(".emoji-picker-trigger"))picker.hidden=true;};
  function closeEditor(){document.removeEventListener("keydown",onKey);document.removeEventListener("click",onDocumentClick);picker?.remove();backdrop.remove();win.remove();document.body.style.overflow="";}
  close.addEventListener("click",closeEditor);backdrop.addEventListener("click",closeEditor);
  document.addEventListener("keydown",onKey);document.addEventListener("click",onDocumentClick);
  form.addEventListener("submit",async event=>{event.preventDefault();const html=editor.innerHTML.trim(),plain=editor.innerText.replace(/ /g," ").trim();if(!plain&&!/<(img|audio|iframe|video)\b/i.test(html)){hint.textContent="Escreva algo ou adicione uma mídia antes de publicar.";return;}if(Array.from(plain).length>500){hint.textContent="A publicação deve ter no máximo 500 caracteres.";return;}submit.disabled=true;hint.textContent=post?"Salvando edição...":"Publicando...";try{const payload={subject:subject.value.trim(),content:html};if(post)await api("/api/posts/"+encodeURIComponent(post.id),{method:"PATCH",body:JSON.stringify(payload)});else await api("/api/posts",{method:"POST",body:JSON.stringify({...payload,communityId:id})});closeEditor();await loadPosts();}catch(error){hint.textContent=error.message;submit.disabled=false;}});
  document.body.append(backdrop,win);document.body.style.overflow="hidden";updateCount();editor.focus();
 }
 function escapeHtml(value){return String(value).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));}
 async function toggleReplies(card,post){
  let panel=card.querySelector(".community-post-replies");if(panel){panel.remove();return;}
  panel=document.createElement("section");panel.className="community-post-replies";panel.setAttribute("aria-label","Respostas da publicação");card.append(panel);
  const loading=document.createElement("p");loading.textContent="Carregando respostas...";panel.append(loading);
  try{
   const result=await api("/api/posts/"+encodeURIComponent(post.id)+"/replies");panel.replaceChildren();
   const rows=result.replies||[];
   if(!rows.length){const empty=document.createElement("p");empty.className="empty-state";empty.textContent="Ainda não há respostas. Seja o primeiro a comentar.";panel.append(empty);}
   rows.forEach(reply=>{
    const item=document.createElement("article");item.className="community-post-reply";
    const head=document.createElement("div");head.className="community-post-reply-head";
    const author=document.createElement("a");author.href="/profiles/"+encodeURIComponent(reply.username||"");author.textContent=reply.display_name||reply.username||"Usuário";
    const time=document.createElement("span");time.className="community-post-reply-time";const date=reply.created_at?new Date(reply.created_at):null;time.textContent=date&&!Number.isNaN(date.getTime())?date.toLocaleString("pt-BR"):"";
    head.append(author,time);const text=document.createElement("div");text.className="community-post-reply-content";text.textContent=reply.content||"";item.append(head,text);panel.append(item);
   });
  }catch(error){panel.replaceChildren();const message=document.createElement("p");message.textContent=error.message;panel.append(message);}
  const form=document.createElement("form");form.className="community-post-reply-form";
  const input=document.createElement("input");input.maxLength=1000;input.placeholder="Escreva uma resposta...";input.setAttribute("aria-label","Escreva uma resposta");
  const send=button("Enviar");send.type="submit";form.append(input,send);
  form.addEventListener("submit",async event=>{event.preventDefault();const content=input.value.trim();if(!content)return;send.disabled=true;try{const created=await api("/api/posts/"+encodeURIComponent(post.id)+"/replies",{method:"POST",body:JSON.stringify({content})});const reply=created.reply||{};const item=document.createElement("article");item.className="community-post-reply";const head=document.createElement("div");head.className="community-post-reply-head";const author=document.createElement("a");author.href="/profiles/"+encodeURIComponent(reply.username||"");author.textContent=reply.display_name||reply.username||"Você";const time=document.createElement("span");time.className="community-post-reply-time";time.textContent="agora";head.append(author,time);const text=document.createElement("div");text.className="community-post-reply-content";text.textContent=reply.content||content;item.append(head,text);panel.insertBefore(item,form);input.value="";const replyButton=card.querySelector(".community-post-actions button:nth-child(2)");if(replyButton){const count=Number(post.reply_count||0)+1;post.reply_count=count;replyButton.textContent="Respostas ("+count+")";}}catch(error){notice(error.message);send.disabled=false;}});
  panel.append(form);
 }
 function installForum(){
  const panel=$("communityForumPanel");if(!panel)return;const content=panel.querySelector(".orkut-box-content");if(!content)return;content.replaceChildren();
  const heading=document.createElement("h2");heading.className="section-heading";heading.textContent="Publicações da comunidade";
  
  const composer=document.createElement("div");composer.className="community-post-composer";
  const create=button("Criar publicação",()=>openPostEditor());create.className="primary-button";composer.append(create);
  const list=document.createElement("div");list.id="communityPostList";list.className="community-post-list";content.append(heading,composer,list);loadPosts();
 }
 $("inviteCommunityFriends")?.addEventListener("click",inviteFriends);
 $("reportCommunityAbuse")?.addEventListener("click",reportCommunity);
 (async()=>{try{const me=await api("/api/auth/me");window.communityCurrentUserId=me.user?.id||null;const info=await api("/api/communities/"+encodeURIComponent(id));const community=info.community||{};const canPost=!!(community.is_member||community.is_owner);installForum();const composer=$("communityForumPanel")?.querySelector(".community-post-composer");if(composer&&!canPost)composer.hidden=true;const invite=$("inviteCommunityFriends");if(invite)invite.hidden=!canPost;const report=$("reportCommunityAbuse");if(report)report.hidden=!!community.is_owner;if(!canPost){const host=$("communityForumPanel")?.querySelector(".orkut-box-content"),list=$("communityPostList");if(host&&list){const notice=document.createElement("p");notice.className="empty-state";notice.textContent="Participe da comunidade para publicar.";host.insertBefore(notice,list);}}}catch(error){notice(error.message);}})();
})();
