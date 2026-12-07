# @homenotice/core — 수집·저장·알림 핵심 로직

운영자 웹(`apps/web`)의 `/api/cron/crawl` 이 10분마다 부르는 부분이다.
게시판을 읽는 일은 `@homenotice/scraper`, 이 패키지는 **무엇을 읽고, 무엇을 저장하고, 누구에게 알릴지**를 정한다.

```
runCrawl
 ├─ listCandidateBoards   운영 중(active) 학교의 켜진 게시판
 ├─ pickDueBoards         마지막 확인 후 interval_minutes(최소 10분)가 지난 것만, 오래 기다린 순으로 limit 개
 ├─ claimBoard            다른 수집 작업이 먼저 가져갔으면 건너뜀 (cron 이 겹쳐 돌아도 두 번 읽지 않게)
 ├─ crawlBoard (동시 3개) 첫 페이지 읽기 → 처음 보는 글만 상세 1번 → 저장 → 알림 대상 고르기 → 기록
 └─ notifyNewPosts        학교별로 묶어 구독 기기에 Expo 푸시 → 무효 토큰 기기 삭제 → notified_at
```

## 트랙 D(운영자 웹)에서 쓰는 법

```js
// apps/web/app/api/cron/crawl/route.js
import { runCrawl, createExpoPush } from "@homenotice/core";
import { createSupabaseStore } from "@homenotice/core/supabase";

export const runtime = "nodejs";      // 학교 서버 인증서 처리 때문에 Edge 가 아닌 Node 에서
export const maxDuration = 60;        // 버셀 함수 최대 실행 시간(초)

export async function GET(req) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response("unauthorized", { status: 401 });
  }
  const store = createSupabaseStore({
    url: process.env.SUPABASE_URL,
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY, // 서버에서만!
  });
  const push = createExpoPush({ accessToken: process.env.EXPO_ACCESS_TOKEN }); // 토큰은 없어도 됨
  const result = await runCrawl({ store, push, limit: 10, concurrency: 3, log: console.log });
  return Response.json(result);
}
```

`runCrawl` 결과 예시:

```json
{ "candidates": 12, "picked": 10, "crawled": 10, "skipped": 0, "failed": 1, "newPosts": 2, "alerts": 1,
  "retriedAlerts": 0, "prunedLogs": 0,
  "notify": { "schools": 1, "devices": 37, "sent": 37, "failed": 0, "removedTokens": 0, "notifiedPosts": 1, "errors": [] },
  "boards": [{ "boardId": "…", "ok": true, "method": "rss", "found": 15, "newPosts": 1, "alerts": 1, "hidden": 0 }] }
```

### runCrawl 옵션

| 옵션 | 기본 | 설명 |
|---|---|---|
| `store` | (필수) | `createSupabaseStore(...)` 또는 테스트용 `createMemoryStore(...)` |
| `push` | `null` | `createExpoPush()`. 없으면 수집·저장만 하고 알림은 안 보냄 |
| `scraper` | `@homenotice/scraper` | `{ fetchBoard, fetchPostDetail }`. 테스트에서 가짜로 바꿈 |
| `now` | `() => new Date()` | 시계. 테스트에서 시간을 움직일 때 |
| `limit` | 10 | 한 번에 읽을 최대 게시판 수 |
| `concurrency` | 3 | 동시에 읽는 게시판 수 |
| `statuses` | `["active"]` | 이 상태의 학교만 수집. `["active","draft"]` 로 하면 운영 시작 전에 baseline 을 미리 만들 수 있음 |
| `crawlOptions` | | `recentDays`(3), `maxDetailsPerRun`(30), `detailDelayMs`(0), `maxAlertsPerRun`(10), `maxUndatedAlerts`(3) |
| `retryAlertHours` | 24 | 못 보낸 알림을 다시 보내는 기한(시간). 0 이면 안 함 |
| `keepLogDays` | 30 | 한국 시간 새벽 4시대에 이보다 오래된 `crawl_logs` 를 지움. 0 이면 안 지움 |
| `keepDeviceDays` | 180 | 한국 시간 새벽 4시대에 이 날수 동안 앱을 열지 않은 기기(구독 포함)를 지움(개인정보 처리방침 6개월). 0 이면 안 지움 |
| `log` | 없음 | 진행 상황 한 줄씩 |

## 운영자 화면용 함수

```js
import { listBrokenBoards, subscriberStats } from "@homenotice/core";
await listBrokenBoards({ store });            // [{ board, reason: "연속 5번 실패 — 인증서 오류", severity }] 심한 순
await subscriberStats({ store, schoolIds });  // [{ schoolId, total, parent, student }] 숫자만
```

## 규칙 (CLAUDE.md 설계 원칙)

- **baseline**: `baseline_done=false` 인 게시판의 첫 수집은 저장만 한다. 첫 페이지 새 글을 모두 읽은 뒤에야 `baseline_done=true`.
- **최근 3일**: 작성일(한국 날짜)이 오늘 포함 3일 이내인 글만 알림. 작성일을 모르는 글은 한 번에 3개 이하일 때만 알림.
- **알림 폭탄 방지**: 한 번에 알림 대상이 10개를 넘으면(홈페이지 개편으로 번호가 바뀐 경우 등) 알림을 보내지 않고 경고만 남긴다.
  같은 학교에 새 글이 여러 개면 "세연중학교 가정통신문 3건" 하나로 묶는다.
- **제외 단어**: 제목(상세의 전체 제목 기준)에 들어 있으면 `notify=false` — 앱 목록에는 보이지만 알림은 없음.
- **학교 홈페이지 예의**: 게시판당 최소 10분 간격, 첫 페이지만, 상세는 새 글일 때 한 번만(한 번에 최대 30개). 첨부파일은 링크만.
- **실패 기록**: 실패하면 `fail_count` +1, `last_error`. 성공하면 0 으로. 글이 0개면 홈페이지 구조가 바뀐 것으로 보고 실패 처리.
  상세 읽기만 실패한 글은 목록 정보로 저장하고 `crawl_logs.error` 에 경고를 남긴다.
- **지워진 글**: 첫 페이지만 보므로 "안 보임 = 지워짐" 이 아니다. 글 번호가 숫자일 때 지금 목록의 **가운데 번호보다 큰데** 빠진 글만 숨긴다(`hidden=true`).
  다시 나타나면 되살린다. 맨 위 고정 공지가 오래된 번호여도 기준이 흔들리지 않는다.
- **푸시 실패**: 429·5xx·연결 끊김은 1초→2초 기다렸다 최대 2번 더 보낸다. 그래도 묶음 전체가 실패하면 `notified_at` 을 남기지 않고
  `push_pending=true` 로 남겨 다음 수집 때 다시 보낸다(처음 본 지 24시간 안의 글만). `DeviceNotRegistered` 기기는 지운다(구독도 함께 지워짐).
  → **`supabase/migrations/002_push_pending.sql` 을 001 다음에 꼭 실행해야 한다**(없으면 글 저장이 실패함).

## 저장소 인터페이스

`src/store/memory.js` 맨 위에 함수 목록이 있다. Supabase 구현(`src/store/supabase.js`)은 `001_init.sql` 표를 그대로 쓰고,
service role key 로 접속하므로 **서버 코드에서만** 쓴다.

## 테스트

```powershell
npm test -w @homenotice/core
```

실제 DB·실제 푸시·실제 학교 사이트에 접속하지 않는다. `test/run.test.js` 가 메모리 저장소로 수집 → 저장 → 알림 → 무효 토큰 정리까지 끝까지 확인한다.
