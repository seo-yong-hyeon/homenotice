// Supabase 저장소가 001_init.sql 의 표·열 이름으로 올바른 요청을 만드는지, 실제 DB 없이 가짜 클라이언트로 확인
import { test } from "node:test";
import assert from "node:assert/strict";
import { createSupabaseStore } from "../src/store/supabase.js";

/** supabase-js 처럼 .from().select().eq()... 를 이어 부르고 await 하면 respond(요청) 결과를 돌려주는 가짜 */
function fakeClient(respond) {
  const queries = [];
  return {
    queries,
    from(table) {
      const q = { table, calls: [] };
      queries.push(q);
      const builder = new Proxy(
        {},
        {
          get(_, name) {
            if (name === "then") return (ok, fail) => Promise.resolve(respond(q)).then(ok, fail);
            return (...args) => {
              q.calls.push([name, ...args]);
              return builder;
            };
          },
        },
      );
      return builder;
    },
  };
}
const has = (q, name) => q.calls.find((c) => c[0] === name);

test("게시판 목록: 운영 중 학교를 붙여 읽고 camelCase 로 바꾼다, 1000개 넘으면 나눠 읽는다", async () => {
  const row = (i) => ({ id: `b${i}`, school_id: "s1", platform: "nuri", label: "가정통신문", config: {}, exclude_keywords: ["급식"], interval_minutes: 10, enabled: true, baseline_done: true, last_checked_at: null, fail_count: 2, schools: { id: "s1", name: "세연중학교", status: "active" } });
  const client = fakeClient((q) => {
    const [, from] = has(q, "range");
    return { data: Array.from({ length: from === 0 ? 1000 : 3 }, (_, i) => row(from + i)), error: null };
  });
  const boards = await createSupabaseStore({ client }).listCandidateBoards({ statuses: ["active"] });
  assert.equal(boards.length, 1003);
  assert.equal(client.queries.length, 2);
  const q = client.queries[0];
  assert.equal(q.table, "boards");
  assert.match(has(q, "select")[1], /schools!inner/);
  assert.deepEqual(has(q, "in"), ["in", "schools.status", ["active"]]);
  assert.deepEqual(has(q, "eq"), ["eq", "enabled", true]);
  assert.deepEqual(boards[0], {
    id: "b0", schoolId: "s1", schoolName: "세연중학교", schoolStatus: "active", platform: "nuri", label: "가정통신문", config: {},
    excludeKeywords: ["급식"], intervalMinutes: 10, enabled: true, baselineDone: true, lastCheckedAt: null, lastSuccessAt: null, failCount: 2, lastError: null, lastMethod: null, createdAt: null,
  });
});

test("게시판 잡기: 마지막 확인 시각이 그대로일 때만 바꾼다", async () => {
  const client = fakeClient(() => ({ data: [{ id: "b1" }], error: null }));
  const store = createSupabaseStore({ client });
  const at = new Date("2026-12-07T00:00:00Z");
  assert.equal(await store.claimBoard({ id: "b1", lastCheckedAt: null }, at), true);
  assert.deepEqual(has(client.queries[0], "update"), ["update", { last_checked_at: "2026-12-07T00:00:00.000Z" }]);
  assert.deepEqual(has(client.queries[0], "is"), ["is", "last_checked_at", null]);

  await store.claimBoard({ id: "b1", lastCheckedAt: "2026-12-06T23:00:00+00:00" }, at);
  assert.deepEqual(client.queries[1].calls.filter((c) => c[0] === "eq")[1], ["eq", "last_checked_at", "2026-12-06T23:00:00+00:00"]);

  const none = fakeClient(() => ({ data: [], error: null }));
  assert.equal(await createSupabaseStore({ client: none }).claimBoard({ id: "b1" }, at), false);
});

test("글 저장: (board_id, external_id) 가 겹치면 건너뛰는 upsert", async () => {
  const client = fakeClient(() => ({ data: [{ id: 7, external_id: "102" }], error: null }));
  const saved = await createSupabaseStore({ client }).insertPosts([
    { boardId: "b1", schoolId: "s1", externalId: 102, title: "t", category: null, url: "u", postedAt: "2026-12-07", attachments: [], notify: true, firstSeenAt: new Date("2026-12-07T00:00:00Z") },
  ]);
  assert.deepEqual(saved, [{ id: 7, externalId: "102" }]);
  const [, rows, opts] = has(client.queries[0], "upsert");
  assert.deepEqual(opts, { onConflict: "board_id,external_id", ignoreDuplicates: true });
  assert.deepEqual(rows[0], { board_id: "b1", school_id: "s1", external_id: "102", title: "t", category: null, url: "u", posted_at: "2026-12-07", attachments: [], notify: true, push_pending: false, first_seen_at: "2026-12-07T00:00:00.000Z" });
});

