// 메뉴에서 찾은 게시판들 가운데 "학교 가정통신문" 게시판을 고르는 점수 매기기 (여러 시스템이 함께 씀)

/** 이 메뉴 아래에 있으면 학부모 전체용 가정통신문이 아닐 가능성이 큼 */
const SIDE_MENU = /돌봄|방과후|유치원|특수|급식|보건|도서|학급|동아리|늘봄|운동부/;
/** 교육청이 보내는 공통 가정통신문 게시판 */
const OFFICE = /교육청|교육지원청|공통/;
/** 학교가 직접 쓰는 가정통신문: "가정통신문", "가정통신", "가정통신문(학교)", "학교 가정통신문" */
const SCHOOL_OWN = /^(학교\s*)?가정\s*통신(문)?(\s*\(\s*학교(용)?\s*\))?$/;

/**
 * 이름에 "가정통신"이 들어간 게시판만 골라 점수가 높은 순서(같으면 메뉴 순서)로 돌려준다.
 * @template {{label:string, path?:string[]}} T
 * @param {T[]} boards
 * @param {(b:T)=>number} [bonus] 시스템별 추가 점수
 * @returns {(T & {score:number})[]}
 */
export function rankNoticeBoards(boards, bonus = () => 0) {
  return boards
    .filter((b) => b.label.includes("가정통신"))
    .map((b, order) => {
      let score = 1 + bonus(b);
      if (SCHOOL_OWN.test(b.label)) score += 2;
      if (OFFICE.test(b.label)) score -= 2;
      if ((b.path || []).some((p) => SIDE_MENU.test(p)) || SIDE_MENU.test(b.label)) score -= 2;
      return { ...b, score, order };
    })
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .map(({ order, ...b }) => b);
}
