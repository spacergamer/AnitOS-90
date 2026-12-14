(() => {
  "use strict";
  const tabs=[...document.querySelectorAll("[data-inspector-tab]")];
  const panels=[...document.querySelectorAll("[data-inspector-panel]")];
  if(!tabs.length||!panels.length)return;

  function activate(key,focus=false){
    const selected=tabs.find(tab=>tab.dataset.inspectorTab===key);
    const panel=panels.find(item=>item.dataset.inspectorPanel===key);
    if(!selected||!panel)return;
    for(const tab of tabs){
      const active=tab===selected;
      tab.setAttribute("aria-selected",String(active));
      tab.tabIndex=active?0:-1;
    }
    for(const item of panels)item.hidden=item!==panel;
    if(focus)selected.focus();
  }

  tabs.forEach((tab,index)=>{
    tab.addEventListener("click",()=>activate(tab.dataset.inspectorTab));
    tab.addEventListener("keydown",event=>{
      let next=index;
      if(event.key==="ArrowRight")next=(index+1)%tabs.length;
      else if(event.key==="ArrowLeft")next=(index-1+tabs.length)%tabs.length;
      else if(event.key==="Home")next=0;
      else if(event.key==="End")next=tabs.length-1;
      else return;
      event.preventDefault();
      activate(tabs[next].dataset.inspectorTab,true);
    });
  });

  const initial=tabs.find(tab=>tab.getAttribute("aria-selected")==="true")||tabs[0];
  activate(initial.dataset.inspectorTab);
})();
