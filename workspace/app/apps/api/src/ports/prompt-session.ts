import type { SavedComment } from '../domain/prompt-session';
export interface PromptSessionReader {
  comment(id: string): Promise<SavedComment | null>;
  project(
    id: string,
    user: string,
  ): Promise<{ id: string; name: string; local_path: string; is_internal_orbit: boolean } | null>;
}
