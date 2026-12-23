import {
  Body,
  Controller,
  Get,
  HttpException,
  Inject,
  Injectable,
  Optional,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { Db } from '../db';
import { AccessService, type AccessRequest } from '../access/access';
import { INTEGRATION_OBSERVER, type IntegrationObserver } from './integration-observation';
import { PluginRegistry } from '../execution/registries';

import { NutritionUseCases } from '../application/rumo-nutrition';
import { NutritionRepository, FoodCatalog } from '../infrastructure/rumo-nutrition';
export { unwrapNutritionFactValue } from '../domain/rumo-nutrition';
const invalid = (message: string, status = 400): never => {
  throw new HttpException({ message }, status);
};
@Injectable()
export class RumoNutritionService extends NutritionUseCases {
  constructor(
    @Inject(Db) db: Db,
    @Inject(AccessService) access: AccessService,
    @Inject(PluginRegistry) plugins: PluginRegistry,
    @Optional() @Inject(INTEGRATION_OBSERVER) observer?: IntegrationObserver,
  ) {
    super(
      new NutritionRepository(db, invalid),
      new FoodCatalog(observer),
      access,
      (id) => plugins.isEnabled(id),
      invalid,
    );
  }
}
@Controller('nutrition')
export class RumoNutritionController {
  constructor(@Inject(RumoNutritionService) private readonly service: RumoNutritionService) {}
  private user(req: Request) {
    return (req as AccessRequest).orbitActor || invalid('Autenticação necessária.', 401);
  }
  @Get('dashboard') dashboard(@Req() req: Request) {
    return this.service.dashboard(this.user(req));
  }
  @Get('foods') foods(@Req() req: Request, @Query('q') query?: string) {
    return this.service.searchFoodCatalog(this.user(req), query || '');
  }
  @Post('consent') consent(@Req() req: Request, @Body() body: unknown) {
    return this.service.setConsent(this.user(req), body);
  }
  @Post('knowledge') knowledge(@Req() req: Request, @Body() body: unknown) {
    return this.service.addKnowledge(this.user(req), body);
  }
  @Post('meals') meal(@Req() req: Request, @Body() body: unknown) {
    return this.service.addMeal(this.user(req), body);
  }
  @Post('hydration') hydration(@Req() req: Request, @Body() body: unknown) {
    return this.service.addHydration(this.user(req), body);
  }
  @Post('recipes') recipe(@Req() req: Request, @Body() body: unknown) {
    return this.service.addRecipe(this.user(req), body);
  }
  @Post('shopping-lists') shoppingList(@Req() req: Request, @Body() body: unknown) {
    return this.service.addShoppingList(this.user(req), body);
  }
  @Post('plans') plan(@Req() req: Request, @Body() body: unknown) {
    return this.service.addPlan(this.user(req), body);
  }
  @Patch('plans/:id/activate') activate(@Req() req: Request, @Param('id') id: string) {
    return this.service.activatePlan(this.user(req), id);
  }
  @Post('data/deletion') deleteData(@Req() req: Request) {
    return this.service.deleteData(this.user(req));
  }
}
