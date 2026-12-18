import * as Updates from 'expo-updates';
import { useCallback, useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';

/** 앱으로 돌아올 때 업데이트를 다시 확인하는 최소 간격 */
const CHECK_EVERY_MS = 10 * 60 * 1000;

/**
 * 빠른 업데이트(EAS Update) 확인.
 * 원래는 앱을 켤 때 뒤에서 받아 두고 "다음에 켤 때" 적용해서, 완전히 껐다 켜기를 두 번 해야 바뀌었다.
 * 이제 켤 때와 앱으로 돌아올 때(10분 간격) 확인해서 받아 두고, 받은 것이 있으면 pending=true.
 * 화면은 pending 일 때 "새 버전 적용" 버튼을 보여 주고, 누르면 apply() 로 바로 다시 시작한다.
 */
export function useAppUpdate(): { pending: boolean; apply: () => void } {
  const enabled = Platform.OS !== 'web' && !__DEV__ && Updates.isEnabled;
  const { isUpdatePending } = Updates.useUpdates();
  const lastCheck = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    const check = async () => {
      if (Date.now() - lastCheck.current < CHECK_EVERY_MS) return;
      lastCheck.current = Date.now();
      try {
        const r = await Updates.checkForUpdateAsync();
        if (r.isAvailable) await Updates.fetchUpdateAsync();
      } catch {
        // 인터넷이 없거나 업데이트 서버 오류 — 다음에 다시 확인
      }
    };
    check();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => sub.remove();
  }, [enabled]);

  const apply = useCallback(() => {
    Updates.reloadAsync().catch(() => {});
  }, []);

  return { pending: enabled && isUpdatePending, apply };
}
