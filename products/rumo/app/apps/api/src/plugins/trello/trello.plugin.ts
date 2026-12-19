import {defineCapability,defineCardAction,defineConnectionProvider,defineContribution,definePlugin} from '../sdk';

export const trelloRoute=(path:string)=>/^\/(?:boards|lists)\/[^/]+\/trello(?:\/|$)/.test(path)?'trello':undefined;

export const trelloPluginDefinition=definePlugin({
  id:'trello',name:'Trello',version:'1.1.0',scope:'board',dependencies:['cards'],
  handlesRoute:path=>Boolean(trelloRoute(path)),
  routePermission:(_path,method)=>['GET','HEAD','OPTIONS'].includes(method)?'boards.read':'boards.write',
  configuration:[
    {key:'TRELLO_KEY',label:'Trello API Key',secret:true},
    {key:'TRELLO_TOKEN',label:'Trello Token',secret:true},
    {key:'TRELLO_CONFIG_PATH',label:'Arquivo externo de configuração',secret:false},
    {key:'TRELLO_DEFAULT_BOARD_ID',label:'ID do quadro de origem',secret:false},
    {key:'TRELLO_DEFAULT_ORBIT_BOARD_ID',label:'ID do quadro Orbita',secret:false},
    {key:'TRELLO_SYNC_INTERVAL_MS',label:'Intervalo de sincronização (ms)',secret:false},
  ],
  capabilities:[
    defineCapability({id:'cards.external.read',name:'Ler Cards externos'}),
    defineCapability({id:'cards.external.write',name:'Gravar Cards externos'}),
  ],
  connectionProvider:defineConnectionProvider({id:'trello',name:'Trello',supportsMultiple:true,capabilities:['cards.external.read','cards.external.write']}),
  contributions:{settings:[defineContribution({id:'trello-board-settings',surface:'board'})],cardActions:[defineCardAction({id:'open-trello-card'})]},
});
