export function VentureFoundryIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <rect width="36" height="36" rx="8" fill="#0F291E" />
      <rect
        x="0.75"
        y="0.75"
        width="34.5"
        height="34.5"
        rx="7.25"
        stroke="#C5A059"
        strokeOpacity="0.65"
        strokeWidth="1.2"
      />
      <path
        d="M9 12.5H27L24 18.5H12L9 12.5Z"
        stroke="#C5A059"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M14.5 18.5V24.5H21.5V18.5"
        stroke="#F7F4EE"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M18 7.5V10.5M12.5 8.5L14 10.5M23.5 8.5L22 10.5"
        stroke="#6FB5AC"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <rect x="11" y="25.5" width="14" height="2.2" rx="1.1" fill="#C5A059" />
    </svg>
  );
}
