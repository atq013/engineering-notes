import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Update these baselines in the same reviewed change as any build input edit.
const reviewedInputs = {
  '.gitignore': '47d040c4a2285fb7c9f8b031d049c9a5f86e78ea',
  'astro.config.mjs': '3b9ee15155160c5f1bb835a73182c6074180144c',
  'package.json': '980ec514f42a0e72e42f588895856946351848cb',
  'package-lock.json': 'fb92df1602f1515fc0603a1b2b0542c52d0123be',
};

const blockedPath = /^(?:init(?:\/|$)|\.vscode\/(?:eslint[^/]*|tasks\.json|launch\.json|settings\.json)(?:\/|$))/i;

function blobHash(path) {
  let bytes = readFileSync(path);
  // Windows checkouts may convert the reviewed text files to CRLF.
  if (process.platform === 'win32') bytes = Buffer.from(bytes.toString('utf8').replace(/\r\n/g, '\n'));
  return createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
}

export function verifyBuildInputs(root, trackedPaths) {
  const paths = trackedPaths ?? execFileSync('git', ['ls-files', '-z', '--cached'], { cwd: root, encoding: 'utf8' }).split('\0');
  const unexpected = paths.find(path => blockedPath.test(path));
  if (unexpected) throw new Error(`Unexpected tracked build-risk path: ${unexpected}`);
  // Inspect disk separately: ignored/untracked files must also stop the build.
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (blockedPath.test(entry.name)) throw new Error(`Unexpected build-risk path: ${entry.name}`);
    if (entry.name.toLowerCase() !== '.vscode') continue;
    if (!entry.isDirectory()) throw new Error('Invalid .vscode directory');
    for (const child of readdirSync(join(root, entry.name))) {
      const path = `${entry.name}/${child}`;
      if (blockedPath.test(path)) throw new Error(`Unexpected build-risk path: ${path}`);
    }
  }

  for (const [path, expected] of Object.entries(reviewedInputs)) {
    const absolute = join(root, path);
    if (!lstatSync(absolute, { throwIfNoEntry: false })?.isFile()) {
      throw new Error(`Missing or invalid build input ${path}`);
    }
    const actual = blobHash(absolute);
    if (actual !== expected) {
      throw new Error(`Unreviewed build input ${path} (expected ${expected}, got ${actual})`);
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  try {
    verifyBuildInputs(process.cwd());
    console.log('Build input preflight passed');
  } catch (error) {
    console.error(`Build input preflight failed: ${error.message}`);
    process.exitCode = 1;
  }
}
