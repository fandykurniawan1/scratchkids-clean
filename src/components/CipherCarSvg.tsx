import type { CipherCarLetter } from "@/data/logicData";

interface CipherCarSvgProps {
  letter: CipherCarLetter;
  className?: string;
}

export function CipherCarSvg({ letter, className = "h-9 w-14" }: CipherCarSvgProps) {
  switch (letter) {
    // a: Hatchback hijau mint
    case "a":
      return (
        <svg viewBox="0 0 64 40" fill="none" className={className} aria-label="Hatchback hijau mint">
          <path d="M12 19L18 8H38L49 18H12Z" fill="#A7F3D0" stroke="#065F46" strokeWidth="2" />
          <path d="M20 11H29V18H15L20 11Z" fill="#E0F2FE" />
          <path d="M31 11H38L45 18H31V11Z" fill="#E0F2FE" />
          <rect x="8" y="18" width="46" height="13" rx="6" fill="#34D399" stroke="#065F46" strokeWidth="2" />
          <circle cx="50" cy="23" r="2.2" fill="#FEF08A" />
          <circle cx="19" cy="32" r="5" fill="#1E293B" />
          <circle cx="19" cy="32" r="2" fill="#CBD5E1" />
          <circle cx="44" cy="32" r="5" fill="#1E293B" />
          <circle cx="44" cy="32" r="2" fill="#CBD5E1" />
        </svg>
      );

    // d: SUV biru
    case "d":
      return (
        <svg viewBox="0 0 64 40" fill="none" className={className} aria-label="SUV biru">
          <rect x="11" y="7" width="33" height="12" rx="3" fill="#93C5FD" stroke="#1E3A8A" strokeWidth="2" />
          <rect x="14" y="10" width="11" height="7" rx="1.5" fill="#E0F2FE" />
          <rect x="28" y="10" width="12" height="7" rx="1.5" fill="#E0F2FE" />
          <rect x="7" y="17" width="48" height="14" rx="5" fill="#3B82F6" stroke="#1E3A8A" strokeWidth="2" />
          <rect x="4" y="15" width="4" height="8" rx="1.5" fill="#1E293B" />
          <circle cx="51" cy="23" r="2.4" fill="#FEF08A" />
          <circle cx="18" cy="32" r="5.5" fill="#1E293B" />
          <circle cx="18" cy="32" r="2.2" fill="#CBD5E1" />
          <circle cx="45" cy="32" r="5.5" fill="#1E293B" />
          <circle cx="45" cy="32" r="2.2" fill="#CBD5E1" />
        </svg>
      );

    // g: Pikap dongker
    case "g":
      return (
        <svg viewBox="0 0 64 40" fill="none" className={className} aria-label="Pikap dongker">
          <path d="M27 8H42L48 18H27V8Z" fill="#60A5FA" stroke="#0F172A" strokeWidth="2" />
          <path d="M30 10.5H40L44 17H30V10.5Z" fill="#E0F2FE" />
          <path d="M7 18H55C56.7 18 58 19.3 58 21V28C58 29.7 56.7 31 55 31H7C5.3 31 4 29.7 4 28V20C4 18.9 4.9 18 6 18H7Z" fill="#1E3A8A" stroke="#0F172A" strokeWidth="2" />
          <rect x="7" y="15" width="20" height="3" rx="1" fill="#4ADE80" />
          <circle cx="54" cy="23" r="2.2" fill="#FEF08A" />
          <circle cx="17" cy="32" r="5" fill="#1E293B" />
          <circle cx="17" cy="32" r="2" fill="#CBD5E1" />
          <circle cx="46" cy="32" r="5" fill="#1E293B" />
          <circle cx="46" cy="32" r="2" fill="#CBD5E1" />
        </svg>
      );

    // i: Mobil mungil abu kebiruan
    case "i":
      return (
        <svg viewBox="0 0 64 40" fill="none" className={className} aria-label="Mobil mungil abu kebiruan">
          <path d="M16 19C16 10.5 23 7 32 7C41 7 47 11 48 19H16Z" fill="#CBD5E1" stroke="#334155" strokeWidth="2" />
          <path d="M22 11H30V18H19C20 14 21 12 22 11Z" fill="#E0F2FE" />
          <path d="M33 11H41C43 13 44 15 45 18H33V11Z" fill="#E0F2FE" />
          <rect x="11" y="18" width="42" height="13" rx="6.5" fill="#94A3B8" stroke="#334155" strokeWidth="2" />
          <circle cx="49" cy="24" r="2.2" fill="#FEF08A" />
          <circle cx="21" cy="32" r="5" fill="#1E293B" />
          <circle cx="21" cy="32" r="2" fill="#CBD5E1" />
          <circle cx="43" cy="32" r="5" fill="#1E293B" />
          <circle cx="43" cy="32" r="2" fill="#CBD5E1" />
        </svg>
      );

    // l: Sedan ungu
    case "l":
      return (
        <svg viewBox="0 0 64 40" fill="none" className={className} aria-label="Sedan ungu">
          <path d="M17 18L23 8H40L47 18H17Z" fill="#C4B5FD" stroke="#4C1D95" strokeWidth="2" />
          <path d="M24 10.5H31V17H20L24 10.5Z" fill="#E0F2FE" />
          <path d="M33 10.5H39L43 17H33V10.5Z" fill="#E0F2FE" />
          <rect x="7" y="18" width="50" height="12.5" rx="6" fill="#7C3AED" stroke="#4C1D95" strokeWidth="2" />
          <circle cx="53" cy="23.5" r="2.2" fill="#FEF08A" />
          <circle cx="18" cy="31.5" r="5" fill="#1E293B" />
          <circle cx="18" cy="31.5" r="2" fill="#CBD5E1" />
          <circle cx="46" cy="31.5" r="5" fill="#1E293B" />
          <circle cx="46" cy="31.5" r="2" fill="#CBD5E1" />
        </svg>
      );

    // m: Sedan kuning
    case "m":
      return (
        <svg viewBox="0 0 64 40" fill="none" className={className} aria-label="Sedan kuning">
          <path d="M16 18C18 10 24 7 32 7C40 7 45 10 47 18H16Z" fill="#FEF08A" stroke="#854D0E" strokeWidth="2" />
          <path d="M22 10.5H31V17H19L22 10.5Z" fill="#E0F2FE" />
          <path d="M33 10.5H41L44 17H33V10.5Z" fill="#E0F2FE" />
          <rect x="7" y="18" width="50" height="13" rx="6.5" fill="#FACC15" stroke="#854D0E" strokeWidth="2" />
          <circle cx="53" cy="24" r="2.2" fill="#FFFBEB" />
          <circle cx="18" cy="32" r="5" fill="#1E293B" />
          <circle cx="18" cy="32" r="2" fill="#CBD5E1" />
          <circle cx="46" cy="32" r="5" fill="#1E293B" />
          <circle cx="46" cy="32" r="2" fill="#CBD5E1" />
        </svg>
      );

    // t: Pikap toska
    case "t":
      return (
        <svg viewBox="0 0 64 40" fill="none" className={className} aria-label="Pikap toska">
          <path d="M26 8H42L47 18H26V8Z" fill="#99F6E4" stroke="#115E59" strokeWidth="2" />
          <path d="M29 10.5H40L44 17H29V10.5Z" fill="#E0F2FE" />
          <rect x="7" y="18" width="49" height="13" rx="4.5" fill="#2DD4BF" stroke="#115E59" strokeWidth="2" />
          <line x1="8" y1="15" x2="25" y2="15" stroke="#115E59" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="52" cy="23.5" r="2.2" fill="#FEF08A" />
          <circle cx="17" cy="32" r="5" fill="#1E293B" />
          <circle cx="17" cy="32" r="2" fill="#CBD5E1" />
          <circle cx="45" cy="32" r="5" fill="#1E293B" />
          <circle cx="45" cy="32" r="2" fill="#CBD5E1" />
        </svg>
      );

    // u: Pikap ungu
    case "u":
      return (
        <svg viewBox="0 0 64 40" fill="none" className={className} aria-label="Pikap ungu">
          <path d="M28 8H43L49 18H28V8Z" fill="#A78BFA" stroke="#3B0764" strokeWidth="2" />
          <path d="M31 10.5H41L45 17H31V10.5Z" fill="#E0F2FE" />
          <rect x="6" y="18" width="51" height="13" rx="4" fill="#6D28D9" stroke="#3B0764" strokeWidth="2" />
          <rect x="8" y="14" width="18" height="4" rx="1.5" fill="#8B5CF6" stroke="#3B0764" strokeWidth="1.5" />
          <circle cx="53" cy="23.5" r="2.2" fill="#FEF08A" />
          <circle cx="17" cy="32" r="5" fill="#1E293B" />
          <circle cx="17" cy="32" r="2" fill="#CBD5E1" />
          <circle cx="46" cy="32" r="5" fill="#1E293B" />
          <circle cx="46" cy="32" r="2" fill="#CBD5E1" />
        </svg>
      );
  }
}
