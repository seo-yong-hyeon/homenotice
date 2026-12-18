# ROADMAP

체크박스는 작업한 세션이 갱신한다. 각 트랙은 서로 다른 폴더에서 작업해서 동시에 진행해도 겹치지 않게 나눴다.

## 완료
- [x] 학교통합누리집 읽기 모듈 (`packages/scraper`, 강원 RSS · 대전/충남 목록)
- [x] 데이터베이스 1차 설계 (`supabase/migrations/001_init.sql`)

## 트랙 A — 게시판 읽기 모듈 늘리기 (`packages/scraper` 만) · 브랜치 `feat/scraper-egov`
- [x] 전자정부형 게시판 모듈 `platforms/egov.js` (부산·대구·세종·경기·경북·경남·제주·전남·광주 일부 실제 확인, 시도마다 2곳 이상)
  - 주소 모양: `/{사이트}/na/ntt/selectNttList.do?mi=..&bbsId=..`, 상세 `selectNttInfo.do?nttSn=..&mi=..`
  - 확인된 학교: 부산 남산중(`school.busanedu.net/p-namsan-m`), 경기 천현초(`chunhyun-e.goepj.kr`), 경북 청도중(`school.gyo6.net/cheongdoms`), 대구 구지중(`guji.dge.ms.kr` → `/gujim/main.do`), 제주(`school.jje.go.kr/...`)
  - 서울은 메뉴가 `/{번호}/subMenu.do` 로 한 번 감싸져 있음 → 실제 게시판 주소를 따라가는 처리 필요
  - 시도마다 최소 1곳씩 화면을 fixtures 로 저장하고 테스트
- [x] 여유가 있으면: 울산(`school.use.go.kr/{학교}/M01`), 전북(`school.jbedu.kr/{학교}`), 인천(`*.icees.kr` 등) 구조 조사 후 모듈 추가 → 울산·전북·충북 `usm.js`, 인천은 누리집(nuri), 서울 `seoul.js`, 광주 PHP `xboard.js`
- [x] README 의 지원 현황 표 갱신

## 트랙 B — 수집·알림 핵심 로직 (`packages/core` 새로 만들기) · 브랜치 `feat/core-crawler`
- [x] 게시판 하나 수집: `fetchBoard` → 처음 보는 글 찾기 → 상세 읽기 → 저장할 글 목록
  - baseline(처음 등록 시 알림 없음), 최근 3일 규칙, 제외 단어, 연속 실패 횟수, 홈페이지에서 사라진 글 처리
- [x] 저장소 인터페이스 (Supabase 구현 + 테스트용 메모리 구현). DB 는 `001_init.sql` 구조를 따름
- [x] 수집 대상 고르기: 마지막 확인 후 `interval_minutes` 가 지난 게시판만, 한 번에 N개
- [x] Expo 푸시 발송: 학교 구독 기기 조회 → 100개씩 묶어 발송 → 무효 토큰 정리 (fetch 는 테스트에서 가짜로)
- [x] 위 전부 테스트 (실제 DB·실제 푸시 없이)

메모 (트랙 B, 2026-12-07)
- 실제 작업 브랜치는 `claude/core-crawler-416022` (worktree 이름을 따름).
- 진입점은 `runCrawl({ store, push, ... })`. 트랙 D 에서 부르는 예시 코드는 `packages/core/README.md`.
- 수집 대상은 기본으로 `status='active'` 학교만. 운영 시작 전(draft)에 baseline 을 미리 만들려면 `statuses: ["active","draft"]`.
- 지워진 글 판단: 첫 페이지 글 번호의 가운데 값보다 큰데 목록에 없는 글만 숨김(뒤 페이지로 밀려난 글과 구별).
- 알림 폭탄 방지 장치를 하나 더 넣음: 한 번에 알림 대상이 10개 넘으면 알림 생략, 작성일 모르는 새 글은 3개 이하일 때만 알림.
- 같은 학교 새 글 여러 개는 알림 하나로 묶음("○○중학교 가정통신문 3건").
- `@supabase/supabase-js` 2.119.2 를 `packages/core` 의존성으로 추가 → `package-lock.json` 이 바뀜(아침 병합 때 `npm install` 로 정리).

## 트랙 C — 학부모·학생 앱 (`apps/mobile` 새로 만들기, Expo) · 브랜치 `claude/mobile-app-7327bd`
- [x] Expo(SDK 58, `expo@58.1.1`) + expo-router 프로젝트 — 의존성 버전은 정확히 고정
- [x] 첫 실행: 학부모/학생 고르기(건너뛰기 가능) → 학교 검색해서 고르기(여러 개)
- [x] 홈: 구독 학교들의 가정통신문 목록(최신순, 학교 이름·말머리 꼬리표, 새 글 표시), 당겨서 새로고침
- [x] 상세: 제목, 작성일, 첨부파일 목록(열기), "홈페이지 원문 보기"(앱 안 브라우저)
- [x] 설정: 구독 학교 관리, 알림 켜기/끄기, 개인정보 처리방침 링크, 버전
- [x] 데이터는 `src/data/` 의 인터페이스 뒤에 숨기고, 지금은 가짜 데이터로 동작 (나중에 Supabase 로 교체)
- [x] 푸시 알림 권한·토큰 받기 코드 (서버 등록은 나중에)
- [x] 웹 미리보기(`expo start --web`)로 화면 확인

메모
- 실행: `cd apps/mobile` → `npm install` → `npm run web`. 자세한 내용은 `apps/mobile/README.md`.
- `apps/mobile` 은 루트 workspaces 에 **넣지 않았다**(독립 package-lock). React Native 와 Next.js 의 React 버전이 한 node_modules 에 섞이면 꼬이기 쉬워서다.
  트랙 D 가 루트에 `"apps/*"` 를 넣으면 앱도 workspace 가 되어 버리므로, 합칠 때는 `"apps/web"` 처럼 하나씩 적는 것을 권한다.
