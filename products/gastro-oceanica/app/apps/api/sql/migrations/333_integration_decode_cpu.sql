-- CPU in the synchronous JSON decoding/parsing section, not network or provider CPU.
ALTER TABLE integration_transport_observations
  ADD COLUMN IF NOT EXISTS decode_cpu_micros bigint;
ALTER TABLE integration_transport_observations
  ADD CONSTRAINT integration_transport_decode_cpu_check CHECK (
    decode_cpu_micros IS NULL OR (method <> 'BROWSER' AND response_bytes IS NOT NULL
      AND decode_cpu_micros BETWEEN 0 AND 1000000000)
  );
COMMENT ON COLUMN integration_transport_observations.decode_cpu_micros IS
  'Measured CPU microseconds of the executing thread during synchronous JSON decoding and parsing. NULL when unavailable or withheld.';
