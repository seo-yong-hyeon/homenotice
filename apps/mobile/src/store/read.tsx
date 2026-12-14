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

/**
 * 읽은 통신문 표시. 기기 안에만 저장하고 서버로 보내지 않는다.
 * 너무 많이 쌓이지 않게 최근 500개만 기억한다.
 *
 * 앱을 처음 쓰기 시작한 시각(readBefore)보다 먼저 서버에 들어온 글은 읽은 것으로 본다.
 * 설치하자마자 "안 읽은 통신문 21개" 처럼 쌓여 보이지 않게(알림 폭탄 방지와 같은 생각).
 */
const STORAGE_KEY = 'homenotice.read.v1';
const SINCE_KEY = 'homenotice.readBefore.v1';
const MAX_KEEP = 500;

type ReadContextValue = {
  /** firstSeenAt(서버가 처음 본 시각)을 주면 앱을 쓰기 전 글도 읽음으로 본다 */
  isRead: (postId: number, firstSeenAt?: string | null) => boolean;
  markRead: (postId: number) => void;
  markAllRead: (postIds: number[]) => void;
};

const ReadContext = createContext<ReadContextValue | null>(null);

export function ReadProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<number[]>([]);
  const [readBefore, setReadBefore] = useState<number | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(SINCE_KEY)
      .then((raw) => {
        const saved = raw ? Date.parse(raw) : NaN;
        if (Number.isFinite(saved)) return setReadBefore(saved);
        const now = new Date();
        setReadBefore(now.getTime());
        return AsyncStorage.setItem(SINCE_KEY, now.toISOString());
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        const saved = JSON.parse(raw);
        // 읽어 오는 사이에 읽은 글이 있으면 함께 남긴다.
        if (Array.isArray(saved)) setIds((now) => merge(saved as number[], now));
      })
      .catch(() => {});
  }, []);

  const save = useCallback((next: number[]) => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
    return next;
  }, []);

  const markRead = useCallback(
    (id: number) => setIds((prev) => (prev.includes(id) ? prev : save(merge(prev, [id])))),
    [save],
  );

  const markAllRead = useCallback(
    (list: number[]) => setIds((prev) => save(merge(prev, list))),
    [save],
  );

  const value = useMemo(() => {
    const set = new Set(ids);
    const isRead = (id: number, firstSeenAt?: string | null) => {
      if (set.has(id)) return true;
      if (readBefore === null || !firstSeenAt) return false;
      const t = Date.parse(firstSeenAt);
      return Number.isFinite(t) && t < readBefore;
    };
    return { isRead, markRead, markAllRead };
  }, [ids, readBefore, markRead, markAllRead]);

  return <ReadContext.Provider value={value}>{children}</ReadContext.Provider>;
}

/** 뒤에 온 것이 최신. 겹치는 것은 빼고 최근 MAX_KEEP 개만. */
function merge(a: number[], b: number[]): number[] {
  const out = a.filter((x) => !b.includes(x)).concat(b);
  return out.slice(-MAX_KEEP);
}

export function useReadState(): ReadContextValue {
  const ctx = useContext(ReadContext);
  if (!ctx) throw new Error('ReadProvider 안에서만 쓸 수 있습니다.');
  return ctx;
}
