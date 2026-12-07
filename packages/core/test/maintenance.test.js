import { test } from "node:test";
import assert from "node:assert/strict";
import { pruneCrawlLogs, isMaintenanceHour, listBrokenBoards, subscriberStats } from "../src/maintenance.js";
import { runCrawl } from "../src/run.js";
import { createMemoryStore } from "../src/store/memory.js";
import { fakeScraper, post, clock } from "./helpers.js";

const logs = () => [
  { board_id: "b1", started_at: "2026-10-01T00:00:00.000Z", ok: true },
  { board_id: "b1", started_at: "2026-11-08T00:00:00.000Z", ok: true },
  { board_id: "b1", started_at: "2026-11-20T00:00:00.000Z", ok: false },
];

test("30일보다 오래된 수집 기록만 지운다", async () => {
  const store = createMemoryStore({ crawl_logs: logs() });
  const n = await pruneCrawlLogs({ store, now: () => new Date("2026-12-07T00:00:00Z"), keepDays: 30 });
  assert.equal(n, 1);
  assert.deepEqual(store.data.crawl_logs.map((l) => l.started_at.slice(0, 10)), ["2026-11-08", "2026-11-20"]);
  await assert.rejects(() => pruneCrawlLogs({ store, keepDays: 0 }), /keepDays/);
});

test("새벽 4시(한국 시간)인지", () => {
  assert.equal(isMaintenanceHour(new Date("2026-12-06T19:05:00Z")), true); // 12-07 04:05 KST
  assert.equal(isMaintenanceHour(new Date("2026-12-06T20:00:00Z")), false); // 05:00 KST
});

test("runCrawl 은 새벽 4시대에만 기록을 정리한다", async () => {
  const seed = () => ({ schools: [{ id: "s1", name: "학교" }], boards: [{ id: "b1", school_id: "s1", platform: "nuri", config: {} }], crawl_logs: logs() });
  const scraper = fakeScraper({ posts: [post(1, "글")] });

  const day = createMemoryStore(seed());
  const r1 = await runCrawl({ store: day, scraper, now: clock("2026-12-07T03:00:00Z") }); // 12:00 KST
  assert.equal(r1.prunedLogs, 0);
  assert.equal(day.data.crawl_logs.length, 4);

  const night = createMemoryStore(seed());
  const r2 = await runCrawl({ store: night, scraper, now: clock("2026-12-06T19:00:00Z") }); // 04:00 KST
  assert.equal(r2.prunedLogs, 1);
  assert.equal(night.data.crawl_logs.length, 3);
});

test("고장 게시판: 연속 실패, 한 번도 못 읽음, 오래 성공 없음 — 심한 것부터", async () => {
  const store = createMemoryStore({
    schools: [{ id: "s1", name: "가" }, { id: "s2", name: "나", status: "paused" }],
    boards: [
      { id: "ok", school_id: "s1", platform: "nuri", config: {}, last_checked_at: "2026-12-07T00:00:00Z", last_success_at: "2026-12-07T00:00:00Z" },
      { id: "fail5", school_id: "s1", platform: "nuri", config: {}, fail_count: 5, last_error: "인증서 오류", last_checked_at: "2026-12-07T00:00:00Z", last_success_at: "2026-12-01T00:00:00Z" },
      { id: "never", school_id: "s1", platform: "nuri", config: {}, fail_count: 1, last_checked_at: "2026-12-07T00:00:00Z" },
      { id: "stale", school_id: "s1", platform: "nuri", config: {}, fail_count: 1, last_checked_at: "2026-12-07T00:00:00Z", last_success_at: "2026-12-05T12:00:00Z" },
      { id: "new", school_id: "s1", platform: "nuri", config: {} },
      { id: "paused", school_id: "s2", platform: "nuri", config: {}, fail_count: 9 },
    ],
  });
  const r = await listBrokenBoards({ store, now: () => new Date("2026-12-07T00:00:00Z") });
  assert.deepEqual(r.map((x) => x.board.id), ["fail5", "never", "stale"]);
  assert.equal(r[0].reason, "연속 5번 실패 — 인증서 오류");
  assert.equal(r[1].reason, "한 번도 읽지 못함");
  assert.equal(r[2].reason, "36시간째 성공 없음");
});

test("학교별 구독 기기 수(역할별)", async () => {
  const store = createMemoryStore({
    devices: [{ id: "d1", push_token: "a", role: "parent" }, { id: "d2", push_token: "b", role: "student" }, { id: "d3", push_token: "c" }],
    subscriptions: [
      { device_id: "d1", school_id: "s1" },
      { device_id: "d2", school_id: "s1" },
      { device_id: "d3", school_id: "s1" },
      { device_id: "d1", school_id: "s2" },
    ],
  });
  assert.deepEqual(await subscriberStats({ store, schoolIds: ["s1", "s2", "s3"] }), [
    { schoolId: "s1", total: 3, parent: 1, student: 1 },
    { schoolId: "s2", total: 1, parent: 1, student: 0 },
    { schoolId: "s3", total: 0, parent: 0, student: 0 },
  ]);
});

test("180일 동안 앱을 열지 않은 기기와 그 구독만 지운다", async () => {
  const { pruneStaleDevices } = await import("../src/maintenance.js");
  const store = createMemoryStore({
    schools: [{ id: "s1", name: "학교" }],
    devices: [
      { id: "old", push_token: "ExponentPushToken[old]", last_seen_at: "2026-05-01T00:00:00.000Z" },
      { id: "new", push_token: "ExponentPushToken[new]", last_seen_at: "2026-11-30T00:00:00.000Z" },
    ],
    subscriptions: [{ device_id: "old", school_id: "s1" }, { device_id: "new", school_id: "s1" }],
  });
  const n = await pruneStaleDevices({ store, now: () => new Date("2026-12-07T00:00:00Z") });
  assert.equal(n, 1);
  assert.deepEqual(store.data.devices.map((d) => d.push_token), ["ExponentPushToken[new]"]);
  assert.deepEqual(store.data.subscriptions.map((s) => s.device_id), ["new"]);
  await assert.rejects(() => pruneStaleDevices({ store, keepDays: 0 }), /keepDays/);
});
