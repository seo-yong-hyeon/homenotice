import type { Role } from './types';

/**
 * 기기 등록 정보. devices / subscriptions 표로 들어간다.
 * 개인정보는 없다: 푸시 토큰, 기기 종류, (선택) 역할, 구독 학교, 학사일정 알림 켬/끔만.
 */
export type DeviceRegistration = {
  pushToken: string;
  platform: 'ios' | 'android';
  role: Role | null;
  schoolIds: string[];
  scheduleAlerts: boolean;
};

/**
 * 앱은 devices/subscriptions 표에 직접 쓰지 않는다(001_init.sql 의 RLS 참고).
 * 운영자 웹(apps/web)의 서버 API 를 거친다.
 */
export interface DeviceApi {
  /** 토큰·역할·구독 학교가 바뀔 때마다 호출. 같은 토큰이면 덮어쓴다. 실패하면 이유를 돌려준다. */
  register(info: DeviceRegistration): Promise<{ ok: true } | { ok: false; message: string }>;
  /** 알림을 끄면 호출. 서버에서 이 토큰을 지운다. */
  unregister(pushToken: string): Promise<void>;
}

/** 운영자 웹 주소 (예: https://notice.comedu.app). 없으면 아무 데도 보내지 않는다. */
const API_URL = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/+$/, '');

async function send(method: 'POST' | 'DELETE', body: object): Promise<void> {
  const res = await fetch(`${API_URL}/api/devices`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const j = await res.json().catch(() => null);
    throw new Error(j?.error || `서버 응답 ${res.status}`);
  }
}

/**
 * 운영자 웹(apps/web)의 /api/devices 로 보낸다.
 *   POST   {API_URL}/api/devices   body: DeviceRegistration
 *   DELETE {API_URL}/api/devices   body: { pushToken }
 * 실패해도 앱 사용을 막지 않는다(다음에 앱을 켤 때 다시 등록된다).
 */
export const deviceApi: DeviceApi = {
  async register(info) {
    if (!API_URL) {
      if (__DEV__)
        console.log('[기기 등록: EXPO_PUBLIC_API_URL 없음]', {
          ...info,
          pushToken: `${info.pushToken.slice(0, 22)}…`,
        });
      return { ok: false, message: '앱에 서버 주소가 없습니다(EXPO_PUBLIC_API_URL).' };
    }
    try {
      await send('POST', info);
      return { ok: true };
    } catch (e) {
      if (__DEV__) console.warn('[기기 등록 실패]', e);
      return { ok: false, message: e instanceof Error ? e.message : String(e) };
    }
  },
  async unregister(pushToken) {
    if (!API_URL) return;
    try {
      await send('DELETE', { pushToken });
    } catch (e) {
      if (__DEV__) console.warn('[기기 등록 해제 실패]', e);
    }
  },
};