- 데이터 모양은 `001_init.sql` 의 `schools`, `posts` 열 이름을 그대로 따른다(`src/data/types.ts`).
- 알림을 누르면 글이 열리도록, 서버(트랙 B)는 푸시 `data` 에 `{ postId: posts.id }` 를 넣어 보내면 된다.
- "새 글" 표시는 서버의 알림 규칙과 같게 `first_seen_at` 이 3일 이내인 글.
- 웹 미리보기에서는 푸시 알림이 동작하지 않는다(설정 화면에 안내 문구가 뜸). 실제 알림 확인은 Expo 계정·EAS 프로젝트 ID 가 생긴 뒤 휴대폰에서.
- 확인한 것: `npm run typecheck`, `npm run lint`, `npx expo export --platform web`, `npx expo-doctor`(20/20) 통과. 웹 미리보기(375×812 휴대폰 크기)에서 첫 실행 → 학교 고르기 → 알림 안내 → 홈 → 상세 → 설정 → 구독 학교 관리 흐름을 직접 눌러 확인.
- 확인 못 한 것(남은 문제): 실제 휴대폰(Expo Go)에서는 아직 실행해 보지 않음 — 푸시 권한 창, 앱 안 브라우저, 공유 창, 당겨서 새로고침은 휴대폰에서 확인 필요. 안드로이드는 한국어 단어 단위 줄바꿈이 적용되지 않음. 제목 검색은 불러온 최근 50개 안에서만.

## 트랙 D — 운영자 웹 (`apps/web` 새로 만들기, Next.js) · 브랜치 `feat/admin-web`
- [x] Next.js(App Router) 프로젝트, 버셀 서울 지역(`icn1`) 설정
- [x] 소개 페이지, **개인정보 처리방침** 페이지(앱 스토어 제출용: 수집 항목 = 푸시 토큰, 구독 학교, 선택한 역할)
- [x] 운영자 로그인 (Supabase Auth, 운영자 1명) — Supabase 없을 때는 개발용 모드로 화면 확인
- [x] 학교 등록 화면: NEIS 학교 검색 → 홈페이지 주소 자동 → `detect()` 로 게시판 찾기 → 최근 글 미리보기 → 저장(시작 전 상태)
  - 자동으로 못 찾으면 게시판 목록에서 고르거나 주소 직접 입력(`boardFromUrl`)
- [x] 학교 목록 화면: 상태(운영/중지), 마지막 확인 시각, 연속 실패, 최근 글
- [x] `.env.example` (NEIS_API_KEY, SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, CRON_SECRET)

메모 (트랙 D, 2026-12-07 밤)
- 실행: `npm install` → `npm run dev -w @homenotice/web` → http://localhost:3000 (운영자 화면은 `/admin`)
- 환경변수가 하나도 없으면 **개발용 모드**: 로그인 없이 열리고 데이터는 `apps/web/.dev-data/store.json` 에 저장(커밋 안 됨).
  배포(production)에서는 Supabase 설정이 없으면 운영자 화면을 열지 않고 `/setup` 안내를 보여 준다(실수로 열린 채 배포되는 것 방지). 시험 배포용으로만 `ALLOW_DEV_MODE=1`.
- 실제 학교로 확인함: 세연중(seyeon.gwe.ms.kr) NEIS 검색 → 게시판 자동 찾기(가정통신문 추천) → RSS 20개 미리보기·첫 글 상세(작성일·첨부) → 저장 → 목록.
- NEIS 는 인증키 없이도 검색되지만 한 번에 5개까지만 나온다(화면에 안내 표시). 키를 넣으면 30개.
- 저장소는 `apps/web/lib/store/` 의 인터페이스 뒤에 숨겼다: `memory.js`(개발용 파일), `supabase.js`(service role, 서버 전용). 칸 이름은 `001_init.sql` 과 같다.
- 서버 액션은 모두 맨 앞에서 `requireAdmin()` 으로 운영자 확인. `ADMIN_EMAILS` 로 운영자 이메일을 제한할 수 있다.
- Next.js 16 은 `middleware` 가 `proxy.js` 로 이름이 바뀌었다(로그인 쿠키 새로 고침만 함).
- 게시판 읽기 모듈은 `serverExternalPackages` 로 묶지 않고 불러온다(모듈이 `certs/` 를 파일 경로로 읽기 때문). 배포 때 `certs/` 가 함께 올라가도록 `outputFileTracingIncludes` 설정.
- "수집 시험(개발용)" 버튼: 개발용 모드에서만 게시판을 한 번 읽어 글을 저장(알림 없음). 트랙 B 연결 후에는 core 로 바꾸거나 지운다.
- `/api/cron/crawl` 은 `Authorization: Bearer <CRON_SECRET>` 확인만 하고 `connected:false` 를 돌려준다(트랙 B 연결 예정).
- 확인 못 한 것: Supabase 로그인·저장은 프로젝트가 없어 실제로 돌려 보지 못했다(코드만 작성). Supabase 를 만든 뒤 로그인 → 학교 저장 → 목록을 한 번 확인할 것.
- 트랙 A 가 새 게시판 시스템(egov 등)을 추가하면 `apps/web/lib/boards.js` 의 `boardLink`(게시판 주소 보여 주기)와 `validateBoardChoice`(설정 검사)에 그 시스템을 한 줄씩 넣어야 화면에 게시판 주소가 보인다(넣지 않아도 저장·미리보기는 됨).

