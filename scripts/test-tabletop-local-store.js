const assert = require("node:assert/strict");
const fs = require("node:fs");

const store = fs.readFileSync("public/tabletop-local-store.js", "utf8");
const html = fs.readFileSync("public/tabletop.html", "utf8");

assert.match(store, /indexedDB\.open\(DB_NAME, DB_VERSION\)/, "Local drafts must use IndexedDB");
for (const name of ["snapshots", "operations", "blobs"]) {
  assert.match(store, new RegExp('createObjectStore\\(' + name + '\\b'), name + " store must exist");
}
for (const method of ["saveSnapshot", "getSnapshot", "deleteSnapshot", "enqueueOperation", "listPendingOperations", "acknowledgeOperations", "saveBlob", "listBlobs", "clearCampaign"]) {
  assert.match(store, new RegExp(method + ":"), "Local storage must expose " + method);
}
assert.match(store, /createIndex\("operationId", "operationId", \{unique: true\}\)/, "Operation IDs must be unique for idempotent journaling");
assert.match(store, /status: "pending"/, "New operations must remain pending until acknowledged");
assert.match(store, /sort\(\(a, b\) => a\.sequence - b\.sequence\)/, "Pending operations must preserve insertion order");
assert.match(store, /blob, metadata/, "Binary assets must be stored separately from JSON snapshots");
assert.match(store, /await done;/, "Multi-store cleanup must await its transaction");
assert.match(html, /src="\/tabletop-local-store\.js" defer/, "IndexedDB storage must load before the Tabletop editor");
console.log("Tabletop IndexedDB local storage contract tests passed.");
