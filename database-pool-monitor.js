"use strict";

function attachDatabasePoolMonitoring(pool,{intervalMs=60_000,logger=console}={}){
 if(!pool||typeof pool.on!=="function")return null;
 const counters={connect:0,acquire:0,remove:0,error:0};
 const onConnect=()=>{counters.connect++;};
 const onAcquire=()=>{counters.acquire++;};
 const onRemove=()=>{counters.remove++;};
 const onError=error=>{
  counters.error++;
  logger.error("[db-pool] Erro em cliente ocioso:",error?.message||String(error));
 };
 pool.on("connect",onConnect);
 pool.on("acquire",onAcquire);
 pool.on("remove",onRemove);
 pool.on("error",onError);
 const snapshot=()=>({
  total:pool.totalCount??0,
  idle:pool.idleCount??0,
  waiting:pool.waitingCount??0,
  events:{...counters}
 });
 const timer=setInterval(()=>{
  logger.info("[db-pool] Métricas:",JSON.stringify(snapshot()));
 },Math.max(5_000,Number(intervalMs)||60_000));
 timer.unref?.();
 return {
  snapshot,
  stop(){
   clearInterval(timer);
   pool.removeListener("connect",onConnect);
   pool.removeListener("acquire",onAcquire);
   pool.removeListener("remove",onRemove);
   pool.removeListener("error",onError);
  }
 };
}

module.exports={attachDatabasePoolMonitoring};
