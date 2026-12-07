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
 */
const STORAGE_KEY = 'homenotice.read.v1';
const MAX_KEEP = 500;

type ReadContextValue = {
  isRead: (postId: number) => boolean;
  markRead: (postId: number) => void;
  markAllRead: (postIds: number[]) => void;
};

const ReadContext = createContext<ReadContextValue | null>(null);

export function ReadProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<number[]>([]);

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
    return { isRead: (id: number) => set.has(id), markRead, markAllRead };
  }, [ids, markRead, markAllRead]);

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
