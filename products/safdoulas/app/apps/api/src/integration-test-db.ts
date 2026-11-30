/** Resolve the privileged connection used only to create/drop disposable schemas. */
export function integrationAdminUrl(target: URL): URL {
  const configured = process.env.ORBIT_TEST_DB_ADMIN_URL;
  if (!configured) {
    throw new Error("Configure ORBIT_TEST_DB_ADMIN_URL para os testes de integração do PostgreSQL nativo.");
  }
  const admin = new URL(configured);
  if (admin.hostname !== target.hostname || admin.port !== target.port) {
    throw new Error("A conexão administrativa precisa usar o mesmo host e porta do banco de testes.");
  }
  admin.pathname = target.pathname;
  admin.search = target.search;
  return admin;
}
