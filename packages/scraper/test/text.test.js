import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanTitle, splitCategory, parseDate, isExcluded } from "../src/text.js";
import { findScriptRedirect } from "../src/http.js";

test("제목 정리: 깨진 엔티티와 공백", () => {
  assert.equal(cleanTitle("[가정통신문] 학교폭력 예방교육 &#39어울림 더하기&#39 안내"), "[가정통신문] 학교폭력 예방교육 '어울림 더하기' 안내");
  assert.equal(cleanTitle("[가정통신문] &nbsp;학교폭력,  아동학대"), "[가정통신문] 학교폭력, 아동학대");
  assert.equal(cleanTitle("A &amp;amp; B"), "A & B");
});

test("말머리 나누기", () => {
  assert.deepEqual(splitCategory("[가정통신문] 2학기 안내"), { category: "가정통신문", rest: "2학기 안내" });
  assert.deepEqual(splitCategory("2026학년도 일과시간표"), { category: null, rest: "2026학년도 일과시간표" });
});

test("날짜 읽기", () => {
  assert.equal(parseDate("2026-12-04"), "2026-12-04");
  assert.equal(parseDate("작성일 2026.1.5"), "2026-01-05");
  assert.equal(parseDate("없음"), null);
});

test("제외 단어", () => {
  assert.equal(isExcluded("[학교지원과] 계정 정비", ["[학교지원과]"]), true);
  assert.equal(isExcluded("[가정통신문] 안내", []), false);
});

test("자바스크립트 이동 페이지", () => {
  assert.equal(findScriptRedirect('<script>document.location.href="/main.do";</script>'), "/main.do");
  assert.equal(findScriptRedirect("<html>보통 페이지</html>"), null);
});
