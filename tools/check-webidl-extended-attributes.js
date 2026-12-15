// Compare Strudy's curated set against a complete, local Webref dfns snapshot.
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { listKnownExtendedAttributes } from '../src/lib/study-webidl.js';

async function main(directory) {
  if (!directory) {
    throw new Error('Usage: node tools/check-webidl-extended-attributes.js <webref-dfns-directory>');
  }
  const files = (await readdir(directory, { withFileTypes: true }))
    .filter(file => file.isFile() && file.name.endsWith('.json'));
  const names = new Set();
  for (const file of files) {
    const { dfns } = JSON.parse(await readFile(join(directory, file.name), 'utf8'));
    if (!Array.isArray(dfns)) {
      throw new Error(`Missing dfns array in ${file.name}`);
    }
    for (const dfn of dfns) {
      if (dfn.type !== 'extended-attribute') continue;
      for (const text of dfn.linkingText) {
        const label = text.trim();
        const name = /^\[([^\]]+)\]$/.exec(label)?.[1] ?? label;
        if (/^[A-Za-z_][A-Za-z0-9_-]*$/.test(name)) names.add(name);
      }
    }
  }
  if (!names.size) {
    throw new Error('No extended attributes found; supply a complete Webref dfns snapshot.');
  }

  const curated = new Set(listKnownExtendedAttributes());
  const report = {
    onlyInWebref: [...names].filter(name => !curated.has(name)).sort(),
    onlyInStrudy: [...curated].filter(name => !names.has(name)).sort()
  };
  console.log(JSON.stringify(report, null, 2));
}

main(process.argv[2]).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
