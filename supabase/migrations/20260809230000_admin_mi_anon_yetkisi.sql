-- Revokes the anon privilege on admin_mi().

revoke execute on function public.admin_mi() from anon;

-- Future functions in the public schema are not granted to anon either.
alter default privileges in schema public revoke execute on functions from anon;
