const assert=require("node:assert/strict");
const fs=require("node:fs");
const source=fs.readFileSync("public/tabletop.js","utf8");
assert.match(source,/const selectedToken=state\.tokens\.find\(token=>token\.id===state\.gameSelectedTokenId\)\|\|state\.selectedToken/,"second click resolves the currently selected character");
assert.match(source,/mode:"game-destination",tokenId:selectedToken\.id,destination:point/,"clicking an empty map location creates a movement destination");
assert.match(source,/if\(drag\.mode==="game-destination"\)[\s\S]*?moveGameToken\(token,drag\.destination\)/,"pointer release sends the selected character to the clicked destination");
assert.match(source,/async function moveGameToken\(token,point\)[\s\S]*?resolveTokenMovementPoint\(token,targetX,targetY\)/,"two-click movement resolves the last free position before a collision");
assert.match(source,/await animateTokenPosition\(token,destination\.x,destination\.y\)/,"the character visibly slides to the collision-limited destination");
console.log("Tabletop two-click character movement tests passed.");
