# homenotice — 가정통신문 알림 서비스

학교 홈페이지 가정통신문 게시판에 새 글이 올라오면 학부모·학생 앱으로 알림을 보낸다.
학교는 **운영자가 직접 등록**하고, 앱 사용자는 **가입 없이** 학교만 고른다(개인정보 없음).

## 구조

```
homenotice/
├─ packages/core      수집·저장·알림 핵심 로직 (runCrawl) — 사용법은 packages/core/README.md
├─ packages/scraper   게시판 읽기 모듈 (nuri·egov·seoul·usm·xboard)
├─ supabase/          데이터베이스 설계 (001_init, 002_push_pending), 자동 수집 알람 (004_cron)
├─ scripts/try.mjs    실제 홈페이지를 읽어 보는 시험 도구
├─ apps/web           운영자 화면 + 수집 서버(/api/cron/crawl) + 기기 등록(/api/devices) + 개인정보 처리방침 — Next.js, 버셀 서울(icn1)
└─ apps/mobile        학부모·학생 앱 — Expo (독립 설치: cd apps/mobile → npm install)
```

원칙: **학교마다 다른 처리는 전부 서버에서.** 앱은 목록·상세·알림만 담당하므로 학교/지역이 늘어나도 앱을 다시 배포하지 않는다.

## 동작 흐름

1. 운영자가 학교 홈페이지 주소를 넣으면 `detect()` 가 게시판 시스템과 "가정통신문" 게시판을 찾는다.
   이름이 다른 학교(예: "알림마당")는 게시판 주소를 직접 붙여 넣는다 → `boardFromUrl()`.
2. Supabase Cron(`004_cron.sql`)이 5분마다 운영자 웹의 `/api/cron/crawl` 을 부르고, 수집 서버는 마지막 확인 후 10분이 지난 게시판만 `fetchBoard()` 로 읽는다.
   - 강원 누리집: RSS (학교가 쓴 글만 나와서 교육청 공유 글이 자동으로 빠짐)
   - 대전·충남 누리집: RSS가 꺼져 있어 목록 화면을 읽음
3. 처음 보는 글이면 `fetchPostDetail()` 로 작성일·첨부파일을 읽어 저장하고 알림을 보낸다.
   - 학교를 처음 등록할 때는 기존 글을 저장만 하고 알림은 보내지 않는다(`baseline_done`).
   - 작성일이 최근 3일 이내인 글만 알림(홈페이지 개편으로 번호가 바뀌어도 알림 폭탄 방지).
4. 운영자가 학교 상세 화면의 "학교 공지 보내기"에 제목·내용을 쓰면, 그 학교를 구독한 기기에 바로 "○○학교 공지" 알림이 간다.
   - 공지도 같은 `posts` 표에 저장한다(`source = 'manual'`, 게시판 없음). 그래서 앱 목록·알림·못 보낸 알림 다시 보내기를 그대로 쓴다.
   - 공지 내용은 웹 페이지 `/n/글번호` 에서 보여 주고, 앱의 "공지 내용 보기"가 그 페이지를 연다. 숨기면 앱 목록과 웹에서 사라진다.
   - 개인정보를 받지 않는다: 제목·내용만 저장하고, 문자(SMS)는 보내지 않는다. 데이터베이스에 `006_school_notices.sql` 이 필요하다.

## 지원 현황 (2026-12 표본 조사 기준)

| 시스템 | 지역 | 상태 |
|---|---|---|
| 학교통합누리집 (nuri) | 강원(RSS), 대전·충남, 인천 | ✅ |
| 전자정부형 (egov) | 부산·대구·세종·경기·경북·경남·제주·전남, 광주 일부 | ✅ |
| 서울형 (seoul, subMenu.do) | 서울 | ✅ (일부 학교는 회원 전용 게시판) |
| 메뉴코드형 (usm) | 울산·전북·충북 | ✅ |
| 광주 PHP (xboard) | 광주 일부 | ✅ |
| 광주 새 누리집(menuAccessCheck) | 광주 일부 | 가정통신문이 로그인 전용이면 읽지 않고 까닭 안내 |
| 사립·자체 홈페이지 | 곳곳 | 미지원 |

## 새 게시판 시스템 추가하기

1. `packages/scraper/src/platforms/<이름>.js` 를 만든다.
   내보낼 것: `id, label, matches(html), discover(html,url), listBoards(html,url), configFromUrl(url), fetchPosts(session,config), fetchDetail(session,config,post)`
2. `src/index.js` 의 `PLATFORMS` 에 넣는다.
3. 실제 화면을 `test/fixtures/` 에 저장하고 테스트를 쓴다.

## 인증서 메모

강원 학교 서버들은 중간 인증서(TuringSign RSA Secure CA 3)를 빠뜨리고 보낸다.
인증서 검사는 끄지 않고, 인증기관이 공개한 중간 인증서를 `packages/scraper/certs/` 에 두고 함께 신뢰한다.
세종 서버용 Sectigo DV R36(2036-03 만료)도 들어 있다. 다른 지역에서 같은 문제가 생기면 그 인증서를 여기에 추가한다(만료일 확인 필요: 현재 파일 2029-02-24).

## 명령

```powershell
npm install
npm test
npm run try -- seyeon.gwe.ms.kr
npm run try -- "http://dslove.cnees.kr/boardCnts/list.do?boardID=213406&m=0201&s=dslove"
```

운영자 웹 (환경변수가 없으면 개발용 모드: 로그인 없이 열리고 데이터는 `apps/web/.dev-data/` 에 저장)

```powershell
npm run dev -w @homenotice/web
```

학부모·학생 앱 (환경변수가 없으면 가짜 데이터로 동작)

```powershell
cd apps/mobile; npm install; npm run web
```
