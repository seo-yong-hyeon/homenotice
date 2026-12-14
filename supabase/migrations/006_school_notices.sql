-- 006: 운영자가 직접 쓰는 학교 공지
-- 001~005 다음에 실행한다. 여러 번 실행해도 괜찮다.
--
-- 홈페이지에서 모은 글과 같은 posts 표에 저장한다. 그래서 앱 목록·알림·못 보낸 알림 다시 보내기를 그대로 쓴다.
--   source   : 'crawl' (홈페이지에서 모은 글, 지금까지의 모든 글) / 'manual' (운영자 화면에서 직접 쓴 공지)
--   body     : 직접 쓴 공지의 내용 (최대 2000자). 모은 글은 비워 둔다(내용은 학교 홈페이지 원문에 있음)
--   board_id : 직접 쓴 공지는 게시판이 없으므로 비어 있다
--   external_id 는 'manual:무작위값' 으로 저장한다(수집 서버가 이 앞말로 공지를 알아본다)
--   url      : 공지 내용을 보여 주는 웹 페이지 (운영자 웹의 /n/글번호)
-- 개인정보를 받지 않는다: 공지 제목·내용만 저장하고, 누가 읽었는지는 기록하지 않는다.
-- 공지는 앱과 웹에서 누구나 볼 수 있다(운영 중인 학교의 숨기지 않은 글이므로 001 의 보안 규칙 그대로).

alter table public.posts alter column board_id drop not null;

alter table public.posts add column if not exists source text not null default 'crawl';
alter table public.posts add column if not exists body text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'posts_source_check') then
    alter table public.posts add constraint posts_source_check check (source in ('crawl', 'manual'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'posts_body_length') then
    alter table public.posts add constraint posts_body_length check (body is null or char_length(body) <= 2000);
  end if;
  -- 모은 글은 반드시 게시판이 있어야 한다
  if not exists (select 1 from pg_constraint where conname = 'posts_board_required') then
    alter table public.posts add constraint posts_board_required check (source = 'manual' or board_id is not null);
  end if;
end $$;
