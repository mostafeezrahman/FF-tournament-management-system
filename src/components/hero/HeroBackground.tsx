import { FloatingParticles, SmokeEffects } from './HeroEffects';

export function DarkAtmosphere() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden bg-[#050507]">
      {/* Base charcoal-to-crimson atmospheric gradient */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 44%, rgba(56, 8, 16, 0.55) 0%, rgba(17, 7, 10, 0.88) 48%, #050507 85%)',
        }}
      />

      {/* Subtle fine esports grunge grain */}
      <div
        className="absolute inset-0 opacity-[0.14] mix-blend-screen"
        style={{
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.22) 0.65px, transparent 0.65px), radial-gradient(rgba(255,40,60,0.2) 0.65px, transparent 0.65px)',
          backgroundSize: '28px 28px',
          backgroundPosition: '0 0, 14px 14px',
        }}
      />

      {/* Monumental faint crimson watermark behind typography & duo */}
      <div
        className="absolute inset-0 flex items-center justify-center select-none"
        style={{
          transform: 'translate3d(calc(var(--hero-x, 0) * -6px), calc(var(--hero-y, 0) * -4px), 0)',
        }}
      >
        <span className="font-display font-bold uppercase tracking-[0.06em] text-[36vw] sm:text-[30vw] lg:text-[24vw] leading-none text-[#5d0412]/25 blur-[0.5px]">
          BBC
        </span>
      </div>

      {/* Top edge vignette so transparent navbar stays ultra-crisp */}
      <div
        className="absolute inset-x-0 top-0 h-36"
        style={{
          background: 'linear-gradient(180deg, rgba(4, 4, 6, 0.82) 0%, rgba(4, 4, 6, 0.35) 55%, transparent 100%)',
        }}
      />
    </div>
  );
}

export function RedLighting() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Core crimson halo behind the two characters */}
      <div
        className="absolute left-1/2 top-[48%] -translate-x-1/2 -translate-y-1/2 w-[78vw] max-w-[920px] h-[52vh] rounded-full blur-3xl animate-hero-pulse-glow"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(215, 12, 40, 0.42) 0%, rgba(145, 5, 25, 0.22) 45%, transparent 74%)',
        }}
      />

      {/* Lower-left and lower-right crimson stage washes */}
      <div
        className="absolute bottom-[6%] -left-[12%] w-[52%] h-[46%] rounded-full blur-3xl opacity-80"
        style={{
          background: 'radial-gradient(circle at center, rgba(190, 8, 34, 0.42) 0%, transparent 70%)',
        }}
      />
      <div
        className="absolute bottom-[6%] -right-[12%] w-[52%] h-[46%] rounded-full blur-3xl opacity-80"
        style={{
          background: 'radial-gradient(circle at center, rgba(210, 10, 38, 0.44) 0%, transparent 70%)',
        }}
      />
    </div>
  );
}

