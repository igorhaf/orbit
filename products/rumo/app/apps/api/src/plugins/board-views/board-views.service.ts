import {Inject,Injectable,HttpException} from '@nestjs/common';
import {AccessService} from '../../access/access';
import {Db} from '../../db';
import {FeaturesService} from '../../features';
import {PluginRegistry} from '../../execution/registries';
import {BoardViewsUseCases} from '../../application/board-views';
import {PostgresBoardViewStore} from '../../infrastructure/board-view-store';

@Injectable()
export class BoardViewsService extends BoardViewsUseCases {
  constructor(@Inject(Db) db:Db,@Inject(FeaturesService) features:FeaturesService,@Inject(PluginRegistry) registry:PluginRegistry,@Inject(AccessService) access:AccessService){
    super(new PostgresBoardViewStore(db),{
      authorize:async (board,user)=>{await access.require(user,'boards.read');await features.member(board,user)},
      declarations:()=>registry.activePlugins().flatMap(plugin=>(plugin.contributions?.boardViews||[]).map(view=>({...view,pluginId:plugin.id}))),
      has:(user,permission)=>access.has(user,permission),
      canWrite:(board,user)=>access.boardPermission(board,user,'boards.write'),
      recordParent:(user,board,card,parent)=>features.record(user,board,card,'hierarchy_updated',parent?'alterou o pai principal do cartão':'moveu o cartão para a raiz da hierarquia'),
      reject:(message,status=400)=>{throw new HttpException({message},status)},
    });
  }
}
