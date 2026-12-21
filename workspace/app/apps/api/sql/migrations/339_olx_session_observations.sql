-- Separate session capture and validity checks from publication outcomes. No credential sizes.
ALTER TABLE integration_transport_observations
  DROP CONSTRAINT IF EXISTS integration_transport_observations_component_check,
  ADD CONSTRAINT integration_transport_observations_component_check CHECK (component IN (
    'trello','olx_official','rumo_finance','google_calendar','google_authorization','microsoft_graph','spider','olx_https','olx_browser','olx_session','olx_session_check')),
  DROP CONSTRAINT IF EXISTS integration_transport_browser_result_check,
  ADD CONSTRAINT integration_transport_browser_result_check CHECK (
    (component='olx_browser' AND method='BROWSER' AND operation_result IS NOT NULL AND
      operation_result IN ('published','intervention','failed','inconclusive') AND
      status_code IS NULL AND request_bytes IS NULL AND response_bytes IS NULL AND failed=(operation_result<>'published'))
    OR (component='olx_session' AND method='BROWSER' AND operation_result IS NOT NULL AND
      operation_result IN ('captured','closed','failed') AND status_code IS NULL AND request_bytes IS NULL AND response_bytes IS NULL AND failed=(operation_result='failed'))
    OR (component='olx_session_check' AND method='GET' AND operation_result IS NOT NULL AND
      operation_result IN ('valid','expired','unknown') AND request_bytes IS NULL AND response_bytes IS NULL AND decode_cpu_micros IS NULL
      AND failed=(status_code IS NULL OR status_code NOT BETWEEN 200 AND 299)
      AND (operation_result<>'valid' OR status_code IS NOT DISTINCT FROM 200)
      AND (operation_result<>'expired' OR (status_code IS NOT NULL AND (status_code=401 OR status_code BETWEEN 300 AND 399))))
    OR (component NOT IN ('olx_browser','olx_session','olx_session_check') AND method<>'BROWSER' AND operation_result IS NULL)
  );

ALTER TABLE integration_transport_observations
  DROP CONSTRAINT IF EXISTS integration_browser_resources_check,
  ADD CONSTRAINT integration_browser_resources_check CHECK (
    num_nonnulls(browser_requests_started,browser_requests_finished,browser_requests_failed,browser_requests_sized,
      browser_request_body_bytes,browser_response_body_bytes,browser_cpu_samples,browser_observed_cpu_micros,
      browser_rss_samples,browser_sampled_peak_rss_kib)=0
    OR (component IN ('olx_browser','olx_session') AND method='BROWSER'
      AND browser_requests_started IS NOT NULL AND browser_requests_finished IS NOT NULL
      AND browser_requests_failed IS NOT NULL AND browser_requests_sized IS NOT NULL
      AND browser_cpu_samples IS NOT NULL AND browser_rss_samples IS NOT NULL
      AND browser_requests_started BETWEEN 0 AND 999999999999
      AND browser_requests_finished BETWEEN 0 AND browser_requests_started
      AND browser_requests_failed BETWEEN 0 AND browser_requests_started-browser_requests_finished
      AND browser_requests_sized BETWEEN 0 AND browser_requests_finished
      AND (component<>'olx_session' OR browser_requests_sized=0)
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
