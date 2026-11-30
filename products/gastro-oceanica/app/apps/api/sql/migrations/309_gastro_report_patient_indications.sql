CREATE INDEX gastro_clinic_patient_registration_report
  ON extension_records (workspace_id, created_at DESC, id)
  WHERE plugin_id='gastro-clinic' AND kind='patient';

CREATE INDEX gastro_clinic_active_coverage_patient_report
  ON extension_records (workspace_id, (payload->>'patient_id'), updated_at DESC, id)
  WHERE plugin_id='gastro-clinic' AND kind='patient_coverage' AND state='active';
