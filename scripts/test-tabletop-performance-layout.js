const fs=require("node:fs"),assert=require("node:assert/strict");
const app=fs.readFileSync("public/tabletop.js","utf8"),css=fs.readFileSync("public/tabletop.css","utf8"),panels=fs.readFileSync("public/tabletop-panels.js","utf8");
assert.match(app,/function draw\(\) \{scheduleDraw\(\);\}/,"draw() deve juntar chamadas em um quadro");
assert.match(app,/drawFramePending=false;drawNow\(\)/);
assert.match(app,/if\(!litBy\.length\)/,"tiles fora do alcance das luzes não devem montar canvas auxiliar");
assert.match(app,/if\(!lights\.length&&!\(Number\(object\.rotation\)\|\|0\)&&\(object\.asset_shape\|\|"square"\)==="square"/,"caminho rápido para tiles quadrados sem rotação");
assert.match(css,/html\.tabletop-embedded:not\(\.tabletop-game-mode\) \.map-panel\{order:-1/,"na room o mapa vem antes dos painéis");
assert.match(panels,/tabletop-embedded[\s\S]*innerWidth<1280/,"painéis laterais começam recolhidos na room");
console.log("Tabletop performance and embed layout tests passed.");