test("게시판 상태 쓰기는 DB 열 이름으로, 모르는 항목은 거부", async () => {
  const client = fakeClient(() => ({ data: null, error: null }));
  const store = createSupabaseStore({ client });
  await store.updateBoard("b1", { failCount: 0, lastError: null, lastSuccessAt: new Date("2026-12-07T00:00:00Z") });
  assert.deepEqual(has(client.queries[0], "update")[1], { fail_count: 0, last_error: null, last_success_at: "2026-12-07T00:00:00.000Z" });
  await assert.rejects(() => store.updateBoard("b1", { hacked: 1 }), /알 수 없는/);
});

test("구독 기기 조회와 무효 토큰 정리", async () => {
  const client = fakeClient((q) =>
    q.table === "subscriptions" ? { data: [{ device_id: "d1", devices: { push_token: "ExponentPushToken[a]" } }], error: null } : { data: null, error: null },
  );
  const store = createSupabaseStore({ client });
  assert.deepEqual(await store.listSubscribedDevices("s1"), [{ deviceId: "d1", pushToken: "ExponentPushToken[a]" }]);
  const tokens = Array.from({ length: 150 }, (_, i) => `t${i}`);
  await store.deleteDevicesByTokens(tokens);
  const deletes = client.queries.filter((q) => q.table === "devices");
  assert.equal(deletes.length, 2, "100개씩 나눠 지움");
  assert.ok(has(deletes[0], "delete"));
});

test("DB 오류는 무엇을 하다 났는지 알려 준다", async () => {
  const client = fakeClient(() => ({ data: null, error: { message: "permission denied" } }));
  await assert.rejects(() => createSupabaseStore({ client }).findPosts("b1", ["1"]), /DB 오류\(글 찾기\): permission denied/);
});

test("주소와 키가 없으면 만들지 않는다", () => {
  assert.throws(() => createSupabaseStore({}), /SUPABASE_URL/);
});

test("오래된 수집 기록 지우기는 개수만 세어 돌려준다", async () => {
  const client = fakeClient(() => ({ data: null, error: null, count: 42 }));
  const n = await createSupabaseStore({ client }).deleteCrawlLogsBefore(new Date("2026-11-07T00:00:00Z"));
  assert.equal(n, 42);
  const q = client.queries[0];
  assert.equal(q.table, "crawl_logs");
  assert.deepEqual(has(q, "delete"), ["delete", { count: "exact" }]);
  assert.deepEqual(has(q, "lt"), ["lt", "started_at", "2026-11-07T00:00:00.000Z"]);
});

test("구독 기기 수는 행을 받지 않고 개수만 센다(head)", async () => {
  const client = fakeClient((q) => {
    const role = q.calls.find((c) => c[0] === "eq" && c[1] === "devices.role")?.[2];
    return { data: null, error: null, count: role === "parent" ? 7 : role === "student" ? 2 : 10 };
  });
  assert.deepEqual(await createSupabaseStore({ client }).countSubscribers("s1"), { total: 10, parent: 7, student: 2 });
  assert.equal(has(client.queries[0], "select")[2].head, true);
});

test("못 보낸 알림 조회: push_pending 이고 운영 중 학교의 최근 글만", async () => {
  const client = fakeClient(() => ({ data: [{ id: 3, school_id: "s1", external_id: "manual:x", title: "t", url: "u", schools: { name: "세연중학교", status: "active" } }], error: null }));
  const r = await createSupabaseStore({ client }).listPendingAlerts(new Date("2026-12-06T00:00:00Z"));
  assert.deepEqual(r, [{ id: 3, schoolId: "s1", schoolName: "세연중학교", externalId: "manual:x", title: "t", url: "u" }]);
  const q = client.queries[0];
  assert.deepEqual(has(q, "gte"), ["gte", "first_seen_at", "2026-12-06T00:00:00.000Z"]);
  assert.ok(q.calls.some((c) => c[0] === "eq" && c[1] === "push_pending" && c[2] === true));
  assert.ok(q.calls.some((c) => c[0] === "eq" && c[1] === "schools.status" && c[2] === "active"));
});

test("알림 기록은 notified_at 과 push_pending 해제를 함께", async () => {
  const client = fakeClient(() => ({ data: null, error: null }));
  await createSupabaseStore({ client }).markNotified([1, 2], new Date("2026-12-07T00:00:00Z"));
  assert.deepEqual(has(client.queries[0], "update")[1], { notified_at: "2026-12-07T00:00:00.000Z", push_pending: false });
});
