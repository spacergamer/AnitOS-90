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

assert.match(source,/function copyCameraCursorCoordinates\(\)/,"Ctrl+' deve copiar as coordenadas do cursor.");
assert.match(source,/function pasteCameraCursorCoordinates\(\)/,"Ctrl+/ deve preencher as coordenadas da câmera.");
assert.match(source,/x:Math\.round\(x-width\/2\),y:Math\.round\(height\/2-y\)/,"a captura deve usar a mesma origem central e o eixo Y exibidos no HUD.");
assert.match(source,/const worldX=point\.x\+Number\(state\.map\.width\)\/2,worldY=Number\(state\.map\.height\)\/2-point\.y/,"o preenchimento da câmera deve converter as coordenadas do HUD para coordenadas internas do mapa.");
assert.match(source,/point\.mapId!==state\.map\.id/,"coordenadas copiadas de outro mapa não podem ser reutilizadas.");
assert.match(source,/event\.code==="Quote"/,"o atalho de cópia deve reconhecer a tecla de apóstrofo.");
assert.match(source,/event\.code==="Slash"/,"o atalho de preenchimento deve reconhecer a tecla de barra.");
assert.match(source,/cameraCursorHidden:false/,"a mira da câmera deve iniciar visível.");
assert.match(source,/state\.cameraCursorHidden\)\{marker\.hidden=true;return;/,"a mira deve respeitar o estado de visibilidade.");
assert.match(source,/ctrlShiftPressed&&!event\.repeat&&!typing/,"Ctrl+Shift deve alternar a mira sem repetir enquanto as teclas ficam pressionadas.");
assert.match(source,/state\.cameraCursorHidden=!state\.cameraCursorHidden/,"o atalho deve alternar a visibilidade da mira.");
assert.match(source,/document\.addEventListener\("keydown",event=>\{\s*if\(event\.ctrlKey&&event\.shiftKey&&!cameraCursorShortcutLatched\)/,"Ctrl+Shift deve ser capturado na fase de captura.");
assert.match(source,/document\.addEventListener\("keyup",event=>\{\s*if\(!event\.ctrlKey\|\|!event\.shiftKey\)cameraCursorShortcutLatched=false/,"a trava deve ser liberada ao soltar um modificador.");
assert.match(source,/\$\("cameraCoordinateX"\)\.value=String\(worldX\)/,"o preenchimento deve converter e atualizar X.");
assert.match(source,/\$\("cameraCoordinateY"\)\.value=String\(worldY\)/,"o preenchimento deve converter e atualizar Y.");
const pasteMatch=source.match(/function pasteCameraCursorCoordinates\(\)\{([\s\S]*?)\n  \}/);
assert.ok(pasteMatch,"a rotina de preenchimento deve estar delimitada.");
assert.doesNotMatch(pasteMatch[1],/saveCameraMode\(/,"preencher coordenadas não deve aplicar/salvar a câmera automaticamente.");
console.log("Tabletop camera save regression tests passed.");
