import type { GitStore } from '../ports/git-store';
export async function readGitProjectConfig(
  store: Pick<GitStore, 'defaultRepository' | 'repositories' | 'targets' | 'columns' | 'mappings'>,
  projectId: string,
  userId: string,
) {
  const project = await store.defaultRepository(projectId, userId);
  const repositories = await store.repositories(projectId, userId);
  const targets = await store.targets(projectId, userId);
  const columns = await store.columns(projectId, userId);
  const mappings = await store.mappings(projectId, userId);
  return {
    default_repository_id: project?.default_git_repository_id || null,
    repositories,
    targets,
    columns,
    mappings,
  };
}
