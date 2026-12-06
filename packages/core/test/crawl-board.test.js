import { test } from "node:test";
import assert from "node:assert/strict";
import { crawlBoard } from "../src/crawl-board.js";
import { createMemoryStore } from "../src/store/memory.js";
import { fakeScraper, post, clock } from "./helpers.js";

async function setup({ posts, baselineDone = false, excludeKeywords = [] } = {}) {
  const store = createMemoryStore({
    schools: [{ id: "s1", name: "세연중학교", homepage: "https://seyeon.example" }],
    boards: [{ id: "b1", school_id: "s1", platform: "nuri", config: {}, baseline_done: baselineDone, exclude_keywords: excludeKeywords }],
  });
  const scraper = fakeScraper({ posts });
  const now = clock("2026-12-07T00:00:00Z"); // 한국 시간 12-07 09:00
  const board = async () => (await store.listCandidateBoards())[0];
  const crawl = async (options) => crawlBoard({ board: await board(), store, scraper, now, options });
  return { store, scraper, now, crawl };
}

test("처음 수집(baseline): 기존 글은 저장만 하고 알림은 없다", async () => {
  const { store, crawl } = await setup({
    posts: [post(103, "[가정통신문] 겨울방학 안내", "2026-12-06"), post(102, "급식 안내", "2026-12-01"), post(101, "체험학습", "2026-11-20")],
  });
  const r = await crawl();
  assert.equal(r.ok, true);
  assert.equal(r.saved.length, 3);
  assert.equal(r.alerts.length, 0);
  assert.equal(store.data.boards[0].baseline_done, true);
  assert.equal(store.data.posts.find((p) => p.external_id === "103").category, "가정통신문");
  assert.equal(store.data.crawl_logs.length, 1);
  assert.equal(store.data.crawl_logs[0].new_posts, 3);
});

test("baseline 후 새 글: 최근 3일 이내만 알림, 제외 단어는 notify=false", async () => {
  const { store, scraper, now, crawl } = await setup({ posts: [post(101, "기존 글", "2026-11-20")], excludeKeywords: ["급식"] });
  await crawl();
  now.advance(15);
  scraper.posts = [
    post(105, "12월 급식 식단표", "2026-12-07"),
    post(104, "겨울방학 안내", "2026-12-07"),
    post(103, "사흘 전 글", "2026-12-04"),
    post(102, "오래된 글(개편으로 번호만 바뀜)", "2026-11-01"),
    post(101, "기존 글", "2026-11-20"),
  ];
  const r = await crawl();
  assert.equal(r.saved.length, 4);
  assert.deepEqual(r.alerts.map((a) => a.externalId).sort(), ["103", "104"]);
  assert.equal(store.data.posts.find((p) => p.external_id === "105").notify, false);
  assert.ok(r.alerts.every((a) => typeof a.id === "number"));
});

test("상세는 새 글일 때 한 번만 읽고, 상세의 작성일·전체 제목·첨부파일을 쓴다", async () => {
  const { store, scraper, now, crawl } = await setup({ posts: [post(1, "기존")] });
  await crawl();
  assert.deepEqual(scraper.calls.detail, ["1"]);
  now.advance(15);
  scraper.posts = [post(2, "긴 제목이 목록에서 잘린…"), post(1, "기존")];
  scraper.details["2"] = { postedAt: "2026-12-07", title: "긴 제목이 목록에서 잘린 글의 전체 제목", attachments: [{ name: "안내.hwp", url: "https://x/a.hwp" }] };
  const r = await crawl();
  assert.deepEqual(scraper.calls.detail, ["1", "2"]);
  const row = store.data.posts.find((p) => p.external_id === "2");
  assert.equal(row.title, "긴 제목이 목록에서 잘린 글의 전체 제목");
  assert.equal(row.posted_at, "2026-12-07");
  assert.equal(row.attachments.length, 1);
  assert.equal(r.alerts.length, 1);
});

test("상세 읽기가 실패해도 목록 정보로 저장하고 경고를 남긴다", async () => {
  const { store, scraper, crawl } = await setup({ posts: [post(1, "글", "2026-12-07")] });
  scraper.failDetail.add("1");
  const r = await crawl();
  assert.equal(r.ok, true);
  assert.equal(store.data.posts[0].posted_at, "2026-12-07");
  assert.match(r.warnings[0], /상세 읽기 실패/);
  assert.match(store.data.crawl_logs[0].error, /상세 읽기 실패/);
});

test("읽기 실패: 연속 실패 횟수와 오류를 기록하고, 성공하면 0 으로 되돌린다", async () => {
  const { store, scraper, now, crawl } = await setup({ posts: [post(1, "글")] });
  scraper.fail = new Error("연결 시간 초과");
  await crawl();
  now.advance(15);
  const r = await crawl();
  assert.equal(r.ok, false);
  const b = store.data.boards[0];
  assert.equal(b.fail_count, 2);
  assert.equal(b.last_error, "연결 시간 초과");
  assert.equal(b.last_success_at, null);
  assert.equal(b.baseline_done, false);
  assert.equal(store.data.crawl_logs.at(-1).ok, false);

  scraper.fail = null;
  now.advance(15);
  await crawl();
  assert.equal(store.data.boards[0].fail_count, 0);
  assert.equal(store.data.boards[0].last_error, null);
  assert.equal(store.data.boards[0].last_method, "list");
});

