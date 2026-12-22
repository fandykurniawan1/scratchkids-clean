export type CupcakeLetter = "a" | "b" | "c" | "k" | "u" | "r" | "s" | "m";

interface CupcakeSvgProps {
  letter: CupcakeLetter;
  className?: string;
}

function CupcakeWrapper({
  cupColor,
  cupRim,
  children,
  className,
  label,
}: {
  cupColor: string;
  cupRim: string;
  children: React.ReactNode;
  className: string;
  label: string;
}) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-label={label}>
      {/* Frosting & Toppings */}
      {children}
      {/* Glossy Cupcake Liner */}
      <path
        d="M14 35H50L44.5 55C44 56.8 42.4 58 40.5 58H23.5C21.6 58 20 56.8 19.5 55L14 35Z"
        fill={cupColor}
        stroke="#334155"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Liner ribs */}
      <line x1="23" y1="36" x2="25" y2="57" stroke={cupRim} strokeWidth="2" strokeLinecap="round" />
      <line x1="32" y1="36" x2="32" y2="57" stroke={cupRim} strokeWidth="2" strokeLinecap="round" />
      <line x1="41" y1="36" x2="39" y2="57" stroke={cupRim} strokeWidth="2" strokeLinecap="round" />
      {/* Rim */}
      <rect
        x="12"
        y="32"
        width="40"
        height="5"
        rx="2.5"
        fill={cupRim}
        stroke="#334155"
        strokeWidth="1.8"
      />
    </svg>
  );
}

