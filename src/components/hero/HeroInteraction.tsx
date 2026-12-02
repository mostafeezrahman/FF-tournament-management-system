'use client';

import { useEffect, useRef } from 'react';

interface HeroInteractionProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Provides GPU-friendly spring-interpolated pointer/touch tracking via CSS custom
 * properties (--hero-x, --hero-y) with zero React re-renders per frame.
 */
export function HeroInteraction({ children, className = '' }: HeroInteractionProps) {
  const containerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motionQuery.matches) {
      el.style.setProperty('--hero-x', '0');
      el.style.setProperty('--hero-y', '0');
      return;
    }

    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let velX = 0;
    let velY = 0;
    let rafId: number | null = null;

    const stiffness = 0.09;
    const damping = 0.76;

    const step = () => {
      const dx = targetX - currentX;
      const dy = targetY - currentY;

      velX = (velX + dx * stiffness) * damping;
      velY = (velY + dy * stiffness) * damping;

      currentX += velX;
      currentY += velY;

      el.style.setProperty('--hero-x', currentX.toFixed(4));
      el.style.setProperty('--hero-y', currentY.toFixed(4));

      const isSettled =
        Math.abs(dx) < 0.0005 &&
        Math.abs(dy) < 0.0005 &&
        Math.abs(velX) < 0.0005 &&
        Math.abs(velY) < 0.0005;

      if (!isSettled) {
        rafId = window.requestAnimationFrame(step);
      } else {
        currentX = targetX;
        currentY = targetY;
        velX = 0;
        velY = 0;
        el.style.setProperty('--hero-x', currentX.toFixed(4));
        el.style.setProperty('--hero-y', currentY.toFixed(4));
        rafId = null;
      }
    };

    const scheduleStep = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    const updateTargetFromClient = (clientX: number, clientY: number) => {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const normX = ((clientX - rect.left) / rect.width) * 2 - 1;
      const normY = ((clientY - rect.top) / rect.height) * 2 - 1;
      const isCompact = window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches;
      const intensity = isCompact ? 0.42 : 1;

      targetX = Math.max(-1, Math.min(1, normX)) * intensity;
      targetY = Math.max(-1, Math.min(1, normY)) * intensity;
      scheduleStep();
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      updateTargetFromClient(event.clientX, event.clientY);
    };

    const handleTouchMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (touch) {
        updateTargetFromClient(touch.clientX, touch.clientY);
      }
    };

    const resetTarget = () => {
      targetX = 0;
      targetY = 0;
      scheduleStep();
    };

    const handleMotionChange = () => {
      if (motionQuery.matches) {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        targetX = 0;
        targetY = 0;
        currentX = 0;
        currentY = 0;
        el.style.setProperty('--hero-x', '0');
        el.style.setProperty('--hero-y', '0');
      }
    };

    el.addEventListener('pointermove', handlePointerMove, { passive: true });
    el.addEventListener('pointerleave', resetTarget, { passive: true });
    el.addEventListener('touchmove', handleTouchMove, { passive: true });
    el.addEventListener('touchend', resetTarget, { passive: true });
    el.addEventListener('touchcancel', resetTarget, { passive: true });
    motionQuery.addEventListener('change', handleMotionChange);

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      el.removeEventListener('pointermove', handlePointerMove);
      el.removeEventListener('pointerleave', resetTarget);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', resetTarget);
      el.removeEventListener('touchcancel', resetTarget);
      motionQuery.removeEventListener('change', handleMotionChange);
    };
  }, []);

  return (
    <section
      ref={containerRef}
      aria-label="BBC Esports Tournament Hero"
      className={className}
    >
      {children}
    </section>
  );
}
