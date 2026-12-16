const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");

const source=fs.readFileSync("public/tabletop.js","utf8");
const match=source.match(/  function ensureImage\(asset\) \{[\s\S]*?\n  \}/);
assert.ok(match,"ensureImage must remain available in the tabletop client");

class FakeImage {
  static instances=[];
  static throwOnCreate=false;
  static throwOnSrc=false;
  static synchronousLoad=false;
  constructor(){
    if(FakeImage.throwOnCreate){FakeImage.throwOnCreate=false;throw new Error("constructor failed");}
    FakeImage.instances.push(this);
  }
  set src(value){
    if(FakeImage.throwOnSrc){FakeImage.throwOnSrc=false;throw new Error("src failed");}
    this._src=value;
    if(FakeImage.synchronousLoad){FakeImage.synchronousLoad=false;this.onload();}
  }
  get src(){return this._src;}
}

const state={images:new Map()};
const ensureImage=vm.runInNewContext("("+match[0].trim().replace(/^function ensureImage/,"function")+")",{state,Image:FakeImage,Promise});

async function main(){
  const asset={id:"asset-1",name:"Tile de teste",file_url:"/asset.png"};
  const first=ensureImage(asset);
  assert.equal(typeof first.then,"function","first load returns a Promise");
  const concurrent=ensureImage(asset);
  assert.equal(concurrent,first,"concurrent requests share the in-flight Promise");
  const image=FakeImage.instances[0];
  image.onload();
  assert.equal(await first,image,"the Promise resolves with the loaded image");

  const cached=ensureImage(asset);
  assert.equal(typeof cached.then,"function","cached images also return a Promise");
  assert.equal(await cached,image,"cached calls resolve with the same image");

  const failedAsset={id:"asset-failed",name:"Imagem inválida",file_url:"/broken.png"};
  const failed=ensureImage(failedAsset);
  const failedImage=FakeImage.instances[1];
  failedImage.onerror();
  await assert.rejects(failed,/Não foi possível carregar Imagem inválida/);
  assert.equal(state.images.has(failedAsset.id),false,"failed loads are removed from cache so they can be retried");
  const retry=ensureImage(failedAsset);
  assert.notEqual(retry,failed,"a retry starts a new load after failure");

  FakeImage.throwOnCreate=true;
  const constructorFailure=ensureImage({id:"asset-constructor",name:"Falha no construtor",file_url:"/constructor.png"});
  await assert.rejects(constructorFailure,/Não foi possível carregar Falha no construtor/);
  assert.equal(state.images.has("asset-constructor"),false,"constructor failures must clear the rejected cache entry");

  FakeImage.throwOnSrc=true;
  const sourceFailure=ensureImage({id:"asset-source",name:"Falha na URL",file_url:"/source.png"});
  await assert.rejects(sourceFailure,/Não foi possível carregar Falha na URL/);
  assert.equal(state.images.has("asset-source"),false,"synchronous src failures must clear the rejected cache entry");

  FakeImage.synchronousLoad=true;
  const syncAsset={id:"asset-sync",name:"Carga síncrona",file_url:"/sync.png"};
  const syncLoad=ensureImage(syncAsset);
  const syncImage=FakeImage.instances.at(-1);
  assert.equal(await syncLoad,syncImage,"synchronous load events must resolve normally");
  assert.equal(state.images.get(syncAsset.id),syncImage,"a synchronous load must not be overwritten by its Promise");

  await assert.rejects(ensureImage({id:"asset-missing-url",name:"Sem URL"}),/Imagem inválida/);
  assert.equal(state.images.has("asset-missing-url"),false,"invalid assets must not poison the cache");

  assert.match(source,/img\.src=image\.src/,"tile previews must use the shared image cache");
  assert.match(source,/img\.dataset\.loadState="loading"/,"tile previews expose a loading state");
  assert.match(source,/ERRO DE IMAGEM/,"failed previews must show a visible error state");

  console.log("Tabletop image cache regression tests passed.");
}
main().catch(error=>{console.error(error);process.exitCode=1;});