export function CupcakeSvg({ letter, className = "size-11" }: CupcakeSvgProps) {
  switch (letter) {
    // a: cup krem, krim kuning muda, stroberi merah
    case "a":
      return (
        <CupcakeWrapper
          cupColor="#FDE68A"
          cupRim="#F59E0B"
          className={className}
          label="Cupcake krem stroberi"
        >
          <path
            d="M14 33C12 24 20 18 32 18C44 18 52 24 50 33H14Z"
            fill="#FEF9C3"
            stroke="#334155"
            strokeWidth="2"
          />
          <path d="M21 25C25 22 31 22 36 24" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
          {/* Red Strawberry */}
          <path
            d="M27 15C27 11 37 11 37 15C37 19 34 23 32 23C30 23 27 19 27 15Z"
            fill="#EF4444"
            stroke="#991B1B"
            strokeWidth="1.6"
          />
          <path d="M29 12L32 9L35 12" stroke="#16A34A" strokeWidth="2.2" strokeLinecap="round" />
        </CupcakeWrapper>
      );

    // b: cup cokelat, krim cokelat tua, topping biskuit
    case "b":
      return (
        <CupcakeWrapper
          cupColor="#92400E"
          cupRim="#78350F"
          className={className}
          label="Cupcake cokelat biskuit"
        >
          <path
            d="M14 33C12 24 20 17 32 17C44 17 52 24 50 33H14Z"
            fill="#5C2D16"
            stroke="#334155"
            strokeWidth="2"
          />
          {/* Biscuit cookie topping */}
          <circle cx="34" cy="15" r="7" fill="#FBBF24" stroke="#92400E" strokeWidth="1.8" />
          <circle cx="32" cy="13" r="1.2" fill="#451A03" />
          <circle cx="36" cy="16" r="1.2" fill="#451A03" />
          <circle cx="31" cy="17" r="1" fill="#451A03" />
        </CupcakeWrapper>
      );

    // c: cup biru, krim putih, blueberry biru
    case "c":
      return (
        <CupcakeWrapper
          cupColor="#3B82F6"
          cupRim="#1D4ED8"
          className={className}
          label="Cupcake biru blueberry"
        >
          <path
            d="M14 33C12 24 20 18 32 18C44 18 52 24 50 33H14Z"
            fill="#FFFFFF"
            stroke="#334155"
            strokeWidth="2"
          />
          <circle cx="28" cy="17" r="4.5" fill="#2563EB" stroke="#1E3A8A" strokeWidth="1.5" />
          <circle cx="36" cy="18" r="4.5" fill="#1D4ED8" stroke="#1E3A8A" strokeWidth="1.5" />
          <circle cx="32" cy="12" r="4" fill="#3B82F6" stroke="#1E3A8A" strokeWidth="1.5" />
        </CupcakeWrapper>
      );

    // k: cup pink, krim toska, ceri merah
    case "k":
      return (
        <CupcakeWrapper
          cupColor="#F472B6"
          cupRim="#DB2777"
          className={className}
          label="Cupcake pink ceri"
        >
          <path
            d="M14 33C12 24 20 18 32 18C44 18 52 24 50 33H14Z"
            fill="#2DD4BF"
            stroke="#334155"
            strokeWidth="2"
          />
          {/* Red Cherry */}
          <path d="M32 13C33 8 37 7 39 8" stroke="#15803D" strokeWidth="2" strokeLinecap="round" />
          <circle cx="32" cy="15.5" r="5" fill="#DC2626" stroke="#991B1B" strokeWidth="1.5" />
          <circle cx="30.5" cy="14" r="1.4" fill="#FCA5A5" />
        </CupcakeWrapper>
      );

    // u: cup toska, krim kuning pucat, dua wafer pink
    case "u":
      return (
        <CupcakeWrapper
          cupColor="#14B8A6"
          cupRim="#0F766E"
          className={className}
          label="Cupcake toska wafer pink"
        >
          <rect
            x="22"
            y="8"
            width="6"
            height="14"
            rx="1.5"
            transform="rotate(-15 22 8)"
            fill="#F9A8D4"
            stroke="#BE185D"
            strokeWidth="1.5"
          />
          <rect
            x="35"
            y="7"
            width="6"
            height="14"
            rx="1.5"
            transform="rotate(15 35 7)"
            fill="#F472B6"
            stroke="#BE185D"
            strokeWidth="1.5"
          />
          <path
            d="M14 33C12 24 20 18 32 18C44 18 52 24 50 33H14Z"
            fill="#FEF08A"
            stroke="#334155"
            strokeWidth="2"
          />
        </CupcakeWrapper>
      );

    // r: cup toska, krim mawar pink
    case "r":
      return (
        <CupcakeWrapper
          cupColor="#2DD4BF"
          cupRim="#0D9488"
          className={className}
          label="Cupcake toska mawar pink"
        >
          <path
            d="M14 33C12 23 20 15 32 15C44 15 52 23 50 33H14Z"
            fill="#FB7185"
            stroke="#334155"
            strokeWidth="2"
          />
          {/* Rose swirl */}
          <path
            d="M25 25C25 20 39 20 39 25C39 28 28 29 28 24C28 22 34 22 34 24"
            stroke="#FFE4E6"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </CupcakeWrapper>
      );

    // s: cup cokelat tua, krim cokelat susu, sedotan garis pink
    case "s":
      return (
        <CupcakeWrapper
          cupColor="#451A03"
          cupRim="#78350F"
          className={className}
          label="Cupcake cokelat sedotan pink"
        >
          {/* Pink striped straw */}
          <path
            d="M36 22L44 7L49 9"
            stroke="#F472B6"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M38 18L42 11"
            stroke="white"
            strokeWidth="2"
            strokeDasharray="2 3"
            strokeLinecap="round"
          />
          <path
            d="M14 33C12 24 20 18 32 18C44 18 52 24 50 33H14Z"
            fill="#A16207"
            stroke="#334155"
            strokeWidth="2"
          />
        </CupcakeWrapper>
      );

    // m: cup cokelat tua, krim kuning, sirup karamel oranye
    case "m":
      return (
        <CupcakeWrapper
          cupColor="#451A03"
          cupRim="#78350F"
          className={className}
          label="Cupcake cokelat sirup karamel"
        >
          <path
            d="M14 33C12 24 20 17 32 17C44 17 52 24 50 33H14Z"
            fill="#FDE047"
            stroke="#334155"
            strokeWidth="2"
          />
          {/* Orange caramel syrup drizzle */}
          <path
            d="M19 25C22 21 26 28 29 22C32 18 36 27 39 21C42 18 45 24 46 25"
            stroke="#F97316"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </CupcakeWrapper>
      );
  }
}
