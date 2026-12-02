import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// Fingerprint only public, static launch assets. HTML and Firebase configuration
// continue to revalidate; each asset change gets a new URL automatically.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const output = resolve(root, 'apps/mobile/dist');
const indexPath = resolve(output, 'index.html');
let html = await readFile(indexPath, 'utf8');
await mkdir(resolve(output, '_sfvga/static'), { recursive: true });
for (const name of ['overlay-appearance.js', 'keyboard-layout.js', 'logo.png']) {
  const content = await readFile(resolve(output, name));
  const hash = createHash('sha256').update(content).digest('hex').slice(0, 16);
  const versioned = `/_sfvga/static/${hash}-${name}`;
  await writeFile(resolve(output, versioned.slice(1)), content);
  html = html.replaceAll(`"/${name}"`, `"${versioned}"`);
}
await writeFile(indexPath, html);
console.log('Fingerprinting complete for launch assets; HTML and push configuration still revalidate.');
