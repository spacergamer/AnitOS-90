"use strict";

const MAP_ID_PATTERN=/^[a-zA-Z0-9_-]{1,100}$/;

function attachTabletopMapHandlers(socket,{
  allowEvent,
  db,
  canAccessCampaign,
  canAccessTabletop=canAccessCampaign,
  logger=console
}={}) {
  if(!socket||typeof socket.on!=="function")throw new TypeError("A Socket.IO socket is required.");
  if(typeof allowEvent!=="function"||(db&&typeof db.query!=="function")||typeof canAccessCampaign!=="function") {
    throw new TypeError("Map room handler dependencies are incomplete.");
  }
  if(!socket.data)socket.data={};
  if(!Number.isSafeInteger(socket.data.tabletopMapRoomRevision))socket.data.tabletopMapRoomRevision=0;
  if(typeof socket.data.tabletopRequestedMapId!=="string")socket.data.tabletopRequestedMapId=null;
  if(typeof socket.data.tabletopMapCampaignId!=="string")socket.data.tabletopMapCampaignId=null;

  function readRevision(payload) {
    const supplied=Number(payload?.revision);
    return Number.isSafeInteger(supplied)&&supplied>=0
      ?supplied
      :socket.data.tabletopMapRoomRevision+1;
  }
  function respond(ack,result) {
    if(typeof ack==="function")ack(result);
  }
  function stale(mapId) {
    return {success:false,stale:true,mapId,error:"A troca de mapa substituiu esta solicitação."};
  }
  function clearTabletopRooms(keepCampaignId=null) {
    for(const room of [...(socket.rooms||[])]) {
      if(typeof room!=="string")continue;
      if(room.startsWith("tabletop:map:"))socket.leave(room);
      else if(room.startsWith("tabletop:campaign:")&&room!=="tabletop:campaign:"+keepCampaignId)socket.leave(room);
    }
    socket.data.tabletopMapCampaignId=keepCampaignId;
  }

  socket.on("tabletop:join",async(payload,ack)=>{
    if(!allowEvent(socket,"tabletop:join",20,60_000))return;
    if(!socket.data.userId||!db) {
      respond(ack,{success:false,error:"Entre na sua conta para acessar a mesa."});
      return;
    }
    const mapId=String(payload?.mapId||"");
    if(!MAP_ID_PATTERN.test(mapId)) {
      respond(ack,{success:false,error:"Mapa inválido."});
      return;
    }

    const revision=readRevision(payload);
    if(revision<socket.data.tabletopMapRoomRevision) {
      respond(ack,stale(mapId));
      return;
    }
    socket.data.tabletopMapRoomRevision=revision;
    socket.data.tabletopRequestedMapId=mapId;
    // A socket representa uma única mesa ativa. Retire inscrições anteriores
    // antes da consulta assíncrona, inclusive quando o novo mapa for recusado.
    clearTabletopRooms();

    const isCurrent=()=>socket.data.tabletopMapRoomRevision===revision&&socket.data.tabletopRequestedMapId===mapId;

    try {
      const result=await db.query("SELECT campaign_id FROM anitos_tabletop_maps WHERE id=$1 LIMIT 1",[mapId]);
      if(!isCurrent()) {
        respond(ack,stale(mapId));
        return;
      }
      const map=result.rows[0];
      const allowed=map?await canAccessTabletop(socket.data.userId,map.campaign_id):false;
      if(!isCurrent()) {
        respond(ack,stale(mapId));
        return;
      }
      if(!map||!allowed) {
        respond(ack,{success:false,error:"Mapa não encontrado ou sem permissão."});
        return;
      }

      socket.join("tabletop:map:"+mapId+":all");
      socket.join("tabletop:map:"+mapId+":user:"+socket.data.userId);
      socket.join("tabletop:campaign:"+map.campaign_id);
      socket.data.tabletopMapCampaignId=map.campaign_id;
      respond(ack,{success:true,mapId,revision});
    } catch(error) {
      if(isCurrent())logger.error("[tabletop] Falha ao entrar no canal do mapa:",error.message);
      respond(ack,isCurrent()
        ?{success:false,error:"Não foi possível conectar à mesa."}
        :stale(mapId));
    }
  });

  socket.on("tabletop:leave",payload=>{
    if(!allowEvent(socket,"tabletop:leave",30,60_000))return;
    const mapId=String(payload?.mapId||"");
    if(!MAP_ID_PATTERN.test(mapId))return;
    const revision=readRevision(payload);
    if(revision<socket.data.tabletopMapRoomRevision)return;
    // O cliente incrementa a revisão antes de emitir leave. Aceite essa revisão
    // nova somente se ela ainda se refere ao mapa atualmente inscrito.
    const leavingCurrent=socket.data.tabletopRequestedMapId===mapId&&revision>=socket.data.tabletopMapRoomRevision;
    if(revision>socket.data.tabletopMapRoomRevision) {
      socket.data.tabletopMapRoomRevision=revision;
      socket.data.tabletopRequestedMapId=null;
    } else if(leavingCurrent) {
      socket.data.tabletopRequestedMapId=null;
    }
    socket.leave("tabletop:map:"+mapId+":all");
    if(socket.data.userId)socket.leave("tabletop:map:"+mapId+":user:"+socket.data.userId);
    if(leavingCurrent&&socket.data.tabletopMapCampaignId) {
      socket.leave("tabletop:campaign:"+socket.data.tabletopMapCampaignId);
      socket.data.tabletopMapCampaignId=null;
    }
  });
}

module.exports={attachTabletopMapHandlers};
