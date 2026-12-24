-- Ring every registered device when a scheduled group meeting starts.
--
-- The app already posts a "meeting scheduled" announcement when an admin plans
-- a meeting; this job is what turns the meeting itself into a call at its
-- start time. It calls /api/public/group-meeting-ring once a minute, which
-- sends a call-style push (Join / Not now) to everyone with notifications on.
--
-- The endpoint picks up meetings whose start time falls in the last minute, so
-- each meeting is rung exactly once. It authenticates with the private
-- cron_secret already stored in app_settings (the same one the receipt-email
-- job uses), and the site URL comes from the admin settings.

SELECT cron.unschedule('ring-group-meetings')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'ring-group-meetings');

SELECT cron.schedule(
  'ring-group-meetings',
  '* * * * *',
  $job$
  SELECT net.http_post(
    url := COALESCE(
      NULLIF((SELECT site_url FROM public.app_settings WHERE id = 1), ''),
      'https://jumbocm.vercel.app'
    ) || '/api/public/group-meeting-ring',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (SELECT cron_secret FROM public.app_settings WHERE id = 1)
    ),
    body := '{}'::jsonb
  );
  $job$
);
