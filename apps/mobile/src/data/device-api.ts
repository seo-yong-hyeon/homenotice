import type { Role } from './types';

/**
 * 기기 등록 정보. devices / subscriptions 표로 들어간다.
 * 개인정보는 없다: 푸시 토큰, 기기 종류, (선택) 역할, 구독 학교만.
 */
export type DeviceRegistration = {
  pushToken: string;
  platform: 'ios' | 'android';
  role: Role | null;
  schoolIds: string[];
};

/**
 * 앱은 devices/subscriptions 표에 직접 쓰지 않는다(001_init.sql 의 RLS 참고).
 * 운영자 웹(apps/web)의 서버 API 를 거친다.
 */
export interface DeviceApi {
  /** 토큰·역할·구독 학교가 바뀔 때마다 호출. 같은 토큰이면 덮어쓴다. */
  register(info: DeviceRegistration): Promise<void>;
  /** 알림을 끄면 호출. 서버에서 이 토큰을 지운다. */
  unregister(pushToken: string): Promise<void>;
}

/**
 * TODO(서버 연결): apps/web 에 기기 등록 API 가 생기면 여기서 fetch 로 보낸다.
 *   POST {API_URL}/api/devices        body: DeviceRegistration
 *   DELETE {API_URL}/api/devices      body: { pushToken }
 * 지금은 아무 데도 보내지 않고 개발 화면 로그만 남긴다.
 */
export const deviceApi: DeviceApi = {
  async register(info) {
    if (__DEV__)
      console.log('[기기 등록 예정]', { ...info, pushToken: `${info.pushToken.slice(0, 22)}…` });
  },
  async unregister() {
    if (__DEV__) console.log('[기기 등록 해제 예정]');
  },
};
