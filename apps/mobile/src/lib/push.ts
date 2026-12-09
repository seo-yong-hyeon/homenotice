import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * 푸시 알림 권한 요청과 Expo 푸시 토큰 받기.
 * 받은 토큰은 deviceApi.register() 로 서버(apps/web 의 /api/devices)에 보낸다.
 */

export type PushResult =
  | { ok: true; token: string }
  | {
      ok: false;
      reason: 'web' | 'simulator' | 'denied' | 'no-project-id' | 'error';
      message: string;
    };

/** 앱이 켜져 있을 때 온 알림도 배너로 보여 준다. 앱 시작 시 한 번 호출. */
export function configureForegroundNotifications() {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

const TOKEN_TIMEOUT_MS = 20000;

function withTimeout<T>(p: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(message)), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

/** 지금 알림 권한이 있는지 (묻지 않고 확인만) */
export async function hasPushPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const { status } = await Notifications.getPermissionsAsync();
  return status === 'granted';
}

export async function registerForPushAsync(): Promise<PushResult> {
  if (Platform.OS === 'web') {
    return { ok: false, reason: 'web', message: '웹 미리보기에서는 알림을 받을 수 없습니다.' };
  }
  if (!Device.isDevice) {
    return {
      ok: false,
      reason: 'simulator',
      message: '실제 휴대폰에서만 알림을 받을 수 있습니다.',
    };
  }

  try {
    if (Platform.OS === 'android') {
      // 안드로이드 8 이상은 알림 채널이 있어야 알림이 뜬다.
      await Notifications.setNotificationChannelAsync('notices', {
        name: '가정통신문',
        importance: AndroidImportance.HIGH,
      });
    }

    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      ({ status } = await Notifications.requestPermissionsAsync());
    }
    if (status !== 'granted') {
      return {
        ok: false,
        reason: 'denied',
        message: '알림이 꺼져 있습니다. 휴대폰 설정 → 알림에서 이 앱을 허용해 주세요.',
      };
    }

    // Expo 푸시 토큰에는 EAS 프로젝트 ID 가 필요하다(Expo 계정에서 프로젝트를 만들면 생김).
    const projectId: string | undefined =
      Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) {
      return {
        ok: false,
        reason: 'no-project-id',
        message: '앱 설정에 EAS 프로젝트 ID 가 아직 없습니다(개발 중).',
      };
    }

    // 구글(FCM)·Expo 연결이 막히면 끝없이 기다릴 수 있어서 시간 제한을 둔다.
    const { data } = await withTimeout(
      Notifications.getExpoPushTokenAsync({ projectId }),
      TOKEN_TIMEOUT_MS,
      '알림 주소(토큰)를 받지 못했습니다. 인터넷 연결을 확인하고 앱을 다시 열어 주세요.',
    );
    return { ok: true, token: data };
  } catch (e) {
    return { ok: false, reason: 'error', message: `알림 등록 중 문제가 생겼습니다: ${String(e)}` };
  }
}

/** 알림을 눌렀을 때 열 글 번호. 서버는 알림 data 에 { postId } 를 넣어 보낸다. */
export function postIdFromNotification(n: Notifications.Notification): number | null {
  const v = n.request.content.data?.postId;
  const id = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  return Number.isFinite(id) ? id : null;
}
