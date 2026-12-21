-- Approving a deposit failed with
--   invalid input value for enum deposit_status: ""
--
-- The error came from the apply_upgrade_after_deposit() trigger, which compared
--   IF NEW.status = 'approved' AND COALESCE(OLD.status, '') <> 'approved' THEN
-- COALESCE resolves to the enum type public.deposit_status, so the '' literal is
-- cast to the enum and raises 22P02 (invalid input value for enum ...: "") as
-- soon as the expression runs. Every approval aborted inside the trigger while
-- rejections happened to work, because AND short-circuited before the cast.
--
-- OLD.status is never null inside an UPDATE trigger, so IS DISTINCT FROM says
-- the same thing without the cast.
CREATE OR REPLACE FUNCTION public.apply_upgrade_after_deposit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  u RECORD;
BEGIN
  IF NEW.status = 'approved' AND OLD.status IS DISTINCT FROM 'approved' THEN
    FOR u IN
      SELECT id FROM public.investment_upgrades
       WHERE deposit_id = NEW.id AND status = 'awaiting_deposit'
    LOOP
      PERFORM public.apply_investment_upgrade(u.id);
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;
