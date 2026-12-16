const fs = require("node:fs");
const assert = require("node:assert/strict");
const vm = require("node:vm");

const html = fs.readFileSync("public/tabletop.html", "utf8");
const css = fs.readFileSync("public/tabletop.css", "utf8");
const app = fs.readFileSync("public/tabletop.js", "utf8");
const audio = fs.readFileSync("public/tabletop-audio.js", "utf8");
const panels = fs.readFileSync("public/tabletop-panels.js", "utf8");
const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));

assert.match(html, /id="mapsPanel"/);
assert.match(html, /id="mapList"/);
assert.match(html, /id="audioPanel"/);
assert.match(html, /id="audioTrackList"/);
assert.match(html, /id="mapsPanelToggle"[^>]*aria-controls="mapsPanel"/);
assert.match(html, /id="audioPanelToggle"[^>]*aria-controls="audioPanel"/);
assert.equal((html.match(/id="audioTrackList"/g) || []).length, 1);
assert.match(app, /function renderMapList\(\)/);
assert.match(app, /item\.addEventListener\("click",\(\)=>selectMap\(map\.id\)\)/);
assert.match(audio, /const list=\$\("audioTrackList"\)/);
assert.match(audio, /function renderTracks\(\)/);
assert.match(audio, /audioTrackCount/);
assert.match(panels, /aria-expanded/);
assert.match(panels, /maps-panel-collapsed/);
assert.match(panels, /audio-panel-collapsed/);
assert.match(panels, /window\.addEventListener\("resize",applyResponsiveDefaults/);
assert.match(panels, /item\.panel\.contains\(document\.activeElement\)/);
assert.match(css, /\.maps-panel\[hidden\],\.audio-panel\[hidden\]/);
assert.match(css, /@media\(max-width:700px\)/);
assert.match(css, /\.panel-dock-tools button:focus-visible/);
assert.match(packageJson.scripts.test, /test-tabletop-side-panels\.js/);

function createHarness({width=1440,embedded=false,focusInside=false}={}){
  const listeners={};
  const classes=new Set(embedded?["tabletop-embedded"]:[]);
  const workspaceClasses=new Set();
  const makeElement=(id,expanded)=>{
    const attrs={"aria-expanded":String(expanded)};
    return {
      id,hidden:false,textContent:"",attrs,listeners:{},focused:false,
      setAttribute(name,value){attrs[name]=String(value);},
      getAttribute(name){return attrs[name]??null;},
      addEventListener(name,callback){this.listeners[name]=callback;},
      focus(){this.focused=true;document.activeElement=this;},
      contains(target){return target===this.child;}
    };
  };
  const mapsButton=makeElement("mapsPanelToggle",true);
  const audioButton=makeElement("audioPanelToggle",true);
  const mapsPanel=makeElement("mapsPanel",true);
  const audioPanel=makeElement("audioPanel",true);
  const workspace={classList:{toggle(name,on){if(on)workspaceClasses.add(name);else workspaceClasses.delete(name);}}};
  const elements={tabletopWorkspace:workspace,mapsPanelToggle:mapsButton,mapsPanel,audioPanelToggle:audioButton,audioPanel};
  const document={
    documentElement:{classList:{contains(name){return classes.has(name);}}},
    activeElement:null,
    getElementById(id){return elements[id]||null;}
  };
  if(focusInside){mapsPanel.child={};document.activeElement=mapsPanel.child;}
  const window={innerWidth:width,addEventListener(name,callback){listeners[name]=callback;}};
  vm.runInNewContext(panels,{document,window});
  return {mapsButton,audioButton,mapsPanel,audioPanel,workspaceClasses,listeners,document,window};
}

const mobile=createHarness({width:390});
assert.equal(mobile.mapsPanel.hidden,true,"painel de mapas deve iniciar recolhido no mobile");
assert.equal(mobile.audioPanel.hidden,true,"painel de músicas deve iniciar recolhido no mobile");
assert.equal(mobile.mapsButton.getAttribute("aria-expanded"),"false");
mobile.mapsButton.listeners.click();
assert.equal(mobile.mapsPanel.hidden,false,"o botão deve reabrir o painel");
assert.equal(mobile.mapsButton.getAttribute("aria-expanded"),"true");
mobile.window.innerWidth=1440;
mobile.listeners.resize();
assert.equal(mobile.mapsPanel.hidden,false,"a escolha manual deve sobreviver ao redimensionamento");
assert.equal(mobile.audioPanel.hidden,false,"painel não manipulado deve acompanhar o desktop");

const embedded=createHarness({width:1100,embedded:true});
assert.equal(embedded.mapsPanel.hidden,true,"room estreita deve iniciar com painéis recolhidos");
embedded.window.innerWidth=1400;
embedded.listeners.resize();
assert.equal(embedded.mapsPanel.hidden,false,"room larga deve expandir painéis ainda não manipulados");

const focus=createHarness({width:1440,focusInside:true});
focus.mapsButton.listeners.click();
assert.equal(focus.mapsButton.focused,true,"recolher painel com foco interno deve devolver foco ao botão");

console.log("Tabletop side-panel regression checks passed.");
