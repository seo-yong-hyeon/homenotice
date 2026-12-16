import { useCallback } from 'react';
import { useColorScheme } from 'react-native';

import { usePrefs } from '@/store/prefs';

/**
 * 색과 글자 크기.
 * 학부모가 쓰기 쉽게: 본문 18pt, 글자와 배경 대비 4.5:1 이상(WCAG AA), 누르는 곳은 48pt 이상.
 */

const light = {
  background: '#F4F5F7',
  surface: '#FFFFFF',
  surfaceMuted: '#ECEEF2',
  border: '#D5D9E0',
  text: '#111827',
  textSecondary: '#4B5563',
  primary: '#1D4ED8',
  primaryText: '#FFFFFF',
  primarySoft: '#E3EBFD',
  newBadge: '#C2410C',
  newBadgeText: '#FFFFFF',
  danger: '#B91C1C',
  success: '#15803D',
  /** 시험 D-day 처럼 눈에 띄어야 하는 것 */
  warnSoft: '#FEF3C7',
  warnText: '#78350F',
};

const dark: typeof light = {
  background: '#0E1014',
  surface: '#1A1D23',
  surfaceMuted: '#252932',
  border: '#363B46',
  text: '#F3F4F6',
  textSecondary: '#B4BAC4',
  primary: '#8AB4FF',
  primaryText: '#0B1A3A',
  primarySoft: '#1E2A45',
  newBadge: '#FB923C',
  newBadgeText: '#1A0E05',
  danger: '#F87171',
  success: '#4ADE80',
  warnSoft: '#3B2A0A',
  warnText: '#FCD34D',
};

export type ThemeColors = typeof light;

export const FontSize = {
  caption: 15,
  body: 18,
  title: 20,
  heading: 26,
  display: 30,
} as const;

export const Space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

/** 손가락으로 누르기 편한 최소 높이 */
export const MinTouch = 52;

/** 넓은 화면(태블릿·웹)에서도 한 줄이 너무 길어지지 않게 */
export const MaxContentWidth = 640;

/**
 * 글자 크기 배율을 적용하는 함수. fs(18) → 크게 설정이면 21.
 * 노년층은 휴대폰 접근성 설정을 직접 바꾸기 어려워하는 경우가 많아 앱 안에서도 바꿀 수 있게 한다.
 */
export function useFontScale(): (size: number) => number {
  const { prefs } = usePrefs();
  const scale = prefs.textScale ?? 1;
  return useCallback((size: number) => Math.round(size * scale), [scale]);
}

/** 지금 쓸 화면 모드. 설정의 "화면 밝기" 가 "자동" 이면 휴대폰 설정을 따른다. */
export function useAppColorScheme(): 'light' | 'dark' {
  const system = useColorScheme();
  const { prefs } = usePrefs();
  const mode = prefs.colorMode ?? 'system';
  if (mode !== 'system') return mode;
  return system === 'dark' ? 'dark' : 'light';
}

export function useColors(): ThemeColors {
  return useAppColorScheme() === 'dark' ? dark : light;
}

/** 말머리 꼬리표 색. 같은 말머리는 늘 같은 색. */
const TAG_TONES = {
  light: [
    { bg: '#E0ECFF', fg: '#1E3A8A' },
    { bg: '#DCFCE7', fg: '#14532D' },
    { bg: '#FEF3C7', fg: '#78350F' },
    { bg: '#F3E8FF', fg: '#581C87' },
    { bg: '#FFE4E6', fg: '#881337' },
    { bg: '#CCFBF1', fg: '#134E4A' },
  ],
  dark: [
    { bg: '#1E3A8A', fg: '#DBEAFE' },
    { bg: '#14532D', fg: '#DCFCE7' },
    { bg: '#713F12', fg: '#FEF3C7' },
    { bg: '#581C87', fg: '#F3E8FF' },
    { bg: '#881337', fg: '#FFE4E6' },
    { bg: '#134E4A', fg: '#CCFBF1' },
  ],
};

export function useTagTone(label: string): { bg: string; fg: string } {
  const tones = TAG_TONES[useAppColorScheme()];
  let h = 0;
  for (const ch of label) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return tones[h % tones.length];
}
