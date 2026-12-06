const assert = require("node:assert/strict");
const {normalizeBoardCharacters} = require("../auth");

const snapshot = [
  {id: "char-1", nome: "  Aline   Valença ", hp: 12},
  {id: "char-2", name: "Second Character", tags: ["light", "fade"]},
  {id: "char-3"}
];

const normalized = normalizeBoardCharacters(snapshot);
assert.equal(normalized.length, 3);
assert.deepEqual(normalized[0], {
  sourceKey: "char-1",
  name: "Aline   Valença",
  data: snapshot[0]
});
assert.equal(normalized[1].name, "Second Character");
assert.equal(normalized[2].name, "char-3", "falls back to stable source key");
assert.throws(() => normalizeBoardCharacters({not: "an array"}), TypeError);
assert.deepEqual(normalizeBoardCharacters([]), []);
assert.throws(() => normalizeBoardCharacters([null]), /invalid/i);
assert.throws(() => normalizeBoardCharacters(["not a character"]), /invalid/i);
assert.throws(() => normalizeBoardCharacters([{id: "", nome: "Missing stable key"}]), /valid id and name/i);
assert.throws(() => normalizeBoardCharacters([{id: "char-4", nome: "   "}]), /valid id and name/i);
assert.throws(() => normalizeBoardCharacters([{id: "same", nome: "Um"}, {id: "same", nome: "Dois"}]), /duplicate character IDs/i);
assert.throws(() => normalizeBoardCharacters([{id: "x".repeat(180), nome: "Nome"}]), /valid id and name/i);
assert.throws(() => normalizeBoardCharacters([{id: "char-1", nome: "Y".repeat(120)}]), /valid id and name/i);
assert.throws(() => normalizeBoardCharacters(Array(201).fill({id: "x", nome: "Personagem"})), /at most 200/i);
console.log("Board character sync normalization tests passed.");
