export function PropertyGuardianIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <rect width="36" height="36" rx="8" fill="#0B1F17" />
      <rect
        x="0.75"
        y="0.75"
        width="34.5"
        height="34.5"
        rx="7.25"
        stroke="#DFC48C"
        strokeOpacity="0.75"
        strokeWidth="1.2"
      />
      <path
        d="M18 7L27.5 13V26.5C27.5 27.3 26.8 28 26 28H10C9.2 28 8.5 27.3 8.5 26.5V13L18 7Z"
        stroke="#DFC48C"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M14.5 28V19.5H21.5V28"
        stroke="#6FB5AC"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="14" r="2" fill="#DFC48C" />
    </svg>
  );
}
