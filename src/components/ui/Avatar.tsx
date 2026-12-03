import React from 'react';

const avatarPalette = [
  '#5a1230',
  '#7b1e3a',
  '#962848',
  '#74344d',
  '#873d5b',
  '#a13f61',
];

export const Avatar: React.FC<{ name: string; className?: string }> = ({
  name,
  className = '',
}) => {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] || '')
    .join('')
    .toUpperCase();
  const hash = Array.from(name).reduce((total, character) => total * 31 + character.charCodeAt(0), 0);
  const background = avatarPalette[Math.abs(hash) % avatarPalette.length];

  return (
    <span
      aria-hidden="true"
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${className}`}
      style={{ backgroundColor: background }}
    >
      {initials || '?'}
    </span>
  );
};
