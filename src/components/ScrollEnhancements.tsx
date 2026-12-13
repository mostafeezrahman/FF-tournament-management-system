'use client';

import { useEffect } from 'react';

export function ScrollEnhancements() {
  useEffect(() => {
    let active = true;
    let scroll: import('locomotive-scroll').default | undefined;

    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      import('locomotive-scroll')
        .then(({ default: LocomotiveScroll }) => {
          if (!active) return;
          scroll = new LocomotiveScroll({
            lenisOptions: {
              duration: 1.1,
              smoothWheel: true,
              syncTouch: false,
            },
          });
        })
        .catch((error: unknown) => {
          console.error('Unable to initialize smooth scrolling.', error);
        });
    }

    return () => {
      active = false;
      scroll?.destroy();
    };
  }, []);

  return null;
}
