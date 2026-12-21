import type {GitHubDeliveryStore,IntegrationConnectionStore,IntegrationRequester,IntegrationReject} from '../ports/external-integration';
import {githubNumber,githubRepository,githubText} from '../domain/external-integration-input';
import {normalizeGitHubResource,type Issue,type PullRequest,type Repository} from '../domain/github-resource';
import type {ExternalIntegrationAuthorization} from './external-integration-authorization';

export class GitHubUseCases {
  constructor(private store:IntegrationConnectionStore&GitHubDeliveryStore,private client:IntegrationRequester,private authorizeCard:(cardId:string,ownerId:string)=>Promise<unknown>,private authorization:ExternalIntegrationAuthorization,private reject:IntegrationReject,private verifyWebhook:(raw:Uint8Array,signature?:string,delivery?:string,event?:string)=>{delivery:string;event:string}){}
  configured(){return this.authorization.configured();}
  connections(ownerId:string){return this.authorization.connections(ownerId);}
  oauthUrl(ownerId:string){return this.authorization.start(ownerId);}
  oauthCallback(code:string,state:string){return this.authorization.complete(code,state);}
  private value(input:unknown,label:string,max=500){return githubText(input,label,max,this.reject);}
  private repo(input:unknown){return githubRepository(input,this.reject);}
  private number(input:unknown,label:string){return githubNumber(input,label,this.reject);}
  repositories(ownerId: string, connectionId: string) { return this.client.request<Repository[]>(ownerId, connectionId, "/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator,organization_member"); }
  getIssue(ownerId: string, connectionId: string, repository: string, issue: number) { return this.client.request<Issue>(ownerId, connectionId, `/repos/${this.repo(repository)}/issues/${issue}`); }
  createIssue(ownerId: string, connectionId: string, input: Record<string, unknown>) { return this.client.request<Issue>(ownerId, connectionId, `/repos/${this.repo(input.repository)}/issues`, { method: "POST", body: JSON.stringify({ title: this.value(input.title, "Título", 256), body: typeof input.body === "string" ? input.body.slice(0, 100_000) : undefined, labels: Array.isArray(input.labels) ? input.labels.slice(0, 50) : undefined, assignees: Array.isArray(input.assignees) ? input.assignees.slice(0, 50) : undefined }) }); }
  updateIssue(ownerId: string, connectionId: string, input: Record<string, unknown>) { return this.client.request<Issue>(ownerId, connectionId, `/repos/${this.repo(input.repository)}/issues/${this.number(input.number, "Issue")}`, { method: "PATCH", body: JSON.stringify({ title: typeof input.title === "string" ? input.title.slice(0, 256) : undefined, body: typeof input.body === "string" ? input.body.slice(0, 100_000) : undefined, state: input.state === "closed" ? "closed" : input.state === "open" ? "open" : undefined }) }); }
  async createBranch(ownerId: string, connectionId: string, input: Record<string, unknown>) { const repository = this.repo(input.repository), source = this.value(input.source || "main", "Branch base", 255), name = this.value(input.name, "Branch", 255); const ref = await this.client.request<{ object: { sha: string } }>(ownerId, connectionId, `/repos/${repository}/git/ref/heads/${encodeURIComponent(source)}`); return this.client.request(ownerId, connectionId, `/repos/${repository}/git/refs`, { method: "POST", body: JSON.stringify({ ref: `refs/heads/${name}`, sha: ref.object.sha }) }); }
  getPullRequest(ownerId: string, connectionId: string, repository: string, pull: number) { return this.client.request<PullRequest>(ownerId, connectionId, `/repos/${this.repo(repository)}/pulls/${pull}`); }
  createPullRequest(ownerId: string, connectionId: string, input: Record<string, unknown>) { return this.client.request<PullRequest>(ownerId, connectionId, `/repos/${this.repo(input.repository)}/pulls`, { method: "POST", body: JSON.stringify({ title: this.value(input.title, "Título", 256), head: this.value(input.head, "Branch", 255), base: this.value(input.base, "Branch base", 255), body: typeof input.body === "string" ? input.body.slice(0, 100_000) : undefined, draft: input.draft === true }) }); }
  commentPullRequest(ownerId: string, connectionId: string, input: Record<string, unknown>) { return this.client.request(ownerId, connectionId, `/repos/${this.repo(input.repository)}/issues/${this.number(input.number, "Pull request")}/comments`, { method: "POST", body: JSON.stringify({ body: this.value(input.body, "Comentário", 65_000) }) }); }
  pullFiles(ownerId: string, connectionId: string, repository: string, pull: number) { return this.client.request(ownerId, connectionId, `/repos/${this.repo(repository)}/pulls/${pull}/files?per_page=100`); }
  pullDiff(ownerId: string, connectionId: string, repository: string, pull: number) { return this.client.request<string>(ownerId, connectionId, `/repos/${this.repo(repository)}/pulls/${pull}`, { headers: { Accept: "application/vnd.github.diff" } }); }

  async link(ownerId: string, connectionId: string, cardId: string, resourceType: "issue" | "pull_request", repository: string, itemNumber: number) { await this.authorizeCard(cardId,ownerId); const item = resourceType === "issue" ? await this.getIssue(ownerId, connectionId, repository, itemNumber) : await this.getPullRequest(ownerId, connectionId, repository, itemNumber), resource = normalizeGitHubResource(resourceType, repository, item); return this.store.linkCard('github',ownerId,connectionId,cardId,resource); }
  async cardToIssue(ownerId: string, connectionId: string, cardId: string, repository: string) { await this.authorizeCard(cardId,ownerId); const card = await this.store.cardContent(cardId); const issue = await this.createIssue(ownerId, connectionId, { repository, title: card!.title, body: card!.description }); return this.link(ownerId, connectionId, cardId, "issue", repository, issue.number); }
  async cardToPullRequest(ownerId: string, connectionId: string, cardId: string, input: Record<string, unknown>) { await this.authorizeCard(cardId,ownerId); const card = await this.store.cardContent(cardId); const pull = await this.createPullRequest(ownerId, connectionId, { ...input, title: input.title || card!.title, body: input.body || card!.description }); return this.link(ownerId, connectionId, cardId, "pull_request", this.repo(input.repository), pull.number); }

  async webhook(raw:Uint8Array,signature:string|undefined,deliveryId:string|undefined,eventName:string|undefined,payload:Record<string,unknown>){
    const {delivery,event}=this.verifyWebhook(raw,signature,deliveryId,eventName);
    if(!await this.store.claimDelivery(delivery,event,typeof payload.action==='string'?payload.action:null))return {ok:true,duplicate:true};
    try {
      const repository = (payload.repository as { full_name?: string } | undefined)?.full_name;
      const rawResource = event === "pull_request" ? payload.pull_request : event === "issues" ? payload.issue : undefined;
      if (repository && rawResource && typeof rawResource === "object") {
        const item = rawResource as Issue | PullRequest, type = event === "pull_request" ? "pull_request" : "issue", externalId = `${repository}#${item.number}`;
        const links=await this.store.linkedResources(type,externalId);
        for(const link of links)await this.store.refreshResource(link.owner_id,normalizeGitHubResource(type,repository,item));
      }
      await this.store.completeDelivery(delivery); return { ok: true };
    } catch (error) { await this.store.failDelivery(delivery,(error as Error).message.slice(0,1000)); throw error; }
  }
}
