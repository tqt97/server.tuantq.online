import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const fixture = join(dirname(fileURLToPath(import.meta.url)), 'fixtures/compose-valid.yml');

test('docker compose validates the production-shaped fixture', (t) => {
  const result = spawnSync('docker', ['compose', '-f', fixture, 'config', '--quiet'], { encoding: 'utf8' });
  if (result.error?.code === 'ENOENT') {
    t.skip('Docker CLI is not installed; CI runs this test on the Docker-enabled runner.');
    return;
  }
  assert.equal(result.status, 0, result.stderr || result.stdout);
});
