import { test } from "node:test";
import assert from "node:assert/strict";
import { isDue, pickDueBoards } from "../src/select.js";
import { kstDate, isRecent, mapLimit, chunk } from "../src/util.js";

const now = new Date("2026-12-07T00:00:00Z");
const b = (id, lastCheckedAt, extra = {}) => ({ id, enabled: true, intervalMinutes: 10, lastCheckedAt, ...extra });

test("interval 이 지난 게시판만 고른다", () => {
  assert.equal(isDue(b("a", null), now), true);
  assert.equal(isDue(b("a", "2026-12-06T23:51:00Z"), now), false);
  assert.equal(isDue(b("a", "2026-12-06T23:50:00Z"), now), true);
  assert.equal(isDue(b("a", "2026-12-06T23:40:00Z", { intervalMinutes: 30 }), now), false);
  assert.equal(isDue(b("a", null, { enabled: false }), now), false);
});

test("설정이 5분이어도 학교 홈페이지 예의로 최소 10분 간격", () => {
  assert.equal(isDue(b("a", "2026-12-06T23:54:00Z", { intervalMinutes: 5 }), now), false);
});

test("한 번도 안 읽은 것 → 오래 기다린 것 순으로 limit 개", () => {
  const boards = [b("new2", null), b("old", "2026-12-06T20:00:00Z"), b("recent", "2026-12-06T23:55:00Z"), b("older", "2026-12-06T10:00:00Z"), b("new1", null)];
  assert.deepEqual(pickDueBoards(boards, now, 3).map((x) => x.id), ["new2", "new1", "older"]);
});

test("한국 날짜와 최근 3일", () => {
  assert.equal(kstDate(new Date("2026-12-06T15:30:00Z")), "2026-12-07");
  assert.equal(isRecent("2026-12-04", now, 3), true);
  assert.equal(isRecent("2026-12-03", now, 3), false);
  assert.equal(isRecent(null, now, 3), false);
});

test("mapLimit 은 동시 실행 수를 지키고 순서를 유지한다", async () => {
  let running = 0;
  let max = 0;
  const out = await mapLimit([1, 2, 3, 4, 5, 6, 7], 3, async (x) => {
    running++;
    max = Math.max(max, running);
    await new Promise((r) => setTimeout(r, 5));
    running--;
    return x * 2;
  });
  assert.deepEqual(out, [2, 4, 6, 8, 10, 12, 14]);
  assert.equal(max, 3);
  assert.deepEqual(await mapLimit([], 3, async () => 1), []);
  assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
});
