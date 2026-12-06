import { test } from "node:test";
import assert from "node:assert/strict";
import { pruneCrawlLogs, isMaintenanceHour } from "../src/maintenance.js";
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
