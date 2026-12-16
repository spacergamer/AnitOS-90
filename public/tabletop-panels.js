(() => {
  "use strict";
  const workspace=document.getElementById("tabletopWorkspace");
  if(!workspace)return;

  const controls=[
    {button:document.getElementById("mapsPanelToggle"),panel:document.getElementById("mapsPanel"),className:"maps-panel-collapsed",label:"MAPAS"},
    {button:document.getElementById("audioPanelToggle"),panel:document.getElementById("audioPanel"),className:"audio-panel-collapsed",label:"MÚSICAS"}
  ].filter(item=>item.button&&item.panel);

  function setExpanded(item,expanded,returnFocus=false){
    const nextExpanded=Boolean(expanded);
    if(!nextExpanded&&item.panel.contains(document.activeElement)&&returnFocus)item.button.focus();
    item.button.setAttribute("aria-expanded",String(nextExpanded));
    item.panel.hidden=!nextExpanded;
    workspace.classList.toggle(item.className,!nextExpanded);
    item.button.textContent=item.label+": "+(nextExpanded?"OCULTAR":"MOSTRAR");
    item.button.setAttribute("aria-label",(nextExpanded?"Ocultar":"Mostrar")+" painel de "+item.label.toLowerCase());
  }

  for(const item of controls){
    item.userChanged=false;
    const initiallyExpanded=item.button.getAttribute("aria-expanded")!=="false";
    setExpanded(item,initiallyExpanded);
    item.button.addEventListener("click",()=>{
      item.userChanged=true;
      const expanded=item.button.getAttribute("aria-expanded")==="true";
      setExpanded(item,!expanded,true);
    });
  }

  function shouldCollapseByDefault(){
    const embedded=document.documentElement.classList.contains("tabletop-embedded");
    return window.innerWidth<701||(embedded&&window.innerWidth<1280);
  }

  function applyResponsiveDefaults(){
    const collapse=shouldCollapseByDefault();
    for(const item of controls){
      if(!item.userChanged)setExpanded(item,!collapse,true);
    }
  }

  applyResponsiveDefaults();
  window.addEventListener("resize",applyResponsiveDefaults,{passive:true});
})();
