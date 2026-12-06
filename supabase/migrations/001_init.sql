-- homenotice 데이터베이스 1차 설계
-- comedu 와 분리된 새 Supabase 프로젝트에서 실행한다.
--
-- 누가 무엇을 하나
--   운영자(서버, service role)  : 학교·게시판 등록, 글 수집, 알림 발송 → RLS 무시
--   앱(로그인 없음, anon key)     : 운영 중인 학교 목록과 그 학교 글만 읽기
--   기기 등록/구독 변경          : 앱이 직접 쓰지 않고 서버 API 를 거친다(알림 토큰 보호)

create extension if not exists pgcrypto;

-- 학교 ------------------------------------------------------------
create table public.schools (
  id           uuid primary key default gen_random_uuid(),
  neis_office  text,                        -- NEIS 시도교육청 코드 (예: K10)
  neis_code    text unique,                 -- NEIS 학교 코드 (예: 7852025)
  name         text not null,               -- 세연중학교
  region       text,                        -- 강원특별자치도
  level        text,                        -- 초등학교/중학교/고등학교
  homepage     text not null,               -- https://seyeon.gwe.ms.kr
  status       text not null default 'draft'
               check (status in ('draft', 'active', 'paused')),  -- active 일 때만 앱에 보임
  created_at   timestamptz not null default now()
);

-- 게시판 (학교마다 보통 1개, 필요하면 여러 개) ---------------------------
create table public.boards (
  id               uuid primary key default gen_random_uuid(),
  school_id        uuid not null references public.schools(id) on delete cascade,
  platform         text not null,           -- 읽기 모듈 이름 (nuri, ...)
  label            text not null default '가정통신문',
  config           jsonb not null,          -- 모듈별 설정. nuri: {host, boardId, menuId, sysId, rss?}
  exclude_keywords text[] not null default '{}',  -- 제목에 들어 있으면 알림 안 보냄 (목록에는 보임)
  interval_minutes int  not null default 10 check (interval_minutes >= 5),
  enabled          boolean not null default true,
  baseline_done    boolean not null default false, -- 첫 수집은 기존 글 저장만 하고 알림은 안 보냄
  last_checked_at  timestamptz,
  last_success_at  timestamptz,
  last_method      text,                    -- rss / list
  last_error       text,
  fail_count       int not null default 0,  -- 연속 실패 횟수 (일정 이상이면 운영자에게 알림)
  created_at       timestamptz not null default now()
);
create index boards_due_idx on public.boards (enabled, last_checked_at);

-- 가정통신문 글 ---------------------------------------------------------
create table public.posts (
  id            bigint generated always as identity primary key,
  board_id      uuid not null references public.boards(id) on delete cascade,
  school_id     uuid not null references public.schools(id) on delete cascade,
  external_id   text not null,              -- 홈페이지의 글 고유번호 (누리집 boardSeq)
  title         text not null,
  category      text,                       -- 말머리 ([가정통신문] → 가정통신문)
  url           text not null,              -- 홈페이지 원문 주소
  posted_at     date,                       -- 홈페이지 작성일
  attachments   jsonb not null default '[]',-- [{name, url}] 파일은 복사하지 않고 링크만
  first_seen_at timestamptz not null default now(),
  notify        boolean not null default true,  -- 제외 단어에 걸리면 false
  notified_at   timestamptz,                -- 알림을 보낸 시각 (null 이면 아직/안 보냄)
  hidden        boolean not null default false, -- 홈페이지에서 지워진 글 등
  unique (board_id, external_id)
);
create index posts_school_recent_idx on public.posts (school_id, first_seen_at desc);

-- 앱 설치 기기 (개인정보 없음: 알림 토큰과 선택한 역할만) ---------------------
create table public.devices (
  id           uuid primary key default gen_random_uuid(),
  push_token   text not null unique,        -- Expo 푸시 토큰
  platform     text check (platform in ('ios', 'android')),
  role         text check (role in ('parent', 'student')),
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

-- 기기별 구독 학교 (형제가 다른 학교에 다니면 여러 개) ------------------------
create table public.subscriptions (
  device_id  uuid not null references public.devices(id) on delete cascade,
  school_id  uuid not null references public.schools(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (device_id, school_id)
);
create index subscriptions_school_idx on public.subscriptions (school_id);

-- 수집 기록 (고장 추적용, 오래된 것은 주기적으로 지움) -------------------------
create table public.crawl_logs (
  id         bigint generated always as identity primary key,
  board_id   uuid not null references public.boards(id) on delete cascade,
  started_at timestamptz not null default now(),
  ok         boolean not null,
  method     text,
  found      int,
  new_posts  int,
  error      text
);
create index crawl_logs_board_idx on public.crawl_logs (board_id, started_at desc);

-- 보안 규칙(RLS) -------------------------------------------------------
alter table public.schools       enable row level security;
alter table public.boards        enable row level security;
alter table public.posts         enable row level security;
alter table public.devices       enable row level security;
alter table public.subscriptions enable row level security;
alter table public.crawl_logs    enable row level security;

-- 앱(anon)은 운영 중인 학교와 그 학교의 보이는 글만 읽을 수 있다.
create policy "앱: 운영 중인 학교 읽기" on public.schools
  for select to anon, authenticated using (status = 'active');

create policy "앱: 운영 중인 학교의 글 읽기" on public.posts
  for select to anon, authenticated
  using (not hidden and exists (select 1 from public.schools s where s.id = school_id and s.status = 'active'));

-- boards, devices, subscriptions, crawl_logs 는 정책이 없으므로 앱에서 접근 불가 (서버만 사용).