## 여유 작업 (자기 트랙의 체크박스를 다 끝낸 뒤)
사용자 요청: "할 일을 다 했는데 여유가 있으면 추가 기능을 생각해서 넣거나, UI를 최신 트렌드에 맞게 계속 다듬어 달라."

규칙
- **자기 트랙 폴더 안에서만** 한다(다른 트랙과 겹치지 않게).
- CLAUDE.md 의 설계 원칙을 지킨다: 로그인·개인정보 추가 금지, 학교별 처리는 서버에, 유료 서비스·새 계정이 필요한 기능 금지.
- 기능 하나 = 커밋 하나. 아침에 마음에 안 드는 것만 골라 뺄 수 있게.
- 만든 것마다 아래 "추가로 만든 것" 에 한 줄씩 적는다: 무엇을, 왜, 어디에.
- UI 를 다듬을 때는 웹 검색으로 최근(2025~2026) 모바일/웹 디자인 흐름을 찾아보고 근거를 메모에 남긴다. 보기 좋은 것보다 **학부모가 쓰기 쉬운 것**(큰 글씨, 명확한 대비, 적은 단계, 접근성)을 우선한다.
- 의미 있는 개선이 더 없으면 억지로 바꾸지 말고 멈춘다.

트랙별 아이디어 (참고용, 더 좋은 생각이 있으면 그걸로)
- A: 울산·전북·인천·서울 변형 모듈, 게시판 자동 찾기 정확도, 오류 메시지 개선
- B: 오래된 수집 기록 정리, 학교별 구독 기기 수 통계, 고장(연속 실패) 게시판 목록 뽑기, 알림 문구 다듬기
- C: 다크 모드, 큰 글씨 대응, 읽음/안 읽음 표시(기기 안에만 저장), 검색, 첨부파일 미리보기, 빈 화면·오류 화면, 첫 실행 안내
- D: 대시보드 디자인, 수집 기록 화면, 학교 일괄 등록, 게시판 진단(왜 못 읽는지 보여 주기)

## 추가로 만든 것
(각 세션이 적는다)
- [B] 알림 문구 다듬기: 본문에서 [가정통신문] 말머리를 떼고(제목과 중복) 80자로 줄임, [긴급] 같은 말머리는 유지 — 잠금 화면에서 핵심이 먼저 보이게 · `packages/core/src/push.js` shortTitle
- [B] Expo 일시 오류 재시도: 429(요청 너무 많음)·5xx·연결 끊김이면 1초→2초 기다렸다 최대 2번 더 보냄, 400 같은 요청 오류는 바로 포기 — Expo 서버가 잠깐 불안정해도 알림이 빠지지 않게 · `packages/core/src/push.js` createExpoPush({ retries, retryDelayMs })
- [B] 오래된 수집 기록 정리: runCrawl 이 한국 시간 새벽 4시대에 30일 넘은 crawl_logs 를 지움(keepLogDays 로 조절, 0 이면 끔) — 게시판 100개면 하루 1만 4천 줄씩 쌓여 무료 DB 용량을 넘기지 않게 · `packages/core/src/maintenance.js` pruneCrawlLogs
- [B] 고장 게시판 목록·구독 기기 수 통계: listBrokenBoards(연속 3번 실패 / 한 번도 못 읽음 / 24시간째 성공 없음, 이유와 마지막 오류를 붙여 심한 순), subscriberStats(학교별 구독 기기 수, 학부모/학생 별 — 숫자만) — 트랙 D 운영자 대시보드에서 바로 쓰도록 · `packages/core/src/maintenance.js`
- [B] 못 보낸 알림 다시 보내기: 알림 대상 글을 push_pending=true 로 저장하고 발송 성공 때 해제. Expo 장애로 통째로 실패하면 다음 수집 때(처음 본 지 24시간 안이면) 다시 보냄 — 서버가 잠깐 멈춰도 가정통신문 알림이 사라지지 않게 · `supabase/migrations/002_push_pending.sql`, `packages/core/src/run.js` (002 실행 필요)
- [A] detect().note: 게시판을 못 찾은 까닭(로그인 전용 메뉴, PHP 홈페이지, 교육청 게시판만 있음)을 운영자에게 — `packages/scraper/src/index.js`
- [A] 게시판 고르기 점수를 rank.js 로 통합, "가정&학생통신문"·"OO통신문" 도 인식 — `src/rank.js`
- [A] 빈 게시판은 오류 대신 빈 목록, 끊긴 연결 1회 재시도, www 인증서 불일치·http 차단 시 주소 바로잡기 — `src/http.js`, `src/text.js`, `src/index.js`
- [A] 로그인이 필요한 상세(광주·인천 일부)는 loginRequired:true (목록 날짜 사용) — 각 모듈
- [D] 학교 목록 위 **요약 카드**(운영 중 학교, 확인 필요, 24시간 새 글, 24시간 수집 성공률)와 "읽지 못하는 학교" 경고 — 운영자가 손봐야 할 것을 먼저 보게. `apps/web/app/admin/page.js`, 저장소 `stats()`
  - 근거: 관리자 대시보드는 요약 카드로 핵심 숫자를 맨 위에, 상태는 색과 글자를 함께 쓰라는 권고(색약 대비) — adminlte.io "Admin Dashboard Design (2026)", designrush "Dashboard Design Principles for 2026"

- [D] **게시판 진단** 버튼(학교 상세): 홈페이지 연결 → 글 목록(RSS/목록) → 최신 글 상세 → 최근 글 날짜(60일 넘으면 경고)를 차례로 확인하고 막힌 단계를 쉬운 말로 알려 줌. 수집이 실패할 때 원인을 바로 볼 수 있게. `apps/web/lib/diagnose.js`, `app/admin/schools/[id]/Diagnose.jsx` (전에 있던 "지금 읽어 보기"를 대신함)

