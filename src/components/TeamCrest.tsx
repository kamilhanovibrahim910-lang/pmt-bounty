import React from 'react';
import { Team } from '../types';

interface TeamCrestProps {
  team?: Pick<Team, 'name' | 'tag' | 'color' | 'secondaryColor' | 'crestShape'> & { id?: string };
  size?: number;
  className?: string;
}

export const TeamCrest: React.FC<TeamCrestProps> = ({ team, size = 24, className = '' }) => {
  // HLTV.org authentic "?" placeholder badge when team is TBD / unannounced
  if (!team || team.id === 'TBD') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
        className={`shrink-0 ${className}`}
      >
        <path
          d="M18 3L30 8V18C30 25 24.8 30.4 18 32.8C11.2 30.4 6 25 6 18V8L18 3Z"
          fill="#222830"
          stroke="#46515e"
          strokeWidth="2"
        />
        <text
          x="18"
          y="23.5"
          textAnchor="middle"
          fill="#8c98a6"
          fontSize="17"
          fontWeight="800"
          fontFamily="Open Sans, sans-serif"
        >
          ?
        </text>
      </svg>
    );
  }

  const color = team.color || '#4a88c7';
  const secondary = team.secondaryColor || '#e4e8ec';
  const shape = team.crestShape || 'shield';
  const tag = (team.tag || 'TM').slice(0, 3);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {shape === 'shield' && (
        <>
          <path
            d="M18 3L31 8.5V18.2C31 25.4 25.4 30.8 18 33C10.6 30.8 5 25.4 5 18.2V8.5L18 3Z"
            fill="#1b2128"
            stroke={color}
            strokeWidth="2.2"
          />
          <path d="M18 6.5L27.5 10.6V18C27.5 23.3 23.4 27.5 18 29.5V6.5Z" fill={color} fillOpacity="0.28" />
        </>
      )}
      {shape === 'flame' && (
        <>
          <polygon
            points="18,2 32,10 32,26 18,34 4,26 4,10"
            fill="#1b2128"
            stroke={color}
            strokeWidth="2.2"
          />
          <path
            d="M18 7C21.5 11.5 25 14.5 25 19.5C25 23.5 21.9 26.5 18 26.5C14.1 26.5 11 23.5 11 19.5C11 16.3 13 13.8 14.5 12C14.8 14.5 16.2 15.5 16.2 15.5C16.2 15.5 16 11 18 7Z"
            fill={color}
            fillOpacity="0.35"
          />
        </>
      )}
      {shape === 'crown' && (
        <>
          <rect
            x="4"
            y="4"
            width="28"
            height="28"
            rx="5"
            fill="#1b2128"
            stroke={color}
            strokeWidth="2.2"
          />
          <path
            d="M8 23L10 12L15 17L18 10L21 17L26 12L28 23H8Z"
            fill={color}
            fillOpacity="0.35"
            stroke={secondary}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </>
      )}
      {shape === 'wolf' && (
        <>
          <path
            d="M6 6L18 3L30 6L28 24L18 33L8 24L6 6Z"
            fill="#1b2128"
            stroke={color}
            strokeWidth="2.2"
          />
          <path d="M10 10L18 14L26 10L23 22L18 27L13 22L10 10Z" fill={color} fillOpacity="0.3" />
        </>
      )}
      {shape === 'bolt' && (
        <>
          <circle cx="18" cy="18" r="15" fill="#1b2128" stroke={color} strokeWidth="2.2" />
          <path d="M20 7L11 19H17.5L16 29L25 17H18.5L20 7Z" fill={color} fillOpacity="0.38" />
        </>
      )}
      {shape === 'eagle' && (
        <>
          <path
            d="M18 3L32 13L26 31H10L4 13L18 3Z"
            fill="#1b2128"
            stroke={color}
            strokeWidth="2.2"
          />
          <path d="M8 14L18 9L28 14L18 27L8 14Z" fill={color} fillOpacity="0.28" />
        </>
      )}
      {shape === 'hex' && (
        <>
          <polygon
            points="18,3 31,10.5 31,25.5 18,33 5,25.5 5,10.5"
            fill="#1b2128"
            stroke={color}
            strokeWidth="2.2"
          />
          <polygon
            points="18,8 26.5,13 26.5,23 18,28 9.5,23 9.5,13"
            fill={color}
            fillOpacity="0.28"
          />
        </>
      )}
      {shape === 'star' && (
        <>
          <rect
            x="4"
            y="4"
            width="28"
            height="28"
            rx="14"
            fill="#1b2128"
            stroke={color}
            strokeWidth="2.2"
          />
          <polygon
            points="18,7 21,14 28.5,14.8 23,19.8 24.5,27 18,23.2 11.5,27 13,19.8 7.5,14.8 15,14"
            fill={color}
            fillOpacity="0.32"
          />
        </>
      )}
      <text
        x="18"
        y="21.5"
        textAnchor="middle"
        fill="#f2f5f8"
        fontSize="9.5"
        fontWeight="800"
        fontFamily="Barlow Condensed, Open Sans, sans-serif"
        letterSpacing="0.04em"
      >
        {tag}
      </text>
    </svg>
  );
};
