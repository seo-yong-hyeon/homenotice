-- 003: 표 사용 권한
-- 001, 002 다음에 실행한다. 여러 번 실행해도 괜찮다.
--
-- 요즘 만든 Supabase 프로젝트는 SQL 로 만든 표를 자동으로 열어 주지 않는다(permission denied).
-- 그래서 누가 어떤 표를 쓸 수 있는지 직접 적는다.
--   서버(service_role) : 모든 표 읽기·쓰기 (운영자 웹·수집 서버. 키는 서버에만 있음)
--   앱(anon)          : schools, posts 읽기만. 그중에서도 001 의 보안 규칙(RLS) 때문에
--                       "운영 중인 학교"와 "그 학교의 숨기지 않은 글"만 보인다.
--   기기·구독·수집 기록은 앱에 권한을 주지 않는다(보안 규칙과 이중으로 막음).

grant usage on schema public to anon, authenticated, service_role;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

grant select on public.schools, public.posts to anon, authenticated;
