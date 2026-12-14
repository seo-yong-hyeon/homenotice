import { test } from "node:test";
import assert from "node:assert/strict";
import { createExpoPush, notifyNewPosts, buildMessage, isExpoPushToken, isSchoolNotice, EXPO_PUSH_URL } from "../src/push.js";
import { createMemoryStore } from "../src/store/memory.js";
import { fakeExpo } from "./helpers.js";

const tok = (i) => `ExponentPushToken[t${i}]`;

test("100개씩 묶어 보내고 DeviceNotRegistered 토큰을 모은다", async () => {
  const fetch = fakeExpo({ invalid: [tok(3), tok(140)] });
  const push = createExpoPush({ fetch, accessToken: "secret" });
  const messages = Array.from({ length: 150 }, (_, i) => ({ to: tok(i), title: "t", body: "b" }));
  const r = await push.send(messages);
  assert.equal(fetch.requests.length, 2);
  assert.equal(fetch.requests[0].messages.length, 100);
  assert.equal(fetch.requests[1].messages.length, 50);
  assert.equal(fetch.requests[0].url, EXPO_PUSH_URL);
  assert.equal(fetch.requests[0].headers.authorization, "Bearer secret");
  assert.equal(r.tickets.length, 150);
  assert.deepEqual(r.invalidTokens, [tok(3), tok(140)]);
  assert.equal(r.errors.length, 0);
});

test("Expo 서버 오류는 오류 표로 채우고 멈추지 않는다", async () => {
  const fetch = fakeExpo();
  fetch.status = 500;
  const r = await createExpoPush({ fetch, retries: 0 }).send([{ to: tok(1) }]);
  assert.equal(r.tickets[0].status, "error");
  assert.match(r.errors[0], /Expo 발송 실패/);
  assert.equal(fetch.requests[0].headers.authorization, undefined);
});

test("알림 문구: 한 건 / 여러 건 묶음", () => {
  const one = buildMessage({ name: "세연중학교" }, [{ id: 1, schoolId: "s1", title: "겨울방학 안내", url: "u" }]);
  assert.equal(one.title, "세연중학교 가정통신문");
  assert.equal(one.body, "겨울방학 안내");
  assert.deepEqual(one.data, { type: "post", schoolId: "s1", postId: 1, url: "u" });
  const many = buildMessage({ name: "세연중학교" }, [
    { id: 1, schoolId: "s1", title: "A" },
    { id: 2, schoolId: "s1", title: "B" },
  ]);
  assert.equal(many.title, "세연중학교 가정통신문 2건");
  assert.equal(many.body, "A 외 1건");
  assert.deepEqual(many.data.postIds, [1, 2]);
});

test("알림 문구: 직접 쓴 공지는 '공지' 라고 쓴다 (kind 또는 external_id 앞말로 알아봄)", () => {
  const one = buildMessage({ name: "세연중학교" }, [{ id: 5, schoolId: "s1", title: "내일 단축 수업", url: "n5", externalId: "manual:ab12" }]);
  assert.equal(one.title, "세연중학교 공지");
  assert.equal(one.body, "내일 단축 수업");
  const two = buildMessage({ name: "세연중학교" }, [
    { id: 5, schoolId: "s1", title: "A", kind: "notice" },
    { id: 6, schoolId: "s1", title: "B", kind: "notice" },
  ]);
  assert.equal(two.title, "세연중학교 공지 2건");
  assert.equal(isSchoolNotice({ externalId: "1234" }), false);
});

test("같은 학교의 공지와 가정통신문은 알림을 따로 보낸다", async () => {
  const store = storeWithDevices();
  const fetch = fakeExpo();
  const alerts = [
    { id: 1, schoolId: "s1", schoolName: "세연중학교", title: "A", url: "u1" },
    { id: 2, schoolId: "s1", schoolName: "세연중학교", title: "B", url: "u2", externalId: "manual:x" },
  ];
  const r = await notifyNewPosts({ store, push: createExpoPush({ fetch }), alerts });
  assert.equal(r.notifiedPosts, 2);
  assert.deepEqual(fetch.requests.map((q) => q.messages[0].title), ["세연중학교 가정통신문", "세연중학교 공지"]);
});

test("토큰 모양 검사", () => {
  assert.equal(isExpoPushToken("ExponentPushToken[abc]"), true);
  assert.equal(isExpoPushToken("ExpoPushToken[abc]"), true);
  assert.equal(isExpoPushToken("abc"), false);
});

function storeWithDevices() {
  return createMemoryStore({
    schools: [{ id: "s1", name: "세연중학교" }, { id: "s2", name: "보문고등학교" }],
    devices: [
      { id: "d1", push_token: tok(1) },
      { id: "d2", push_token: tok(2) },
      { id: "d3", push_token: "잘못된토큰" },
    ],
    subscriptions: [
      { device_id: "d1", school_id: "s1" },
      { device_id: "d2", school_id: "s1" },
      { device_id: "d2", school_id: "s2" },
      { device_id: "d3", school_id: "s1" },
    ],
    posts: [
      { board_id: "b1", school_id: "s1", external_id: "1", title: "A", url: "u1" },
      { board_id: "b1", school_id: "s1", external_id: "2", title: "B", url: "u2" },
      { board_id: "b2", school_id: "s2", external_id: "9", title: "C", url: "u9" },
    ],
  });
}

