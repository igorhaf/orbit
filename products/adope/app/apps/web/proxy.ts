import {NextResponse, type NextRequest} from 'next/server';

const unsupportedRoots = new Set([
  'board', 'boards', 'calendar', 'collections', 'notebook', 'notebooks', 'vault',
  'create', 'inbox', 'tools', 'trash', 'search', 'monitoring', 'workspace',
  'workspaces', 'groups', 'group', 'plugins', 'extensions', 'queue', 'queues', 'projects', 'cards',
  'planner', 'card-types', 'labels', 'integrations', 'profile',
]);

export function proxy(request: NextRequest) {
  const firstSegment = request.nextUrl.pathname.split('/').filter(Boolean)[0]?.toLocaleLowerCase('pt-BR');
  if (!firstSegment || !unsupportedRoots.has(firstSegment)) return NextResponse.next();
  return NextResponse.redirect(new URL('/', request.url));
}
