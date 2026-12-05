"use strict";
const crypto=require("node:crypto");

function stableJson(value){
  if(Array.isArray(value))return "["+value.map(stableJson).join(",")+"]";
  if(value&&typeof value==="object"){
    return "{"+Object.keys(value).sort().map(key=>JSON.stringify(key)+":"+stableJson(value[key])).join(",")+"}";
  }
  const encoded=JSON.stringify(value);
  if(encoded===undefined)throw new TypeError("Unsupported value in signed document.");
  return encoded;
}

function verifyDeviceSignature(publicJwk,document,signature){
  if(!publicJwk||typeof publicJwk!=="object"||typeof signature!=="string")return false;
  try{
    const key=crypto.createPublicKey({key:publicJwk,format:"jwk"});
    const bytes=Buffer.from(signature,"base64url");
    if(bytes.length!==64)return false;
    return crypto.verify("sha256",Buffer.from(stableJson(document)),{key,dsaEncoding:"ieee-p1363"},bytes);
  }catch{return false;}
}

module.exports={stableJson,verifyDeviceSignature};
