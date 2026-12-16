import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { createContext, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { deviceApi } from '@/data';
import { usePrefs } from '@/store/prefs';

import {
  configureForegroundNotifications,
  postIdFromNotification,
  registerForPushAsync,
  type PushResult,
} from './push';

configureForegroundNotifications();

/**
 * 알림이 켜져 있으면 토큰을 받아 서버에 (역할·구독 학교와 함께) 등록한다.
 * 구독 학교나 역할이 바뀌면 다시 등록한다. 알림을 끄면 등록을 지운다.
 * 결과(성공/이유)는 설정 화면에서 보여 준다.
 */
export function usePushSync(): PushResult | null {
  const { prefs, loaded } = usePrefs();
  const [result, setResult] = useState<PushResult | null>(null);
  const active = loaded && prefs.onboarded && prefs.notificationsEnabled;
  const schoolKey = prefs.schoolIds.join(',');

  useEffect(() => {
    if (!loaded || !prefs.onboarded) return;
    let alive = true;
    (async () => {
      if (!active) {
        if (result?.ok) await deviceApi.unregister(result.token);
        if (alive) setResult(null);
        return;
      }
      const r = await registerForPushAsync();
      if (!alive) return;
      if (!r.ok || Platform.OS === 'web') {
        setResult(r);
        return;
      }
      const saved = await deviceApi.register({
        pushToken: r.token,
        platform: Platform.OS === 'ios' ? 'ios' : 'android',
        role: prefs.role,
        schoolIds: prefs.schoolIds,
        scheduleAlerts: prefs.scheduleAlerts !== false,
      });
      if (!alive) return;
      // 서버 등록까지 끝나야 '연결됨'. 실패하면 이유를 설정 화면에 보여 준다(다음에 앱을 켤 때 다시 시도).
      setResult(
        saved.ok
          ? r
          : {
              ok: false,
              reason: 'error',
              message: `서버에 이 휴대폰을 등록하지 못했습니다: ${saved.message}`,
            },
      );
    })();
    return () => {
      alive = false;
    };
    // result 는 일부러 빼서, 등록 결과가 바뀌어도 다시 돌지 않게 한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, loaded, prefs.onboarded, prefs.role, schoolKey, prefs.scheduleAlerts]);

  return result;
}

/**
 * 알림을 누르면 그 글 상세로 간다(앱이 꺼져 있다가 알림으로 열린 경우 포함).
 * 학사일정 알림은 그 학교의 학교생활 화면으로 간다.
 */
export function useNotificationTapRouting() {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const open = (n: Notifications.Notification) => {
      const data = n.request.content.data as { type?: unknown; schoolId?: unknown } | undefined;
      if (data?.type === 'schedule' && typeof data.schoolId === 'string') {
        router.push({ pathname: '/school/[id]', params: { id: data.schoolId } });
        return;
      }
      const id = postIdFromNotification(n);
      if (id !== null) router.push({ pathname: '/post/[id]', params: { id: String(id) } });
    };
    const last = Notifications.getLastNotificationResponse();
    if (last) open(last.notification);
    const sub = Notifications.addNotificationResponseReceivedListener((r) => open(r.notification));
    return () => sub.remove();
  }, []);
}

/** 설정 화면에서 알림 등록 결과를 보여 주기 위한 통로 */

export const PushStatusContext = createContext<PushResult | null>(null);
export const usePushStatus = () => useContext(PushStatusContext);
