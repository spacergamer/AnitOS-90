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
  // Dentro da room o espaço é pequeno: começa com as listas laterais recolhidas
  // (o botão MAPAS/MÚSICAS na barra continua abrindo cada uma).
  if(document.documentElement.classList.contains("tabletop-embedded")&&window.innerWidth<1280){
    for(const item of controls)if(item.button&&item.panel&&item.button.getAttribute("aria-expanded")!=="false")item.button.click();
  }
})();
