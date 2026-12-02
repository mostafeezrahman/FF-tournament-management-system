import type { CSSProperties } from 'react';

interface EmberParticle {
  id: number;
  left: string;
  bottom: string;
  size: number;
  duration: string;
  delay: string;
  drift: string;
  color: string;
  mobileHidden?: boolean;
}

const EMBER_PARTICLES: EmberParticle[] = [
  { id: 1, left: '6%', bottom: '8%', size: 3, duration: '7.5s', delay: '-1.2s', drift: '18px', color: '#ff3b4e' },
  { id: 2, left: '12%', bottom: '18%', size: 2, duration: '6.4s', delay: '-4.1s', drift: '-12px', color: '#ff6b57', mobileHidden: true },
  { id: 3, left: '18%', bottom: '10%', size: 4, duration: '8.2s', delay: '-2.6s', drift: '22px', color: '#ff2038' },
  { id: 4, left: '24%', bottom: '24%', size: 2, duration: '5.8s', delay: '-0.8s', drift: '10px', color: '#ff5c48', mobileHidden: true },
  { id: 5, left: '29%', bottom: '12%', size: 3, duration: '7.1s', delay: '-5.2s', drift: '-16px', color: '#ff2b42' },
  { id: 6, left: '35%', bottom: '6%', size: 5, duration: '9.0s', delay: '-3.4s', drift: '14px', color: '#ff4252' },
  { id: 7, left: '41%', bottom: '19%', size: 2, duration: '6.2s', delay: '-1.9s', drift: '-8px', color: '#ff8a5b', mobileHidden: true },
  { id: 8, left: '47%', bottom: '9%', size: 3, duration: '7.8s', delay: '-6.0s', drift: '20px', color: '#ff243c' },
  { id: 9, left: '53%', bottom: '14%', size: 4, duration: '8.5s', delay: '-2.1s', drift: '-18px', color: '#ff3649' },
  { id: 10, left: '59%', bottom: '22%', size: 2, duration: '6.0s', delay: '-4.7s', drift: '12px', color: '#ff6a4f', mobileHidden: true },
  { id: 11, left: '64%', bottom: '7%', size: 3, duration: '7.3s', delay: '-0.4s', drift: '-14px', color: '#ff1f38' },
  { id: 12, left: '70%', bottom: '16%', size: 4, duration: '8.8s', delay: '-3.9s', drift: '24px', color: '#ff4354' },
  { id: 13, left: '76%', bottom: '11%', size: 2, duration: '6.5s', delay: '-5.5s', drift: '-10px', color: '#ff7d52', mobileHidden: true },
  { id: 14, left: '82%', bottom: '20%', size: 3, duration: '7.6s', delay: '-1.5s', drift: '16px', color: '#ff2c44' },
  { id: 15, left: '88%', bottom: '9%', size: 4, duration: '8.1s', delay: '-4.4s', drift: '-20px', color: '#ff1f38' },
  { id: 16, left: '93%', bottom: '15%', size: 2, duration: '6.7s', delay: '-2.8s', drift: '11px', color: '#ff5d47', mobileHidden: true },
  { id: 17, left: '15%', bottom: '32%', size: 2, duration: '7.9s', delay: '-3.1s', drift: '15px', color: '#ff4252', mobileHidden: true },
  { id: 18, left: '44%', bottom: '28%', size: 3, duration: '8.4s', delay: '-6.5s', drift: '-12px', color: '#ff2b42' },
  { id: 19, left: '67%', bottom: '30%', size: 2, duration: '7.0s', delay: '-2.3s', drift: '14px', color: '#ff6f56', mobileHidden: true },
  { id: 20, left: '85%', bottom: '26%', size: 3, duration: '7.4s', delay: '-5.0s', drift: '-16px', color: '#ff2e45' },
];

export function FloatingParticles() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{
        transform: 'translate3d(calc(var(--hero-x, 0) * 14px), calc(var(--hero-y, 0) * 10px), 0)',
      }}
    >
      {EMBER_PARTICLES.map((p) => {
        const style = {
          left: p.left,
          bottom: p.bottom,
          width: `${p.size}px`,
          height: `${p.size}px`,
          backgroundColor: p.color,
          boxShadow: `0 0 ${p.size * 3}px ${p.color}`,
          '--ember-duration': p.duration,
          '--ember-delay': p.delay,
          '--ember-drift': p.drift,
        } as CSSProperties;

        return (
          <span
            key={p.id}
            style={style}
            className={`absolute rounded-full animate-hero-ember ${p.mobileHidden ? 'hidden sm:block' : ''}`}
          />
        );
      })}
    </div>
  );
}

export function SmokeEffects() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[36%] overflow-hidden">
      <div
        className="absolute -bottom-10 -left-[10%] w-[58%] h-48 sm:h-64 rounded-full blur-3xl animate-hero-smoke-drift"
        style={{
          background: 'radial-gradient(ellipse at center, rgba(200, 12, 38, 0.42) 0%, rgba(120, 4, 22, 0.16) 52%, transparent 75%)',
        }}
      />
      <div
        className="absolute -bottom-12 -right-[10%] w-[60%] h-48 sm:h-64 rounded-full blur-3xl animate-hero-smoke-drift"
        style={{
          animationDelay: '-5.5s',
          background: 'radial-gradient(ellipse at center, rgba(220, 18, 44, 0.45) 0%, rgba(130, 5, 24, 0.18) 52%, transparent 75%)',
        }}
      />
      <div
        className="absolute bottom-6 left-1/2 -translate-x-1/2 w-[78%] h-32 sm:h-44 rounded-full blur-2xl opacity-75"
        style={{
          background: 'radial-gradient(ellipse at center, rgba(255, 32, 58, 0.28) 0%, rgba(155, 8, 28, 0.1) 58%, transparent 80%)',
        }}
      />
    </div>
  );
}

export function BbcCrestIcon({ className = 'w-10 h-10' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M32 4L56 16V34C56 47.5 45.8 56.6 32 60C18.2 56.6 8 47.5 8 34V16L32 4Z"
        fill="rgba(16, 6, 10, 0.82)"
        stroke="#ff223b"
        strokeWidth="2.5"
      />
      <path
        d="M17 21L29 33L17 45V21Z"
        fill="#f8fafc"
      />
      <path
        d="M47 21L35 33L47 45V21Z"
        fill="#ff223b"
      />
      <path
        d="M32 13L38 22L32 30L26 22L32 13Z"
        fill="#f8fafc"
      />
      <path
        d="M26 42L32 35L38 42L32 51L26 42Z"
        fill="#ff223b"
      />
    </svg>
  );
}
