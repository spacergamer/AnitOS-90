const assert = require("node:assert/strict");
const {rotatedBounds,boxesOverlap,tokenVisibleToUser} = require("../tabletop-routes");

function main() {
  const wall = {x:100,y:100,width:40,height:120,rotation:0};
  const rotated = rotatedBounds({...wall,rotation:90});
  assert.ok(Math.abs(rotated.left-40)<0.001);
  assert.ok(Math.abs(rotated.right-160)<0.001);
  assert.ok(Math.abs(rotated.top-80)<0.001);
  assert.ok(Math.abs(rotated.bottom-120)<0.001);

  const character = {x:100,y:100,width:32,height:32};
  assert.equal(boxesOverlap(character,wall),true,"character bounds intersect a wall");
  assert.equal(boxesOverlap({...character,x:10,y:10},wall),false,"separate objects do not collide");
  assert.equal(boxesOverlap(character,rotated),true,"rotated obstacle bounds are respected");

  const everyone = {visibility_mode:"everyone",visible_to_user_ids:[]};
  const controller = {visibility_mode:"controller",assigned_player_id:"player-1",visible_to_user_ids:[]};
  const selected = {visibility_mode:"selected",visible_to_user_ids:["player-2"]};
  assert.equal(tokenVisibleToUser(everyone,"stranger","owner-1"),true);
  assert.equal(tokenVisibleToUser(controller,"player-1","owner-1"),true);
  assert.equal(tokenVisibleToUser(controller,"player-2","owner-1"),false);
  assert.equal(tokenVisibleToUser(selected,"player-2","owner-1"),true);
  assert.equal(tokenVisibleToUser(selected,"player-3","owner-1"),false);
  assert.equal(tokenVisibleToUser(selected,"owner-1","owner-1"),true,"the campaign owner always retains visibility");

  console.log("Tabletop character geometry and visibility tests passed.");
}
main();