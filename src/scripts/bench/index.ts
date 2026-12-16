// Starts the home page's interactive layer and picks how the 3D runs:
//   full   wide screens with a fine pointer
//   lite   small screens and touch: lower resolution shadows, simpler cells
//   still  reduced motion, or a device with little memory or few cores: each chapter's final
//          state, no travel and no sparks
//   none   no WebGL, or Save-Data: the page as written, complete without the 3D
// Terminal Gravity runs whatever the tier: it needs no WebGL.
import type { Tier } from '../forge/scene';
import { mountGravity } from '../gravity';

mountGravity();

const host = document.querySelector<HTMLElement>('[data-forge]');
const hasGL = () => {
  try {
    const c = document.createElement('canvas');
    return !!c.getContext('webgl2');
  } catch {
    return false;
  }
};
const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

if (host && hasGL() && !saveData) {
  const weak = ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) < 4 || (navigator.hardwareConcurrency ?? 8) < 4;
  const still = weak || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const tier: Tier = still ? 'still' : fine && innerWidth >= 1100 ? 'full' : 'lite';
  document.documentElement.dataset.forgeTier = tier;
  // The model and the 3D code load together, after the first paint: the copy and the download
  // button never wait for them.
  const go = () => {
    const model = fetch('/models/forge.glb').then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`forge.glb ${r.status}`))));
    model.catch(() => {});
    import('../forge/scene')
      .then((m) => m.mount(host, tier, model))
      .catch((e) => {
        console.warn('3D view unavailable:', e);
        document.documentElement.dataset.forgeTier = 'none';
      });
  };
  if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 900 });
  else setTimeout(go, 150);
} else {
  document.documentElement.dataset.forgeTier = 'none';
}
