const fs=require("node:fs"),assert=require("node:assert/strict");
const app=fs.readFileSync("public/tabletop.js","utf8"),css=fs.readFileSync("public/tabletop.css","utf8"),panels=fs.readFileSync("public/tabletop-panels.js","utf8"),html=fs.readFileSync("public/tabletop.html","utf8");
assert.match(app,/function draw\(\) \{scheduleDraw\(\);\}/,"draw() deve juntar chamadas em um quadro");
assert.match(app,/drawFramePending=false;drawNow\(\)/);
assert.match(app,/if\(!litBy\.length\)/,"tiles fora do alcance das luzes não devem montar canvas auxiliar");
assert.match(app,/if\(!lights\.length&&!\(Number\(object\.rotation\)\|\|0\)&&\(object\.asset_shape\|\|"square"\)==="square"/,"caminho rápido para tiles quadrados sem rotação");
assert.match(css,/html\.tabletop-embedded:not\(\.tabletop-game-mode\) \.map-panel\{order:-1/,"na room o mapa vem antes dos painéis");
assert.match(panels,/tabletop-embedded[\s\S]*innerWidth<1280/,"painéis laterais começam recolhidos na room");
assert.match(app,/const objectCache=\{/,"camada de objetos deve ter cache");
assert.match(app,/function objectsSignature\(/);
assert.match(app,/state\.zoom<=cacheScale\*1\.05/,"cache só vale com zoom baixo");
assert.match(app,/state\.pointer\?\.mode!=="move"/,"não usa cache ao arrastar tile");
assert.match(css,/\.inspector-tab-panel\{grid-auto-rows:min-content\}/,"linhas das abas não podem ser espremidas");
console.log("Tabletop performance and embed layout tests passed.");

assert.match(app,/lightBallImage\.src="\/img\/balls\.png"/,"a esfera de Luz deve usar balls.png");
assert.doesNotMatch(app,/drawCoordinatePlane/,"os eixos tracejados e a marcação X: 0, Y: 0 não devem ser renderizados");
assert.doesNotMatch(app,/const arrow=\(x,y,dx,dy\)/,"o plano cartesiano não deve desenhar pontas de seta");
assert.doesNotMatch(app,/arrow\(map\.(?:width|height)|arrow\(0,centerY/,"o plano cartesiano não deve exibir setas nas extremidades");
assert.match(app,/originX=map\.width\/2,originY=map\.height\/2/,"a grade deve ser centrada na origem");
assert.match(app,/point\.x-Number\(state\.map\.width\)\/2/,"X deve ser relativo ao centro do mapa");
assert.match(app,/Number\(state\.map\.height\)\/2-point\.y/,"Y positivo deve apontar para cima");
assert.doesNotMatch(html,/class="app-footer"/,"o rodapé deve ser removido por completo");
assert.doesNotMatch(html,/class="canvas-hint"/,"a barra de instruções de navegação deve ser removida");
assert.match(html,/src="\/img\/OTHERWORLD\.png"/,"o cabeçalho deve usar a imagem OTHERWORLD.png");
assert.doesNotMatch(html,new RegExp(String.fromCharCode(183)),"os textos do editor não devem usar separadores de ponto médio");
assert.match(css,/\.app-mark-image/,"o logotipo tem dimensões e ajuste próprios");

console.log("Tabletop coordinate plane and light marker tests passed.");
