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

## 아침에 합치기 (사용자와 함께)
- [ ] 각 브랜치 검토 후 `main` 에 병합, `npm install` 로 package-lock 정리
- [ ] 트랙 B 의 수집 로직을 트랙 D 웹에 `/api/cron/crawl` 로 연결
- [ ] 트랙 C 앱의 가짜 데이터를 Supabase 로 교체

## 사용자 확인 필요
- 새 Supabase 프로젝트 만들기 (지역: Northeast Asia - Seoul) → `001_init.sql` 실행
- NEIS API 키를 `apps/web/.env.local` 에 넣기
- Expo 계정, 앱 이름·아이콘, 구글/애플 개발자 등록
  - (트랙 C) 앱 이름은 임시로 "가정통신문 알림", 패키지 이름은 임시로 `kr.homenotice.app` (`apps/mobile/app.json`). 정해지면 바꾸기
  - (트랙 C) Expo 계정에서 프로젝트를 만들면 생기는 EAS 프로젝트 ID 를 `app.json` 의 `extra.eas.projectId` 에 넣어야 푸시 토큰을 받을 수 있음
  - (트랙 C) 앱 아이콘·시작 화면 그림은 Expo 기본 그림 그대로임
- 버셀 프로젝트 연결과 배포
