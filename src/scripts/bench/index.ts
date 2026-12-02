// Starts the bench when this device can carry it, and says which way it runs:
//   full   WebGL scene, scroll choreography, the IDE panels lifted into 3D (wide screens, fine pointer)
//   lite   WebGL scene and choreography; the panels stay in the page (small screens, touch)
//   still  one still view of the bench, turned only by the visitor (prefers-reduced-motion, or a
//          device with little memory or few cores)
//   none   no WebGL, or Save-Data: the page as written, which is complete on its own
import type { Tier } from './scene';

const stage = document.querySelector<HTMLElement>('[data-bench]');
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
  document.documentElement.dataset.benchTier = tier;
  // Load after first paint, so the copy and the download button never wait for 3D.
  // The model is fetched at the same moment as the scene chunk, not after it.
  const go = () => {
    const model = fetch('/models/workbench.glb').then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)));
    model.catch(() => {});
    return Promise.all([import('./scene'), import('./eggs')]).then(([m, e]) => {
      m.mount(stage, tier, model);
      e.mountEggs();
    });
  };
  if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 1200 });
  else setTimeout(go, 200);
} else {
  document.documentElement.dataset.benchTier = 'none';
}
