// 게시판에서 읽은 글자 정리 도구

const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", middot: "·", hellip: "…", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”" };

/** &amp; &#39; &#x27; 그리고 세미콜론이 빠진 &#39 같은 깨진 표기까지 풀어 준다. 여러 번 인코딩된 경우도 처리. */
export function decodeEntities(s) {
  let prev;
  let out = String(s ?? "");
  for (let i = 0; i < 3 && out !== prev; i++) {
    prev = out;
    out = out
      .replace(/&#x([0-9a-f]+);?/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
      .replace(/&#(\d+);?/g, (_, d) => String.fromCodePoint(Number(d)))
      .replace(/&([a-z]+);/gi, (m, n) => NAMED[n.toLowerCase()] ?? m);
  }
  return out;
}

/** 제목 정리: 엔티티 해제, 공백 정리 */
export function cleanTitle(s) {
  return decodeEntities(s).replace(/\s+/g, " ").trim();
}

/** 제목 맨 앞의 [말머리] 를 떼어 낸다. "[가정통신문] 2학기 안내" → { category: "가정통신문", title: "2학기 안내" } */
export function splitCategory(title) {
  const m = /^\s*\[([^\]]{1,20})\]\s*(.*)$/.exec(title);
  return m ? { category: m[1].trim(), rest: m[2].trim() } : { category: null, rest: title };
}

/** "2026-12-04", "2026.12.04", "2026/12/04" → "2026-12-04" (없으면 null) */
export function parseDate(s) {
  const m = /(20\d{2})[.\-/]\s*(\d{1,2})[.\-/]\s*(\d{1,2})/.exec(String(s ?? ""));
  if (!m) return null;
  return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
}

/** 제외 단어가 제목에 들어 있으면 true */
export function isExcluded(title, excludeKeywords = []) {
  return excludeKeywords.some((k) => k && title.includes(k));
}

/**
 * 글을 열었는데 "로그인하세요 / 읽기 권한이 없습니다" 로 돌려보내는 짧은 화면인가.
 * (광주: 통합 로그인으로 이동, 인천 일부 초등: alert('읽기 권한이 없습니다.'))
 */
export function isNoAccessPage(html) {
  const s = String(html ?? "");
  if (s.length > 6000) return false;
  return /location\.href\s*=\s*["'][^"']*login/i.test(s) || /alert\(\s*["'][^"']*(읽기\s*권한이\s*없|로그인\s*(이|을|후)|권한이\s*없습니다)/.test(s);
}

/**
 * 글이 하나도 없는 게시판 화면인가 ("등록된 게시물이 없습니다" 또는 빈 표).
 * 새 학기에 새로 만든 게시판(울산 남목고 등)을 "고장"으로 세지 않으려고 쓴다.
 */
export function isEmptyBoard(html) {
  const s = String(html ?? "");
  return /(등록된|조회된|검색된)\s*(게시물|게시글|글|내용|자료)이\s*없|게시물이\s*없습니다|데이터가\s*없습니다/.test(s) || /<tbody[^>]*>\s*<\/tbody>/.test(s);
}
