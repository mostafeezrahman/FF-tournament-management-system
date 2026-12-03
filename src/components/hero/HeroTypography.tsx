export function SmallLabels() {
  return (
    <>
      {/* Upper supporting row above BOOYAH */}
      <div
        aria-hidden="true"
        className="absolute top-[16%] sm:top-[17.5%] lg:top-[18.5%] inset-x-0 px-4 sm:px-10 lg:px-16 flex items-center justify-between text-[8px] sm:text-[10px] lg:text-[11px] font-mono font-bold uppercase tracking-[0.34em] sm:tracking-[0.42em] text-zinc-200/85 select-none animate-hero-reveal"
        style={{
          transform: 'translate3d(calc(var(--hero-x, 0) * 8px), calc(var(--hero-y, 0) * 5px), 0)',
          animationDelay: '80ms',
        }}
      >
        <span>THAT NEW FIRE</span>
        <span className="hidden sm:inline">THAT NEW FIRE</span>
        <span className="hidden md:inline">THAT NEW FIRE</span>
        <span>THAT NEW FIRE</span>
      </div>

      {/* Lower supporting row just above reflective floor */}
      <div
        aria-hidden="true"
        className="hidden md:flex absolute bottom-[11.2%] inset-x-0 px-10 lg:px-16 items-center justify-between text-[9px] lg:text-[10px] font-mono font-bold uppercase tracking-[0.38em] text-zinc-300/75 select-none animate-hero-reveal"
        style={{
          transform: 'translate3d(calc(var(--hero-x, 0) * 10px), calc(var(--hero-y, 0) * 4px), 0)',
          animationDelay: '280ms',
        }}
      >
        <span>THAT NEW FIRE</span>
        <span>THAT NEW FIRE</span>
        <span>THAT NEW FIRE</span>
        <span>THAT NEW FIRE</span>
      </div>
    </>
  );
}

export function VictoryHeadline() {
  return (
    <div
      className="absolute top-[19.5%] sm:top-[20.5%] lg:top-[21%] inset-x-0 flex justify-center px-2 select-none"
      style={{
        transform: 'translate3d(calc(var(--hero-x, 0) * -14px), calc(var(--hero-y, 0) * -9px), 0)',
      }}
    >
      <h1 className="hero-victory-text font-booyah font-normal uppercase whitespace-nowrap text-center leading-[0.9] tracking-[0.08em] text-[clamp(7.5rem,34vw,24rem)] sm:text-[clamp(14rem,30vw,24rem)] lg:text-[clamp(19rem,26vw,24rem)] animate-hero-reveal">
        BOOYAH
      </h1>
    </div>
  );
}

export function SupportingText() {
  return (
    <div
      className="hidden md:flex flex-col items-end text-right gap-1.5 max-w-[260px] lg:max-w-[330px] animate-hero-reveal"
      style={{
        transform: 'translate3d(calc(var(--hero-x, 0) * 11px), calc(var(--hero-y, 0) * 6px), 0)',
        animationDelay: '200ms',
      }}
    >
      <span className="text-[10px] lg:text-[11px] font-mono font-bold uppercase tracking-[0.3em] text-[#ff3b4e]">
        BUILT FOR COMPETITION
      </span>
      <p className="font-display font-semibold uppercase tracking-[0.03em] text-lg lg:text-2xl xl:text-[1.6rem] text-white leading-[1.08]">
        THE BATTLE. THE COMMUNITY.{' '}
        <span className="text-[#ff2e43]">THE BOOYAH.</span>
      </p>
    </div>
  );
}

export function HeroTypography() {
  return (
    <div className="pointer-events-none absolute inset-0 z-[1] overflow-hidden">
      <SmallLabels />
      <VictoryHeadline />

      {/* Right mid-flank editorial callout */}
      <div className="absolute top-[44%] lg:top-[45%] inset-x-0 px-6 lg:px-10 xl:px-16 flex items-start justify-end">
        <SupportingText />
      </div>
    </div>
  );
}
