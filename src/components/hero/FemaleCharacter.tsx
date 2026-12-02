import Image from 'next/image';

export function FemaleCharacter() {
  return (
    <div
      className="pointer-events-none relative w-[52%] h-[88%] flex items-end justify-center z-[1]"
      style={{
        transform:
          'perspective(1200px) translate3d(calc(var(--hero-x, 0) * 17px), calc(var(--hero-y, 0) * 10px), 0) rotateY(calc(var(--hero-x, 0) * 4.5deg)) rotateX(calc(var(--hero-y, 0) * -2.8deg))',
        willChange: 'transform',
      }}
    >
      <div className="relative w-full h-full flex items-end justify-center animate-hero-float-female">
        {/* Floor contact shadow */}
        <div
          aria-hidden="true"
          className="absolute bottom-[1.5%] left-1/2 -translate-x-1/2 w-[72%] h-5 rounded-full blur-md bg-black/80"
        />
        <Image
          src="/images/characters/vyra.png"
          alt="BBC Female Esports Character"
          width={1071}
          height={1632}
          priority
          sizes="(max-width: 768px) 46vw, (max-width: 1280px) 26vw, 340px"
          className="relative h-full w-auto max-w-full object-contain object-bottom select-none"
          style={{
            filter:
              'drop-shadow(0 18px 28px rgba(0, 0, 0, 0.85)) drop-shadow(0 0 24px rgba(225, 29, 56, 0.24))',
          }}
        />
      </div>
    </div>
  );
}