test("학교별로 묶어 구독 기기에 보내고, 무효 토큰 기기를 지우고, notified_at 을 남긴다", async () => {
  const store = storeWithDevices();
  const fetch = fakeExpo({ invalid: [tok(2)] });
  const at = new Date("2026-12-07T00:00:00Z");
  const alerts = [
    { id: 1, schoolId: "s1", schoolName: "세연중학교", title: "A", url: "u1" },
    { id: 2, schoolId: "s1", schoolName: "세연중학교", title: "B", url: "u2" },
    { id: 3, schoolId: "s2", schoolName: "보문고등학교", title: "C", url: "u9" },
  ];
  const r = await notifyNewPosts({ store, push: createExpoPush({ fetch }), alerts, now: () => at });
  assert.equal(r.schools, 2);
  // 모양이 잘못된 토큰(d3)은 빼고, 세연중에서 무효로 확인된 d2 는 바로 지워져 보문고 차례에는 없다
  assert.equal(r.devices, 2);
  assert.equal(r.sent, 1);
  assert.equal(r.failed, 1);
  assert.equal(r.removedTokens, 1);
  assert.equal(r.notifiedPosts, 3);
  // 세연중 기기 2대에 "2건" 묶음 한 번씩
  assert.equal(fetch.requests[0].messages.length, 2);
  assert.equal(fetch.requests[0].messages[0].title, "세연중학교 가정통신문 2건");
  // d2 기기와 그 구독이 모두 지워짐
  assert.deepEqual(store.data.devices.map((d) => d.id), ["d1", "d3"]);
  assert.ok(!store.data.subscriptions.some((s) => s.device_id === "d2"));
  assert.ok(store.data.posts.every((p) => p.notified_at === at.toISOString()));
});

test("Expo 서버가 통째로 실패하면 notified_at 을 남기지 않는다", async () => {
  const store = storeWithDevices();
  const fetch = fakeExpo();
  fetch.status = 503;
  const r = await notifyNewPosts({ store, push: createExpoPush({ fetch, retries: 0 }), alerts: [{ id: 1, schoolId: "s1", title: "A" }] });
  assert.equal(r.notifiedPosts, 0);
  assert.equal(store.data.posts[0].notified_at, null);
  assert.equal(r.errors.length, 1);
});

test("구독 기기가 없는 학교도 처리한 것으로 기록한다", async () => {
  const store = createMemoryStore({ schools: [{ id: "s9", name: "x" }], posts: [{ board_id: "b", school_id: "s9", external_id: "1", title: "t", url: "u" }] });
  const fetch = fakeExpo();
  const r = await notifyNewPosts({ store, push: createExpoPush({ fetch }), alerts: [{ id: 1, schoolId: "s9", title: "t" }] });
  assert.equal(fetch.requests.length, 0);
  assert.equal(r.notifiedPosts, 1);
});

test("알림 본문: 가정통신문 말머리는 떼고, 다른 말머리는 남기고, 길면 줄인다", async () => {
  const { shortTitle } = await import("../src/push.js");
  assert.equal(shortTitle("[가정통신문] 겨울방학 안내"), "겨울방학 안내");
  assert.equal(shortTitle("[ 가정통신 ]  겨울방학   안내"), "겨울방학 안내");
  assert.equal(shortTitle("가정통신문 - 겨울방학 안내"), "겨울방학 안내");
  assert.equal(shortTitle("[긴급] 휴업 안내"), "[긴급] 휴업 안내");
  assert.equal(shortTitle("[가정통신문]"), "[가정통신문]", "말머리만 있으면 그대로");
  const long = "가".repeat(100);
  assert.equal([...shortTitle(long, 10)].length, 10);
  assert.ok(shortTitle(long, 10).endsWith("…"));
  const msg = buildMessage({ name: "세연중학교" }, [{ id: 1, schoolId: "s1", title: "[가정통신문] 방학 안내" }]);
  assert.equal(msg.body, "방학 안내");
});

test("일시 오류(429·5xx·연결 끊김)는 기다렸다가 다시 보내고, 400 은 다시 보내지 않는다", async () => {
  const waits = [];
  const sleep = async (ms) => waits.push(ms);
  // 처음 두 번은 503, 세 번째 성공
  const fetch = fakeExpo();
  let n = 0;
  const flaky = async (url, init) => {
    n++;
    fetch.status = n <= 2 ? 503 : 200;
    return fetch(url, init);
  };
  const r = await createExpoPush({ fetch: flaky, retries: 2, retryDelayMs: 100, sleep }).send([{ to: tok(1) }]);
  assert.equal(r.tickets[0].status, "ok");
  assert.deepEqual(waits, [100, 200]);

  // 연결이 끊겼다가 성공
  let m = 0;
  const offline = async (url, init) => {
    if (++m === 1) throw new TypeError("fetch failed");
    fetch.status = 200;
    return fetch(url, init);
  };
  assert.equal((await createExpoPush({ fetch: offline, sleep }).send([{ to: tok(1) }])).errors.length, 0);

  // 400 은 요청 자체가 잘못된 것이므로 한 번만
  const bad = fakeExpo();
  bad.status = 400;
  const r2 = await createExpoPush({ fetch: bad, sleep }).send([{ to: tok(1) }]);
  assert.equal(bad.requests.length, 1);
  assert.equal(r2.errors.length, 1);

  // 계속 실패하면 retries 번까지만
  const down = fakeExpo();
  down.status = 502;
  await createExpoPush({ fetch: down, retries: 2, sleep }).send([{ to: tok(1) }]);
  assert.equal(down.requests.length, 3);
});
