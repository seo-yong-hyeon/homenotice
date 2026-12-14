import * as Application from 'expo-application';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { Platform } from 'react-native';

/**
 * 개인정보 처리방침 주소. 운영자 웹(apps/web)의 /privacy 페이지.
 * TODO(배포 후): 실제 주소가 정해지면 .env 의 EXPO_PUBLIC_PRIVACY_URL 로 넣는다.
 */
export const PRIVACY_URL: string | null = process.env.EXPO_PUBLIC_PRIVACY_URL || null;

/** 소개 사이트(운영자 웹) 주소. 자주 묻는 질문·학교 추가 요청 안내가 있다. */
export const SITE_URL: string | null = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/+$/, '') || null;

/**
 * 화면에 보여 줄 앱 버전 (스토어 버전, 없으면 app.json 의 version).
 * 빠른 업데이트(EAS Update)를 받아 돌고 있으면 그 날짜를 붙인다: "1.0.0 · 12월 14일 업데이트"
 */
export function appVersion(): string {
  const base = Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '개발판';
  if (Platform.OS === 'web' || Updates.isEmbeddedLaunch || !Updates.createdAt) return base;
  const d = Updates.createdAt;
  return `${base} · ${d.getMonth() + 1}월 ${d.getDate()}일 업데이트`;
}
