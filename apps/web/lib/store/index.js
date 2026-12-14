// 저장소 고르기: Supabase 설정이 있으면 Supabase, 없으면 개발용 파일 저장소.
//
// 저장소가 해 주는 일 (두 구현이 똑같이 맞춘다)
//   listSchools()                       학교 목록 + 게시판·최근 글·마지막 확인·연속 실패 요약
//   getSchool(id)                       학교 하나 + boards
//   findDuplicate({neis_code, homepage}) 이미 등록된 학교 찾기
//   createSchool({school, board})       학교 + 첫 게시판 저장 (status draft)
//   addBoard / updateSchool / updateBoard / deleteBoard / deleteSchool
//   listPosts({schoolId, limit})        최근 글
//   listCrawlLogs({schoolId, boardId, onlyFailed, limit})  수집 기록
//   stats({since})                      대시보드 숫자(수집 횟수·실패·새 글)
//   recordCrawl(boardId, result)        (개발용만) 수집 시험 결과 저장
//   createNotice(row, {origin}) / getNotice(id) / listNotices({schoolId}) / setPostHidden(id, hidden) / setPushPending(id, on)
//                                       직접 쓰는 학교 공지 (lib/notice.js, 006_school_notices.sql)
//   publicStats()                       소개 페이지 숫자(알림 보낸 글 수)
//   createSchoolRequest / countSchoolRequestsSince / listSchoolRequests / updateSchoolRequest / deleteSchoolRequest
//                                       학교 추가 신청 (개인정보 없음: 학교 이름·지역·한마디)
import { supabaseConfig, appMode } from "../config.js";
import { createMemoryStore } from "./memory.js";
import { createSupabaseStore } from "./supabase.js";

let memory;

export function getStore() {
  const mode = appMode();
  if (mode === "supabase") return createSupabaseStore(supabaseConfig());
  if (mode === "dev") return (memory ??= createMemoryStore());
  throw new Error("Supabase 환경변수가 없어요. apps/web/.env.example 을 참고해 설정해 주세요.");
}
