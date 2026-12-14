(() => {
  "use strict";
  const workspace=document.getElementById("tabletopWorkspace");
  const controls=[
    {button:document.getElementById("mapsPanelToggle"),panel:document.getElementById("mapsPanel"),className:"maps-panel-collapsed",label:"MAPAS"},
    {button:document.getElementById("audioPanelToggle"),panel:document.getElementById("audioPanel"),className:"audio-panel-collapsed",label:"MÚSICAS"}
  ];
  if(!workspace)return;
  for(const item of controls){
    if(!item.button||!item.panel)continue;
    item.button.addEventListener("click",()=>{
      const expanded=item.button.getAttribute("aria-expanded")==="true";
      const nextExpanded=!expanded;
      item.button.setAttribute("aria-expanded",String(nextExpanded));
      item.panel.hidden=!nextExpanded;
      workspace.classList.toggle(item.className,!nextExpanded);
      item.button.textContent=item.label+": "+(nextExpanded?"OCULTAR":"MOSTRAR");
      item.button.setAttribute("aria-label",(nextExpanded?"Ocultar":"Mostrar")+" painel de "+item.label.toLowerCase());
    });
    item.button.textContent=item.label+": OCULTAR";
    item.button.setAttribute("aria-label","Ocultar painel de "+item.label.toLowerCase());
  }
})();
