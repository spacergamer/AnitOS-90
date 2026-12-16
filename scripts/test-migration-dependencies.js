"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const auth=fs.readFileSync("auth.js","utf8");
const tabletopObjectRevisions=fs.readFileSync("migrations/20261215000600_tabletop_map_object_revisions.sql","utf8");
const tabletopObjectOperations=fs.readFileSync("migrations/20261215000700_tabletop_object_operations.sql","utf8");
const tabletopLayerRevisions=fs.readFileSync("migrations/20261215000800_tabletop_layer_revisions.sql","utf8");
const tabletopMapOperations=fs.readFileSync("migrations/20261216000100_tabletop_map_operation_recovery.sql","utf8");
const legacyGroups=fs.readFileSync("migrations/20261118_anitope_msn_groups.sql","utf8");
const multiDevice=fs.readFileSync("migrations/20261204_anitope_msn_multi_device.sql","utf8");
const repair=fs.readFileSync("migrations/20261205_anitope_msn_group_messages_repair.sql","utf8");

const createGroupMessages="CREATE TABLE IF NOT EXISTS anitos_chat_group_messages";
const groupEnvelopeReference="REFERENCES anitos_chat_group_messages(id)";
assert.ok(legacyGroups.includes(createGroupMessages),"The original group migration must create the group-message table");
assert.ok(multiDevice.includes(createGroupMessages),"The multi-device migration must repair the prerequisite table before adding its FK");
assert.ok(multiDevice.indexOf(createGroupMessages)<multiDevice.indexOf(groupEnvelopeReference),"The group-message table must be created before the envelope FK");
assert.ok(repair.includes(createGroupMessages),"A later repair migration must heal databases with a stale migration ledger");
assert.ok(repair.includes("anitos_chat_group_messages_history_idx"),"The repair migration must restore the history index");
assert.ok(auth.includes('filter(name=>/^\\d+_.+\\.sql$/.test(name)).sort()'),"Startup must apply numbered migrations in lexical order");
assert.ok(tabletopObjectRevisions.includes("ADD COLUMN IF NOT EXISTS revision integer NOT NULL DEFAULT 1"),"existing map objects must receive a stable initial revision");
assert.ok(tabletopObjectRevisions.includes("CHECK (revision >= 1)"),"map object revisions must remain positive");
assert.ok(tabletopObjectOperations.includes("PRIMARY KEY (actor_id, operation_id)"),"object deletion operations must be uniquely replayable per actor");
assert.ok(tabletopObjectOperations.includes("expected_revision integer NOT NULL"),"deletion records must retain the revision that was removed");
assert.ok(tabletopLayerRevisions.includes("ADD COLUMN IF NOT EXISTS revision integer NOT NULL DEFAULT 1"),"existing tabletop layers must receive a stable initial revision");
assert.ok(tabletopLayerRevisions.includes("CHECK (revision >= 1)"),"tabletop layer revisions must remain positive");
assert.ok(tabletopMapOperations.includes("PRIMARY KEY (actor_id, operation_id)"),"map mutation operations must be uniquely replayable per actor");
assert.ok(tabletopMapOperations.includes("request_hash text NOT NULL"),"map mutation replay must reject changed request payloads");
assert.ok(tabletopMapOperations.includes("object-movement"),"the operation journal must restrict supported mutation types");
console.log("Database migration dependency checks passed.");

const importChoice=fs.readFileSync("migrations/20261205_anitope_msn_history_import_choice.sql","utf8");
assert.ok(importChoice.includes("ADD COLUMN IF NOT EXISTS import_history boolean NOT NULL DEFAULT false"),"History import preference migration must be idempotent");


const vault=fs.readFileSync("migrations/20261205_anitope_account_vault.sql","utf8");
assert.ok(vault.includes("REFERENCES anitos_chat_devices(user_id, device_id)"),"Account Vault migration must run after device registry creation");
assert.ok(vault.includes("REFERENCES anitos_chat_group_messages(id)"),"Account Vault migration must run after group message table creation");
assert.ok(vault.includes("DEFERRABLE INITIALLY DEFERRED"),"Vault current key-version reference must allow atomic bootstrap");

const vaultRecovery=fs.readFileSync("migrations/20261205_anitope_account_vault_recovery.sql","utf8");
assert.ok(vaultRecovery.includes("ADD COLUMN IF NOT EXISTS recovery_verifier text"),"Total-device-loss recovery needs a persisted verifier");

const vaultHistoryScope=fs.readFileSync("migrations/20261205_anitope_account_vault_history_import_scope.sql","utf8");
assert.ok(vaultHistoryScope.includes("ADD COLUMN IF NOT EXISTS history_import_enabled boolean NOT NULL DEFAULT true"),"Existing devices must retain their current history access during migration");

const deviceIp=fs.readFileSync("migrations/20261205_anitope_msn_device_last_ip.sql","utf8");
assert.ok(deviceIp.includes("ADD COLUMN IF NOT EXISTS last_ip text"),"Device IP metadata migration must be idempotent");
const tabletopForeignKeyIndexes=fs.readFileSync("migrations/20261216000200_tabletop_foreign_key_indexes.sql","utf8");
const tabletopForeignKeyColumns=[["anitos_tabletop_assets","created_by"],["anitos_tabletop_audio_folders","created_by"],["anitos_tabletop_audio_playback","track_id"],["anitos_tabletop_audio_playback","updated_by"],["anitos_tabletop_audio_tracks","created_by"],["anitos_tabletop_audio_tracks","folder_id"],["anitos_tabletop_cameras","target_token_id"],["anitos_tabletop_events","campaign_id"],["anitos_tabletop_events","created_by"],["anitos_tabletop_ground_items","campaign_id"],["anitos_tabletop_ground_items","created_by"],["anitos_tabletop_ground_items","item_id"],["anitos_tabletop_inventories","campaign_id"],["anitos_tabletop_inventories","character_id"],["anitos_tabletop_inventories","user_id"],["anitos_tabletop_items","created_by"],["anitos_tabletop_loot_containers","campaign_id"],["anitos_tabletop_loot_containers","created_by"],["anitos_tabletop_map_objects","created_by"],["anitos_tabletop_map_objects","layer_id"],["anitos_tabletop_maps","background_asset_id"],["anitos_tabletop_maps","created_by"],["anitos_tabletop_room_audio_playback","track_id"],["anitos_tabletop_room_audio_playback","updated_by"],["anitos_tabletop_sprites","character_id"],["anitos_tabletop_sprites","created_by"],["anitos_tabletop_tokens","character_id"],["anitos_tabletop_tokens","created_by"],["anitos_tabletop_tokens","sprite_id"]];
for(const [table,column] of tabletopForeignKeyColumns){
  const statement=new RegExp(`CREATE INDEX IF NOT EXISTS ${table}_${column}_fk_idx ON ${table}\\(\\s*${column}\\s*\\);`);
  assert.match(tabletopForeignKeyIndexes,statement,`Missing FK coverage index for ${table}.${column}`);
}
assert.equal((tabletopForeignKeyIndexes.match(/CREATE INDEX IF NOT EXISTS/g)||[]).length,tabletopForeignKeyColumns.length,"Every uncovered Tabletop FK must have exactly one explicit index");
