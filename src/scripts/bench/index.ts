// Starts the home page's interactive layer, and says which way the 3D runs:
//   full   26,000 points, wide screens with a fine pointer
//   lite   11,000 points, small screens and touch
//   still  11,000 points that hold each chapter's shape without scrubbing or drift
//          (prefers-reduced-motion, or a device with little memory or few cores)
//   none   no WebGL, or Save-Data: the page as written, which is complete on its own
// Terminal Gravity runs whatever the tier: it needs no WebGL.
import type { Tier } from '../forge/particles';
import { mountGravity } from '../gravity';

mountGravity();

const stage = document.querySelector<HTMLElement>('[data-forge]');
const hasGL = () => {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
};
const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

if (stage && hasGL() && !saveData) {
  const weak = ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) < 4 || (navigator.hardwareConcurrency ?? 8) < 4;
  const still = weak || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const tier: Tier = still ? 'still' : fine && innerWidth >= 1100 ? 'full' : 'lite';
  document.documentElement.dataset.forgeTier = tier;
  // Load after first paint, so the copy and the download button never wait for 3D.
  // The model is fetched at the same moment as the 3D chunk, not after it.
  const go = () => {
    const model = fetch('/models/workbench.glb').then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)));
    model.catch(() => {});
    return import('../forge/particles').then((m) => m.mount(stage, tier, model));
  };
  if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 1200 });
  else setTimeout(go, 200);
} else {
  document.documentElement.dataset.forgeTier = 'none';
}
