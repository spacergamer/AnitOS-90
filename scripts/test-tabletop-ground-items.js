"use strict";
const fs=require("node:fs");
const route=fs.readFileSync("tabletop-interaction-routes.js","utf8");
const ui=fs.readFileSync("public/tabletop-interactions.js","utf8");
const html=fs.readFileSync("public/tabletop.html","utf8");
const migration=fs.readFileSync("migrations/20261214000400_tabletop_ground_items.sql","utf8");
for(const term of ["anitos_tabletop_ground_items","/ground-items","FOR UPDATE OF gi","grantItem(client,ground.campaign_id","campaignAccess(ground.campaign_id","canUseCharacter(ground.campaign_id","tabletop:loot:updated"])if(!route.includes(term))throw Error("API incompleta: "+term);
for(const term of ["groundItems","placeGroundItem","takeGroundItem"])if(!ui.includes(term))throw Error("UI incompleta: "+term);
for(const term of ["placeGroundItem","groundItemList"])if(!html.includes(term))throw Error("HTML incompleto: "+term);
for(const term of ["PRIMARY KEY","object_id text NOT NULL UNIQUE","quantity BETWEEN 1 AND 999","ENABLE ROW LEVEL SECURITY"])if(!migration.includes(term))throw Error("Migração incompleta: "+term);

const placeRouteCount=(route.match(/app\\.post\\("\/api\\/tabletop\\/maps\\/:mapId\\/ground-items"/g)||[]).length;
const takeRouteCount=(route.match(/app\\.post\\("\/api\\/tabletop\\/ground-items\\/:groundItemId\\/take"/g)||[]).length;
if(placeRouteCount!==1)throw Error("A rota de posicionamento no chão deve ser registrada uma única vez; encontradas: "+placeRouteCount);
if(takeRouteCount!==1)throw Error("A rota de coleta no chão deve ser registrada uma única vez; encontradas: "+takeRouteCount);
if(route.includes("tabletop:ground-item:updated")||ui.includes("tabletop:ground-item:updated"))throw Error("O evento legado de ground item não deve permanecer após a consolidação.");
if(!route.includes('emit("tabletop:loot:updated"'))throw Error("As alterações de itens no chão devem usar o evento canônico tabletop:loot:updated.");

console.log("Tabletop ground items: verificações estruturais concluídas.");
