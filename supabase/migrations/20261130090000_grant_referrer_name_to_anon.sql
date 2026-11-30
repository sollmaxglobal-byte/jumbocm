-- The sign-up screen shows "Invited by <name>" while the visitor is still anonymous,
-- so the lookup has to be executable without a session. The re-baseline migration
-- 20260829025457 revoked anon and granted only authenticated, which left the chip
-- (and the RPC call behind it) failing with "permission denied for function".
-- The function only returns a display name for an exact referral code the visitor
-- already holds, so anon execute is safe.
GRANT EXECUTE ON FUNCTION public.referrer_name(text) TO anon;
