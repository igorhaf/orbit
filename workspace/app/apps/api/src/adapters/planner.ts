import { Injectable, Inject, Optional, HttpException } from '@nestjs/common';
import { PlannerApplication } from '../application/planner';
import { PostgresPlannerStore } from '../infrastructure/planner';
import { Db } from '../db';
import { FeaturesService } from '../features';
import { CodexAiService } from '../codex-ai';
import { ProjectRegistry } from '../execution/project-registry';
@Injectable()
export class PlannerPlugin extends PlannerApplication {
  constructor(
    @Inject(Db) db: Db,
    @Inject(FeaturesService) features: FeaturesService,
    @Optional() @Inject(CodexAiService) codex?: CodexAiService,
    @Optional() @Inject(ProjectRegistry) projects?: ProjectRegistry,
  ) {
    super(
      new PostgresPlannerStore(db),
      features,
      (message, status = 400, plain = false) => {
        throw new HttpException(plain ? message : { message }, status);
      },
      (error) => console.error('Could not prepare daily planner suggestions.', error),
      codex,
      projects,
    );
  }
}
