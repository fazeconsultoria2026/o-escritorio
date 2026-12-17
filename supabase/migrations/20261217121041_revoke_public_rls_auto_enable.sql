-- Remove API execution rights from an unused SECURITY DEFINER event function.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
