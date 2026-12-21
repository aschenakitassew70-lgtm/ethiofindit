export function Findit2070Icon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id="f2070Obsidian" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#14231B" />
          <stop offset="100%" stopColor="#090E0B" />
        </linearGradient>
        <linearGradient id="f2070Gold" x1="6" y1="4" x2="30" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F0DCAD" />
          <stop offset="55%" stopColor="#C5A059" />
          <stop offset="100%" stopColor="#8A6A2B" />
        </linearGradient>
      </defs>
      {/* Architectural Hex Core */}
      <path
        d="M18 2.2 31.4 9.9v16.2L18 33.8 4.6 26.1V9.9L18 2.2Z"
        fill="url(#f2070Obsidian)"
        stroke="url(#f2070Gold)"
        strokeWidth="1.5"
      />
      {/* Orbital Precision Arc */}
      <circle cx="18" cy="18" r="9.4" stroke="#6FB5AC" strokeOpacity="0.5" strokeWidth="1" strokeDasharray="3 2.5" />
      {/* Dual Global Vector Nexus */}
      <path
        d="M11.5 21.5 18 10.5l6.5 11"
        stroke="url(#f2070Gold)"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M13.8 18.2h8.4"
        stroke="#6FB5AC"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="18" cy="10.5" r="1.9" fill="#F0DCAD" />
      <circle cx="11.5" cy="21.5" r="1.6" fill="#6FB5AC" />
      <circle cx="24.5" cy="21.5" r="1.6" fill="#6FB5AC" />
      {/* Subtle Compass Axis */}
      <circle cx="18" cy="23.4" r="1.2" fill="#C5A059" />
    </svg>
  );
}

export function Findit2070PlanetSvg({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <radialGradient id="f2070PlanetCore" cx="38%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.9" />
          <stop offset="48%" stopColor="#0E7490" />
          <stop offset="100%" stopColor="#0B131E" />
        </radialGradient>
        <linearGradient id="f2070PlanetRing" x1="12" y1="76" x2="108" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#67E8F9" stopOpacity="0.2" />
          <stop offset="50%" stopColor="#DFC48C" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.25" />
        </linearGradient>
      </defs>
      <circle cx="60" cy="60" r="34" fill="url(#f2070PlanetCore)" stroke="#67E8F9" strokeOpacity="0.45" strokeWidth="1.5" />
      <ellipse cx="60" cy="60" rx="34" ry="13" stroke="#67E8F9" strokeOpacity="0.3" strokeWidth="1" />
      <ellipse cx="60" cy="60" rx="14" ry="34" stroke="#67E8F9" strokeOpacity="0.3" strokeWidth="1" />
      <ellipse
        cx="60"
        cy="60"
        rx="50"
        ry="15"
        transform="rotate(-18 60 60)"
        stroke="url(#f2070PlanetRing)"
        strokeWidth="2.4"
      />
      <circle cx="96" cy="48" r="3.5" fill="#F0DCAD" />
      <circle cx="24" cy="72" r="2.8" fill="#67E8F9" />
      <circle cx="60" cy="60" r="5.5" fill="#0B100D" stroke="#DFC48C" strokeWidth="1.6" />
      <circle cx="60" cy="60" r="2.2" fill="#67E8F9" />
    </svg>
  );
}

