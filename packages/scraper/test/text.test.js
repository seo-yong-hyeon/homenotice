import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanTitle, splitCategory, parseDate, isExcluded } from "../src/text.js";
import { findScriptRedirect } from "../src/http.js";
import { readFileSync } from "node:fs";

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

test("읽기 권한 없음/로그인 화면 알아보기", async () => {
  const { isNoAccessPage } = await import("../src/text.js");
  const fx = (n) => readFileSync(new URL(`./fixtures/${n}`, import.meta.url), "utf8");
  assert.ok(isNoAccessPage(fx("incheon-iginue-view-noaccess.html")), "인천 경인교대부설초");
  assert.ok(isNoAccessPage(fx("gwangju-gakhwa-view.html")), "광주 통합 로그인 이동");
  assert.ok(!isNoAccessPage(fx("incheon-kajwa-view.html")));
  assert.ok(!isNoAccessPage(fx("seoul-hyehwa-view.html")));
});

test("누리집 상세가 읽기 권한 없음이면 loginRequired", async () => {
  const nuri = await import("../src/platforms/nuri.js");
  const html = readFileSync(new URL("./fixtures/incheon-iginue-view-noaccess.html", import.meta.url), "utf8");
  const session = { get: async (url) => ({ status: 200, url, text: html }) };
  const d = await nuri.fetchDetail(session, { host: "https://iginue.icees.kr" }, { externalId: "1", url: "https://iginue.icees.kr/x" });
  assert.equal(d.loginRequired, true);
});
