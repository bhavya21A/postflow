import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import legacy from '../src/legacy.js';
import membership from '../src/membership.js';

const origin = 'https://apnaflow.creovis.co';
const config = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
const allowed = config.match(/^ALLOWED_ORIGIN = "([^"]+)"/m)[1];
const env = { ALLOWED_ORIGIN: allowed };

test('production configuration uses ApnaFlow and excludes the retired domain', () => {
  assert.match(config, /^APP_URL = "https:\/\/apnaflow\.creovis\.co"$/m);
  assert.ok(allowed.split(',').includes(origin));
  assert.ok(!allowed.includes('postcircuit.creovis.co'));
});

for (const [name, worker] of [['legacy', legacy], ['membership', membership]]) {
  test(name + ' CORS allows ApnaFlow but not retired origin', async () => {
    for (const [o, expected] of [[origin, origin], ['https://postcircuit.creovis.co', null]]) {
      const response = await worker.fetch(new Request('https://worker.example.invalid/api/accounts', {method: 'OPTIONS', headers: {Origin: o}}), env);
      assert.equal(response.headers.get('access-control-allow-origin'), expected);
    }
  });
  test(name + ' callback fallback returns to ApnaFlow', async () => {
    const response = await worker.fetch(new Request('https://worker.example.invalid/oauth/' + (name === 'legacy' ? 'facebook' : 'meta') + '/callback'), env);
    const target = new URL(response.headers.get('Location'));
    assert.equal(target.origin, origin);
    assert.equal(target.searchParams.get('page'), 'accounts');
  });
}
