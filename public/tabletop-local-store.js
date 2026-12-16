(() => {
  "use strict";

  const DB_NAME = "anitope-tabletop-local";
  const DB_VERSION = 1;
  const SNAPSHOTS = "snapshots";
  const OPERATIONS = "operations";
  const BLOBS = "blobs";
  let databasePromise = null;

  function requestResult(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Falha ao acessar o armazenamento local."));
    });
  }

  function transactionDone(transaction) {
    return new Promise((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onabort = transaction.onerror = () => reject(transaction.error || new Error("A transação local não foi concluída."));
    });
  }

  function openDatabase() {
    if (!globalThis.indexedDB) return Promise.reject(new Error("Este navegador não oferece IndexedDB."));
    if (databasePromise) return databasePromise;
    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(SNAPSHOTS)) db.createObjectStore(SNAPSHOTS, {keyPath: "campaignId"});
        if (!db.objectStoreNames.contains(OPERATIONS)) {
          const operations = db.createObjectStore(OPERATIONS, {keyPath: "sequence", autoIncrement: true});
          operations.createIndex("campaignId", "campaignId", {unique: false});
          operations.createIndex("operationId", "operationId", {unique: true});
        }
        if (!db.objectStoreNames.contains(BLOBS)) {
          const blobs = db.createObjectStore(BLOBS, {keyPath: "id"});
          blobs.createIndex("campaignId", "campaignId", {unique: false});
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); databasePromise = null; };
        resolve(db);
      };
      request.onerror = () => { databasePromise = null; reject(request.error || new Error("Não foi possível abrir o armazenamento local.")); };
      request.onblocked = () => reject(new Error("O armazenamento local está ocupado por outra aba."));
    });
    return databasePromise;
  }

  function validCampaignId(campaignId) {
    if (typeof campaignId !== "string" || !campaignId.trim()) throw new TypeError("Campanha inválida para armazenamento local.");
    return campaignId;
  }

  async function saveSnapshot(campaignId, payload) {
    validCampaignId(campaignId);
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new TypeError("Snapshot local inválido.");
    const db = await openDatabase();
    const tx = db.transaction(SNAPSHOTS, "readwrite");
    tx.objectStore(SNAPSHOTS).put({campaignId, schemaVersion: 1, updatedAt: new Date().toISOString(), payload});
    await transactionDone(tx);
  }

  async function getSnapshot(campaignId) {
    validCampaignId(campaignId);
    const db = await openDatabase();
    const tx = db.transaction(SNAPSHOTS, "readonly");
    const done = transactionDone(tx);
    const result = await requestResult(tx.objectStore(SNAPSHOTS).get(campaignId));
    await done;
    return result || null;
  }

  async function deleteSnapshot(campaignId) {
    validCampaignId(campaignId);
    const db = await openDatabase();
    const tx = db.transaction(SNAPSHOTS, "readwrite");
    tx.objectStore(SNAPSHOTS).delete(campaignId);
    await transactionDone(tx);
  }

  async function enqueueOperation(campaignId, operation) {
    validCampaignId(campaignId);
    if (!operation || typeof operation !== "object" || Array.isArray(operation)) throw new TypeError("Operação local inválida.");
    const operationId = String(operation.operationId || "");
    const type = String(operation.type || "");
    if (!operationId || !type || !operation.payload || typeof operation.payload !== "object") throw new TypeError("Operação local precisa de operationId, type e payload.");
    const db = await openDatabase();
    const tx = db.transaction(OPERATIONS, "readwrite");
    tx.objectStore(OPERATIONS).add({
      campaignId, operationId, type, payload: operation.payload,
      createdAt: operation.createdAt || new Date().toISOString(),
      status: "pending"
    });
    await transactionDone(tx);
    return operationId;
  }

  async function listPendingOperations(campaignId) {
    validCampaignId(campaignId);
    const db = await openDatabase();
    const tx = db.transaction(OPERATIONS, "readonly");
    const done = transactionDone(tx);
    const index = tx.objectStore(OPERATIONS).index("campaignId");
    const records = await requestResult(index.getAll(IDBKeyRange.only(campaignId)));
    await done;
    return records.filter(record => record.status === "pending").sort((a, b) => a.sequence - b.sequence);
  }

  async function acknowledgeOperations(campaignId, operationIds) {
    validCampaignId(campaignId);
    if (!Array.isArray(operationIds) || operationIds.some(id => typeof id !== "string")) throw new TypeError("Lista de operações inválida.");
    const db = await openDatabase();
    const tx = db.transaction(OPERATIONS, "readwrite");
    const done = transactionDone(tx);
    const store = tx.objectStore(OPERATIONS);
    const index = store.index("campaignId");
    const records = await requestResult(index.getAll(IDBKeyRange.only(campaignId)));
    for (const record of records) if (operationIds.includes(record.operationId)) store.delete(record.sequence);
    await done;
  }

  async function saveBlob(campaignId, id, blob, metadata = {}) {
    validCampaignId(campaignId);
    if (typeof id !== "string" || !id || !(blob instanceof Blob)) throw new TypeError("Arquivo local inválido.");
    const db = await openDatabase();
    const tx = db.transaction(BLOBS, "readwrite");
    tx.objectStore(BLOBS).put({id, campaignId, blob, metadata, updatedAt: new Date().toISOString()});
    await transactionDone(tx);
  }

  async function listBlobs(campaignId) {
    validCampaignId(campaignId);
    const db = await openDatabase();
    const tx = db.transaction(BLOBS, "readonly");
    const done = transactionDone(tx);
    const records = await requestResult(tx.objectStore(BLOBS).index("campaignId").getAll(IDBKeyRange.only(campaignId)));
    await done;
    return records;
  }

  async function clearCampaign(campaignId) {
    validCampaignId(campaignId);
    const db = await openDatabase();
    const tx = db.transaction([SNAPSHOTS, OPERATIONS, BLOBS], "readwrite");
    const done = transactionDone(tx);
    tx.objectStore(SNAPSHOTS).delete(campaignId);
    for (const storeName of [OPERATIONS, BLOBS]) {
      const store = tx.objectStore(storeName);
      const records = await requestResult(store.index("campaignId").getAllKeys(IDBKeyRange.only(campaignId)));
      for (const key of records) store.delete(key);
    }
    await done;
  }

  window.ANITOPE_TABLETOP_LOCAL_STORE = Object.freeze({
    openDatabase, saveSnapshot, getSnapshot, deleteSnapshot,
    enqueueOperation, listPendingOperations, acknowledgeOperations,
    saveBlob, listBlobs, clearCampaign
  });
})();
