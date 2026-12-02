// What changed between two releases, file by file. Used by the releases page at build time
// (the default comparison is in the HTML, so nothing shifts on load) and in the browser when
// the visitor picks another pair.
export type CFile = { key: string; name: string; size: number };
export type CRelease = { tag: string; version: string; channel: string; channelName: string; publishedAt: string; verified: boolean; commit: string; files: CFile[] };
export type CRow = { state: 'same' | 'changed' | 'added' | 'removed'; tag: string; name: string; detail: string };

export const sizeText = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);

export function compare(a: CRelease, b: CRelease) {
  const days = Math.round((Date.parse(b.publishedAt) - Date.parse(a.publishedAt)) / 86400000);
  const keys = [...new Set([...a.files, ...b.files].map((f) => f.key))];
  const rows: CRow[] = keys.map((k) => {
    const fa = a.files.find((f) => f.key === k);
    const fb = b.files.find((f) => f.key === k);
    const name = (fb ?? fa)!.name;
    if (fa && fb) {
      const d = fb.size - fa.size;
      return d === 0
        ? { state: 'same', tag: 'same', name, detail: sizeText(fb.size) }
        : { state: 'changed', tag: 'resized', name, detail: `${sizeText(fa.size)} → ${sizeText(fb.size)} (${d > 0 ? '+' : '−'}${sizeText(Math.abs(d))})` };
    }
    return fb ? { state: 'added', tag: 'new', name, detail: sizeText(fb.size) } : { state: 'removed', tag: 'gone', name, detail: sizeText(fa!.size) };
  });
  const [older, newer] = days >= 0 ? [a, b] : [b, a];
  return { days, rows, older, newer };
}