- [D] **학교 일괄 등록**(`/admin/schools/bulk`): 학교 이름이나 홈페이지 주소를 한 줄에 하나씩(최대 30곳) 넣으면 한 곳씩 차례로 나이스 검색 → 중복 확인 → 게시판 자동 찾기를 하고, 찾은 학교만 골라 한 번에 저장(시작 전). 지역 단위로 학교를 늘릴 때 시간을 줄이려고. 이름이 같은 학교가 여러 곳이거나 게시판을 못 찾으면 이유를 보여 주고 건너뜀. `app/admin/schools/bulk/`, `actions.js` 의 `bulkCheckAction`·`bulkSaveAction`
  - 주소로 넣은 줄은 학교 이름을 직접 입력해야 함(나이스는 주소로 검색이 안 됨)

- [D] **폰 화면 대응**: 폭이 좁으면 학교 목록·수집 기록 표를 카드처럼 쌓아 옆으로 밀지 않고 읽게 하고(칸 이름 표시), 요약 카드는 두 줄 두 칸, 메뉴는 화면 너비에 맞게. 운영자가 학교에서 휴대폰으로 상태를 확인할 때를 위해. `app/globals.css` 의 `.stack-sm`
  - 근거: 모바일에서는 표 대신 카드를 쌓는 방식이 흔한 해법(toptal "Mobile Dashboard UI", setproduct "Data table UI design reference guide for 2026")
- [C] 읽음/안 읽음 표시 — 연 글은 기기 안에 "읽음"으로 저장(서버로 안 보냄). 안 읽은 글은 왼쪽 색 띠+굵은 제목, 위쪽에 "안 읽은 통신문 N개 · 모두 읽음으로 표시". 학부모가 무엇을 확인했는지 한눈에 보게. 근거: 알림함은 "훑어보는" 화면이라 줄마다 조용한 안 읽음 표시 하나가 좋고, 색만으로 구분하지 말 것(Courier 알림함 가이드, Visa 디자인 시스템의 안 읽음=왼쪽 띠+굵은 글씨). `apps/mobile/src/store/read.tsx`, `components/post-card.tsx`
- [C] 앱 안 글자 크기(보통/크게/아주 크게) — 설정 → 글자 크기. 휴대폰 글자 크기 설정과 곱해져 적용. 근거: 2025~2026 접근성 자료에서 노년층은 휴대폰 접근성 설정을 혼자 바꾸기 어려워하고 작은 글씨가 가장 큰 불편으로 꼽힘(arXiv 2504.12690, Frontiers in Communication 2026). `apps/mobile/src/theme/index.ts` 의 `useFontScale`
- [C] 한국어 단어 단위 줄바꿈 — "안내" 가 "안/내" 로 끊기지 않게(iOS `hangul-word`, 웹 `word-break: keep-all`). 큰 글씨에서 특히 읽기 편해짐. 안드로이드는 기본 동작 그대로. `apps/mobile/src/global.css`, `components/ui.tsx`
- [C] 화면 밝기(자동/밝게/어둡게) — 설정 → 화면 밝기. 어두운 화면 색도 글자 대비 4.5:1 이상으로 따로 골랐다. 밤에 아이 재우고 통신문 확인하는 상황을 생각해서. 반투명 유리 효과(iOS 26 Liquid Glass)는 가독성 논란이 있어 쓰지 않고 불투명 카드 유지(Android Authority 비교 기사). `apps/mobile/src/theme/index.ts` 의 `useAppColorScheme`
- [C] 통신문 제목 검색 — 홈 위쪽 검색칸. 띄어쓰기 무시("방과 후" = "방과후"), 말머리도 함께 찾음. 지금은 불러온 최근 글(50개) 안에서만 찾는다 — Supabase 로 바꿀 때 서버 검색(`ilike`)으로 넓히면 됨. `apps/mobile/src/components/search-field.tsx`. 이 커밋에서 코드 모양(prettier 설정 `apps/mobile/.prettierrc.json`)도 통일함
- [C] 첫 실행 3단계 "알림 허락 안내" — 휴대폰의 알림 허용 창을 갑자기 띄우지 않고, 무엇을 언제 알리는지 먼저 설명한 뒤 "알림 받기" 를 누를 때만 띄운다("나중에 하기" 가능). 알림 허용 창은 한 번 거절하면 앱에서 다시 띄울 수 없어서, 맥락을 주고 묻는 것이 권장 방식(Apple HIG 알림 지침). `apps/mobile/src/app/onboarding/notify.tsx`
- [C] 마지막 목록 기기에 보관 — 앱을 켜면 지난 목록이 바로 보이고(기다림 줄이기), 인터넷이 끊기면 "인터넷에 연결되지 않았어요 · 오늘 08:10에 받은 목록이에요 · 다시 시도" 안내와 함께 지난 목록을 보여 준다. 학교 글 목록만 보관(개인정보 없음). 개발 중 확인: 브라우저 콘솔에서 `globalThis.__MOCK_OFFLINE__ = true`. `apps/mobile/src/data/cache.ts`
- [C] 첨부파일 종류 표시와 한글 파일 안내 — 파일 이름 밑에 "한글 문서 / PDF / 그림 / 엑셀" 등을 쉬운 말로 보여 주고, .hwp 가 있으면 "열리지 않으면 무료 앱 한컴오피스 Viewer 를 설치해 보세요" 안내. 가정통신문 첨부는 대부분 hwp 인데 휴대폰에서 못 여는 학부모가 많아서. `apps/mobile/src/lib/file-kind.ts`
- [C] 상세 화면 "가족에게 보내기" — 휴대폰 공유 창(카카오톡·문자 등)으로 "[학교] 제목 + 홈페이지 원문 주소" 를 보낸다(웹 미리보기는 주소 복사). 앱을 안 깐 배우자·조부모에게도 전달하기 쉽게. 보내는 것은 공개된 학교 홈페이지 주소뿐. `apps/mobile/src/app/post/[id].tsx` 의 `sharePost`
- [C] 학교 고르기 화면 위쪽 "고른 학교" 꼬리표 줄 — 검색어로 목록이 좁혀져도 이미 고른 학교가 계속 보이고, 꼬리표를 누르면 뺀다. 형제자매 학교를 여러 개 고를 때 헷갈리지 않게. `apps/mobile/src/components/school-picker.tsx`

