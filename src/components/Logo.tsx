import React from 'react';

interface LogoProps {
  size?: number;
  showTagline?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ size = 32, showTagline = false }) => {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="2"
          y="2"
          width="36"
          height="36"
          rx="9"
          className="fill-slate-900 stroke-cyan-400/70"
          strokeWidth="1.75"
        />
        <path
          d="M11 14L20 9L29 14V26L20 31L11 26V14Z"
          className="stroke-slate-300"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="M20 9V31M11 14L29 26M29 14L11 26" className="stroke-cyan-400/60" strokeWidth="1.25" />
        <circle cx="20" cy="20" r="3" className="fill-cyan-400" />
      </svg>
      <div className="leading-tight">
        <span className="block text-base font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Dimension<span className="text-cyan-500 dark:text-cyan-400">X</span>
        </span>
        {showTagline && (
          <span className="block text-[11px] font-medium tracking-wider uppercase text-slate-500 dark:text-slate-400">
            Reality. Measured.
          </span>
        )}
      </div>
    </div>
  );
};
