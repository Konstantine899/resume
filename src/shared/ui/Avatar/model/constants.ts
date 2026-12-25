import type { AvatarSize } from './types';

export const AVATAR_SIZES: Record<AvatarSize, number> = {
  sm: 40,
  md: 48,
  lg: 64,
  xl: 64,
};

/**
 * Hero/About scale (100/200/300/300) — used by AvatarHero and AvatarAbout,
 * which render larger framed avatars than the compact main Avatar.
 * @internal
 */
export const AVATAR_HERO_SIZES: Record<AvatarSize, number> = {
  sm: 100,
  md: 200,
  lg: 300,
  xl: 300,
};

export const FALLBACK_COLORS = [
  '#FF6B6B',
  '#4ECDC4',
  '#45B7D1',
  '#FDE3A7',
  '#F5AB35',
  '#E87E04',
  '#D24D57',
  '#663399',
];

/**
 * Consolidated Avatar constants
 */
export const AVATAR_CONSTANTS = {
  SIZES: AVATAR_SIZES,
  FALLBACK_COLORS,
} as const;
