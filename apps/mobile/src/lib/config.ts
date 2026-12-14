import * as Application from 'expo-application';
import Constants from 'expo-constants';

/**
 * 개인정보 처리방침 주소. 운영자 웹(apps/web)의 /privacy 페이지.
 * TODO(배포 후): 실제 주소가 정해지면 .env 의 EXPO_PUBLIC_PRIVACY_URL 로 넣는다.
 */
export const PRIVACY_URL: string | null = process.env.EXPO_PUBLIC_PRIVACY_URL || null;

/** 소개 사이트(운영자 웹) 주소. 자주 묻는 질문·학교 추가 요청 안내가 있다. */
export const SITE_URL: string | null = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/+$/, '') || null;

/** 화면에 보여 줄 앱 버전 (스토어 버전, 없으면 app.json 의 version) */
export function appVersion(): string {
  return Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '개발판';
}
