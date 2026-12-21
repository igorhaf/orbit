import type {DropboxRequester,IntegrationConnectionStore,IntegrationReject} from '../ports/external-integration';
import {dropboxPath,dropboxText} from '../domain/external-integration-input';
import type {ExternalIntegrationAuthorization} from './external-integration-authorization';

type DropboxEntry = { ".tag": "file" | "folder"; id: string; name: string; path_display?: string; path_lower?: string; size?: number; server_modified?: string; client_modified?: string; rev?: string };

export class DropboxUseCases {
  constructor(private store:IntegrationConnectionStore,private client:DropboxRequester,private authorizeCard:(cardId:string,ownerId:string)=>Promise<unknown>,private authorization:ExternalIntegrationAuthorization,private reject:IntegrationReject){}
  configured(){return this.authorization.configured();}
  connections(ownerId:string){return this.authorization.connections(ownerId);}
  oauthUrl(ownerId:string){return this.authorization.start(ownerId);}
  oauthCallback(code:string,state:string){return this.authorization.complete(code,state);}
  private path(input:unknown,required=false){return dropboxPath(input,required,this.reject);}
  listFolder(ownerId: string, connectionId: string, folderPath = "") { return this.client.request<{ entries: DropboxEntry[]; cursor: string; has_more: boolean }>(ownerId, connectionId, "files/list_folder", { path: this.path(folderPath), recursive: false, include_deleted: false }); }
  search(ownerId: string, connectionId: string, query: string) { return this.client.request<{ matches: Array<{ metadata: { metadata: DropboxEntry } }>; has_more: boolean }>(ownerId, connectionId, "files/search_v2", { query: dropboxText(query,"Busca",256,this.reject), options: { file_status: "active", filename_only: false, max_results: 100 } }); }
  metadata(ownerId: string, connectionId: string, filePath: string) { return this.client.request<DropboxEntry>(ownerId, connectionId, "files/get_metadata", { path: this.path(filePath, true), include_deleted: false }); }
  async sharedLink(ownerId: string, connectionId: string, filePath: string) {
    const input = { path: this.path(filePath, true), direct_only: true }, existing = await this.client.request<{ links: Array<{ url: string }> }>(ownerId, connectionId, "sharing/list_shared_links", input);
    if (existing.links[0]?.url) return existing.links[0].url;
    return (await this.client.request<{ url: string }>(ownerId, connectionId, "sharing/create_shared_link_with_settings", { path: input.path })).url;
  }
  async link(ownerId: string, connectionId: string, cardId: string, filePath: string) {
    await this.authorizeCard(cardId,ownerId);
    const file = await this.metadata(ownerId, connectionId, filePath);
    if (file[".tag"] !== "file") this.reject("Selecione um arquivo Dropbox, não uma pasta.",400);
    const url = await this.sharedLink(ownerId, connectionId, file.path_lower || filePath);
    return this.store.linkCard('dropbox',ownerId,connectionId,cardId,{resourceType:'file',externalId:file.id,externalParentId:file.path_lower||null,url,etag:file.rev||null,metadata:{name:file.name,path:file.path_display||file.path_lower,size:file.size||0,modifiedAt:file.server_modified||null}});
  }
}
