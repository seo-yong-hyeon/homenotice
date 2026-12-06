# ROADMAP

체크박스는 작업한 세션이 갱신한다. 각 트랙은 서로 다른 폴더에서 작업해서 동시에 진행해도 겹치지 않게 나눴다.

## 완료
- [x] 학교통합누리집 읽기 모듈 (`packages/scraper`, 강원 RSS · 대전/충남 목록)
- [x] 데이터베이스 1차 설계 (`supabase/migrations/001_init.sql`)

## 트랙 A — 게시판 읽기 모듈 늘리기 (`packages/scraper` 만) · 브랜치 `feat/scraper-egov`
- [ ] 전자정부형 게시판 모듈 `platforms/egov.js`
  - 주소 모양: `/{사이트}/na/ntt/selectNttList.do?mi=..&bbsId=..`, 상세 `selectNttInfo.do?nttSn=..&mi=..`
  - 확인된 학교: 부산 남산중(`school.busanedu.net/p-namsan-m`), 경기 천현초(`chunhyun-e.goepj.kr`), 경북 청도중(`school.gyo6.net/cheongdoms`), 대구 구지중(`guji.dge.ms.kr` → `/gujim/main.do`), 제주(`school.jje.go.kr/...`)
  - 서울은 메뉴가 `/{번호}/subMenu.do` 로 한 번 감싸져 있음 → 실제 게시판 주소를 따라가는 처리 필요
  - 시도마다 최소 1곳씩 화면을 fixtures 로 저장하고 테스트
- [ ] 여유가 있으면: 울산(`school.use.go.kr/{학교}/M01`), 전북(`school.jbedu.kr/{학교}`), 인천(`*.icees.kr` 등) 구조 조사 후 모듈 추가
- [ ] README 의 지원 현황 표 갱신

## 트랙 B — 수집·알림 핵심 로직 (`packages/core` 새로 만들기) · 브랜치 `feat/core-crawler`
- [ ] 게시판 하나 수집: `fetchBoard` → 처음 보는 글 찾기 → 상세 읽기 → 저장할 글 목록
  - baseline(처음 등록 시 알림 없음), 최근 3일 규칙, 제외 단어, 연속 실패 횟수, 홈페이지에서 사라진 글 처리
- [ ] 저장소 인터페이스 (Supabase 구현 + 테스트용 메모리 구현). DB 는 `001_init.sql` 구조를 따름
- [ ] 수집 대상 고르기: 마지막 확인 후 `interval_minutes` 가 지난 게시판만, 한 번에 N개
- [ ] Expo 푸시 발송: 학교 구독 기기 조회 → 100개씩 묶어 발송 → 무효 토큰 정리 (fetch 는 테스트에서 가짜로)
- [ ] 위 전부 테스트 (실제 DB·실제 푸시 없이)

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

## 아침에 합치기 (사용자와 함께)
- [ ] 각 브랜치 검토 후 `main` 에 병합, `npm install` 로 package-lock 정리
- [ ] 트랙 B 의 수집 로직을 트랙 D 웹에 `/api/cron/crawl` 로 연결
- [ ] 트랙 C 앱의 가짜 데이터를 Supabase 로 교체

## 사용자 확인 필요
- 새 Supabase 프로젝트 만들기 (지역: Northeast Asia - Seoul) → `001_init.sql` 실행
- NEIS API 키를 `apps/web/.env.local` 에 넣기
- Expo 계정, 앱 이름·아이콘, 구글/애플 개발자 등록
- 버셀 프로젝트 연결과 배포
