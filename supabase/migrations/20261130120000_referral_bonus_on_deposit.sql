-- Referral bonus is now paid on the deposit itself: the referrer receives
-- `app_settings.referral_percent` percent of every approved deposit made by a
-- user they invited.
--
-- It is credited by a trigger on public.deposits, so every approval path pays it
-- exactly once: admin review (review_deposit), SMS auto-approval
-- (auto_approve_deposit), Korapay (settle_gateway_deposit) and NOWPayments
-- (settle_nowpayments_deposit).

CREATE OR REPLACE FUNCTION public.credit_referral_on_deposit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  ref_user uuid;
  ref_pct numeric;
  ref_amount numeric;
  prev_bypass text;
BEGIN
  -- Only on the transition into 'approved', never twice for the same deposit.
  IF NEW.status <> 'approved' OR OLD.status = 'approved' THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(referral_percent, 0) INTO ref_pct
  FROM public.app_settings WHERE id = 1;
  ref_pct := COALESCE(ref_pct, 0);

  IF ref_pct <= 0 OR COALESCE(NEW.amount, 0) <= 0 THEN
    RETURN NEW;
  END IF;

  SELECT referred_by INTO ref_user FROM public.profiles WHERE id = NEW.user_id;
  IF ref_user IS NULL OR ref_user = NEW.user_id THEN
    RETURN NEW;
  END IF;

  ref_amount := round(NEW.amount * ref_pct / 100, 2);
  IF ref_amount <= 0 THEN
    RETURN NEW;
  END IF;

  prev_bypass := current_setting('app.bypass_profile_guard', true);
  PERFORM set_config('app.bypass_profile_guard', 'on', true);
  UPDATE public.profiles
     SET balance = balance + ref_amount,
         referral_earnings = COALESCE(referral_earnings, 0) + ref_amount
   WHERE id = ref_user;
  PERFORM set_config('app.bypass_profile_guard', COALESCE(prev_bypass, 'off'), true);

  INSERT INTO public.transactions(user_id, type, amount, description, ref_id)
  VALUES (
    ref_user,
    'referral',
    ref_amount,
    'Referral commission (' || ref_pct || '% of deposit)',
    NEW.id
  );

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.credit_referral_on_deposit() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_credit_referral_on_deposit ON public.deposits;
CREATE TRIGGER trg_credit_referral_on_deposit
AFTER UPDATE OF status ON public.deposits
FOR EACH ROW
WHEN (NEW.status = 'approved' AND OLD.status IS DISTINCT FROM 'approved')
EXECUTE FUNCTION public.credit_referral_on_deposit();

-- Profit payouts no longer carry a referral commission (it is paid on deposits now).
CREATE OR REPLACE FUNCTION public.distribute_profits()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  inv RECORD;
  cycle_days int;
  cycles_due int;
  daily_profit numeric;
  cycle_profit numeric;
  total_profit numeric;
  next_payout timestamptz;
  cap_ts timestamptz;
BEGIN
  FOR inv IN
    SELECT i.id, i.user_id, i.amount, i.daily_roi_percent, i.duration_days,
           i.start_date, i.end_date, i.last_payout_at, i.total_earned,
           p.profit_type, p.fixed_daily_profit, p.payout_frequency
    FROM public.investments i
    JOIN public.plans p ON p.id = i.plan_id
    WHERE i.status = 'active' AND COALESCE(i.is_paused, false) = false
  LOOP
    cycle_days := CASE inv.payout_frequency
      WHEN 'daily' THEN 1
      WHEN 'weekly' THEN 7
      WHEN 'monthly' THEN 30
      ELSE inv.duration_days
    END;

    daily_profit := CASE WHEN inv.profit_type = 'fixed'
                         THEN COALESCE(inv.fixed_daily_profit, 0)
                         ELSE inv.amount * COALESCE(inv.daily_roi_percent, 0) / 100 END;
    cycle_profit := daily_profit * cycle_days;

    cap_ts := LEAST(now(), inv.end_date);
    next_payout := COALESCE(inv.last_payout_at, inv.start_date) + (cycle_days || ' days')::interval;
    cycles_due := 0;
    WHILE next_payout <= cap_ts LOOP
      cycles_due := cycles_due + 1;
      next_payout := next_payout + (cycle_days || ' days')::interval;
    END LOOP;

    IF cycles_due > 0 AND cycle_profit > 0 THEN
      total_profit := cycle_profit * cycles_due;
      UPDATE public.profiles
        SET balance = balance + total_profit,
            total_earned = total_earned + total_profit
        WHERE id = inv.user_id;
      INSERT INTO public.transactions(user_id, type, amount, description, ref_id)
        VALUES (inv.user_id, 'profit', total_profit, 'Auto profit payout', inv.id);
      UPDATE public.investments
        SET total_earned = total_earned + total_profit,
            last_payout_at = COALESCE(last_payout_at, start_date) + (cycles_due * cycle_days || ' days')::interval
        WHERE id = inv.id;
    END IF;

    IF now() >= inv.end_date THEN
      UPDATE public.profiles SET balance = balance + inv.amount WHERE id = inv.user_id;
      INSERT INTO public.transactions(user_id, type, amount, description, ref_id)
        VALUES (inv.user_id, 'investment_return', inv.amount, 'Capital returned at end of term', inv.id);
      UPDATE public.investments SET status = 'completed' WHERE id = inv.id;
    END IF;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.distribute_profits() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.distribute_profits() TO service_role;