test("글이 하나도 없으면 실패로 본다(홈페이지 구조 변경 의심)", async () => {
  const { store, crawl } = await setup({ posts: [] });
  const r = await crawl();
  assert.equal(r.ok, false);
  assert.match(store.data.boards[0].last_error, /하나도/);
});

test("한 번에 상세를 너무 많이 읽지 않고, 남은 글이 있으면 baseline 을 끝내지 않는다", async () => {
  const many = Array.from({ length: 8 }, (_, i) => post(100 - i, `글 ${i}`, "2026-12-07"));
  const { store, scraper, now, crawl } = await setup({ posts: many });
  const r1 = await crawl({ maxDetailsPerRun: 5 });
  assert.equal(r1.saved.length, 5);
  assert.equal(store.data.boards[0].baseline_done, false);
  now.advance(15);
  const r2 = await crawl({ maxDetailsPerRun: 5 });
  assert.equal(r2.saved.length, 3);
  assert.equal(r2.alerts.length, 0, "baseline 중에 읽은 글은 알림 없음");
  assert.equal(store.data.boards[0].baseline_done, true);
  assert.equal(scraper.calls.detail.length, 8);
});

test("새 글이 한꺼번에 너무 많으면 알림을 보내지 않는다(개편 의심)", async () => {
  const { scraper, now, crawl } = await setup({ posts: [post(1, "기존")] });
  await crawl();
  now.advance(15);
  scraper.posts = Array.from({ length: 12 }, (_, i) => post(200 + i, `새 글 ${i}`, "2026-12-07"));
  const r = await crawl({ maxAlertsPerRun: 10 });
  assert.equal(r.saved.length, 12);
  assert.equal(r.alerts.length, 0);
  assert.ok(r.warnings.some((w) => w.includes("개편")));
});

test("작성일을 모르는 새 글은 적을 때만 알림", async () => {
  const { scraper, now, crawl } = await setup({ posts: [post(1, "기존")] });
  await crawl();
  now.advance(15);
  scraper.posts = [post(3, "날짜 모름 1"), post(2, "날짜 모름 2"), post(1, "기존")];
  assert.equal((await crawl()).alerts.length, 2);
  now.advance(15);
  scraper.posts = [post(7, "a"), post(6, "b"), post(5, "c"), post(4, "d"), post(1, "기존")];
  assert.equal((await crawl({ maxUndatedAlerts: 3 })).alerts.length, 0);
});

test("홈페이지에서 지워진 최근 글은 숨기고, 다시 나타나면 되살린다", async () => {
  const page = [post(110, "a"), post(109, "b"), post(108, "c"), post(107, "d"), post(106, "e"), post(105, "f")];
  const { store, scraper, now, crawl } = await setup({ posts: page });
  await crawl();
  // 109 가 지워지고 새 글 111 이 올라와 105 는 다음 페이지로 밀려남
  now.advance(15);
  scraper.posts = [post(111, "new"), post(110, "a"), post(108, "c"), post(107, "d"), post(106, "e"), post(104, "old")];
  const r = await crawl();
  const hidden = store.data.posts.filter((p) => p.hidden).map((p) => p.external_id);
  assert.deepEqual(hidden, ["109"], "밀려난 105 는 그대로, 지워진 109 만 숨김");
  assert.equal(r.hidden, 1);

  now.advance(15);
  scraper.posts = [post(111, "new"), post(110, "a"), post(109, "b"), post(108, "c"), post(107, "d"), post(106, "e")];
  const r2 = await crawl();
  assert.equal(r2.restored, 1);
  assert.equal(store.data.posts.find((p) => p.external_id === "109").hidden, false);
});

test("맨 위에 고정된 오래된 공지가 있어도 밀려난 글을 지워진 것으로 착각하지 않는다", async () => {
  const { store, scraper, now, crawl } = await setup({
    posts: [post(5, "고정 공지"), post(110, "a"), post(109, "b"), post(108, "c"), post(107, "d")],
  });
  await crawl();
  now.advance(15);
  scraper.posts = [post(5, "고정 공지"), post(111, "새"), post(110, "a"), post(109, "b"), post(108, "c")];
  await crawl();
  assert.equal(store.data.posts.filter((p) => p.hidden).length, 0);
});

test("같은 글이 목록에 두 번 나와도 한 번만 저장", async () => {
  const { store, crawl } = await setup({ posts: [post(1, "a"), post(1, "a"), post(2, "b")] });
  await crawl();
  assert.equal(store.data.posts.length, 2);
});