## 합치기 (2026-12-07, 브랜치 `feat/integrate`)
- [x] 네 브랜치(claude/core-crawler·scraper-egov·admin-web·mobile-app)를 `feat/integrate` 에 병합, `npm install` 로 package-lock 정리
  - 루트 workspaces 는 `packages/*` 와 `apps/web` 만(앱은 독립 설치 — 트랙 C 메모대로)
  - core 의 supabase-js 를 웹과 같은 2.120.0 으로 맞춤
- [x] 수집 로직을 운영자 웹 `/api/cron/crawl` 에 연결 (`apps/web/lib/crawl.js`, Supabase 모드에서만 수집·알림)
- [x] 운영자 웹이 새 게시판 시스템(egov·seoul·usm·xboard)의 게시판 주소를 보여 주고 설정을 확인 (`apps/web/lib/boards.js`)
- [x] 앱 기기 등록 API `POST/DELETE /api/devices` (`apps/web/lib/devices.js`)
- [x] 앱: `EXPO_PUBLIC_SUPABASE_URL/ANON_KEY` 가 있으면 Supabase 실제 데이터(`src/data/supabase.ts`), `EXPO_PUBLIC_API_URL` 로 기기 등록
- [x] 6개월(180일) 동안 앱을 열지 않은 기기 자동 삭제 (core `pruneStaleDevices`, 개인정보 처리방침 약속)
- [x] 고친 버그: 첫 화면이 이동 페이지인 학교(대구 구지중 등)에서 게시판 찾기가 실패하던 문제(`const` 재할당) — 웹 빌드에서 발견
- 확인한 것: 전체 테스트 137개 통과, 운영자 웹 빌드 성공, 앱 typecheck·lint 통과, `/api/devices`·`/api/cron/crawl` 을 개발용 모드 서버로 직접 호출
- 확인 못 한 것: 실제 Supabase 연결(로그인·저장·수집·앱 목록), 실제 휴대폰 푸시 — Supabase·Expo 계정이 생긴 뒤
- [x] 10분 자동 수집 알람: Supabase Cron 으로 결정(무료). `supabase/migrations/004_cron.sql` — 5분마다 `/api/cron/crawl` 호출(게시판별 10분 간격은 core 가 지킴)
  - 확인 못 한 것: 이 PC 에 PostgreSQL 이 없어 SQL 을 실제로 돌려 보지 못함 → Supabase 에서 실행 후 `cron.job_run_details` 로 확인
- [x] `main` 에 병합 (2026-12-07, 사용자 승인. 원격 저장소 push 는 아직)

## 실제 설치 진행 (2026-12-09)
- [x] Supabase 프로젝트(homenotice, 서울) — 001·002·003 실행, 운영자 계정 1개, 회원가입 끔
- [x] 운영자 웹 설정(`apps/web/.env.local`) — 나이스 키 동작(검색 30개) 확인
- [x] 버셀 배포: https://homenotice.vercel.app (Hobby, Root Directory `apps/web`) — 로그인 보호·수집·기기 등록 주소 확인
- [x] Supabase Cron(004) 켬 — 11:35 에 자동 수집 1회 확인(RSS 20개, 새 글 0)
- [x] 첫 학교: 세연중학교 등록 → 첫 수집(기존 글 20개 저장, 알림 없음) → 운영 시작
- [x] 앱: Expo 계정·EAS 프로젝트 ID, `apps/mobile/.env`(API·Supabase·개인정보 처리방침 주소), 휴대폰에서 확인 (2026-12-09)
- [x] 개인정보 처리방침 빈칸: 운영자 '컴알림 운영자', 문의 이메일(운영자가 공개 승인), 시행일 2026-12-14
- [x] 안드로이드 알림: Firebase 프로젝트(패키지 `kr.homenotice.app`) → google-services.json, FCM V1 키를 Expo 에 등록 → 시험용 apk (2026-12-09)
  - 시험용 apk 를 운영자 휴대폰에 설치 → 기기 등록(안드로이드·학부모·세연중) → 시험 알림 도착, 누르면 상세로 이동까지 확인.
  - 배운 것: `.env.local` 은 빌드 서버로 안 올라간다. 앱 공개 값 4개는 EAS 환경변수(preview·production)에 따로 넣어야 한다(`apps/mobile/README.md`).
  - 설정 화면 알림 칸에 연결 상태(확인 중/연결됨/실패 이유)를 보이게 했다. 실패가 조용히 묻히지 않게.
- [ ] 실제 새 가정통신문이 올라왔을 때 자동 알림이 오는지(자동 수집 → 알림) 지켜보기

## 소개 화면 새 단장과 앱 다듬기 (2026-12-14, feat/ui-refresh)
- [x] 웹 소개 페이지(/) 새 디자인: 공책 줄무늬 첫 화면, 큰 제목, 짙은 남색 버튼, 휴대폰 그림(예시 알림·목록),
      "학부모의 하루" 흐름(올라옴 → 알림 → 첨부 확인 → 가족에게 보내기), 알림 받는 학교 목록(10분마다 갱신, 이름·지역만),
      개인정보 4가지, 학교 홈페이지 예의, 자주 묻는 질문, 새 소식, 시작하기. 폰 화면·어두운 화면 대응. `app/(public)/page.js`, `lib/public-info.js`
