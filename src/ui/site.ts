// What every page runs.
import { mountAscii } from './ascii';
import { mountCopy } from './copy';
import { mountDrawer } from './drawer';

void mountAscii();
mountDrawer();
mountCopy();
document.addEventListener('click', (e) => {
  const pic = (e.target as HTMLElement).closest?.<HTMLElement>('[data-zoom]');
  if (pic) void import('./zoom').then((m) => m.zoom(pic));
});
