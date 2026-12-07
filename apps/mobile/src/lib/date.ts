const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** 서버의 알림 규칙과 같은 기준: 처음 발견한 지 3일 이내면 새 글 */
export const NEW_POST_DAYS = 3;

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** 'YYYY-MM-DD' 또는 ISO 문자열 → Date (날짜만 있는 값은 현지 자정으로) */
function parse(value: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  return new Date(value);
}

/** 목록용 짧은 날짜: 오늘 / 어제 / 12월 3일 (수) / 2025년 12월 3일 */
export function formatShortDate(value: string, now = new Date()): string {
  const d = parse(value);
  const diffDays = Math.round((startOfDay(now) - startOfDay(d)) / 86_400_000);
  if (diffDays === 0) return '오늘';
  if (diffDays === 1) return '어제';
  if (d.getFullYear() !== now.getFullYear()) {
    return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
  }
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS[d.getDay()]})`;
}

/** 상세용 긴 날짜: 2026년 12월 3일 수요일 */
export function formatLongDate(value: string): string {
  const d = parse(value);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEKDAYS[d.getDay()]}요일`;
}

export function isRecent(firstSeenAt: string, now = new Date()): boolean {
  return now.getTime() - new Date(firstSeenAt).getTime() < NEW_POST_DAYS * 86_400_000;
}