- [x] 앱 받기 주소·문의 이메일은 환경변수(`NEXT_PUBLIC_ANDROID_URL`, `NEXT_PUBLIC_IOS_URL`, `NEXT_PUBLIC_CONTACT_EMAIL`). 비면 "준비 중"으로 보임
- [x] 앱: 처음 쓰기 시작한 시각 이전에 들어온 글은 읽음으로(설치하자마자 '안 읽은 21개'가 쌓이지 않게). `src/store/read.tsx`
- [x] 앱: 설정 → 도움말(자주 묻는 질문, 우리 학교가 없어요) → 소개 사이트로 연결
- 확인한 것: npm test(138), 앱 typecheck·lint, next build, 웹 미리보기(넓은 화면·폰 화면), 앱 웹 미리보기
- 확인 못 한 것: 휴대폰에서 바뀐 앱(새로 빌드해야 함). 배포 전이라 Vercel 화면은 아직 예전 것
- 사용자 확인 필요: Vercel 에 `NEXT_PUBLIC_CONTACT_EMAIL`(학교 추가 요청 받을 주소) 넣을지, Play 스토어 주소가 생기면 `NEXT_PUBLIC_ANDROID_URL`
- [ ] 아이폰(나중에): 애플 개발자 등록(1년 99달러) 후 Expo 도구로 알림 증명서 자동 생성 → TestFlight. 앱·서버 코드는 그대로

## 사용자 확인 필요
### 계정·키 (순서대로)
1. 새 Supabase 프로젝트 만들기 (무료, 지역: Northeast Asia - Seoul) → SQL Editor 에서 `001_init.sql`, 이어서 `002_push_pending.sql`, `003_grants.sql` 실행 (002 를 안 하면 수집 때 글 저장이 실패, 003 을 안 하면 permission denied). `004_cron.sql` 은 5번에서
2. Supabase 에서 운영자 계정 1개 만들기(Authentication → Users → Add user), 회원가입 끄기(Allow new users to sign up 해제). `ADMIN_EMAILS` 에 그 이메일 넣기
3. `apps/web/.env.local` 에 NEIS_API_KEY, Supabase 주소·키, CRON_SECRET 넣기 (`apps/web/.env.example` 참고)
4. 버셀 프로젝트 연결과 배포 (무료 Hobby 요금제, Root Directory: `apps/web`, 같은 환경변수). 버셀 크론은 쓰지 않음
5. 자동 수집 알람 켜기: Supabase SQL Editor 에서 버셀 주소와 CRON_SECRET 을 Vault 에 넣고(방법은 `004_cron.sql` 맨 위) `004_cron.sql` 실행
6. Expo 계정 → 프로젝트 만들기 → EAS 프로젝트 ID 를 `apps/mobile/app.json` 의 `extra.eas.projectId` 에 (없으면 푸시 토큰을 못 받음)
7. `apps/mobile/.env` 에 EXPO_PUBLIC_API_URL(버셀 주소), EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY, EXPO_PUBLIC_PRIVACY_URL(버셀 주소/privacy)
8. 구글/애플 개발자 등록 (스토어 출시 때)

### 결정할 것
- 앱 이름(임시 "가정통신문 알림"), 패키지 이름(임시 `kr.homenotice.app`), 앱 아이콘·시작 화면 그림(지금은 Expo 기본 그림)
- 개인정보 처리방침(`/privacy`)의 빈칸: 운영자 이름, 문의 이메일, 시행일 (미사용 기기 6개월 삭제는 이제 구현됨)

### 참고 (학교 쪽 사정)
- 광주 새 누리집 일부 학교(광덕고·고실초·각화초), 서울 역삼중·가재울고 등은 가정통신문 게시판이 회원 전용 → 학교에 공개 요청 필요
- 미지원: 사립·자체 홈페이지(서울 경복초·계성초 등), 광주 일부 서버(HTTP 헤더 오류 HPE_INVALID_HEADER_TOKEN)

## 빠른 업데이트 (2026-12-14, feat/eas-update)
- [x] 앱에 EAS Update(expo-updates 58.0.23) 설정. runtimeVersion 은 fingerprint, 시험용은 `preview` 채널·스토어용은 `production` 채널
- [x] 마지막 시험용 apk 빌드 → 운영자 휴대폰에 덮어 설치 → 첫 빠른 업데이트(설정의 버전 칸에 업데이트 날짜) 도착 확인
- 앞으로: 화면·기능(자바스크립트)만 바꾸면 `eas update --channel preview --environment preview` 로 1~2분. 앱 이름·아이콘·새 네이티브 부품은 다시 빌드(`apps/mobile/README.md`)
- 참고: `npx expo-doctor` 가 Expo 부품 5개의 새 작은 버전(patch)이 있다고 알림. 급하지 않음, 다음 빌드 때 함께 올리기

## 스토어 준비 (2026-12-14, feat/store-ready)
- [x] 앱 이름 '컴알림'(앱·웹 제목·개인정보 처리방침). 패키지 이름 `kr.homenotice.app` 은 그대로(사용자에게 안 보임)
- [x] 새 아이콘: 하늘색→핑크 바탕에 흰 종 + 새 글 점. `apps/mobile/scripts/make-icons.py` 로 다시 만들 수 있음. 웹 탭 아이콘도 같은 그림
- [x] 문의 이메일은 `lib/public-info.js` 의 CONTACT_EMAIL(환경변수 `NEXT_PUBLIC_CONTACT_EMAIL` 로 바꿀 수 있음)
- [ ] 이름·아이콘은 앱 뼈대라 다시 빌드해야 휴대폰에 보임(빠른 업데이트로는 안 됨)
- [ ] 사용자 확인 필요: Google Play 개발자 계정(등록비 25달러, 본인 인증) → 스토어용 빌드(aab) → 비공개 테스트 → 정식 출시

