// 실제 학교 홈페이지에서 저장해 둔 화면(test/fixtures)으로 누리집 읽기를 검사한다.
// 홈페이지 구조가 바뀌면 새로 저장해서 이 테스트로 먼저 확인할 것.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as nuri from "../src/platforms/nuri.js";

const fx = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");
const SEYEON = { host: "https://seyeon.gwe.ms.kr", boardId: "22076", menuId: "0202", sysId: "hwangjigirlms" };

test("강원 세연중: 첫 화면에서 가정통신문 게시판을 찾는다", () => {
  const html = fx("gangwon-seyeon-main.html");
  assert.ok(nuri.matches(html));
  const [best] = nuri.discover(html, "https://seyeon.gwe.ms.kr/main.do");
  assert.deepEqual(best.config, SEYEON);
  assert.equal(best.label, "가정통신문");
});

test("강원 세연중: RSS에는 학교가 쓴 글만 있고 제목이 잘리지 않는다", () => {
  const posts = nuri.parseRss(fx("gangwon-seyeon-rss.xml"), SEYEON);
  assert.equal(posts.length, 20);
  assert.equal(posts[0].externalId, "9748706");
  assert.equal(posts[0].title, "[가정통신문] 지방교육재정 개편 대응 2차 학부모 가정통신문");
  assert.equal(posts[0].url, "https://seyeon.gwe.ms.kr/boardCnts/view.do?boardID=22076&boardSeq=9748706&lev=0&m=0202&s=hwangjigirlms");
  assert.ok(posts.every((p) => !/^\[(학교지원과|안전복지과|교육과학정보원)\]/.test(p.title)), "교육청 공유 글은 RSS에 없어야 함");
  assert.ok(posts.some((p) => p.title.includes("'어울림 더하기'")), "&#39 같은 깨진 표기가 풀려야 함");
});

test("강원 세연중: 목록 화면에서 글 10개와 작성일을 읽는다", () => {
  const posts = nuri.parseList(fx("gangwon-seyeon-list.html"), SEYEON);
  assert.equal(posts.length, 10);
  assert.deepEqual(posts[0], {
    externalId: "9748706",
    title: "[가정통신문] 지방교육재정 개편 대응 2차 학부모 가정통신문",
    url: "https://seyeon.gwe.ms.kr/boardCnts/view.do?boardID=22076&boardSeq=9748706&lev=0&m=0202&s=hwangjigirlms",
    postedAt: "2026-12-04",
    pinned: false,
  });
  assert.ok(posts.every((p) => /^\d{4}-\d{2}-\d{2}$/.test(p.postedAt)));
  assert.equal(new Set(posts.map((p) => p.externalId)).size, posts.length);
});

test("강원 세연중: 상세 화면에서 작성일과 첨부파일을 읽는다", () => {
  const d = nuri.parseView(fx("gangwon-seyeon-view.html"), SEYEON);
  assert.equal(d.postedAt, "2026-12-04");
  assert.equal(d.title, "[가정통신문] 지방교육재정 개편 대응 2차 학부모 가정통신문");
  assert.equal(d.attachments.length, 1);
  assert.equal(d.attachments[0].name, "가정통신문(지방교육재정 개편 대응 2차 학부모 가정통신문).hwpx");
  assert.match(d.attachments[0].url, /^https:\/\/seyeon\.gwe\.ms\.kr\/boardCnts\/fileDown\.do\?/);
});

test("대전 보문중: RSS 없는 누리집도 목록 화면으로 읽는다", () => {
  const [best] = nuri.discover(fx("daejeon-bomun-main.html"), "https://bomoonms.djsch.kr/main.do");
  assert.equal(best.config.boardId, "58510");
  assert.equal(best.label, "가정통신문"); // "가정통신문(교육청)" 보다 앞에 와야 함
  const posts = nuri.parseList(fx("daejeon-bomun-list.html"), best.config);
  assert.ok(posts.length >= 10);
  assert.ok(posts.every((p) => p.externalId && p.title && p.postedAt));
});

test("충남 논산중: 메뉴가 이미지/span 이어도 찾고 목록을 읽는다", () => {
  const [best] = nuri.discover(fx("chungnam-nonsan-main.html"), "http://nonsan.cnems.kr/main.do");
  assert.deepEqual(best.config, { host: "http://nonsan.cnems.kr", boardId: "212780", menuId: "0303", sysId: "nonsan" });
  const posts = nuri.parseList(fx("chungnam-nonsan-list.html"), best.config);
  assert.ok(posts.length >= 10);
  assert.ok(posts.every((p) => p.externalId && p.title && p.postedAt));
  // 충남 누리집은 옛 버전: goView(boardID, viewBoardID, boardSeq, ...) 이고 상세 주소가 updateCnt.do
  assert.equal(posts[0].externalId, "45300903");
  assert.match(posts[0].url, /^http:\/\/nonsan\.cnems\.kr\/boardCnts\/updateCnt\.do\?boardID=212780&viewBoardID=212780&boardSeq=45300903&/);
});

test("충남 논산중: 옛 버전 상세 화면에서 작성일과 첨부파일을 읽는다", () => {
  const config = { host: "http://nonsan.cnems.kr", boardId: "212780", menuId: "0303", sysId: "nonsan" };
  const d = nuri.parseView(fx("chungnam-nonsan-view.html"), config);
  assert.equal(d.postedAt, "2026-12-03");
  assert.equal(d.title, "논산중학교 석면 모니터단 학부모 단원 공개 모집");
  assert.deepEqual(d.attachments.map((a) => a.name), ["석면모니터단 모집및업무.hwp", "석면 모니터단 등록서.hwp"]);
  assert.equal(d.attachments[0].url, "http://nonsan.cnems.kr/boardCnts/fileDown.do?fileSeq=d16438a7ccd3b3ac611c4f95298fb64c");
});

test("인천 가좌중: 인천 누리집 상세(표 안의 작성일, h3 제목)를 읽는다", () => {
  const [best] = nuri.discover(fx("incheon-kajwa-main.html"), "https://kajwa.icems.kr/main.do");
  assert.deepEqual(best.config, { host: "https://kajwa.icems.kr", boardId: "9307", menuId: "0202", sysId: "kajwa" });
  const posts = nuri.parseList(fx("incheon-kajwa-list.html"), best.config);
  assert.equal(posts.length, 10);
  assert.ok(posts.every((p) => p.externalId && p.title && p.postedAt));
  const d = nuri.parseView(fx("incheon-kajwa-view.html"), best.config);
  assert.equal(d.postedAt, "2026-12-04");
  assert.equal(d.title, "고농도 미세먼지 대응요령 안내");
  assert.deepEqual(d.attachments, [
    { name: "고농도 미세먼지 대응요령.pdf", url: "https://kajwa.icems.kr/boardCnts/fileDown.do?fileSeq=7d8170abdfbdac9b5607f9c0e34472d4" },
  ]);
});
