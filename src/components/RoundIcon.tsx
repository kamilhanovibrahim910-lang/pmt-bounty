import React from 'react';
import { Side, WinReason } from '../types';

interface RoundIconProps {
  side: Side;
  reason: WinReason;
  size?: number;
}

export const RoundIcon: React.FC<RoundIconProps> = ({ side, reason, size = 15 }) => {
  const stroke = side === 'CT' ? '#5c9ce6' : '#e08a2e';

  if (reason === 'bomb_exploded') {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path
          d="M8 1.5L9.5 4.8L13 3.5L11 6.7L14.5 8L11 9.5L12.5 13L9.2 11.3L8 14.5L6.8 11.3L3.5 13L5 9.5L1.5 8L5 6.7L3 3.5L6.5 4.8L8 1.5Z"
          fill={stroke}
        />
      </svg>
    );
  }

  if (reason === 'bomb_defused') {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path
          d="M4.5 2.5L7 6.5M11.5 2.5L9 6.5M6.5 6.5H9.5L10.5 13.5H5.5L6.5 6.5Z"
          stroke={stroke}
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (reason === 'time') {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <circle cx="8" cy="8.5" r="5.2" stroke={stroke} strokeWidth="1.5" />
        <path d="M8 5.5V8.5L10.2 9.8" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" />
        <path d="M6.5 1.8H9.5" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }

  // elimination (crosshair/target)
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="4.5" stroke={stroke} strokeWidth="1.4" />
      <path d="M8 1.5V4M8 12V14.5M1.5 8H4M12 8H14.5" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="8" cy="8" r="1.3" fill={stroke} />
    </svg>
  );
};
