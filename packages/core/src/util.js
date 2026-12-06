// 여러 곳에서 쓰는 작은 도구들

const DAY_MS = 24 * 60 * 60 * 1000;
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** Date → 한국 시간 기준 날짜 문자열 "2026-12-07" */
export function kstDate(date) {
  return new Date(date.getTime() + KST_OFFSET_MS).toISOString().slice(0, 10);
}

/**
 * 작성일이 최근 days 일 이내인가? (한국 날짜 기준, 오늘 포함)
 * days=3, 오늘 12-07 → 12-04 ~ 12-07 이면 true. 미래 날짜(시계 오차)도 true.
 */
export function isRecent(postedAt, now, days) {
  if (!postedAt) return false;
  const cutoff = kstDate(new Date(now.getTime() - days * DAY_MS));
  return postedAt >= cutoff;
}

/** 배열을 size 개씩 자른다 */
export function chunk(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** items 를 한 번에 limit 개까지만 동시에 처리한다. 결과 순서는 items 순서와 같다. */
export async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, worker));
  return results;
}

/** 오류를 DB 에 남길 짧은 글자로 */
export function errorText(err, max = 500) {
  const s = String(err?.message || err || "알 수 없는 오류");
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
}

export const sleep = (ms) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());
