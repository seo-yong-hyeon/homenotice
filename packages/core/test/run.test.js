// 수집 → 저장 → 알림 전체 흐름을 메모리 저장소로 끝까지 확인한다
import { test } from "node:test";
import assert from "node:assert/strict";
import { runCrawl, createExpoPush } from "../src/index.js";
import { createMemoryStore } from "../src/store/memory.js";
import { fakeScraper, fakeExpo, post, clock } from "./helpers.js";

function world() {
  const store = createMemoryStore({
    schools: [
      { id: "s1", name: "세연중학교", status: "active" },
      { id: "s2", name: "준비중학교", status: "draft" },
      { id: "s3", name: "중지학교", status: "paused" },
    ],
    boards: [
      { id: "b1", school_id: "s1", platform: "nuri", config: { boardId: 1 } },
      { id: "b2", school_id: "s2", platform: "nuri", config: { boardId: 2 } },
      { id: "b3", school_id: "s3", platform: "nuri", config: { boardId: 3 } },
      { id: "b4", school_id: "s1", platform: "nuri", config: { boardId: 4 }, enabled: false },
    ],
    devices: [
      { id: "d1", push_token: "ExponentPushToken[aaa]" },
      { id: "d2", push_token: "ExponentPushToken[gone]" },
    ],
    subscriptions: [
      { device_id: "d1", school_id: "s1" },
      { device_id: "d2", school_id: "s1" },
    ],
  });
  const scraper = fakeScraper({ posts: [post(101, "[가정통신문] 2학기 안내", "2026-11-01"), post(100, "급식 안내", "2026-10-20")] });
  const fetch = fakeExpo({ invalid: ["ExponentPushToken[gone]"] });
  const now = clock("2026-12-07T00:00:00Z");
  return { store, scraper, fetch, now, push: createExpoPush({ fetch }) };
}

test("처음엔 저장만, 다음 수집에서 새 글 알림, 무효 토큰 정리까지", async () => {
  const { store, scraper, fetch, now, push } = world();
  const logs = [];

  // 1회차: 운영 중(active)이고 켜진 b1 만 수집, 기존 글은 알림 없음
  const r1 = await runCrawl({ store, scraper, push, now, log: (m) => logs.push(m) });
  assert.equal(r1.candidates, 1);
  assert.equal(r1.crawled, 1);
  assert.equal(r1.newPosts, 2);
  assert.equal(r1.alerts, 0);
  assert.equal(fetch.requests.length, 0);
  assert.equal(store.data.boards.find((b) => b.id === "b1").baseline_done, true);

  // 5분 뒤: 아직 10분이 안 지나서 아무것도 안 읽음
  now.advance(5);
  const r2 = await runCrawl({ store, scraper, push, now });
  assert.equal(r2.picked, 0);
  assert.equal(scraper.calls.board, 1);

  // 15분 뒤: 새 글 → 알림
  now.advance(10);
  scraper.posts = [post(102, "겨울방학 안내", "2026-12-07"), ...scraper.posts];
  const r3 = await runCrawl({ store, scraper, push, now });
  assert.equal(r3.newPosts, 1);
  assert.equal(r3.alerts, 1);
  assert.equal(r3.notify.sent, 1);
  assert.equal(r3.notify.removedTokens, 1);
  assert.equal(fetch.requests.length, 1);
  const msg = fetch.requests[0].messages[0];
  assert.equal(msg.title, "세연중학교 가정통신문");
  assert.equal(msg.body, "겨울방학 안내");
  assert.equal(msg.data.url, "https://school.example/view?seq=102");

  const p102 = store.data.posts.find((p) => p.external_id === "102");
  assert.ok(p102.notified_at);
  assert.equal(msg.data.postId, p102.id);
  assert.deepEqual(store.data.devices.map((d) => d.id), ["d1"]);
  assert.equal(store.data.crawl_logs.length, 2);
  assert.ok(logs.some((l) => l.includes("세연중학교")));
});

