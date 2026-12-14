# apps/mobile — 학부모·학생 앱 (Expo)

가입·로그인 없이 학교만 고르면, 그 학교 홈페이지에 새 가정통신문이 올라올 때 알림을 받는 앱.
학교마다 다른 처리는 전부 서버가 하고, 이 앱은 **목록·상세·알림·학교 선택**만 한다.

- Expo SDK 58 (`expo@58.1.1`), expo-router, TypeScript
- 지금은 **가짜 데이터**로 동작한다 (`src/data/mock.ts`). Supabase 가 생기면 바꿔 끼운다.

## 실행

이 폴더는 루트 npm workspaces 에 넣지 않은 **독립 프로젝트**다(React Native 의존성이 운영자 웹(Next.js)과 섞이지 않게).

```powershell
cd apps/mobile
npm install
npm run web          # 브라우저 미리보기 (http://localhost:8081)
npm start            # 휴대폰의 Expo Go 앱으로 QR 코드를 찍어 실행
```

확인용 명령:

```powershell
npm run typecheck    # 타입 검사
npm run lint         # 코드 규칙 검사
npm run export:web   # 웹용으로 묶어 보기 (dist/)
```

## 휴대폰용 앱 만들기 (EAS Build)

`.env.local` 은 GitHub·Expo 빌드 서버로 올라가지 않는다. 그래서 빌드에 쓸 값은 **Expo 빌드 서버의 환경변수**에 따로 넣어 두었다
(환경 preview·production). 값이 바뀌면 `eas env:create ... --force` 로 다시 넣고 다시 빌드한다.

| 이름 | 종류 | 내용 |
|---|---|---|
| EXPO_PUBLIC_API_URL | 공개 | 운영자 웹 주소(기기 등록) |
| EXPO_PUBLIC_PRIVACY_URL | 공개 | 개인정보 처리방침 주소 |
| EXPO_PUBLIC_SUPABASE_URL / _ANON_KEY | 공개 | 가정통신문 읽기 |
| GOOGLE_SERVICES_JSON | 비밀 파일 | 안드로이드 알림용 Firebase 설정(`app.config.js` 가 읽음) |

알림을 보내는 FCM V1 열쇠는 expo.dev → Credentials → Android → kr.homenotice.app 에 올려 두었다(코드에는 없음).

```powershell
npx eas-cli@28.2.0 build --platform android --profile preview
```
시험용 apk 가 만들어지면 빌드 페이지의 Install QR 로 휴대폰에 설치한다.

### 빠른 업데이트 (EAS Update)
화면·글·기능(자바스크립트)만 바꿨으면 다시 빌드하지 않고 1~2분 안에 설치된 앱으로 보낸다.

```powershell
npx eas-cli@28.2.0 update --channel preview --environment preview --message "바꾼 내용"
```
- 앱은 켤 때 새 버전을 받아 두고, **다음에 켤 때** 바뀐 화면이 나온다(껐다 켜기 두 번).
- 앱 이름·아이콘·새 부품(네이티브 라이브러리) 추가·Expo SDK 올리기처럼 뼈대가 바뀌면 다시 빌드해야 한다.
  `runtimeVersion` 이 fingerprint 방식이라, 뼈대가 바뀐 업데이트는 옛 앱에 잘못 들어가지 않는다.
- 채널: 시험용 앱(preview) ↔ `preview`, 스토어용(production) ↔ `production`.

## 화면

| 주소 | 화면 |
|---|---|
| `/onboarding` | 첫 실행: 학부모/학생 고르기 (건너뛰기 가능) |
| `/onboarding/schools` | 첫 실행: 학교 검색해서 여러 개 고르기 |
| `/onboarding/notify` | 첫 실행: 알림 허락 안내 ("알림 받기" / "나중에 하기") |
| `/` | 홈: 구독 학교들의 통신문 최신순, 학교별 보기, 새 글 표시, 당겨서 새로고침 |
| `/post/[id]` | 상세: 제목, 작성일, 첨부파일 열기, 홈페이지 원문 보기(앱 안 브라우저) |
| `/settings` | 설정: 구독 학교, 알림 켜기/끄기, 역할, 글자 크기, 화면 밝기, 개인정보 처리방침, 버전 |
| `/settings/schools` | 구독 학교 추가·빼기 |

첫 설정을 마쳤는지에 따라 `src/app/_layout.tsx` 의 `Stack.Protected` 가 첫 실행 화면과 홈 중 하나만 보여 준다.

## 폴더

```
src/
├─ app/          화면 (파일 하나 = 화면 하나)
├─ components/   화면에서 같이 쓰는 부품 (버튼, 꼬리표, 글 카드, 학교 고르기)
├─ data/         데이터 출처 — 화면은 여기의 인터페이스만 안다
│  ├─ types.ts        schools/posts 모양 (001_init.sql 과 같은 이름)
│  ├─ repository.ts   NoticeRepository 인터페이스
│  ├─ mock.ts         가짜 데이터 구현
│  └─ device-api.ts   기기 등록(푸시 토큰) — 서버 API 는 TODO
├─ lib/          날짜 표시, 푸시 권한·토큰, 설정값
├─ store/        기기 안에만 저장하는 설정 (AsyncStorage)
└─ theme/        색(밝은/어두운), 글자 크기, 간격
```

## 추가 기능

- 읽음/안 읽음 표시와 "모두 읽음으로 표시" (기기 안에만 저장)
- 설정: 글자 크기(보통/크게/아주 크게), 화면 밝기(자동/밝게/어둡게)
- 홈에서 통신문 제목 검색(띄어쓰기 무시)
- 첫 실행 3단계 알림 허락 안내 (설명한 뒤에만 휴대폰 알림 허용 창을 띄움)
- 마지막 목록 보관: 켜자마자 지난 목록, 인터넷이 끊기면 안내와 함께 지난 목록
- 첨부파일 종류(한글 문서/PDF 등)와 hwp 여는 방법 안내
- 상세의 "가족에게 보내기"(카카오톡·문자 공유)
- 한국어 단어 단위 줄바꿈(iOS·웹)

개발 중 인터넷 끊김 화면 보기: 웹 미리보기 브라우저 콘솔에서 `globalThis.__MOCK_OFFLINE__ = true` 후 새로고침 버튼.

## 기기에 저장하는 것 (개인정보 없음)

- 기기 안: 첫 설정 완료 여부, 고른 역할(선택), 구독 학교 id, 알림 켜짐 여부, 글자 크기·화면 밝기, 읽은 글 번호(최근 500개), 마지막 목록
- 서버로 보낼 것(아직 TODO): 푸시 토큰, 기기 종류(ios/android), 역할, 구독 학교 → `devices`, `subscriptions` 표

## 나중에 바꿀 곳

1. **Supabase 연결**: `src/data/supabase.ts` 를 만들어 `NoticeRepository` 를 구현하고 `src/data/index.ts` 에서 바꿔 끼운다.
   앱에는 anon key 만 넣는다(`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`).
2. **기기 등록 API**: `src/data/device-api.ts` 의 TODO — 운영자 웹(apps/web)에 `/api/devices` 가 생기면 연결.
3. **푸시 알림**: EAS 프로젝트 ID 가 있어야 토큰을 받는다(Expo 계정 필요). 서버는 알림 `data` 에 `{ postId }` 를 넣어 보내면 알림을 눌렀을 때 그 글이 열린다.
4. **개인정보 처리방침 주소**: `.env` 의 `EXPO_PUBLIC_PRIVACY_URL`.
5. **앱 이름·아이콘·패키지 이름**: `app.json` (`kr.homenotice.app` 은 임시 이름).
