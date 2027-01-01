// [v403] Tach file goi theo tinh de may yeu khong phai tai du lieu nang cao.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const packs = require('../map/dk-routing-packs.js');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const srcDir = path.join(root, 'map/graph');
const outRoot = path.join(root, 'map/graph-packs');
const manifest = { version: 'routing-packs-v1', generatedFrom: 'map/graph/*.json', packs: [] };

for (const file of fs.readdirSync(srcDir).filter((f) => f.endsWith('.json')).sort()) {
  const slug = file.replace(/\.json$/, '');
  const doc = JSON.parse(fs.readFileSync(path.join(srcDir, file), 'utf8'));
  const tiers = {
    basic: packs.deriveBasicPack(doc),
    advanced: packs.deriveAdvancedPack(doc, 6)
  };
  const entry = { slug, name: doc.name, bbox: doc.bbox, tiers: {} };
  for (const [tier, out] of Object.entries(tiers)) {
    const dir = path.join(outRoot, tier);
    fs.mkdirSync(dir, { recursive: true });
    const json = Buffer.from(JSON.stringify(out));
    const gz = zlib.gzipSync(json, { level: 9 });
    const rel = `graph-packs/${tier}/${slug}.json.gz`;
    fs.writeFileSync(path.join(root, 'map', rel), gz);
    entry.tiers[tier] = {
      file: rel, nNodes: out.nNodes, nEdges: out.nEdges,
      bytes: json.length, bytes_gz: gz.length,
      sha256: crypto.createHash('sha256').update(gz).digest('hex'),
      altLandmarks: out.altLandmarks ? out.altLandmarks.length : 0
    };
  }
  manifest.packs.push(entry);
}
fs.mkdirSync(outRoot, { recursive: true });
fs.writeFileSync(path.join(outRoot, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(JSON.stringify(manifest, null, 2));
