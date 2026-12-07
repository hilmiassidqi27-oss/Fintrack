alter default privileges in schema public
  revoke all on tables from anon, authenticated, public;
alter default privileges in schema public
  revoke all on sequences from anon, authenticated, public;
alter default privileges in schema public
  revoke execute on functions from anon, authenticated, public;
