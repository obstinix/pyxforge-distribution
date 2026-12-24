// Works out the SHA-256 of the visitor's own file, in the page, and compares it digit by digit.
import { $, $$, calm, say } from './env';

const box = $('[data-hash]');
if (box) {
  const want = box.dataset.sha!;
  const digits = $$('.digits [aria-hidden]', box);
  const bits = $$('.bits span', box);
  const put = (i: number, c: string) => {
    digits[i].textContent = c;
    if (bits[i]) bits[i].textContent = parseInt(c, 16).toString(2).padStart(4, '0');
  };
  const verdict = $('[data-verdict]', box)!;
  const drop = $('[data-drop]', box)!;
  let turn = 0;

  const check = async (file: File) => {
    const mine = ++turn;
    drop.setAttribute('aria-busy', 'true');
    box.dataset.result = 'busy';
    verdict.textContent = `Reading ${file.name}, ${(file.size / 1048576).toFixed(1)} MB`;
    // While it is being worked out, the digits are unknown.
    const churn = calm() ? 0 : window.setInterval(() => digits.forEach((_, i) => put(i, '0123456789abcdef'[Math.floor(Math.random() * 16)])), 50);
    let got = '';
    try {
      const sum = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
      got = [...new Uint8Array(sum)].map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch {
      verdict.textContent = 'The file could not be read. Try the PowerShell command below.';
    }
    clearInterval(churn);
    if (mine !== turn) return;
    drop.removeAttribute('aria-busy');
    if (!got) {
      delete box.dataset.result;
      digits.forEach((_, i) => put(i, want[i]));
      return;
    }
    for (let i = 0; i < 64; i++) {
      put(i, got[i]);
      digits[i].className = got[i] === want[i] ? 'same' : 'other';
      if (!calm()) await new Promise((r) => setTimeout(r, 9));
    }
    const ok = got === want;
    box.dataset.result = ok ? 'same' : 'other';
    verdict.textContent = ok ? 'All 64 digits match. This is the file PyxForge published.' : 'This is not the published file. Do not run it: delete it and download it again.';
    say(verdict.textContent);
  };
  $<HTMLInputElement>('#pick')!.addEventListener('change', (e) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (f) void check(f);
  });
  for (const t of ['dragenter', 'dragover']) box.addEventListener(t, (e) => (e.preventDefault(), box.classList.add('is-over')));
  for (const t of ['dragleave', 'drop']) box.addEventListener(t, () => box.classList.remove('is-over'));
  box.addEventListener('drop', (e) => {
    e.preventDefault();
    const f = e.dataTransfer?.files[0];
    if (f) void check(f);
  });
}
