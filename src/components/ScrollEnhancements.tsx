'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

export function ScrollEnhancements() {
  const pathname = usePathname();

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

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let active = true;
    let revertAnimation: (() => void) | undefined;
    const main = document.querySelector('main');
    if (!main) return;

    import('gsap')
      .then(({ gsap }) => {
        if (!active) return;
        const context = gsap.context(() => {
          gsap.fromTo(
            main.children,
            { autoAlpha: 0, y: 16 },
            { autoAlpha: 1, y: 0, duration: 0.55, stagger: 0.07, ease: 'power2.out' },
          );
        }, main);
        revertAnimation = () => context.revert();
      })
      .catch((error: unknown) => {
        console.error('Unable to initialize page transitions.', error);
      });

    return () => {
      active = false;
      revertAnimation?.();
    };
  }, [pathname]);

  return null;
}
