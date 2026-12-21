export type SavedBoardFilter={id:string;name:string;query:string;listId:string;assignee:string;labelId:string;due:string};
type Reject=(message:string,status?:number)=>never;
type ViewState={views:{id:string}[];preferredViewId:string|null;savedFilters:SavedBoardFilter[]};

export function boardViewPreference(state:ViewState,body:Record<string,unknown>,reject:Reject){
    if(!Object.keys(body).length||Object.keys(body).some(key=>!['viewId','savedFilters'].includes(key)))reject('Preferência de visualização inválida.');
    const viewId=body.viewId??state.preferredViewId;
    if(typeof viewId!=='string'||!state.views.some(view=>view.id===viewId))reject('Você não tem acesso a esta visualização.',403);
    let filters=state.savedFilters;
    if(body.savedFilters!==undefined){
      if(!Array.isArray(body.savedFilters)||body.savedFilters.length>20)reject('Salve no máximo 20 filtros.');
      const values=body.savedFilters as unknown[];
      const keys=['id','name','query','listId','assignee','labelId','due'];
      filters=values.map(value=>{
        if(!value||typeof value!=='object'||Array.isArray(value))reject('Filtro inválido.');
        const filter=value as Record<string,unknown>;
        if(Object.keys(filter).some(key=>!keys.includes(key))||keys.some(key=>typeof filter[key]!=='string'||String(filter[key]).length>(key==='query'?200:80)))reject('Filtro inválido.');
        if(!String(filter.id).trim()||!String(filter.name).trim()||!['','overdue','upcoming','none'].includes(String(filter.due)))reject('Filtro inválido.');
        return filter as SavedBoardFilter;
      });
      if(new Set(filters.map(filter=>filter.id)).size!==filters.length)reject('Filtros duplicados.');
    }
    return {viewId:viewId as string,filters};
}
export function boardViewParent(card:string,body:Record<string,unknown>,reject:Reject){
    const validId=(value:unknown)=>typeof value==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
    if(Object.keys(body).length!==1||!Object.hasOwn(body,'parentId')||!validId(card)||(body.parentId!==null&&!validId(body.parentId)))reject('Pai principal inválido.');
    const parent=body.parentId as string|null;if(parent===card)reject('Um cartão não pode ser seu próprio pai.');
    return parent;
}
