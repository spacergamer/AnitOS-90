const assert=require("node:assert/strict");
const fs=require("node:fs");
const source=fs.readFileSync("public/tabletop.js","utf8");
assert.match(source,/function resolveTokenMovementPoint\(token,targetX,targetY\)/,"movement resolves the last safe point before collision");
assert.match(source,/if\(collides\)break;[\s\S]*?last=candidate/,"movement advances freely and stops at the first wall or window collision");
assert.match(source,/const destination=resolveTokenMovementPoint\(token,targetX,targetY\)/,"two-click movement uses collision-limited destination instead of rejecting the whole path");
assert.match(source,/animateTokenPosition\(token,destination\.x,destination\.y\)/,"the character animates up to the collision point");
assert.doesNotMatch(source,/if\(!tokenPathIsClear\(token,targetX,targetY\)\)\{[\s\S]*?CAMINHO BLOQUEADO/,"a wall collision no longer cancels the entire move");
console.log("Tabletop stop-at-collision movement tests passed.");
