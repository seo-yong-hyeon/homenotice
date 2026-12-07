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

## 트랙 C — 학부모·학생 앱 (`apps/mobile` 새로 만들기, Expo) · 브랜치 `feat/mobile-app`
- [ ] Expo(SDK 최신 안정판) + expo-router 프로젝트
- [ ] 첫 실행: 학부모/학생 고르기(건너뛰기 가능) → 학교 검색해서 고르기(여러 개)
- [ ] 홈: 구독 학교들의 가정통신문 목록(최신순, 학교 이름·말머리 꼬리표, 새 글 표시), 당겨서 새로고침
- [ ] 상세: 제목, 작성일, 첨부파일 목록(열기), "홈페이지 원문 보기"(앱 안 브라우저)
- [ ] 설정: 구독 학교 관리, 알림 켜기/끄기, 개인정보 처리방침 링크, 버전
- [ ] 데이터는 `src/data/` 의 인터페이스 뒤에 숨기고, 지금은 가짜 데이터로 동작 (나중에 Supabase 로 교체)
- [ ] 푸시 알림 권한·토큰 받기 코드 (서버 등록은 나중에)
- [ ] 웹 미리보기(`expo start --web`)로 화면 확인

## 트랙 D — 운영자 웹 (`apps/web` 새로 만들기, Next.js) · 브랜치 `feat/admin-web`
- [ ] Next.js(App Router) 프로젝트, 버셀 서울 지역(`icn1`) 설정
- [ ] 소개 페이지, **개인정보 처리방침** 페이지(앱 스토어 제출용: 수집 항목 = 푸시 토큰, 구독 학교, 선택한 역할)
- [ ] 운영자 로그인 (Supabase Auth, 운영자 1명) — Supabase 없을 때는 개발용 모드로 화면 확인
- [ ] 학교 등록 화면: NEIS 학교 검색 → 홈페이지 주소 자동 → `detect()` 로 게시판 찾기 → 최근 글 미리보기 → 저장(시작 전 상태)
  - 자동으로 못 찾으면 게시판 목록에서 고르거나 주소 직접 입력(`boardFromUrl`)
- [ ] 학교 목록 화면: 상태(운영/중지), 마지막 확인 시각, 연속 실패, 최근 글
- [ ] `.env.example` (NEIS_API_KEY, SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, CRON_SECRET)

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

## 아침에 합치기 (사용자와 함께)
- [ ] 각 브랜치 검토 후 `main` 에 병합, `npm install` 로 package-lock 정리
- [ ] 트랙 B 의 수집 로직을 트랙 D 웹에 `/api/cron/crawl` 로 연결
- [ ] 트랙 C 앱의 가짜 데이터를 Supabase 로 교체

## 사용자 확인 필요
- [A] 트랙 A 는 지시대로 `claude/scraper-egov-795a1f` 브랜치에 커밋(ROADMAP 의 feat/scraper-egov 이름과 다름)
- [A] 광주 새 누리집 일부 학교(광덕고·고실초·각화초)는 가정통신문 메뉴가 로그인 회원 전용 → 학교에 공개 요청 필요
- [A] 서울 역삼중·가재울고 등 일부 학교의 가정통신문 게시판이 회원 전용
- [A] 미지원: 사립·자체 홈페이지(서울 경복초·계성초 등), 광주 일부 서버(HTTP 헤더 오류 HPE_INVALID_HEADER_TOKEN)
- [A] PC 잠자기 방지 요청이 자동 승인에서 거절됨(작업은 계속함)
- 새 Supabase 프로젝트 만들기 (지역: Northeast Asia - Seoul) → `001_init.sql` 실행
  → 이어서 `002_push_pending.sql` 도 실행 (트랙 B 의 "못 보낸 알림 다시 보내기"용. 안 하면 수집 때 글 저장이 실패함)
- NEIS API 키를 `apps/web/.env.local` 에 넣기
- Expo 계정, 앱 이름·아이콘, 구글/애플 개발자 등록
- 버셀 프로젝트 연결과 배포
