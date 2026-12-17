import React from 'react';

interface LogoProps {
  className?: string;
}

export const NanasalaLogo: React.FC<LogoProps> = ({ className = 'w-11 h-11' }) => {
  return (
    <div
      className={`rounded-md overflow-hidden shrink-0 shadow-md bg-white ${className}`}
      aria-label="NAVITHYA NANASALA Logo"
    >
      <svg viewBox="0 0 100 100" className="w-full h-full">
        <rect x="4" y="4" width="92" height="92" fill="#ffffff" stroke="#b91c1c" strokeWidth="8" />
        {/* Red Left Stem + Serifs + Upper Diagonal */}
        <path d="M16 20 H35 V24 H31 L69 65 V76 L29 33 V76 H35 V80 H16 V76 H22 V24 H16 Z" fill="#b91c1c" />
        {/* Black Right Stem + Serifs + Lower Diagonal */}
        <path d="M62 20 H84 V24 H77 V80 H64 L36 49 V37 L69 73 V24 H62 Z" fill="#111111" />
      </svg>
    </div>
  );
};
