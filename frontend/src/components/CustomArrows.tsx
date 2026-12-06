import React from 'react';

interface ArrowProps {
  className?: string;
}

export const CustomArrowRight: React.FC<ArrowProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className={`transition-transform duration-200 group-hover:translate-x-1 ${className}`}
    aria-hidden="true"
  >
    <path
      d="M4 12H19M19 12L13.5 6.5M19 12L13.5 17.5"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const CustomDiagonalArrow: React.FC<ArrowProps> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    className={`transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${className}`}
    aria-hidden="true"
  >
    <path
      d="M5.5 14.5L14.5 5.5M14.5 5.5H7.5M14.5 5.5V12.5"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const CustomCurvedArrow: React.FC<ArrowProps> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 32 20"
    fill="none"
    className={`transition-transform duration-200 group-hover:translate-x-1 ${className}`}
    aria-hidden="true"
  >
    <path
      d="M2 13C10 6 19 6 28 11M28 11L23 5.5M28 11L21.5 14.5"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
