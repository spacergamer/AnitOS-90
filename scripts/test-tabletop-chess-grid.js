const fs=require("node:fs"),assert=require("node:assert/strict"),vm=require("node:vm");
const app=fs.readFileSync("public/tabletop.js","utf8"),html=fs.readFileSync("public/tabletop.html","utf8");
const grab=n=>{const m=app.match(new RegExp("function "+n+"\\([\\s\\S]*?\\n  }\\n"));assert(m,n);return m[0].replace(/^function/,"function");};
const ctx={};vm.createContext(ctx);
vm.runInContext(app.match(/function isChessAsset[^\n]*/)[0]+"\n"+grab("tileGridGeometry"),ctx);
const map={width:2048,height:2048,grid_size:64},chess={name:"Padrão Xadrez 2×2 (256px)"};
// cor de cada quadrante de 128px, tiles de 256 colocados por cliques arbitrários
const colour=new Map();
for(const [x,y] of [[300,300],[470,310],[130,300],[300,500],[600,610],[90,90]]){
  const g=ctx.tileGridGeometry({x,y},256,256,map,chess);
  assert.equal((g.x-g.width/2)%256,0,"xadrez deve encaixar no período do tile");
  assert.equal((g.y-g.height/2)%256,0);
}
// tile 512: quadrantes de 256, período 512
const g=ctx.tileGridGeometry({x:700,y:700},512,512,map,chess);assert.equal((g.x-256)%512,0);
// rotated tiles stay within map bounds and align using their rotated footprint
for(const rotation of [0,90,180,270]){
  const edge=ctx.tileGridGeometry({x:2048,y:2048},256,128,map,{name:"Wall",category:"wall"},rotation,true);
  const left=edge.x-edge.boundsWidth/2,top=edge.y-edge.boundsHeight/2;
  assert.ok(left>=-0.001&&top>=-0.001,"rotated tile never extends beyond the top/left map edge");
  assert.ok(edge.x+edge.boundsWidth/2<=map.width+0.001&&edge.y+edge.boundsHeight/2<=map.height+0.001,"rotated tile never extends beyond the bottom/right map edge");
}
const unsnapped=ctx.tileGridGeometry({x:317,y:319},70,90,map,{name:"Ground",category:"ground"},0,false);
assert.equal(unsnapped.width,70,"disabled brush snapping preserves requested width");
assert.equal(unsnapped.height,90,"disabled brush snapping preserves requested height");
assert.equal(unsnapped.gridStep,0,"disabled brush snapping does not force grid spacing");
// outros tiles continuam na grade de 64
const w=ctx.tileGridGeometry({x:300,y:300},256,256,map,{name:"Parede"});assert.equal((w.x-128)%64,0);
assert.match(html,/<select id="gridSize"/);
for(const v of [16,32,64,128,256,512])assert.match(html,new RegExp('<option value="'+v+'">'));
console.log("Tabletop chess/grid checks passed.");
const hasSnap=/function snapObject\(/.test(app);assert(hasSnap,"mover/redimensionar devem reencaixar");
assert.match(app,/const g=snapObject\(object,width,height,rotation\)/,"tile saving snaps with the selected rotation included");
assert.match(app,/async function nudgeSelection\(screenDx,screenDy\)[\s\S]*?const geometry=snapObject\(/,"keyboard movement snaps selected tiles back to the grid");
assert.match(html,/id="objectFields" hidden/,"formulário de tile não deve aparecer desabilitado");
assert.match(app,/pickedAsset/,"personagem deve ser cadastrado e colocado em um passo");
console.log("Tabletop snap/character flow checks passed.");
assert.match(html,/id="newMapDialog"/);assert.match(html,/id="characterName"/);
assert.doesNotMatch(app,/prompt\("Nome do novo mapa/,"prompt() é bloqueado em iframes (aba Mesa da sala)");
assert.match(fs.readFileSync("tabletop-routes.js","utf8"),/\[16,32,64,128,256,512\]\.includes\(requestedGrid\)/);
console.log("Tabletop new-map dialog checks passed.");
const ui=fs.readFileSync("public/tabletop-interactions.js","utf8");
assert.equal((ui.match(/function takeGroundItem\(/g)||[]).length,1,"takeGroundItem duplicado");
assert.equal((html.match(/id="groundItemList"/g)||[]).length,1,"id groundItemList duplicado");
assert.doesNotMatch(ui,/takeGroundItem\(item\)\)/,"Recolher deve enviar a quantidade");
console.log("Tabletop loot duplicate checks passed.");
assert.match(app,/com o mesmo nome\. Vincular/,"vínculo por nome idêntico");console.log("Tabletop name-sync check passed.");
