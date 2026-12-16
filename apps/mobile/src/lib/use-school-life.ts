import { useCallback, useEffect, useState } from 'react';

import { fetchSchoolLife, loadCachedLife, type SchoolLife } from '@/data/school-life';
import { usePrefs } from '@/store/prefs';

type State = 'loading' | 'ready' | 'error';

/**
 * 학교 한 곳의 학교생활 정보(급식·일정·시간표).
 * 지난번에 받은 것을 먼저 보여 주고 새로 받아 바꾼다. 못 받으면 지난 것을 그대로 두고 offlineSince 를 알려 준다.
 */
export function useSchoolLife(schoolId: string | undefined) {
  const { prefs } = usePrefs();
  const gc = schoolId ? prefs.classes?.[schoolId] : undefined;
  const gcKey = gc ? `${gc.grade}-${gc.class}` : '';
  const [life, setLife] = useState<SchoolLife | null>(null);
  const [state, setState] = useState<State>('loading');
  const [offlineSince, setOfflineSince] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!schoolId) return;
    let alive = true;
    const choice = gcKey ? { grade: gcKey.split('-')[0], class: gcKey.split('-')[1] } : undefined;
    (async () => {
      const cached = await loadCachedLife(schoolId, choice);
      if (alive && cached) {
        setLife(cached);
        setState('ready');
      }
      try {
        const fresh = await fetchSchoolLife(schoolId, choice);
        if (!alive) return;
        setLife(fresh);
        setState('ready');
        setOfflineSince(null);
      } catch {
        if (!alive) return;
        if (cached) setOfflineSince(cached.savedAt);
        else setState('error');
      }
    })();
    return () => {
      alive = false;
    };
  }, [schoolId, gcKey, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { life, state, offlineSince, reload, gradeClass: gc ?? null };
}
