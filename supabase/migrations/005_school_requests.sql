-- 005: 학교 추가 신청
-- 001~004 다음에 실행한다. 여러 번 실행해도 괜찮다.
--
-- 소개 페이지의 "우리 학교 추가 신청" 양식이 여기에 저장된다.
-- 개인정보를 받지 않는다: 학교 이름·지역·(선택) 한마디만. 이름·전화번호·이메일 칸은 없다.
-- 앱/브라우저(anon)는 이 표에 접근할 수 없고, 서버(service role)만 쓰고 읽는다.

create table if not exists public.school_requests (
  id          bigint generated always as identity primary key,
  school_name text not null check (char_length(school_name) between 2 and 60),
  region      text check (char_length(region) <= 30),
  note        text check (char_length(note) <= 300),
  status      text not null default 'new' check (status in ('new', 'done', 'rejected')),
  created_at  timestamptz not null default now()
);
create index if not exists school_requests_recent_idx on public.school_requests (created_at desc);

alter table public.school_requests enable row level security;
-- 정책이 없으므로 anon/authenticated 는 접근 불가. 서버만 사용.
grant all on public.school_requests to service_role;
grant usage, select on all sequences in schema public to service_role;
