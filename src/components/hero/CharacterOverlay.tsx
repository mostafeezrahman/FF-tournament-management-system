import { FemaleCharacter } from './FemaleCharacter';
import { MaleCharacter } from './MaleCharacter';

export function CharacterOverlay() {
  return (
    <div className="pointer-events-none absolute inset-0 z-[2] flex items-end justify-center overflow-hidden">
      <div className="relative w-full max-w-[390px] sm:max-w-[500px] md:max-w-[540px] lg:max-w-[600px] xl:max-w-[650px] h-[82%] sm:h-[85%] lg:h-[88%] mb-[8.5%] sm:mb-[8%] lg:mb-[6.5%] flex items-end justify-center px-2">
        <FemaleCharacter />
        <MaleCharacter />
      </div>
    </div>
  );
}
