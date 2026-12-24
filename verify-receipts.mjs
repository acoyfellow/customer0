// Checks proofs.json offline. No dependencies.
//   node verify-receipts.mjs          check the saved proofs
//   node verify-receipts.mjs --live   also compare them with the live sites
//
// Two different things are checked:
//   SHA-256   each prove receipt's evidence still matches its digest and id.
//   Ed25519   Firstlight signed its test of the prove engine that the receipts name.
// The receipts themselves carry no signature, so nothing here says they do.
import { createHash, createPublicKey, verify } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

// Pinned, so a changed proofs.json cannot bring its own key.
// Source: https://firstlight.customer0.dev/api/pubkey?ledger=prove-mvp
export const FIRSTLIGHT_KEY = "3lCwMy1vIVmudQ4PQcI4fLNggcbrjkhz0jb//weZP40=";
export const LEDGER_URL = "https://firstlight.customer0.dev/api/ledger?ledger=prove-mvp";
export const receiptUrl = (id) => `https://prove.customer0.dev/r/${id}`;

const DIGEST_KEYS = ["lane", "seed", "claim", "target", "baseResult", "headResult", "blindedControls", "tested", "limitations"];
const sha256 = (text) => createHash("sha256").update(text).digest("hex");
const canonical = (v) => {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (v && typeof v === "object") {
    return `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(",")}}`;
  }
  return JSON.stringify(v);
};
const need = (ok, message) => { if (!ok) throw new Error(message); };

export function verifyEngineClaim(claim, keyB64 = FIRSTLIGHT_KEY) {
  const key = createPublicKey({ key: { kty: "OKP", crv: "Ed25519", x: Buffer.from(keyB64, "base64").toString("base64url") }, format: "jwk" });
  const { signature, ...signed } = claim;
  const { entryHash, ...body } = signed;
  need(claim.keyId === sha256(keyB64).slice(0, 16), "engine claim: wrong key id");
  need(entryHash === sha256(canonical(body)), "engine claim: entry hash does not match");
  need(verify(null, Buffer.from(canonical(signed)), key, Buffer.from(signature, "base64")), "engine claim: bad Ed25519 signature");
  const defects = claim.calibration.defects;
  need(claim.verdict === "VERIFIED" && claim.subjectId === "prove", "engine claim: not a VERIFIED claim about prove");
  need(defects.length > 0 && defects.every((d) => d.caught === true), "engine claim: a planted defect got past");
  return { claimId: claim.claimId, engine: claim.subjectSha, caught: defects.length };
}

export function verifyReceipt(r, claim) {
  const fail = (message) => `${r.id}: ${message}`;
  const digest = sha256(canonical({ schema: r.schema, ...Object.fromEntries(DIGEST_KEYS.map((k) => [k, r[k]])) }));
  need(r.schema === "prove.receipt.v1", fail("unknown schema"));
  need(digest === r.digest && r.id.endsWith(`-${digest.slice(0, 10)}`), fail("evidence does not match its SHA-256 digest"));
  need(r.headResult.verdict === "PASS" && r.baseResult.verdict === (r.lane === "pr" ? "FAIL" : "PASS"), fail("results are not a pass"));
  need(r.blindedControls.length > 0 && r.blindedControls.every((c) => c.caught === true), fail("a broken copy got past"));
  need(r.limitations.length > 0, fail("does not say what it did not test"));
  need(r.status === "PASS" && r.challenges.length === 0, fail("has been challenged"));
  need(r.engine.sha256 === claim.subjectSha && r.firstlight.claimId === claim.claimId, fail("names a different engine"));
  return { id: r.id, digest, caught: r.blindedControls.length };
}

export function verifyProofs(proofs) {
  const engine = verifyEngineClaim(proofs.engineClaim);
  need(proofs.receipts.length > 0, "no receipts listed");
  return { engine, receipts: proofs.receipts.map(({ project, label, receipt }) => ({ project, label, ...verifyReceipt(receipt, proofs.engineClaim) })) };
}

export async function verifyLive(proofs) {
  const get = async (url) => {
    const res = await fetch(url);
    need(res.ok, `${url}: HTTP ${res.status}`);
    return res.json();
  };
  const ledger = await get(LEDGER_URL);
  need(ledger.publicKeyB64 === FIRSTLIGHT_KEY, "live Firstlight key differs from the pinned key");
  need(ledger.claims.some((c) => canonical(c) === canonical(proofs.engineClaim)), "engine claim is not in the live ledger");
  for (const { receipt } of proofs.receipts) {
    const live = await get(`https://prove.customer0.dev/api/receipts/${receipt.id}`);
    verifyReceipt(live, proofs.engineClaim);
    need(live.digest === receipt.digest, `${receipt.id}: live receipt differs from the saved one`);
    const page = await fetch(receiptUrl(receipt.id));
    need(page.ok, `${receiptUrl(receipt.id)}: HTTP ${page.status}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const proofs = JSON.parse(readFileSync(new URL("proofs.json", import.meta.url), "utf8"));
    const { engine, receipts } = verifyProofs(proofs);
    for (const r of receipts) console.log(`ok  SHA-256  ${r.id}  ${r.caught}/${r.caught} broken copies caught`);
    console.log(`ok  Ed25519  prove engine ${engine.engine.slice(0, 12)}  claim ${engine.claimId}  ${engine.caught}/${engine.caught} planted defects caught`);
    if (process.argv.includes("--live")) {
      await verifyLive(proofs);
      console.log(`ok  live     key, claim and ${receipts.length} receipts match, none challenged`);
    }
  } catch (error) {
    console.error(`FAIL  ${error.message}`);
    process.exit(1);
  }
}
