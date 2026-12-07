-- Manual deposit approval from the admin console.
--
-- Admin → Deposits calls review_deposit(_deposit_id, _approve). The function was
-- introduced by 20261104010000_investment_plan_upgrades.sql, but that migration
-- was never applied to the database, so every approval and rejection failed with
-- PGRST202 ("Could not find the function public.review_deposit(_approve,
-- _deposit_id) in the schema cache").
--
-- This creates it on its own, without the investment_upgrades table that the
-- older migration also defines (that table does not exist yet, and the approval
-- must not depend on it).
CREATE OR REPLACE FUNCTION public.review_deposit(_deposit_id uuid, _approve boolean)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  d public.deposits%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  SELECT * INTO d FROM public.deposits WHERE id = _deposit_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Deposit not found'; END IF;
  IF d.status <> 'pending' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'Deposit already reviewed');
  END IF;

  IF _approve THEN
    UPDATE public.deposits SET status = 'approved', reviewed_at = now() WHERE id = d.id;

    PERFORM set_config('app.bypass_profile_guard', 'on', true);
    UPDATE public.profiles SET balance = balance + d.amount WHERE id = d.user_id;
    PERFORM set_config('app.bypass_profile_guard', 'off', true);

    INSERT INTO public.transactions(user_id, type, amount, description, ref_id)
    VALUES (d.user_id, 'deposit', d.amount, 'Deposit approved', d.id);

    RETURN jsonb_build_object('ok', true, 'status', 'approved', 'amount', d.amount, 'user_id', d.user_id);
  END IF;

  UPDATE public.deposits SET status = 'rejected', reviewed_at = now() WHERE id = d.id;

  -- Only present once the plan-upgrade migration has been applied.
  IF to_regclass('public.investment_upgrades') IS NOT NULL THEN
    EXECUTE $sql$
      UPDATE public.investment_upgrades
         SET status = 'cancelled'
       WHERE deposit_id = $1 AND status = 'awaiting_deposit'
    $sql$ USING d.id;
  END IF;

  RETURN jsonb_build_object('ok', true, 'status', 'rejected', 'amount', d.amount, 'user_id', d.user_id);
END;
$$;

REVOKE ALL ON FUNCTION public.review_deposit(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_deposit(uuid, boolean) TO authenticated;

NOTIFY pgrst, 'reload schema';
