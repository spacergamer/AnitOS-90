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

class FakeElement{
  constructor(key){this.dataset={inspectorTab:key,inspectorPanel:key};this.attributes={};this.listeners={};this.hidden=key!=="map";this.tabIndex=-1;}
  setAttribute(name,value){this.attributes[name]=value;}
  getAttribute(name){return this.attributes[name]??(name==="aria-selected"&&this.dataset.inspectorTab==="map"?"true":null);}
  addEventListener(name,fn){this.listeners[name]=fn;}
  focus(){this.focused=true;}
}
const tabs=keys.map(key=>new FakeElement(key));
const panels=keys.map(key=>new FakeElement(key));
const context={document:{querySelectorAll(selector){return selector==="[data-inspector-tab]"?tabs:panels;} }};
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
console.log("Tabletop inspector tabs tests passed.");