## 소개 사이트 고도화 (2026-12-14~15, feat/site-own-look)
- [x] 컴알림만의 디자인: 가운데 첫 화면·떠 있는 기능 이름표·숫자 띠·달라지는 점·이런 분께 좋아요(실제 후기 아님, 쓰임새 예시)
- [x] 스크롤 움직임: '알림이 오기까지' 3장면(화면이 멈춘 채 장면이 바뀜), 휴대폰 그림 일어서기, 카드 떠오르기. `components/LandingMotion.jsx`, 새 의존성 없음, 움직임 줄이기 설정 존중
- [x] 웹에서 통신문 보기 `/s/<학교 id>`: 앱 없는 가족(아이폰·PC)도 최근 30개 글·첨부 링크를 봄. 소개 페이지 학교 이름을 누르면 열림
- [x] 인쇄용 설치 안내문 `/print/<학교 id>`: A4 한 장, QR 은 서버에서 만듦(`qrcode` 1.5.4, 외부 QR 서비스에 주소를 보내지 않음). 운영자 학교 화면에 '안내문 인쇄' 버튼
- [x] 숫자 띠에 '알려 드린 가정통신문 N건'(알림 보낸 글 수, 0이면 숨김)
- [x] 학교 추가 신청 양식(학교 이름·지역·한마디만, 개인정보 칸 없음, 숨은 칸으로 자동 프로그램 거르기, 하루 50건 상한) + 운영자 화면 `/admin/requests`
- [ ] 사용자 확인 필요: Supabase SQL Editor 에서 `supabase/migrations/005_school_requests.sql` 실행. 안 하면 신청 양식이 "메일로 알려 주세요" 안내만 띄움
- [ ] 안드로이드 Play 주소가 생기면 Vercel 에 `NEXT_PUBLIC_ANDROID_URL` 넣기 → 안내문 QR 화면의 '새 글 알림 받기'가 바로 스토어로 감

## 학교 공지 보내기 (2026-12-15, feat/site-own-look)
운영자가 직접 쓴 공지를 학교 구독자 모두에게 푸시 알림으로 보낸다. 개인정보·문자(SMS) 없음.
- [x] `supabase/migrations/006_school_notices.sql`: posts 에 `source`('crawl'/'manual')·`body` 추가, 공지는 `board_id` 비움
- [x] core: 공지만 모인 알림은 제목을 "○○학교 공지"로, 같은 학교의 공지와 가정통신문은 따로 묶어 보냄. 못 보낸 공지도 수집 때 다시 보냄(external_id 앞말 `manual:` 로 알아봄)
- [x] 운영자 웹: 학교 상세의 "학교 공지 보내기"(제목 100자·내용 2000자, 확인란), 보낸 공지 목록과 숨기기·다시 보이기. 운영 중인 학교만
- [x] 공개 웹 `/n/글번호`: 공지 내용 페이지(숨기면 404)
- [x] 앱: 공지면 첨부파일 칸 대신 안내, 버튼을 "공지 내용 보기"로 (빠른 업데이트로 반영 가능)
- [ ] 사용자 확인 필요: Supabase SQL Editor 에서 `006_school_notices.sql` 실행. 안 하면 공지 칸에 실행 안내만 보이고 나머지 화면은 그대로
- [ ] 실제 기기로 공지 알림이 오는지 한 번 확인 (개발용 모드에서는 저장·숨기기·공지 페이지까지만 확인함)

## 새 주소 (2026-12-15)
- [x] 사이트 주소 `https://notice.comedu.app` (사용자의 Vercel 주소 comedu.app 의 하위 주소). 예전 주소 homenotice.vercel.app 도 계속 열림
- [x] 인쇄 안내문 QR 이 새 주소를 가리킴 (`lib/public-info.js` SITE_URL 기본값)
- [x] 앱: EAS 환경변수 EXPO_PUBLIC_API_URL·EXPO_PUBLIC_PRIVACY_URL(preview·production)을 새 주소로 바꾸고 빠른 업데이트(preview) 보냄. 12월 14일 빌드(지문 229019b…)에만 들어감, 그 전 빌드는 다시 설치해야 새 주소
- [ ] 스토어 등록 때 개인정보 처리방침 주소는 https://notice.comedu.app/privacy

## 학교생활: 급식·시간표·방학 D-day·학사일정 (2026-12-16, feat/school-life)
나이스 교육정보 개방포털 자료를 서버가 받아 앱에 보여 준다. 학교마다 다른 처리(나이스 코드·학교급별 시간표 서비스)는 서버에서.
- [x] 서버 `apps/web/lib/school-life.js` + `GET /api/schools/<id>/life?grade=&class=`: 급식(일주일, 알레르기 번호 분리), 학사일정(토요휴업일 빼고 이어지는 방학은 하나로, 학년 고르면 그 학년 행사만), 방학 D-day(방학 전=시작까지, 방학 중=끝까지), 이번 주 시간표, 반 목록. 하나가 실패해도 나머지는 보냄. 나이스 응답은 Next 가 3~24시간, Vercel 이 30분 저장
- [x] 앱 홈 위쪽 "학교생활" 카드(방학 D-day·오늘 급식·오늘 시간표·다음 일정), 누르면 `/school/<id>` 화면(시간표 요일 고르기·급식 알레르기 이름·학사일정 D-day)
- [x] 학년·반은 기기에만 저장(`prefs.classes`). 시간표를 받을 때 주소에 실어 보내기만 하고 서버는 저장하지 않음
- [x] 테스트: `apps/web/test/fixtures/neis-*.json`(세연중 실제 응답, 2026-12-16)로 11개. 로컬에서 실제 세연중 자료로 웹 미리보기 확인
- [x] main 병합·푸시 → Vercel 배포, 실제 주소 응답 1.3초(두 번째부터 Vercel 저장분 0.6초) → 앱 빠른 업데이트(preview, 안드로이드 런타임 229019b 로 설치된 apk 와 같음) (2026-12-16)
- [ ] 휴대폰에서 학교생활 카드·화면 확인
- 참고: 로컬 PC 에서는 나이스 응답이 가끔 5~8초 걸리지만 Vercel 서울에서는 빠름

