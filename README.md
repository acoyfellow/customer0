# customer0

Text-only index of spikes at [customer0.dev](https://customer0.dev). Installable as a PWA, works offline.

Add a spike: append it to `spikes.json`, then:

```sh
bun build.ts
npx wrangler deploy
```

Output: `index.html`, `llms.txt`, `spikes.json`, `manifest.webmanifest`, `sw.js`, `icon.svg` in `public/`.

## Receipts

`proofs.json` holds the receipts linked on the page. The build stops if one fails.

```sh
npm test         # offline checks, including edited copies that must fail
npm run verify   # also compares with the live receipts
```

- **SHA-256:** each prove receipt's evidence matches its digest. Receipts are not signed yet.
- **Ed25519:** Firstlight signed its test of the prove engine those receipts name. The public key is pinned in `verify-receipts.mjs`.