test("push 가 없으면 수집만 한다", async () => {
  const { store, scraper, now } = world();
  await runCrawl({ store, scraper, now });
  now.advance(15);
  scraper.posts = [post(102, "새 글", "2026-12-07"), ...scraper.posts];
  const r = await runCrawl({ store, scraper, now });
  assert.equal(r.alerts, 1);
  assert.equal(r.notify, null);
  assert.equal(store.data.posts.find((p) => p.external_id === "102").notified_at, null);
});

test("statuses 로 운영 전(draft) 학교도 미리 수집할 수 있다", async () => {
  const { store, scraper, now } = world();
  const r = await runCrawl({ store, scraper, now, statuses: ["active", "draft"] });
  assert.equal(r.crawled, 2);
});

test("다른 수집 작업이 먼저 잡은 게시판은 건너뛴다", async () => {
  const { store, scraper, now } = world();
  const realClaim = store.claimBoard;
  store.claimBoard = async (board, at) => {
    // 고르는 사이에 다른 작업이 먼저 last_checked_at 을 바꿔 놓은 상황
    store.data.boards.find((b) => b.id === board.id).last_checked_at = "2026-12-06T23:59:00.000Z";
    return realClaim(board, at);
  };
  const r = await runCrawl({ store, scraper, now });
  assert.equal(r.skipped, 1);
  assert.equal(r.crawled, 0);
  assert.equal(scraper.calls.board, 0);
});

test("저장소 오류가 나도 다른 게시판은 계속하고 결과에 남긴다", async () => {
  const { store, scraper, now } = world();
  store.findPosts = async () => {
    throw new Error("DB 연결 끊김");
  };
  const r = await runCrawl({ store, scraper, now });
  assert.equal(r.failed, 1);
  assert.match(r.boards[0].error, /DB 연결 끊김/);
});

test("store 가 없으면 바로 알려 준다", async () => {
  await assert.rejects(() => runCrawl({}), /store/);
});

test("Expo 가 통째로 실패한 알림은 다음 수집 때 다시 보낸다(한 번만)", async () => {
  const { store, scraper, fetch, now } = world();
  const push = createExpoPush({ fetch, retries: 0 });
  await runCrawl({ store, scraper, push, now });

  now.advance(15);
  scraper.posts = [post(102, "겨울방학 안내", "2026-12-07"), ...scraper.posts];
  fetch.status = 503;
  const r1 = await runCrawl({ store, scraper, push, now });
  assert.equal(r1.notify.notifiedPosts, 0);
  const p102 = () => store.data.posts.find((p) => p.external_id === "102");
  assert.equal(p102().push_pending, true);
  assert.equal(p102().notified_at, null);

  // 다음 수집: 아직 10분이 안 됐어도(읽을 게시판이 없어도) 못 보낸 알림은 다시 보낸다
  now.advance(5);
  fetch.status = 200;
  const r2 = await runCrawl({ store, scraper, push, now });
  assert.equal(r2.picked, 0);
  assert.equal(r2.retriedAlerts, 1);
  assert.equal(r2.notify.sent, 1);
  assert.equal(p102().push_pending, false);
  assert.ok(p102().notified_at);

  // 그다음엔 다시 보내지 않음
  now.advance(15);
  const before = fetch.requests.length;
  const r3 = await runCrawl({ store, scraper, push, now });
  assert.equal(r3.retriedAlerts, 0);
  assert.equal(fetch.requests.length, before);
});

test("하루가 지난 못 보낸 알림은 다시 보내지 않는다(늦은 알림 방지)", async () => {
  const { store, scraper, fetch, now } = world();
  const push = createExpoPush({ fetch, retries: 0 });
  await runCrawl({ store, scraper, push, now });
  now.advance(15);
  scraper.posts = [post(102, "겨울방학 안내", "2026-12-07"), ...scraper.posts];
  fetch.status = 503;
  await runCrawl({ store, scraper, push, now });
  fetch.status = 200;
  now.advance(25 * 60);
  const r = await runCrawl({ store, scraper, push, now });
  assert.equal(r.retriedAlerts, 0);
});

test("baseline 으로 저장한 글은 push_pending 이 아니다", async () => {
  const { store, scraper, now } = world();
  await runCrawl({ store, scraper, now });
  assert.ok(store.data.posts.every((p) => p.push_pending === false));
});
