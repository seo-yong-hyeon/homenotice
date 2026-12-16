import AsyncStorage from '@react-native-async-storage/async-storage';

import type { GradeClass } from '@/store/prefs';

/**
 * 학교생활 정보: 급식·학사일정(방학 D-day)·시간표.
 * 나이스에서 직접 받지 않고 운영자 웹(apps/web)의 /api/schools/<id>/life 를 거친다.
 * 학교마다 다른 처리(나이스 코드, 학교급별 시간표 서비스)는 모두 서버가 한다.
 * 학년·반은 시간표를 고르는 데만 주소에 실어 보내고, 서버는 저장하지 않는다.
 */

export type Dish = { name: string; allergy: string };
export type Meal = { date: string; meal: string; dishes: Dish[]; kcal: string | null };
export type SchoolEvent = { start: string; end: string; name: string; holiday: boolean };
export type Vacation = {
  name: string;
  start: string;
  end: string;
  status: 'upcoming' | 'ongoing';
  /** upcoming: 시작까지 남은 날, ongoing: 끝나기까지 남은 날 */
  days: number;
};
export type TimetableDay = { date: string; periods: { period: number; subject: string }[] };
export type Timetable = { grade: string; class: string; week: TimetableDay[] };

export type SchoolLife = {
  school: { id: string; name: string; level: string };
  today: string; // 'YYYY-MM-DD' (한국 시간)
  /** 나이스 코드가 없는 학교면 false */
  available: boolean;
  meals: Meal[];
  events: SchoolEvent[];
  vacation: Vacation | null;
  /** 다가오는(또는 진행 중인) 시험. 학년을 골랐으면 그 학년 시험. 예전에 보관한 정보에는 없을 수 있다 */
  exam?: Vacation | null;
  timetable: Timetable | null;
  /** 학년 → 반 목록 (학년·반 고르기용) */
  classes: Record<string, string[]>;
  /** 받지 못한 부분 (예: ['급식']) */
  errors: string[];
};

const API_URL = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/+$/, '');
const CACHE_PREFIX = 'homenotice.life.v1.';

function cacheKey(schoolId: string, gc?: GradeClass) {
  return `${CACHE_PREFIX}${schoolId}.${gc ? `${gc.grade}-${gc.class}` : '-'}`;
}

/** 지난번에 받은 정보 (인터넷이 안 될 때·앱을 켤 때 먼저 보여 주기용) */
export async function loadCachedLife(
  schoolId: string,
  gc?: GradeClass,
): Promise<(SchoolLife & { savedAt: string }) | null> {
  try {
    const raw = await AsyncStorage.getItem(cacheKey(schoolId, gc));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** 서버에서 새로 받는다. 받으면 기기에 보관한다. */
export async function fetchSchoolLife(schoolId: string, gc?: GradeClass): Promise<SchoolLife> {
  if (!API_URL) return mockLife(schoolId, gc);
  const q = gc
    ? `?grade=${encodeURIComponent(gc.grade)}&class=${encodeURIComponent(gc.class)}`
    : '';
  const res = await fetch(`${API_URL}/api/schools/${encodeURIComponent(schoolId)}/life${q}`);
  if (!res.ok) throw new Error(`서버 응답 ${res.status}`);
  const life = (await res.json()) as SchoolLife;
  AsyncStorage.setItem(
    cacheKey(schoolId, gc),
    JSON.stringify({ ...life, savedAt: new Date().toISOString() }),
  ).catch(() => {});
  return life;
}

/* 날짜 도우미 ----------------------------------------------------------- */

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

function parts(ymd: string) {
  const [y, m, d] = ymd.split('-').map(Number);
  return { y, m, d, wd: new Date(y, m - 1, d).getDay() };
}

/** '2026-12-16' → '12월 16일 (수)' */
export function dayLabel(ymd: string): string {
  const { m, d, wd } = parts(ymd);
  return `${m}월 ${d}일 (${WEEKDAYS[wd]})`;
}

/** 요일 한 글자 */
export function weekdayOf(ymd: string): string {
  return WEEKDAYS[parts(ymd).wd];
}

/** 행사 기간 글: '12월 23일 (수)' 또는 '1월 6일 ~ 2월 28일' */
export function rangeLabel(e: { start: string; end: string }): string {
  if (e.start === e.end) return dayLabel(e.start);
  const a = parts(e.start);
  const b = parts(e.end);
  return `${a.m}월 ${a.d}일 ~ ${b.m}월 ${b.d}일`;
}

/** 'D-21' / 'D-DAY' */
export function dDay(days: number): string {
  return days <= 0 ? 'D-DAY' : `D-${days}`;
}

/**
 * 방학·시험 한 줄: '겨울방학까지 D-21' / '겨울방학 중 · 2월 28일까지'
 * (시험도 같은 모양: '2학기 2회고사까지 D-12')
 */
export function vacationLine(v: Vacation): string {
  if (v.status === 'upcoming') return `${v.name}까지 ${dDay(v.days)}`;
  const { m, d } = parts(v.end);
  return `${v.name} 중 · ${m}월 ${d}일까지`;
}

/* 가짜 데이터 (서버 주소가 없는 개발용) ---------------------------------- */

function addDays(ymd: string, n: number): string {
  const { y, m, d } = parts(ymd);
  const t = new Date(y, m - 1, d + n);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}

function mockLife(schoolId: string, gc?: GradeClass): SchoolLife {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const menus = [
    ['현미밥', '감자호박된장국', '돼지불고기', '오징어김치전', '배추김치'],
    ['카레라이스', '유부장국', '치킨너겟', '단무지무침', '깍두기'],
    ['비빔밥', '미역국', '떡갈비', '요구르트', '배추김치'],
  ];
  const meals: Meal[] = [0, 1, 2]
    .map((i) => addDays(today, i))
    .filter((d) => parts(d).wd % 6 !== 0)
    .map((date, i) => ({
      date,
      meal: '중식',
      dishes: menus[i % menus.length].map((name, j) => ({ name, allergy: j === 1 ? '5.6' : '' })),
      kcal: '745.6',
    }));
  const vacStart = addDays(today, 21);
  const events: SchoolEvent[] = [
    { start: addDays(today, 7), end: addDays(today, 7), name: '학교 축제', holiday: false },
    { start: addDays(today, 9), end: addDays(today, 9), name: '성탄절', holiday: true },
    { start: addDays(today, 20), end: addDays(today, 20), name: '방학식', holiday: false },
    { start: vacStart, end: addDays(today, 74), name: '겨울방학', holiday: true },
  ];
  const subjects = ['국어', '수학', '영어', '과학', '사회', '체육', '정보'];
  const monday = addDays(today, 1 - (parts(today).wd || 7));
  return {
    school: { id: schoolId, name: '예시중학교', level: '중학교' },
    today,
    available: true,
    meals,
    events,
    vacation: {
      name: '겨울방학',
      start: vacStart,
      end: addDays(today, 74),
      status: 'upcoming',
      days: 21,
    },
    exam: {
      name: '2학기 기말고사',
      start: addDays(today, 12),
      end: addDays(today, 14),
      status: 'upcoming',
      days: 12,
    },
    timetable: gc
      ? {
          ...gc,
          week: [0, 1, 2, 3, 4].map((i) => ({
            date: addDays(monday, i),
            periods: [1, 2, 3, 4, 5, 6].map((p) => ({
              period: p,
              subject: subjects[(p + i) % subjects.length],
            })),
          })),
        }
      : null,
    classes: { '1': ['1', '2', '3'], '2': ['1', '2', '3'], '3': ['1', '2'] },
    errors: [],
  };
}
