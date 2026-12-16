import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import type { Role } from '@/data';

/** 앱 안 글자 크기 배율 (휴대폰 자체의 글자 크기 설정과 곱해진다) */
export type TextScale = 1 | 1.15 | 1.3;

/** 화면 밝기: 휴대폰 설정 따라가기 / 늘 밝게 / 늘 어둡게 */
export type ColorMode = 'system' | 'light' | 'dark';

/** 시간표를 볼 학년·반 (학교마다) */
export type GradeClass = { grade: string; class: string };

/**
 * 기기 안에만 저장하는 설정. 서버로 보내는 것은 푸시 토큰·역할·구독 학교뿐이다(device-api.ts).
 * 학년·반은 시간표를 받아 올 때 주소에 실어 보내기만 하고 서버에는 저장되지 않는다(data/school-life.ts).
 */
export type Prefs = {
  onboarded: boolean;
  textScale: TextScale;
  colorMode: ColorMode;
  role: Role | null;
  schoolIds: string[];
  notificationsEnabled: boolean;
  /** 학사일정 알림(전날 저녁 쉬는 날·시험·방학, 일정 변경). 서버에 켬/끔만 알린다 */
  scheduleAlerts: boolean;
  /** 학교 id → 시간표를 볼 학년·반. 고르지 않은 학교는 없음 */
  classes: Record<string, GradeClass>;
};

const DEFAULT_PREFS: Prefs = {
  onboarded: false,
  textScale: 1,
  colorMode: 'system',
  role: null,
  schoolIds: [],
  notificationsEnabled: true,
  scheduleAlerts: true,
  classes: {},
};

const STORAGE_KEY = 'homenotice.prefs.v1';

type PrefsContextValue = {
  prefs: Prefs;
  /** 저장소에서 읽기를 마쳤는지. 마치기 전에는 화면을 그리지 않는다. */
  loaded: boolean;
  update: (patch: Partial<Prefs>) => void;
  toggleSchool: (id: string) => void;
  reset: () => void;
};

const PrefsContext = createContext<PrefsContextValue | null>(null);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) setPrefs({ ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<Prefs>) });
      })
      .catch(() => {
        // 읽기 실패(손상된 값 등) → 처음 상태로 시작
      })
      .finally(() => setLoaded(true));
  }, []);

  const save = useCallback((next: Prefs) => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
    return next;
  }, []);

  const update = useCallback(
    (patch: Partial<Prefs>) => setPrefs((prev) => save({ ...prev, ...patch })),
    [save],
  );

  const toggleSchool = useCallback(
    (id: string) =>
      setPrefs((prev) =>
        save({
          ...prev,
          schoolIds: prev.schoolIds.includes(id)
            ? prev.schoolIds.filter((x) => x !== id)
            : [...prev.schoolIds, id],
        }),
      ),
    [save],
  );

  const reset = useCallback(() => setPrefs(save(DEFAULT_PREFS)), [save]);

  const value = useMemo(
    () => ({ prefs, loaded, update, toggleSchool, reset }),
    [prefs, loaded, update, toggleSchool, reset],
  );

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePrefs(): PrefsContextValue {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error('PrefsProvider 안에서만 쓸 수 있습니다.');
  return ctx;
}
