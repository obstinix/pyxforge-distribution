import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// A Windows path such as .\install.ps1 inside a JavaScript string or template literal must be
// written .\\install.ps1: a single backslash escapes the next letter away, and the page then
// shows (and copies) .install.ps1, which PowerShell cannot find.
const walk = (d: string): string[] =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith('.astro') ? [join(d, e.name)] : []));

describe('copyable Windows commands', () => {
  it('escape the backslash in .\\ paths inside script strings', () => {
    const bad: string[] = [];
    for (const f of walk('src')) {
      const src = readFileSync(f, 'utf8');
      // Script parts only: the frontmatter and {expressions}; strings in quotes or backticks.
      for (const m of src.matchAll(/(`[^`]*`|'[^'\n]*')/g)) {
        // only file-like paths count (.\name.ext), so a sentence ending before a \n escape is not one
        if (/(^|[^\\])\.\\[A-Za-z][\w-]*\.[A-Za-z0-9]/.test(m[0])) bad.push(`${f}: ${m[0].slice(0, 80)}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
