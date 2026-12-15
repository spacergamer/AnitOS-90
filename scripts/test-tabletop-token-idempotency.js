const fs=require("node:fs"),assert=require("node:assert/strict");
const routes=fs.readFileSync("tabletop-routes.js","utf8"),app=fs.readFileSync("public/tabletop.js","utf8");
const insertAt=routes.indexOf("INSERT INTO anitos_tabletop_tokens"),guardAt=routes.indexOf("created_at>now()-interval '10 seconds'");
assert(guardAt>0&&guardAt<insertAt,"a checagem de duplicata deve vir antes do INSERT do token");
assert.match(routes,/character_id IS NOT DISTINCT FROM \$6/);
assert.match(routes,/duplicate:true/);
assert.match(app,/const existing=state\.tokens\.find\(item=>item\.id===result\.token\.id\);if\(!existing\)state\.tokens\.push/,"soltar personagem não pode empurrar token já recebido pelo socket");
console.log("Tabletop token idempotency tests passed.");
