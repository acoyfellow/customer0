import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { LEDGER_URL, receiptUrl, verifyEngineClaim, verifyProofs } from "./verify-receipts.mjs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const proofs = () => JSON.parse(read("proofs.json"));
const rejects = (edit, message) => {
  const p = proofs();
  edit(p);
  assert.throws(() => verifyProofs(p), message);
};

test("saved proofs verify", () => assert.equal(verifyProofs(proofs()).receipts.length, 3));

test("an edited engine claim fails", () => {
  rejects((p) => { p.engineClaim.outcome.summary += "!"; }, /entry hash/);
  rejects((p) => { p.engineClaim.signature = Buffer.alloc(64).toString("base64"); }, /bad Ed25519/);
  const other = generateKeyPairSync("ed25519").publicKey.export({ format: "jwk" }).x;
  assert.throws(() => verifyEngineClaim(proofs().engineClaim, Buffer.from(other, "base64url").toString("base64")), /wrong key/);
});

test("every edited receipt fails", () => {
  for (const i of proofs().receipts.keys()) {
    rejects((p) => { p.receipts[i].receipt.claim += "!"; }, /SHA-256/);
    rejects((p) => { p.receipts[i].receipt.blindedControls[0].caught = false; }, /SHA-256/);
    rejects((p) => { p.receipts[i].receipt.engine.sha256 = "0".repeat(64); }, /different engine/);
    rejects((p) => { p.receipts[i].receipt.challenges.push({ summary: "x" }); }, /challenged/);
  }
});

test("the built page links every proof and labels it correctly", () => {
  const html = read("public/index.html");
  const section = html.slice(html.indexOf('id="proofs"'), html.indexOf("<footer>"));
  const rows = section.match(/<li>.*?<\/li>/gs);
  assert.equal(rows.length, 4);
  for (const { receipt } of proofs().receipts) {
    const row = rows.find((r) => r.includes(receiptUrl(receipt.id)));
    assert.match(row, /SHA-256/);
    assert.doesNotMatch(row, /Ed25519/);
  }
  assert.match(rows.find((r) => r.includes(LEDGER_URL)), /Ed25519/);
});

test("the COSM projects are listed once each", () => {
  const urls = JSON.parse(read("public/spikes.json")).map((s) => s.url);
  assert.equal(new Set(urls).size, urls.length);
  for (const name of ["cosm", "cosm-ui", "cosmic", "cloudterm", "prove"]) assert.ok(urls.includes(`https://${name}.customer0.dev`), name);
});
