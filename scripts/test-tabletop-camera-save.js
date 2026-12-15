"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");

const source=fs.readFileSync("public/tabletop.js","utf8");
const match=source.match(/function scheduleCameraSave\(\) \{([\s\S]*?)\n  \}\n  async function uploadCharacterFile/);
assert.ok(match,"scheduleCameraSave deve existir antes do fluxo de importação de personagens.");
const save=match[1];

assert.doesNotMatch(save,/selectedSprite|findTokenPlacement/,"salvar a câmera não pode depender de um sprite selecionado.");
assert.match(save,/const mapId=state\.map\.id/,"a operação deve capturar o mapa que iniciou o salvamento.");
assert.match(save,/state\.map\.id!==mapId/,"um timer antigo não deve salvar a câmera após a troca de mapa.");
assert.match(save,/state\.map\?\.id===mapId/,"uma resposta atrasada não deve sobrescrever a câmera de outro mapa.");
assert.match(save,/zoom,targetTokenId/,"o salvamento deve preservar zoom e alvo de acompanhamento.");
console.log("Tabletop camera save regression tests passed.");
