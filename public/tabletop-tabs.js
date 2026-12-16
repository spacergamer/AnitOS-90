(() => {
  "use strict";

  function bindTabs({tabs,panels,tabKeyAttribute,panelKeyAttribute}) {
    if(!tabs.length||!panels.length)return;
    const tabKey=element=>element.dataset[tabKeyAttribute];
    const panelKey=element=>element.dataset[panelKeyAttribute];

    function activate(key,focus=false) {
      const selected=tabs.find(tab=>tabKey(tab)===key);
      const panel=panels.find(item=>panelKey(item)===key);
      if(!selected||!panel)return;
      for(const tab of tabs) {
        const active=tab===selected;
        tab.setAttribute("aria-selected",String(active));
        tab.tabIndex=active?0:-1;
      }
      for(const item of panels)item.hidden=item!==panel;
      if(focus)selected.focus();
    }

    tabs.forEach((tab,index)=>{
      tab.addEventListener("click",()=>activate(tabKey(tab)));
      tab.addEventListener("keydown",event=>{
        let next=index;
        if(event.key==="ArrowRight")next=(index+1)%tabs.length;
        else if(event.key==="ArrowLeft")next=(index-1+tabs.length)%tabs.length;
        else if(event.key==="Home")next=0;
        else if(event.key==="End")next=tabs.length-1;
        else return;
        event.preventDefault();
        activate(tabKey(tabs[next]),true);
      });
    });

    const initial=tabs.find(tab=>tab.getAttribute("aria-selected")==="true")||tabs[0];
    activate(tabKey(initial));
  }

  bindTabs({
    tabs:[...document.querySelectorAll("[data-inspector-tab]")],
    panels:[...document.querySelectorAll("[data-inspector-panel]")],
    tabKeyAttribute:"inspectorTab",
    panelKeyAttribute:"inspectorPanel"
  });
  bindTabs({
    tabs:[...document.querySelectorAll("[data-tile-tab]")],
    panels:[...document.querySelectorAll("[data-tile-panel]")],
    tabKeyAttribute:"tileTab",
    panelKeyAttribute:"tilePanel"
  });
})();
