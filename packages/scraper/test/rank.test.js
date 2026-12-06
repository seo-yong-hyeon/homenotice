// 학교 가정통신문 게시판 고르기 점수 검사
import { test } from "node:test";
import assert from "node:assert/strict";
import { rankNoticeBoards } from "../src/rank.js";

const b = (label, path = []) => ({ label, path });

test("학교 가정통신문 > 돌봄·방과후 > 교육청 공통 순서, 가정통신이 없는 메뉴는 뺀다", () => {
  const ranked = rankNoticeBoards([
    b("가정통신문(교육청)", ["알림마당"]),
    b("공지사항"),
    b("가정통신문", ["방과후·돌봄", "초등돌봄교실"]),
    b("가정통신문(학교)", ["알림마당"]),
    b("교육청 가정통신문"),
  ]);
  assert.deepEqual(ranked.map((x) => x.label), ["가정통신문(학교)", "가정통신문", "가정통신문(교육청)", "교육청 가정통신문"]);
});

test("점수가 같으면 메뉴에 먼저 나온 것", () => {
  assert.deepEqual(rankNoticeBoards([b("가정통신 안내"), b("가정통신문 모음")]).map((x) => x.label), ["가정통신 안내", "가정통신문 모음"]);
});
