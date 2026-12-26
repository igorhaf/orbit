// Executar via tsx na pasta app de cada runtime. Sem inicializar o main, banco ou DNS.
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { resolve } = require('node:path');
const test = require('node:test');
const load = createRequire(resolve('apps/api/src/main.ts'));
const { RequestMethod } = load('@nestjs/common');
const { SELF_DECLARED_DEPS_METADATA, METHOD_METADATA, PATH_METADATA } = load('@nestjs/common/constants');
const {
  PublicWorkspaceBrandingController: Public, WorkspaceBrandingController: Admin,
  WorkspaceBrandingService: Service, workspaceBrandingPlugin: plugin,
} = load('./workspaces/workspace-branding');
const { WorkspaceBrandingUseCases } = load('./application/workspace-branding');
const actor = '11111111-1111-4111-8111-111111111111';
const group = '22222222-2222-4222-8222-222222222222';

test('a fachada reexporta o serviço, os receptores e a definição registrados', () => {
  assert.equal(Service, load('./adapters/workspace-branding').WorkspaceBrandingService);
  assert.equal(Object.getPrototypeOf(Service.prototype), WorkspaceBrandingUseCases.prototype);
  assert.equal(plugin, load('./workspaces/workspace-branding.definition').workspaceBrandingPlugin);
  assert.equal(plugin.handlesRoute('/public/workspace-branding/host'), true);
  assert.equal(plugin.routePermission('/public/workspace-branding/host', 'GET'), null);
  assert.equal(plugin.routePermission('/public/workspace-branding/host', 'PUT'), 'root.only');
  for (const [controller, path] of [[Public, 'public/workspace-branding'], [Admin, 'workspaces/:workspace/branding']]) {
    assert.equal(controller, load('./workspaces/workspace-branding.controller')[controller.name]);
    assert.equal(Reflect.getMetadata(PATH_METADATA, controller), path);
    assert.deepEqual(Reflect.getMetadata(SELF_DECLARED_DEPS_METADATA, controller), [{index: 0, param: Service}]);
  }
});

test('current só encaminha o hostname seguro ao método público', async () => {
  assert.equal(Reflect.getMetadata(METHOD_METADATA, Public.prototype.current), RequestMethod.GET);
  assert.equal(Reflect.getMetadata(PATH_METADATA, Public.prototype.current), 'host');
  const sent = [];
  const controller = new Public({publicForHost: host => sent.push(host)});
  const hostname = 'branding.example.org';
  assert.equal(await controller.current({secure: false, hostname}), null);
  assert.equal(await controller.current({secure: true, hostname}), 1);
  assert.deepEqual(sent, [hostname]);
});

for (const [method, verb, route] of [['read','GET','/'], ['update','PUT','/'], ['verify','POST','domain/verify']]) {
  test(method + ' exige gestão do Grupo antes de qualquer operação', async () => {
    assert.equal(Reflect.getMetadata(METHOD_METADATA, Admin.prototype[method]), RequestMethod[verb]);
    assert.equal(Reflect.getMetadata(PATH_METADATA, Admin.prototype[method]), route);
    const args = method === 'update' ? [{public_name:'Escola'}] : [];
    const req = {orbitActor: actor};
    const receiver = new Admin({[method]: (...values) => values});
    assert.deepEqual(await receiver[method](req,group,...args), [actor,group,...args]);
    const denied = new Error('acesso negado');
    const calls = [];
    const service = new Service({}, {shared: async (...values) => { calls.push(values); throw denied; }});
    await assert.rejects(new Admin(service)[method](req,group,...args), error => error === denied);
    assert.deepEqual(calls, [[actor,group,true]]);
  });
}
