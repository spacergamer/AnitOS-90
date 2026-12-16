const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");

const html=fs.readFileSync("public/tabletop.html","utf8");
const css=fs.readFileSync("public/tabletop.css","utf8");
const source=fs.readFileSync("public/tabletop-tabs.js","utf8");
const keys=["map","tiles","characters","camera","interactions","audio"];
assert.match(html,/role="tablist" aria-label="Ferramentas da mesa"/);
for(const key of keys){
  assert.match(html,new RegExp('data-inspector-tab="'+key+'"'));
  assert.match(html,new RegExp('data-inspector-panel="'+key+'"'));
}
assert.match(html,/id="mapCanvas"/);
assert.match(html,/id="tileLibrary"/);
assert.match(html,/id="audioTrackList"/);
assert.match(html,/src="\/tabletop-tabs\.js" defer/);
assert.match(css,/\.inspector-tab-panel\[hidden\]\{display:none!important\}/);
assert.match(css,/@media\(max-width:700px\)[\s\S]*\.inspector-tabs/);

const nestedKeys=["tiles","characters"];
assert.match(html,/role="tablist" aria-label="Bibliotecas de tiles e personagens"/);
for(const key of nestedKeys){
  assert.match(html,new RegExp('data-tile-tab="'+key+'"'));
  assert.match(html,new RegExp('data-tile-panel="'+key+'"'));
}
assert.match(html,/id="tileSubTabTiles" role="tab"[^>]*aria-controls="tileSubpanelTiles"/);
assert.match(html,/id="tileSubTabCharacters" role="tab"[^>]*aria-controls="tileSubpanelCharacters"/);
assert.match(html,/id="tileSubpanelTiles"[^>]*role="tabpanel"[^>]*aria-labelledby="tileSubTabTiles"/);
assert.match(html,/id="tileSubpanelCharacters"[^>]*role="tabpanel"[^>]*aria-labelledby="tileSubTabCharacters"/);
assert.match(html,/id="inspectorPanelMap"[^>]*tabindex="0"/);

class FakeElement{
  constructor(key,attribute){
    this.dataset={[attribute]:key};
    this.attributes={};
    this.listeners={};
    this.hidden=key!=="map"&&key!=="tiles";
    this.tabIndex=-1;
  }
  setAttribute(name,value){this.attributes[name]=value;}
  getAttribute(name){return this.attributes[name]??(name==="aria-selected"&&this.dataset.inspectorTab==="map"||name==="aria-selected"&&this.dataset.tileTab==="tiles"?"true":null);}
  addEventListener(name,fn){this.listeners[name]=fn;}
  focus(){this.focused=true;}
}
const tabs=keys.map(key=>new FakeElement(key,"inspectorTab"));
const panels=keys.map(key=>new FakeElement(key,"inspectorPanel"));
const tileTabs=nestedKeys.map(key=>new FakeElement(key,"tileTab"));
const tilePanels=nestedKeys.map(key=>new FakeElement(key,"tilePanel"));
const context={document:{querySelectorAll(selector){
  if(selector==="[data-inspector-tab]")return tabs;
  if(selector==="[data-inspector-panel]")return panels;
  if(selector==="[data-tile-tab]")return tileTabs;
  if(selector==="[data-tile-panel]")return tilePanels;
  return [];
}}};
vm.runInNewContext(source,context);
assert.equal(tabs[0].attributes["aria-selected"],"true");
assert.equal(tabs[0].tabIndex,0);
assert.equal(panels[0].hidden,false);
assert.ok(panels.slice(1).every(panel=>panel.hidden));

tabs[5].listeners.click();
assert.equal(tabs[5].attributes["aria-selected"],"true");
assert.equal(panels[5].hidden,false);
assert.ok(panels.slice(0,5).every(panel=>panel.hidden));

let prevented=false;
tabs[5].listeners.keydown({key:"ArrowRight",preventDefault(){prevented=true;}});
assert.equal(prevented,true);
assert.equal(tabs[0].attributes["aria-selected"],"true");
assert.equal(tabs[0].focused,true);
assert.equal(panels[0].hidden,false);

prevented=false;
tabs[0].listeners.keydown({key:"End",preventDefault(){prevented=true;}});
assert.equal(prevented,true);
assert.equal(tabs[5].attributes["aria-selected"],"true");
assert.equal(tabs[5].focused,true);

assert.equal(tileTabs[0].attributes["aria-selected"],"true");
assert.equal(tileTabs[0].tabIndex,0);
assert.equal(tilePanels[0].hidden,false);
assert.equal(tilePanels[1].hidden,true);
tileTabs[1].listeners.click();
assert.equal(tileTabs[1].attributes["aria-selected"],"true");
assert.equal(tileTabs[0].tabIndex,-1);
assert.equal(tilePanels[0].hidden,true);
assert.equal(tilePanels[1].hidden,false);

prevented=false;
tileTabs[1].listeners.keydown({key:"ArrowLeft",preventDefault(){prevented=true;}});
assert.equal(prevented,true);
assert.equal(tileTabs[0].attributes["aria-selected"],"true");
assert.equal(tileTabs[0].focused,true);
assert.equal(tilePanels[0].hidden,false);
assert.equal(tilePanels[1].hidden,true);
console.log("Tabletop inspector and nested tabs tests passed.");
