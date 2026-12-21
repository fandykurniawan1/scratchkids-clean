import type { CodeItem } from "@/data/logicData";

interface CodeIconProps {
  item: CodeItem;
  size?: "sm" | "md" | "lg" | "xl";
}

export function RedHoseSvg({ className = "size-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Selang merah"
    >
      <path
        d="M7 25C7 19.5 11.5 16 17 16H21C25 16 27.5 13.8 27.5 11C27.5 8.2 25 6.5 21.5 6.5H12.5C9.5 6.5 7.5 8.3 7.5 10.7C7.5 13 9.4 14.5 12 14.5"
        stroke="#DC2626"
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      <path d="M7 25V28.5" stroke="#DC2626" strokeWidth="3.8" strokeLinecap="round" />
      <rect x="4.5" y="27" width="5" height="3.5" rx="1" fill="#F59E0B" />
      <circle cx="29" cy="11" r="2.2" fill="#F59E0B" />
    </svg>
  );
}

export function YellowBottleSvg({ className = "size-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Botol Minum kuning"
    >
      {/* Tali botol */}
      <path
        d="M14 9C10 9 7.5 12 8.5 16.5C9.2 19.5 11.5 21 13 21"
        stroke="#94A3B8"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Tutup botol */}
      <rect x="14.5" y="4.5" width="9" height="4.5" rx="1.5" fill="#64748B" />
      <rect x="16" y="9" width="6" height="2.5" fill="#CBD5E1" />
      {/* Badan botol kuning */}
      <rect x="13" y="11.5" width="12" height="19.5" rx="3.5" fill="#FCD34D" stroke="#F59E0B" strokeWidth="1.4" />
      {/* Tetes air kecil di tengah */}
      <path
        d="M19 16.5C19 16.5 16.5 19.8 16.5 21.5C16.5 22.9 17.6 24 19 24C20.4 24 21.5 22.9 21.5 21.5C21.5 19.8 19 16.5 19 16.5Z"
        fill="#BAE6FD"
      />
    </svg>
  );
}

export function RedSharpenerSvg({ className = "size-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Rautan merah"
    >
      {/* Badan rautan 3D merah */}
      <path d="M5 16L17 9L31 15L19 22L5 16Z" fill="#EF4444" />
      <path d="M5 16L19 22V30L5 24V16Z" fill="#DC2626" />
      <path d="M19 22L31 15V23L19 30V22Z" fill="#B91C1C" />
      {/* Pisau perak di atas */}
      <path d="M12.5 15.2L19.5 11.4L24.5 13.8L17.5 17.6L12.5 15.2Z" fill="#E2E8F0" />
      <circle cx="18.5" cy="14.5" r="1.1" fill="#64748B" />
      {/* Lubang pensil */}
      <ellipse cx="10.5" cy="22.5" rx="2.3" ry="3.2" fill="#450A0A" />
    </svg>
  );
}

export function RedCrayonSvg({ className = "size-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Krayon merah"
    >
      <g transform="rotate(-35 18 18)">
        {/* Tip */}
        <path d="M14 9L18 3L22 9H14Z" fill="#EF4444" />
        {/* Body */}
        <rect x="13" y="9" width="10" height="21" rx="2" fill="#DC2626" />
        {/* Paper wrapper */}
        <rect x="13" y="13" width="10" height="13" fill="#FCA5A5" />
        {/* Stripes */}
        <rect x="13" y="14.5" width="10" height="2" fill="#991B1B" />
        <rect x="13" y="22.5" width="10" height="2" fill="#991B1B" />
        {/* Wavy line */}
        <ellipse cx="18" cy="19.5" rx="2.5" ry="1.8" fill="#B91C1C" />
      </g>
    </svg>
  );
}

export function DragonFruitSvg({ className = "size-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Buah Naga"
    >
      {/* Green leafy scales */}
      <path d="M18 3C16 6 15 8 18 10C21 8 20 6 18 3Z" fill="#22C55E" />
      <path d="M9 10C7 11 6 14 9 15C10 13 11 11 9 10Z" fill="#16A34A" />
      <path d="M27 10C29 11 30 14 27 15C26 13 25 11 27 10Z" fill="#16A34A" />
      <path d="M8 22C6 24 7 27 10 26C10 24 9 22 8 22Z" fill="#22C55E" />
      <path d="M28 22C30 24 29 27 26 26C26 24 27 22 28 22Z" fill="#22C55E" />
      {/* Pink-magenta body */}
      <ellipse cx="18" cy="20" rx="10" ry="11.5" fill="#EC4899" />
      <ellipse cx="18" cy="20" rx="7.5" ry="9" fill="#FDF2F8" />
      {/* Cute tiny seeds */}
      <circle cx="15.5" cy="17" r="0.9" fill="#1E293B" />
      <circle cx="20.5" cy="17" r="0.9" fill="#1E293B" />
      <circle cx="18" cy="20" r="0.9" fill="#1E293B" />
      <circle cx="15" cy="22.5" r="0.9" fill="#1E293B" />
      <circle cx="21" cy="22.5" r="0.9" fill="#1E293B" />
      <circle cx="18" cy="24.5" r="0.9" fill="#1E293B" />
    </svg>
  );
}

export function CodeIcon({ item, size = "md" }: CodeIconProps) {
  const boxSize =
    size === "sm"
      ? "size-7 text-lg"
      : size === "xl"
        ? "size-12 text-4xl sm:size-14 sm:text-[42px]"
        : size === "lg"
          ? "size-12 text-4xl sm:size-14 sm:text-5xl"
          : "size-9 text-2xl";
  const svgSize =
    size === "sm"
      ? "size-5"
      : size === "xl"
        ? "size-11 sm:size-12"
        : size === "lg"
          ? "size-11 sm:size-12"
          : "size-7";

  const svgType = item.customSvg ?? (item.useRedHoseSvg ? "red-hose" : undefined);

  return (
    <span className={`inline-flex items-center justify-center leading-none ${boxSize}`}>
      {svgType === "red-hose" ? (
        <RedHoseSvg className={svgSize} />
      ) : svgType === "yellow-bottle" ? (
        <YellowBottleSvg className={svgSize} />
      ) : svgType === "red-sharpener" ? (
        <RedSharpenerSvg className={svgSize} />
      ) : svgType === "red-crayon" ? (
        <RedCrayonSvg className={svgSize} />
      ) : svgType === "dragon-fruit" ? (
        <DragonFruitSvg className={svgSize} />
      ) : (
        <span role="img" aria-label={item.name}>
          {item.emoji}
        </span>
      )}
    </span>
  );
}
