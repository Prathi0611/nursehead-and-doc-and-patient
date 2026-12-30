import { useEffect } from 'react';

/**
 * Adds the `is-in` class to any element carrying `data-reveal` once it scrolls
 * into view. Runs after every render so newly mounted sections are picked up.
 */
export default function useReveal() {
  useEffect(() => {
    const targets = document.querySelectorAll('[data-reveal]:not(.is-in)');
    if (!targets.length) return undefined;

    if (!('IntersectionObserver' in window)) {
      targets.forEach((el) => el.classList.add('is-in'));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );

    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  });
}
