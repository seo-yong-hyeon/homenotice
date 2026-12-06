// 광주 PHP 학교 홈페이지(xhomenews/board.php) 읽기 검사. fixtures 는 광주 광산중에서 2026-12-06 저장.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as xboard from "../src/platforms/xboard.js";
import { boardFromUrl, PLATFORMS } from "../src/index.js";

const fx = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");
const CONFIG = { host: "http://gwangsan.jge.ms.kr", path: "/xhomenews/board.php", tbnum: "1" };

test("광주 광산중: xboard 형으로 알아보고 가정통신문 게시판을 찾는다", () => {
  const html = fx("gwangju-gwangsan-main.html");
  assert.ok(xboard.matches(html));
  assert.deepEqual(
    Object.values(PLATFORMS).filter((p) => p.matches(html)).map((p) => p.id),
    ["xboard"],
    "다른 시스템으로 잘못 알아보지 않아야 함",
  );
  const [best] = xboard.discover(html, "http://gwangsan.jge.ms.kr/main/main.php");
  assert.deepEqual(best.config, CONFIG);
});

test("광주 광산중: 목록(<ul><li>)에서 글과 작성일을 읽는다", () => {
  const posts = xboard.parseList(fx("gwangju-gwangsan-list.html"), CONFIG);
  assert.ok(posts.length >= 15);
  assert.deepEqual(posts[0], {
    externalId: "561",
    title: "(광산중 제2026-193호) 2026학년도 3학년 2학기말 교육과정 운영 안내 가정통신문",
    url: "http://gwangsan.jge.ms.kr/xhomenews/board.php?mode=view&number=561&tbnum=1",
    postedAt: "2026-12-04",
    pinned: false,
  });
  assert.ok(posts.every((p) => p.postedAt));
});

test("광주 광산중: 상세에 작성일이 없으면 화면 아래 목록에서 찾는다", async () => {
  const html = fx("gwangju-gwangsan-view.html");
  const d = xboard.parseView(html, CONFIG);
  assert.equal(d.postedAt, null);
  assert.equal(d.title, "(광산중 제2026-193호) 2026학년도 3학년 2학기말 교육과정 운영 안내 가정통신문");
  assert.equal(d.attachments.length, 1);
  assert.equal(d.attachments[0].name, "(광산중제2026-193호)2026학년도3학년2학기말교육과정운영가정통신문.pdf");
  assert.match(d.attachments[0].url, /^http:\/\/gwangsan\.jge\.ms\.kr\/xhomenews\/board\.php\?mode=downpost&.*number=561&file_num=691$/);

  const fakeSession = { get: async (url) => ({ status: 200, url, text: html }) };
  const full = await xboard.fetchDetail(fakeSession, CONFIG, { externalId: "561", url: xboard.viewUrl(CONFIG, "561") });
  assert.equal(full.postedAt, "2026-12-04");
});

test("게시판 주소를 직접 붙여 넣으면 xboard 형으로 알아본다", () => {
  assert.deepEqual(boardFromUrl("http://gwangsan.jge.ms.kr/xhomenews/board.php?tbnum=1"), { platform: "xboard", config: CONFIG });
});
