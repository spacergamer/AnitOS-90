"use strict";

const assert=require("node:assert/strict");
const {EventEmitter}=require("node:events");
const {attachDatabasePoolMonitoring}=require("../database-pool-monitor");

const pool=new EventEmitter();
pool.totalCount=4;
pool.idleCount=2;
pool.waitingCount=1;
const logs=[];
const errors=[];
const monitor=attachDatabasePoolMonitoring(pool,{
 intervalMs:60_000,
 logger:{info:(...args)=>logs.push(args),error:(...args)=>errors.push(args)}
});
assert.ok(monitor,"monitor must attach to a configured pool");
pool.emit("connect");
pool.emit("acquire");
pool.emit("remove");
pool.emit("error",new Error("simulated idle client error"));
assert.deepEqual(monitor.snapshot(),{
 total:4,idle:2,waiting:1,
 events:{connect:1,acquire:1,remove:1,error:1}
});
assert.equal(errors.length,1);
monitor.stop();
assert.equal(pool.listenerCount("connect"),0);
assert.equal(pool.listenerCount("acquire"),0);
assert.equal(pool.listenerCount("remove"),0);
assert.equal(pool.listenerCount("error"),0);
assert.equal(attachDatabasePoolMonitoring(null),null);
console.log("Database pool observability tests passed.");
