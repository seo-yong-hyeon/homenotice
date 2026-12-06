// 날짜·시간을 한국어로 보기 좋게

const TZ = "Asia/Seoul";

/** "3분 전", "2시간 전", "어제", "12월 4일" */
export function timeAgo(iso, now = Date.now()) {
  if (!iso) return "아직 없음";
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "-";
  const s = Math.round((now - t) / 1000);
  if (s < 0) return formatDateTime(iso);
  if (s < 60) return "방금 전";
  if (s < 3600) return `${Math.floor(s / 60)}분 전`;
  if (s < 86400) return `${Math.floor(s / 3600)}시간 전`;
  if (s < 86400 * 2) return "어제";
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}일 전`;
  return formatDate(iso);
}

export function formatDate(iso) {
  if (!iso) return "-";
  // "2026-12-04" 처럼 날짜만 있으면 시간대 변환 없이 그대로
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (m) return `${Number(m[2])}월 ${Number(m[3])}일`;
  return new Intl.DateTimeFormat("ko-KR", { timeZone: TZ, month: "long", day: "numeric" }).format(new Date(iso));
}

export function formatDateTime(iso) {
  if (!iso) return "-";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
  }).format(new Date(iso));
}

export const STATUS_LABEL = { draft: "시작 전", active: "운영 중", paused: "중지" };
export const METHOD_LABEL = { rss: "RSS", list: "목록 화면" };

/** "[가정통신문] 겨울방학 안내" → "겨울방학 안내" (말머리는 꼬리표로 따로 보여 줌. 앱과 같은 모양) */
export function withoutCategory(title) {
  const s = String(title ?? "");
  return s.replace(/^\s*\[[^\]]{1,20}\]\s*/, "") || s;
}
