"use strict";
const assert=require("node:assert/strict");
const express=require("express");
const {registerAuthRoutes}=require("../auth");

async function main(){
  const inserted=[];
  const db={
    query:async(sql,params=[])=>{
      if(sql.includes("INSERT INTO anitos_rate_limits"))return {rows:[{request_count:1}]};
      if(sql.includes("INSERT INTO anitos_support_requests")){inserted.push(params);return {rows:[]};}
      return {rows:[]};
    }
  };
  const app=express();
  app.set("trust proxy",1);
  registerAuthRoutes(app,express,db);
  app.locals.securityAudit=async()=>{};
  const server=app.listen(0,"127.0.0.1");
  try{
    await new Promise(resolve=>server.once("listening",resolve));
    const address=server.address();
    const url="http://127.0.0.1:"+address.port+"/api/support/requests";
    const response=await fetch(url,{
      method:"POST",
      headers:{"Content-Type":"application/json","Origin":"http://127.0.0.1:"+address.port},
      body:JSON.stringify({name:"Visitante Teste",email:"Contato@exemplo.com",subject:"Dúvida sobre acesso",message:"Não consigo acessar minha conta e preciso de orientação."})
    });
    const result=await response.json();
    assert.equal(response.status,201,"O endpoint público deve aceitar uma solicitação válida sem sessão");
    assert.equal(result.ok,true);
    assert.equal(inserted.length,1,"A solicitação deve ser persistida no banco");
    assert.deepEqual(inserted[0].slice(1),["Visitante Teste","Contato@exemplo.com","Dúvida sobre acesso","Não consigo acessar minha conta e preciso de orientação."]);

    const invalid=await fetch(url,{
      method:"POST",
      headers:{"Content-Type":"application/json","Origin":"http://127.0.0.1:"+address.port},
      body:JSON.stringify({name:"X",email:"email-invalido",subject:"Oi",message:"curta"})
    });
    assert.equal(invalid.status,400,"O servidor deve rejeitar campos inválidos");
    assert.equal(inserted.length,1,"Dados inválidos não podem ser persistidos");

    const bot=await fetch(url,{
      method:"POST",
      headers:{"Content-Type":"application/json","Origin":"http://127.0.0.1:"+address.port},
      body:JSON.stringify({name:"Robô",email:"bot@exemplo.com",subject:"Spam",message:"Mensagem automatizada suficientemente longa.",website:"https://spam.example"})
    });
    assert.equal(bot.status,201,"O campo-isca deve responder sem revelar o bloqueio");
    assert.equal(inserted.length,1,"Submissões com o campo-isca preenchido não podem ser persistidas");
    console.log("Public Support API receiving, validation and honeypot checks passed.");
  }finally{
    await new Promise(resolve=>server.close(resolve));
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
