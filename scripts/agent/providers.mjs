import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

// Provider contract: return { name, markdown } objects; do not write to the site.
export async function queueProvider({ queueDir }) {
  let files;
  try { files = await readdir(queueDir, { withFileTypes: true }); }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
  return Promise.all(files.filter(file => file.isFile() && file.name.endsWith('.md'))
    .sort((a,b) => a.name.localeCompare(b.name)).map(async file => ({ name: file.name, markdown: await readFile(join(queueDir,file.name),'utf8') })));
}

// Add a trusted adapter here only after explicit approval of its cost and access.
const providers = { queue: queueProvider };
export function getProvider(name = 'queue') {
  if (!Object.hasOwn(providers, name)) throw new Error(`Unsupported content provider: ${name}. Available: queue.`);
  return providers[name];
}
