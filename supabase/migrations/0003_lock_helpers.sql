-- Only signed-in users need the admin helper functions (used inside RLS policies).
revoke execute on function public.expo_is_admin() from public, anon;
revoke execute on function public.expo_is_owner() from public, anon;
grant execute on function public.expo_is_admin() to authenticated;
grant execute on function public.expo_is_owner() to authenticated;
