/** Stella: maskot orisinal Areka (burung hantu biru dengan grafik batang di perutnya). */

export function Stella({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 300 330"
      role="img"
      aria-label="Stella, maskot orisinal Areka: burung hantu biru dengan grafik batang di perutnya"
      className={className}
    >
      <ellipse cx="150" cy="320" rx="86" ry="9" fill="#202B3C" opacity="0.12" />
      <polygon points="78,96 94,34 134,76" fill="#34445C" />
      <polygon points="222,96 206,34 166,76" fill="#34445C" />
      <ellipse cx="150" cy="190" rx="112" ry="122" fill="#34445C" />
      <ellipse cx="150" cy="228" rx="74" ry="84" fill="#E8EDF5" />
      <ellipse cx="50" cy="214" rx="26" ry="64" transform="rotate(12 50 214)" fill="#2A3850" />
      <ellipse cx="250" cy="214" rx="26" ry="64" transform="rotate(-12 250 214)" fill="#2A3850" />
      <circle cx="112" cy="146" r="34" fill="#FFFFFF" />
      <circle cx="188" cy="146" r="34" fill="#FFFFFF" />
      <circle cx="118" cy="148" r="15" fill="#202B3C" />
      <circle cx="182" cy="148" r="15" fill="#202B3C" />
      <circle cx="123" cy="142" r="5" fill="#FFFFFF" />
      <circle cx="187" cy="142" r="5" fill="#FFFFFF" />
      <polygon points="138,172 162,172 150,194" fill="#9CB8D8" />
      <rect x="112" y="248" width="18" height="30" rx="4" fill="#9CB8D8" />
      <rect x="141" y="232" width="18" height="46" rx="4" fill="#4F6A90" />
      <rect x="170" y="216" width="18" height="62" rx="4" fill="#34445C" />
      <rect x="112" y="302" width="30" height="14" rx="7" fill="#9CB8D8" />
      <rect x="158" y="302" width="30" height="14" rx="7" fill="#9CB8D8" />
    </svg>
  );
}

export function StellaHead({ mood = "open", className }: { mood?: "open" | "happy"; className?: string }) {
  return (
    <svg viewBox="0 0 120 110" aria-hidden="true" className={className}>
      <polygon points="24,40 30,8 52,30" fill="#34445C" />
      <polygon points="96,40 90,8 68,30" fill="#34445C" />
      <ellipse cx="60" cy="64" rx="48" ry="40" fill="#34445C" />
      {mood === "open" ? (
        <>
          <circle cx="43" cy="60" r="15" fill="#FFFFFF" />
          <circle cx="77" cy="60" r="15" fill="#FFFFFF" />
          <circle cx="46" cy="62" r="7" fill="#202B3C" />
          <circle cx="74" cy="62" r="7" fill="#202B3C" />
        </>
      ) : (
        <>
          <path d="M30 60 Q43 72 56 60" fill="none" stroke="#E8EDF5" strokeWidth="4" strokeLinecap="round" />
          <path d="M64 60 Q77 72 90 60" fill="none" stroke="#E8EDF5" strokeWidth="4" strokeLinecap="round" />
        </>
      )}
      <polygon points="54,74 66,74 60,86" fill="#9CB8D8" />
    </svg>
  );
}
