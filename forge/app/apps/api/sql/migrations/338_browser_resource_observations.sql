-- Optional, bounded aggregates for a dedicated Chromium operation. Legacy rows stay null.
ALTER TABLE integration_transport_observations
  ADD COLUMN IF NOT EXISTS browser_requests_started bigint,
  ADD COLUMN IF NOT EXISTS browser_requests_finished bigint,
  ADD COLUMN IF NOT EXISTS browser_requests_failed bigint,
  ADD COLUMN IF NOT EXISTS browser_requests_sized bigint,
  ADD COLUMN IF NOT EXISTS browser_request_body_bytes bigint,
  ADD COLUMN IF NOT EXISTS browser_response_body_bytes bigint,
  ADD COLUMN IF NOT EXISTS browser_cpu_samples bigint,
  ADD COLUMN IF NOT EXISTS browser_observed_cpu_micros bigint,
  ADD COLUMN IF NOT EXISTS browser_rss_samples bigint,
  ADD COLUMN IF NOT EXISTS browser_sampled_peak_rss_kib bigint;
ALTER TABLE integration_transport_observations
  DROP CONSTRAINT IF EXISTS integration_browser_resources_check,
  ADD CONSTRAINT integration_browser_resources_check CHECK (
    num_nonnulls(browser_requests_started,browser_requests_finished,browser_requests_failed,browser_requests_sized,
      browser_request_body_bytes,browser_response_body_bytes,browser_cpu_samples,browser_observed_cpu_micros,
      browser_rss_samples,browser_sampled_peak_rss_kib)=0
    OR (component='olx_browser' AND method='BROWSER'
      AND browser_requests_started IS NOT NULL AND browser_requests_finished IS NOT NULL
      AND browser_requests_failed IS NOT NULL AND browser_requests_sized IS NOT NULL
      AND browser_cpu_samples IS NOT NULL AND browser_rss_samples IS NOT NULL
      AND browser_requests_started BETWEEN 0 AND 999999999999
      AND browser_requests_finished BETWEEN 0 AND browser_requests_started
      AND browser_requests_failed BETWEEN 0 AND browser_requests_started-browser_requests_finished
      AND browser_requests_sized BETWEEN 0 AND browser_requests_finished
      AND browser_cpu_samples BETWEEN 0 AND 999999999999
      AND browser_rss_samples BETWEEN 0 AND browser_cpu_samples
      AND ((browser_requests_sized=0 AND browser_request_body_bytes IS NULL AND browser_response_body_bytes IS NULL)
        OR (browser_requests_sized>0 AND browser_request_body_bytes IS NOT NULL AND browser_response_body_bytes IS NOT NULL
          AND browser_request_body_bytes BETWEEN 0 AND 999999999999 AND browser_response_body_bytes BETWEEN 0 AND 999999999999))
      AND ((browser_cpu_samples=0 AND browser_observed_cpu_micros IS NULL)
        OR (browser_cpu_samples>0 AND browser_observed_cpu_micros IS NOT NULL AND browser_observed_cpu_micros BETWEEN 0 AND 999999999999))
      AND ((browser_rss_samples=0 AND browser_sampled_peak_rss_kib IS NULL)
        OR (browser_rss_samples>0 AND browser_sampled_peak_rss_kib IS NOT NULL AND browser_sampled_peak_rss_kib BETWEEN 0 AND 999999999999)))
  );
COMMENT ON COLUMN integration_transport_observations.browser_observed_cpu_micros IS
  'Lower bound on cumulative CPU of Chromium processes observed by CDP; brief processes may be missed.';
COMMENT ON COLUMN integration_transport_observations.browser_sampled_peak_rss_kib IS
  'Peak observed sum of process RSS from complete local samples; includes shared pages and is not a true high-water mark.';
