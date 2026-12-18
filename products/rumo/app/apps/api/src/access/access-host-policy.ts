import {defaultAccessHostPolicy,type AccessHostPolicy} from './access-policy';
export const accessHostPolicy:AccessHostPolicy={
  ...defaultAccessHostPolicy,
  pluginPrefixes:{'/trello':'trello'},
  additionalPublicRoute:(path,method)=>Boolean(defaultAccessHostPolicy.additionalPublicRoute?.(path,method))
    ||(path==='/olx/oauth/callback'&&method==='GET')||(/^\/olx\/inbound\/[A-Za-z0-9_-]{40,60}$/.test(path)&&method==='POST'),
};
