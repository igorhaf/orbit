export type Connection = {
  id: string;
  owner_id: string;
  plugin_id?: string;
  display_name: string;
  credentials_encrypted: string;
  metadata: Record<string, unknown>;
};
export type Source = {
  id: string;
  owner_id: string;
  connection_id: string;
  external_id: string;
  name: string;
  time_zone: string | null;
  color: string | null;
  selected: boolean;
  metadata: Record<string, unknown>;
};
