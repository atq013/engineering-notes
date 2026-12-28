import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifyBuildInputs } from './build-preflight.mjs';

const source = fileURLToPath(new URL('../../', import.meta.url));
const inputs = ['.gitignore', 'astro.config.mjs', 'package.json', 'package-lock.json'];

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'en-preflight-'));
  t.after(() => {
    if (/^en-preflight-[^/\\]+$/.test(relative(resolve(tmpdir()), resolve(root)))) {
      rmSync(root, { recursive: true, force: true });
    }
  });
  for (const path of inputs) copyFileSync(join(source, path), join(root, path));
  return root;
}

test('reviewed build inputs pass', t => verifyBuildInputs(fixture(t), inputs));

test('tracked suspicious path is rejected even without a matching disk file', t => {
  assert.throws(() => verifyBuildInputs(fixture(t), [...inputs, '.vscode/eslint-check.sh']), /Unexpected tracked build-risk path/);
});

test('untracked or ignored init and editor task files are rejected', t => {
  const root = fixture(t);
  writeFileSync(join(root, 'init'), 'inert fixture');
  assert.throws(() => verifyBuildInputs(root, inputs), /Unexpected build-risk path: init/);
  rmSync(join(root, 'init'));
  mkdirSync(join(root, '.vscode'));
  writeFileSync(join(root, '.vscode', 'tasks.json'), '{}');
  assert.throws(() => verifyBuildInputs(root, inputs), /Unexpected build-risk path: .vscode\/tasks.json/);
});

for (const path of inputs) {
  test(`unreviewed edits to ${path} are rejected`, t => {
    const root = fixture(t);
    writeFileSync(join(root, path), 'inert modified fixture');
    assert.throws(() => verifyBuildInputs(root, inputs), /Unreviewed build input/);
  });
}
