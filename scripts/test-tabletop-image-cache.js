const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");

const source=fs.readFileSync("public/tabletop.js","utf8");
const match=source.match(/  function ensureImage\(asset\) \{[\s\S]*?\n  \}/);
assert.ok(match,"ensureImage must remain available in the tabletop client");

class FakeImage {
  static instances=[];
  constructor(){FakeImage.instances.push(this);}
  set src(value){this._src=value;}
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

  console.log("Tabletop image cache regression tests passed.");
}
main().catch(error=>{console.error(error);process.exitCode=1;});