export function GeometricGraphics() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{
        transform: 'translate3d(calc(var(--hero-x, 0) * -10px), calc(var(--hero-y, 0) * -8px), 0)',
      }}
    >
      {/* Angular crimson tactical frame matching reference */}
      <svg
        viewBox="0 0 1600 900"
        preserveAspectRatio="none"
        className="w-full h-full opacity-80"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Outer chamfered crimson octagon lines */}
        <polyline
          points="290,26 84,232 84,598 310,828"
          stroke="#e11d38"
          strokeOpacity="0.65"
          strokeWidth="1.5"
        />
        <polyline
          points="1310,26 1516,232 1516,598 1290,828"
          stroke="#e11d38"
          strokeOpacity="0.65"
          strokeWidth="1.5"
        />
        {/* Diagonal secondary laser accents */}
        <line x1="168" y1="74" x2="48" y2="194" stroke="#ff2e43" strokeOpacity="0.35" strokeWidth="1" />
        <line x1="1432" y1="74" x2="1552" y2="194" stroke="#ff2e43" strokeOpacity="0.35" strokeWidth="1" />
        <line x1="84" y1="450" x2="112" y2="450" stroke="#f8fafc" strokeOpacity="0.4" strokeWidth="1.5" />
        <line x1="1488" y1="450" x2="1516" y2="450" stroke="#f8fafc" strokeOpacity="0.4" strokeWidth="1.5" />

        {/* Left hollow tactical arrow */}
        <polygon
          points="162,256 176,263 162,271"
          stroke="#f8fafc"
          strokeOpacity="0.8"
          strokeWidth="1.5"
          fill="none"
        />

        {/* Subtle HUD micro-reticles */}
        <rect x="236" y="138" width="5" height="5" fill="#ff2a40" fillOpacity="0.85" />
        <rect x="1352" y="142" width="5" height="5" fill="#ff2a40" fillOpacity="0.85" />
        <rect x="1148" y="218" width="6" height="6" stroke="#ff2a40" strokeOpacity="0.7" strokeWidth="1" />
        <rect x="122" y="688" width="4" height="4" fill="#ff2a40" fillOpacity="0.75" />
        <rect x="1474" y="688" width="4" height="4" fill="#ff2a40" fillOpacity="0.75" />
      </svg>

      {/* Subtle corner HUD coordinate markers */}
      <div className="hidden md:flex items-center gap-2 absolute left-7 bottom-16 text-[10px] font-mono tracking-[0.25em] text-red-400/60 uppercase">
        <span className="inline-block w-1.5 h-1.5 bg-red-500" />
        <span>BBC // ARENA-SYS</span>
      </div>
      <div className="hidden md:flex items-center gap-2 absolute right-7 bottom-16 text-[10px] font-mono tracking-[0.25em] text-red-400/60 uppercase">
        <span>CH-01 LIVE</span>
        <span className="inline-block w-1.5 h-1.5 bg-red-500" />
      </div>
    </div>
  );
}

export function ReflectiveFloor() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[11%] sm:h-[12.5%] overflow-hidden">
      {/* Glowing crimson horizon seam */}
      <div
        className="absolute inset-x-0 top-0 h-[2px]"
        style={{
          background:
            'linear-gradient(90deg, rgba(160,10,30,0.2) 0%, rgba(255,34,59,0.92) 32%, rgba(255,68,85,1) 50%, rgba(255,34,59,0.92) 68%, rgba(160,10,30,0.2) 100%)',
          boxShadow: '0 0 26px 4px rgba(255, 28, 52, 0.72)',
        }}
      />

      {/* Obsidian reflective surface */}
      <div
        className="absolute inset-0 top-[2px]"
        style={{
          background:
            'linear-gradient(180deg, rgba(190, 12, 36, 0.34) 0%, rgba(45, 5, 12, 0.85) 38%, #050507 100%)',
        }}
      />

      {/* Specular contact pools beneath left & right characters */}
      <div
        className="absolute top-0 left-[38%] -translate-x-1/2 w-[36%] max-w-[280px] h-full opacity-75"
        style={{
          background: 'radial-gradient(ellipse at 50% 0%, rgba(255, 45, 68, 0.45) 0%, transparent 72%)',
        }}
      />
      <div
        className="absolute top-0 left-[60%] -translate-x-1/2 w-[36%] max-w-[280px] h-full opacity-75"
        style={{
          background: 'radial-gradient(ellipse at 50% 0%, rgba(255, 45, 68, 0.45) 0%, transparent 72%)',
        }}
      />
    </div>
  );
}

export function HeroBackground() {
  return (
    <div className="pointer-events-none absolute inset-0 z-[0] overflow-hidden">
      <DarkAtmosphere />
      <RedLighting />
      <GeometricGraphics />
      <SmokeEffects />
      <FloatingParticles />
      <ReflectiveFloor />
    </div>
  );
}
