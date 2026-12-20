import type {JsonSchema,PluginDefinition} from '../plugins/contract';

function isSafeInternalNavigationHref(href: string): boolean {
  if (!href.startsWith('/') || href.startsWith('//') || href.includes('\\')) return false;
  try {
    const url = new URL(href, 'https://orbit.invalid');
    return url.origin === 'https://orbit.invalid' && !url.hash && `${url.pathname}${url.search}` === href;
  } catch {
    return false;
  }
}

function validateId(value:string,label:string){if(!/^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/.test(value))throw new Error(`${label} inválido: ${value}`)}
function validateUnique<T extends {id:string}>(items:T[],label:string){const ids=new Set<string>();for(const item of items){validateId(item.id,label);if(ids.has(item.id))throw new Error(`${label} duplicado: ${item.id}`);ids.add(item.id)}}

/** Manifest invariants are independent of the registry host and schema engine. */
export function validatePluginManifest(plugin:PluginDefinition,registered:ReadonlyMap<string,PluginDefinition>,compileSchema:(schema:JsonSchema)=>void):PluginDefinition{
    validateId(plugin.id,'Plugin');if(registered.has(plugin.id))throw new Error('Plugin duplicado.');
    if(!plugin.version||!/^\d+\.\d+\.\d+(?:[-+][\w.-]+)?$/.test(plugin.version))throw new Error(`Versão inválida para ${plugin.id}.`);
    const capabilities=plugin.capabilities||[],actions=plugin.actions||[],notifications=plugin.contributions?.notifications||[];
    validateUnique(capabilities,'Capability');validateUnique(actions,'Action');
    validateUnique(notifications,'Plugin notification');
    validateUnique(plugin.contributions?.processBoards||[],'Process board');
    const configuration=plugin.configuration||[];
    if(new Set(configuration.map(field=>field.key)).size!==configuration.length||configuration.some(field=>{
      const type=field.type||'text';
      return !/^[A-Z][A-Z0-9_]*$/.test(field.key)||!field.label||!['text','textarea','number','boolean','url','select'].includes(type)||
        (field.min!==undefined&&!Number.isFinite(field.min))||(field.max!==undefined&&!Number.isFinite(field.max))||
        (field.min!==undefined&&field.max!==undefined&&field.min>field.max)||
        (field.maxLength!==undefined&&(!Number.isInteger(field.maxLength)||field.maxLength<1||field.maxLength>20000))||
        (type==='select'&&(!field.options?.length||new Set(field.options.map(option=>option.value)).size!==field.options.length||field.options.some(option=>!option.value||!option.label)))||
        (type!=='select'&&field.options!==undefined);
    }))throw new Error(`Configuração inválida para ${plugin.id}.`);
    const owned=new Set([...registered.values()].flatMap(item=>(item.configuration||[]).map(field=>field.key)));
    if(configuration.some(field=>owned.has(field.key)))throw new Error(`Variável de plugin já registrada: ${plugin.id}.`);
    const known=new Set(capabilities.map(item=>item.id));
    for(const action of actions){for(const capability of action.requiredCapabilities||[])if(!known.has(capability))throw new Error(`Capability não registrada: ${capability}`);compileSchema(action.inputSchema);if(action.outputSchema)compileSchema(action.outputSchema)}
    if(plugin.connectionProvider){validateId(plugin.connectionProvider.id,'Connection provider');for(const capability of plugin.connectionProvider.capabilities)if(!known.has(capability))throw new Error(`Capability não registrada: ${capability}`)}
    validateUnique(plugin.contributions?.cardLayouts||[],'Card layout');
    validateUnique(plugin.contributions?.cardTypes||[],'Card type');
    validateUnique(plugin.contributions?.boardViews||[],'Board view');
    if(plugin.recordEvents){
      const events=plugin.recordEvents.events;
      if(!/^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/.test(plugin.recordEvents.sourcePluginId)||!plugin.dependencies?.includes(plugin.recordEvents.sourcePluginId)||typeof plugin.recordEvents.onSnapshot!=='function'||!Array.isArray(events)||!events.length||new Set(events.map(event=>event.type)).size!==events.length||events.some(event=>!(/^[a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)+$/.test(event.type))||event.type.startsWith('record.')||!event.type.startsWith(`${plugin.recordEvents!.sourcePluginId}.`)||!event.label?.trim()||!Number.isInteger(event.version)||event.version<1))throw new Error(`Eventos de registro inválidos para ${plugin.id}.`);
    }
    const recordKinds=plugin.contributions?.recordKinds||{};
    for(const [kind,definition] of Object.entries(recordKinds)){
      validateId(kind,'Record kind');
      if(!definition||typeof definition.label!=='string'||!definition.label.trim()||typeof definition.initial!=='string'||!definition.initial.trim()||!definition.transitions||typeof definition.transitions!=='object'||Array.isArray(definition.transitions)||!definition.example||typeof definition.example!=='object'||Array.isArray(definition.example))throw new Error(`Tipo de registro inválido para ${plugin.id}.${kind}.`);
      for(const [state,next] of Object.entries(definition.transitions))if(!state.trim()||!Array.isArray(next)||next.some(value=>typeof value!=='string'||!value.trim()))throw new Error(`Transições inválidas para ${plugin.id}.${kind}.`);
      if(definition.stateLabels!==undefined&&(!definition.stateLabels||typeof definition.stateLabels!=='object'||Array.isArray(definition.stateLabels)||Object.entries(definition.stateLabels).some(([state,label])=>!Object.hasOwn(definition.transitions,state)||typeof label!=='string'||!label.trim())))throw new Error(`Rótulos de estado inválidos para ${plugin.id}.${kind}.`);
      if(definition.hiddenTransitions!==undefined&&(!Array.isArray(definition.hiddenTransitions)||new Set(definition.hiddenTransitions).size!==definition.hiddenTransitions.length||definition.hiddenTransitions.some(state=>typeof state!=='string'||!Object.hasOwn(definition.transitions,state))))throw new Error(`Transições ocultas inválidas para ${plugin.id}.${kind}.`);
      for(const action of definition.detailActions||[]){
        const transition=action.transition;
        const transitionValid=transition===undefined||Boolean(transition&&Object.hasOwn(definition.transitions,transition.state)
          &&action.states.every(from=>definition.transitions[from]?.includes(transition.state))
          &&(transition.reason===undefined||typeof transition.reason==='string'&&transition.reason.trim().length>0&&transition.reason.length<=500)
          &&(transition.confirmation===undefined||typeof transition.confirmation==='string'&&transition.confirmation.trim().length>0&&transition.confirmation.length<=1000)
          &&(transition.noOpLabel===undefined||typeof transition.noOpLabel==='string'&&transition.noOpLabel.trim().length>0&&transition.noOpLabel.length<=100)
          &&(transition.reasonChoices===undefined||Array.isArray(transition.reasonChoices)&&transition.reasonChoices.length>0&&transition.reasonChoices.length<=20
            &&new Set(transition.reasonChoices.map(option=>option.value)).size===transition.reasonChoices.length
            &&transition.reasonChoices.every(option=>typeof option.value==='string'&&option.value.trim().length>0&&option.value.length<=200&&typeof option.label==='string'&&option.label.trim().length>0&&option.label.length<=200))
          &&(transition.noOpValue===undefined||transition.reasonChoices?.some(option=>option.value===transition.noOpValue))
          &&(transition.reason!==undefined||transition.reasonChoices!==undefined));
        const pathValid=action.path===undefined?transition!==undefined:action.path.startsWith('/')&&!action.path.startsWith('//')&&!/[\r\n]/.test(action.path);
        if(!/^[a-z][a-z0-9_-]{1,60}$/.test(action.id)||!action.label?.trim()||(action.retryLabel!==undefined&&(typeof action.retryLabel!=='string'||!action.retryLabel.trim()))||!Array.isArray(action.states)||!action.states.length||action.states.some(state=>typeof state!=='string'||!Object.hasOwn(definition.transitions,state))||!['write','publish'].includes(action.permission)||!pathValid||(action.path!==undefined&&transition!==undefined)||!transitionValid||(action.ownsTransitions!==undefined&&typeof action.ownsTransitions!=='boolean')||(transition!==undefined&&action.download!==undefined))throw new Error(`Ação de registro inválida para ${plugin.id}.${kind}.`);
        if(action.download&&(!/^[a-z][a-zA-Z0-9_]*$/.test(action.download.recordIdField)||!/^[a-z][a-zA-Z0-9_]*$/.test(action.download.revisionField)||!/^[a-z][a-zA-Z0-9_]*$/.test(action.download.fileNameField)||!action.download.path.startsWith('/')||action.download.path.startsWith('//')||/[\r\n]/.test(action.download.path)))throw new Error(`Download inválido para ${plugin.id}.${kind}.${action.id}.`);
      }
      if(definition.immutable!==undefined&&(!Array.isArray(definition.immutable)||definition.immutable.some(state=>typeof state!=='string'||!state.trim())))throw new Error(`Estados imutáveis inválidos para ${plugin.id}.${kind}.`);
      if(definition.uniqueFields!==undefined&&(!Array.isArray(definition.uniqueFields)||new Set(definition.uniqueFields).size!==definition.uniqueFields.length||definition.uniqueFields.some(field=>typeof field!=='string'||!(/^[a-z][a-z0-9_]*$/.test(field))||!Object.hasOwn(definition.schema.properties||{},field))))throw new Error(`Campos únicos inválidos para ${plugin.id}.${kind}.`);
      const declaredPermissions=new Set((plugin.capabilities||[]).flatMap(capability=>capability.permissions));
      if(definition.fieldAccess!==undefined){
        const rules=definition.fieldAccess;
        if(!rules||typeof rules!=='object'||Array.isArray(rules)||Object.keys(rules).length>100)throw new Error(`Acesso por campo inválido para ${plugin.id}.${kind}.`);
        const properties=definition.schema.properties||{};
        const sensitive=new Set(definition.sensitiveFields||[]);
        const searchable=new Set(definition.searchableFields||[]);
        const unique=new Set(definition.uniqueFields||[]);
        const publicFields=new Set(definition.publicRead?.fields||[]);
        for(const [field,rule] of Object.entries(rules)){
          if(!/^[a-z][a-z0-9_]*$/.test(field)||!Object.hasOwn(properties,field)||!sensitive.has(field)
            ||searchable.has(field)||unique.has(field)||publicFields.has(field)||definition.titlePolicy?.displayField===field
            ||!rule||typeof rule!=='object'||Array.isArray(rule)||Object.keys(rule).length!==2
            ||typeof rule.read!=='string'||typeof rule.write!=='string'||rule.read===rule.write
            ||!declaredPermissions.has(rule.read)||!declaredPermissions.has(rule.write))throw new Error(`Regra de acesso por campo inválida para ${plugin.id}.${kind}.${field}.`);
          validateId(rule.read,'Field read permission');validateId(rule.write,'Field write permission');
        }
      }
      if(definition.relatedRecordKinds!==undefined&&(!Array.isArray(definition.relatedRecordKinds)||definition.relatedRecordKinds.length>20||definition.relatedRecordKinds.some(target=>!target||typeof target.pluginId!=='string'||!/^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/.test(target.pluginId)||typeof target.kind!=='string'||!/^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/.test(target.kind)||typeof target.label!=='string'||!target.label.trim()||target.label.length>100)||new Set(definition.relatedRecordKinds.map(target=>`${target.pluginId}:${target.kind}`)).size!==definition.relatedRecordKinds.length))throw new Error(`Referências de documentos inválidas para ${plugin.id}.${kind}.`);
      if(definition.selfServiceCreate!==undefined&&(typeof definition.selfServiceCreate!=='boolean'||definition.selfServiceCreate&&(!definition.resourceScoped||!definition.personalOwnerField||!Object.hasOwn(definition.schema.properties||{},definition.personalOwnerField))))throw new Error(`Criação individual inválida para ${plugin.id}.${kind}.`);
      if(definition.publicRead!==undefined&&(!Array.isArray(definition.publicRead.states)||!definition.publicRead.states.length||definition.publicRead.states.some(state=>typeof state!=='string'||!Object.hasOwn(definition.transitions,state))||!Array.isArray(definition.publicRead.fields)||!definition.publicRead.fields.length||new Set(definition.publicRead.fields).size!==definition.publicRead.fields.length||definition.publicRead.fields.some(field=>typeof field!=='string'||!Object.hasOwn(definition.schema.properties||{},field))))throw new Error(`Projeção pública inválida para ${plugin.id}.${kind}.`);
      if(definition.validate!==undefined&&typeof definition.validate!=='function')throw new Error(`Validador semântico inválido para ${plugin.id}.${kind}.`);
      if(definition.resourceScoped!==undefined&&typeof definition.resourceScoped!=='boolean')throw new Error(`Escopo de registro inválido para ${plugin.id}.${kind}.`);
      if(definition.serverCreated!==undefined&&typeof definition.serverCreated!=='boolean')throw new Error(`Origem de criação inválida para ${plugin.id}.${kind}.`);
      if(definition.managePermission!==undefined&&(!definition.resourceScoped||!/^[-a-z0-9_.]+$/.test(definition.managePermission)))throw new Error(`Permissão administrativa inválida para ${plugin.id}.${kind}.`);
      if(definition.managePermissions!==undefined&&(!definition.resourceScoped||!Array.isArray(definition.managePermissions)||definition.managePermissions.length<1||definition.managePermissions.length>32||new Set(definition.managePermissions).size!==definition.managePermissions.length||definition.managePermissions.some(permission=>typeof permission!=='string'||!/^[-a-z0-9_.]+$/.test(permission)||!declaredPermissions.has(permission)||permission===definition.managePermission)))throw new Error(`Permissões administrativas inválidas para ${plugin.id}.${kind}.`);
      if(definition.availableTransitions!==undefined&&typeof definition.availableTransitions!=='function')throw new Error(`Resolvedor de transições inválido para ${plugin.id}.${kind}.`);
      if(definition.authorizeTransition!==undefined&&typeof definition.authorizeTransition!=='function')throw new Error(`Autorizador de transições inválido para ${plugin.id}.${kind}.`);
      if(definition.prepareTransition!==undefined&&typeof definition.prepareTransition!=='function')throw new Error(`Preparador de transição inválido para ${plugin.id}.${kind}.`);
      if(!Object.hasOwn(definition.transitions,definition.initial))throw new Error(`Estado inicial não declarado para ${plugin.id}.${kind}.`);
      compileSchema(definition.schema);
    }
    for(const projection of plugin.contributions?.recordCards||[]){
      validateId(projection.kind,'Record card kind');if(!plugin.contributions?.recordKinds?.[projection.kind]||!projection.label?.trim())throw new Error('Cartão de registro inválido.');
      if(projection.href&&!/^\/[a-z0-9/-]+$/.test(projection.href))throw new Error('Destino de cartão de registro inválido.');
      if(projection.recordParam&&!/^[a-z][a-z0-9_]*$/.test(projection.recordParam))throw new Error('Parâmetro de cartão de registro inválido.');
      if(projection.board){const board=projection.board;if(board.fixedScope!==true||typeof board.visible!=='boolean'||!board.phases.length)throw new Error('Escopo fixo de quadro inválido.');
       validateUnique(board.phases,'Board phase');validateUnique(board.templates,'Board template');
       for(const phase of board.phases){validateId(phase.id,'Board phase');if(!phase.label?.trim())throw new Error('Fase de quadro inválida.');}
       for(const template of board.templates){validateId(template.id,'Board template');if(!template.name?.trim()||!template.description?.trim()||!board.phases.some(phase=>phase.id===template.phase)||!Array.isArray(template.checklist)||template.checklist.some(item=>typeof item!=='string'||!item.trim()))throw new Error('Modelo de cartão inválido.');}
      }
      if(projection.titleReference){const reference=projection.titleReference;validateId(reference.plugin,'Title reference plugin');for(const field of [reference.idField,reference.revisionField,reference.titleField])if(!/^[a-z][a-z0-9_]*$/.test(field))throw new Error('Referência de título inválida.');}
    }
    validateUnique(plugin.contributions?.boardCreators||[],'Board creator');
    for(const creator of plugin.contributions?.boardCreators||[]){validateId(creator.id,'Board creator');validateId(creator.permission,'Board creator permission');if(!creator.name?.trim()||!/^\/[a-z0-9/-]+$/.test(creator.href))throw new Error('Criação de quadro inválida.');}
    for(const item of plugin.contributions?.navigation||[]){
      validateId(item.id,'Navigation');if(!item.label?.trim()||!isSafeInternalNavigationHref(item.href))throw new Error('Link de navegação inválido.');
      for(const group of [item.group,item.section])if(group){validateId(group.id,'Navigation group');if(!group.label?.trim()||(group.order!==undefined&&!Number.isFinite(group.order)))throw new Error('Grupo de navegação inválido.');}
      if(item.section&&!item.group)throw new Error('Seção de navegação exige um grupo.');
      if(item.order!==undefined&&!Number.isFinite(item.order))throw new Error('Ordem de navegação inválida.');
    }
    for(const board of plugin.contributions?.processBoards||[]){validateId(board.id,'Process board');validateId(board.permission,'Process board permission');if(!board.name?.trim()||!/^\/[a-z0-9/-]+$/.test(board.href))throw new Error('Quadro de processos inválido.');}
    for(const view of plugin.contributions?.boardViews||[]){validateId(view.renderer,'Board renderer');validateId(view.permission,'Board permission');if(!view.name.trim())throw new Error('Nome da visualização obrigatório.');if([...registered.values()].some(item=>item.contributions?.boardViews?.some(registered=>registered.id===view.id)))throw new Error('Visualização já registrada por outro plugin.');}
    for(const layout of plugin.contributions?.cardLayouts||[]){
      if(!layout.name||!Array.isArray(layout.slots)||layout.slots.some(slot=>typeof slot!=='string'||!slot))throw new Error('Layout de cartão inválido.');
      if(new Set((layout.fields||[]).map(field=>field.key)).size!==(layout.fields||[]).length)throw new Error('Campo de layout duplicado.');
      for(const field of layout.fields||[])if(!/^[a-z][a-z0-9_]*$/.test(field.key)||!field.label||!['text','textarea','select'].includes(field.type)||(field.maxLength!==undefined&&(!Number.isInteger(field.maxLength)||field.maxLength<1||field.maxLength>20000)))throw new Error('Campo de layout inválido.');
    }
    for(const layout of plugin.contributions?.cardLayouts||[])for(const field of layout.fields||[])if(field.type==='select'&&(!field.options?.length||new Set(field.options.map(option=>option.value)).size!==field.options.length||field.options.some(option=>!option.value||!option.label)))throw new Error('Opções de layout inválidas.');
    for(const layout of plugin.contributions?.cardLayouts||[])for(const field of layout.fields||[])if(field.childDefault&&field.type==='select'&&!field.options?.some(option=>option.value===field.childDefault))throw new Error('Valor de filho fora das opções do layout.');
    for(const type of plugin.contributions?.cardTypes||[])if(!type.name||!Array.isArray(type.slots||[])||(type.slots||[]).some(slot=>typeof slot!=='string'||!slot))throw new Error('Tipo de cartão inválido.');

    for(const dependency of plugin.dependencies||[]){validateId(dependency,'Dependency');if(dependency===plugin.id)throw new Error('Plugin não pode depender de si mesmo.');}
    if(plugin.parentPlugin){validateId(plugin.parentPlugin,'Parent plugin');if(plugin.parentPlugin===plugin.id)throw new Error('Plugin não pode estender a si mesmo.');if(!plugin.dependencies?.includes(plugin.parentPlugin))throw new Error(`Plugin filho ${plugin.id} precisa declarar dependência do pai ${plugin.parentPlugin}.`);}
    return {...plugin,capabilities,actions};
}

/** Resolve in dependency-first order, visiting shared dependencies only once. */
export function resolvePluginDependencies(plugins:Pick<ReadonlyMap<string,PluginDefinition>,'get'>,id:string,requireRegistered=true,trail:string[]=[]):string[]{
  const resolved:string[]=[];
  const visited=new Set<string>(),active=new Set(trail),path=[...trail];
  function visit(key:string){
    if(active.has(key))throw new Error(`Dependência circular: ${[...path,key].join(' → ')}`);
    if(visited.has(key))return;
    const plugin=plugins.get(key);
    if(!plugin){if(requireRegistered)throw new Error(`Dependência não instalada: ${key}`);visited.add(key);return;}
    active.add(key);path.push(key);
    for(const dependency of plugin.dependencies||[])visit(dependency);
    path.pop();active.delete(key);visited.add(key);resolved.push(key);
  }
  visit(id);return resolved;
}