## 시험 D-day (2026-12-16, feat/school-life)
- [x] 서버 `findExam`: 학사일정에서 고사·시험·학력평가·모의평가를 찾아 다음 시험(또는 시험 중이면 끝날 때까지) D-day. '시험 결과 발표'·'감독' 같은 것은 뺌. 학년을 고르면 그 학년 시험만(예: 2학년만 보는 2회고사)
- [x] 앱: 홈 카드에 노란 "○○고사까지 D-n" 표시(방학 D-day 옆), 학교생활 화면 맨 위에 큰 시험 D-day 카드
- [ ] 반영: main 병합·푸시 → Vercel 배포 → 빠른 업데이트(preview). 서버보다 앱이 먼저 바뀌어도 시험 칸만 안 보일 뿐 문제없음

## 학사일정 자동 알림 (2026-12-16, feat/schedule-alerts)
매일 저녁 학교마다 한 번, 나이스 학사일정을 보고 "내일" 알아 둘 일과 바뀐 일정을 구독 기기에 알린다. 개인정보 없음.
- [x] `apps/web/lib/schedule-alerts.js` + `GET /api/cron/schedule`(CRON_SECRET, `?force=1` 이면 시간 상관없이)
  - 내일 알림: 학교 안 가는 날(재량휴업일 등, 공휴일 제외)·방학 시작·개학(주말·삼일절 등 건너뜀)·시험 시작(학년·며칠간)·큰 행사(체험학습·수련회·졸업식·○○제 등). 내일이 토·일이면 없음(월요일 일은 일요일 저녁에)
  - 변경 알림: 어제 저장한 일정과 비교해 30일 안에 옮겨짐·추가·빠짐. 3건 넘으면 "일정 n건이 바뀌었어요". 처음 보는 학교는 저장만(baseline)
  - 학교마다 하루 한 번(schedule_alert_runs), 나이스 실패면 맡지 않고 10분 뒤 다시. 둘 다 있으면 알림 하나로 묶음
- [x] `supabase/migrations/007_schedule_alerts.sql`: devices.schedule_alerts, schedule_alert_runs, school_schedules, 저녁 알람(한국 18:00~20:50, 10분마다)
- [x] 기기 등록에 `scheduleAlerts`(켬/끔). 007 실행 전이면 그 칸 없이 저장(등록이 멈추지 않게)
- [x] 앱: 설정 → 알림 → "학사일정 알림" 스위치, 알림을 누르면 그 학교 학교생활 화면
- [x] 개인정보 처리방침에 "학사일정 알림 켬/끔"과 학년·반(기기에만 저장) 문구 추가 (시행일은 그대로 둠)
- [x] 테스트 11개(세연중 실제 일정으로 내일 알림·변경 비교·하루 한 번·나이스 실패·007 없음). 로컬에서 인증 없음 401, 007 전 안내 확인
- [x] 007 실행(칸·표·앱 접근 차단 확인) → main 병합·푸시 → Vercel 배포(실제 주소: 인증 없음 401, 시간 밖이면 건너뜀) → 빠른 업데이트(preview) (2026-12-17)
- [ ] 첫날 저녁엔 일정만 저장(변경 알림 없음). 이튿날부터 변경 알림. `select * from schedule_alert_runs order by created_at desc` 로 확인

## 앱 목록 작성일 순 (2026-12-18, feat/sort-by-posted-date)
12/16 목향예술제(작성일 12/16, 08:45 발견)가 45분 뒤 발견된 교육청 공문 4건(작성일 12/04~12/15) 아래로 밀려 "안 보인다"는 문의가 있었다.
원인: RSS 가 한 번 실패해 목록 화면으로 읽었고, 거기 섞인 교육청 공문이 새 글로 들어옴 + 앱이 "발견 시각" 순으로 정렬.
- [x] 앱 홈 목록을 작성일(posted_at) 순, 같은 날이면 발견 시각 순으로 (`apps/mobile/src/data/supabase.ts`, mock 도 같게). 운영자 화면은 발견 순 그대로
- [x] 반영: main 병합·푸시 → 빠른 업데이트(preview) (2026-12-18). 서버 배포는 필요 없음
- 결정(2026-12-18): 목록 화면으로 읽을 때 섞여 들어오는 교육청 공문은 앱에 보여도 괜찮음 → 따로 거르지 않음 (작성일 순이라 새 글 위로 올라오지 않음)
- [x] 빠른 업데이트가 "껐다 켜기 두 번" 해야 적용되던 것: 켤 때·앱으로 돌아올 때(10분 간격) 확인해서 받아 두고, 홈 위쪽에 "새 버전을 받았어요 · 지금 적용" 표시. 홈 맨 아래에 "앱 1.0.0 · 12월 18일 업데이트" (`src/lib/updates.ts`)
