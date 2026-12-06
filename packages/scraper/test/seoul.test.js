// 서울 학교 홈페이지(/{번호}/subMenu.do) 읽기 검사. fixtures 는 서울 혜화초에서 2026-12-06 저장.
// 첫 화면·메뉴 화면은 너무 커서(70만 자) <script>·<style> 내용과 주석을 지우고 저장했다(메뉴·폼은 그대로).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as seoul from "../src/platforms/seoul.js";
import * as egov from "../src/platforms/egov.js";
import * as nuri from "../src/platforms/nuri.js";
import { boardFromUrl } from "../src/index.js";

const fx = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");
const CONFIG = { host: "https://hyehwa.sen.es.kr", menuNo: "71345" };

test("서울 혜화초: 서울형으로 알아보고 가정통신문 메뉴를 찾는다", () => {
  const html = fx("seoul-hyehwa-main.html");
  assert.ok(seoul.matches(html));
  assert.ok(!egov.matches(html) && !nuri.matches(html));
  const list = seoul.discover(html, "https://hyehwa.sen.es.kr/");
  assert.deepEqual(list[0].config, CONFIG);
  assert.equal(list[0].label, "가정통신문");
  assert.ok(list.findIndex((b) => b.label.includes("교육청")) > 0, "교육청 가정통신문은 뒤로");
});

test("서울 혜화초: 메뉴 화면에서 게시판 번호와 종류를 읽는다", () => {
  const form = seoul.parseBoardForm(fx("seoul-hyehwa-menu.html"));
  assert.equal(form.bbsId, "BBSMSTR_000000009501");
  assert.equal(form.bbsTyCode, "dliv");
  assert.equal(seoul.parseBoardForm("<html><body>소개 화면</body></html>"), null);
});

test("서울 혜화초: 목록에서 글과 작성일, 원문 주소를 만든다", () => {
  const posts = seoul.parseList(fx("seoul-hyehwa-list.html"), CONFIG);
  assert.equal(posts.length, 10);
  assert.deepEqual(posts[0], {
    externalId: "27188372",
    title: "2025학년도 6학년 현장체험학습비 정산 안내",
    url: "https://hyehwa.sen.es.kr/71345/subMenu.do?bbsId=BBSMSTR_000000009501&nttId=27188372",
    postedAt: "2026-05-26",
    pinned: false,
  });
  assert.ok(posts.every((p) => p.postedAt));
});

test("서울 혜화초: 상세에서 작성일·제목·첨부파일을 읽는다", () => {
  const d = seoul.parseView(fx("seoul-hyehwa-view.html"), CONFIG);
  assert.equal(d.postedAt, "2026-05-26");
  assert.equal(d.title, "2025학년도 6학년 현장체험학습비 정산 안내");
  assert.deepEqual(d.attachments, [
    {
      name: "(가정통신)2025학년도 6학년 현장체험학습비 정산 안내.hwp",
      url: "https://hyehwa.sen.es.kr/dggb/board/boardFile/downFile.do?atchFileId=FILE_000000012297705&fileSn=0",
    },
  ]);
});

test("서울 메뉴 주소를 직접 붙여 넣으면 서울형으로 알아본다", () => {
  assert.deepEqual(boardFromUrl("https://hyehwa.sen.es.kr/71345/subMenu.do"), { platform: "seoul", config: CONFIG });
});
