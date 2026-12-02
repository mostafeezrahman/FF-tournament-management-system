import Image from 'next/image';

export function MaleCharacter() {
  return (
    <div
      className="pointer-events-none relative w-[56%] h-[96%] -ml-[8%] flex items-end justify-center z-[2]"
      style={{
        transform:
          'perspective(1200px) translate3d(calc(var(--hero-x, 0) * 26px), calc(var(--hero-y, 0) * 14px), 0) rotateY(calc(var(--hero-x, 0) * -5.5deg)) rotateX(calc(var(--hero-y, 0) * -3.5deg))',
        willChange: 'transform',
      }}
    >
      <div className="relative w-full h-full flex items-end justify-center animate-hero-float-male">
        {/* Floor contact shadow */}
        <div
          aria-hidden="true"
          className="absolute bottom-[1%] left-1/2 -translate-x-1/2 w-[76%] h-6 rounded-full blur-md bg-black/85"
        />
        <Image
          src="/images/characters/kairo.png"
          alt="BBC Male Esports Character"
          width={1106}
          height={1615}
          priority
          sizes="(max-width: 768px) 50vw, (max-width: 1280px) 28vw, 370px"
          className="relative h-full w-auto max-w-full object-contain object-bottom select-none"
          style={{
            filter:
              'drop-shadow(0 20px 32px rgba(0, 0, 0, 0.9)) drop-shadow(0 0 28px rgba(235, 32, 58, 0.28))',
          }}
        />
      </div>
    </div>
  );
}
