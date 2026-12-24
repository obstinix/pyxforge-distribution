// What every page runs.
import { mountCopy } from './copy';

mountCopy();
document.addEventListener('click', (e) => {
  const pic = (e.target as HTMLElement).closest?.<HTMLElement>('[data-zoom]');
  if (pic) void import('./zoom').then((m) => m.zoom(pic));
});
