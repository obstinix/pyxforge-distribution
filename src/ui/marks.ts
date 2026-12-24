// The marks of Go and Fyne on the home page. Each puts itself together once, when it comes into view, and again
// when somebody points at it or reaches it with the keyboard. The movements are in home.css; here is only when.
import { $$, calm } from './env';

export function mountMarks(): void {
  if (calm()) return;
  for (const mark of $$('[data-made]')) {
    const play = () => {
      // One that is still moving comes to its end first.
      if (mark.classList.contains('is-moving')) return;
      mark.classList.remove('is-waiting');
      mark.classList.add('is-moving');
      void Promise.allSettled(mark.getAnimations({ subtree: true }).map((a) => a.finished)).then(() => mark.classList.remove('is-moving'));
    };
    // Until it is seen for the first time there is nothing: it arrives.
    if (mark.getBoundingClientRect().top > innerHeight) mark.classList.add('is-waiting');
    const seen = new IntersectionObserver(
      (all) => {
        if (!all.some((e) => e.isIntersecting)) return;
        seen.disconnect();
        play();
      },
      { threshold: 0.6 },
    );
    seen.observe(mark);
    mark.addEventListener('pointerenter', (e) => e.pointerType !== 'touch' && play());
    mark.addEventListener('focus', () => mark.matches(':focus-visible') && play());
  }
}
