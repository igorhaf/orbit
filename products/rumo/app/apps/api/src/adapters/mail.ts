import { HttpException, Inject, Injectable } from '@nestjs/common';
import { Db } from '../db';
import { FeaturesService } from '../features';
import { MailProviderRegistry } from '../mail/provider-registry';
import { GoogleCredentials, GOOGLE_MAIL_SCOPES } from '../google/credentials';
import { PostgresMailStore } from '../infrastructure/mail';
import { MailCases } from '../application/mail';
@Injectable()
export class MailService extends MailCases {
  constructor(
    @Inject(Db) db: Db,
    @Inject(FeaturesService) features: FeaturesService,
    @Inject(MailProviderRegistry) providers: MailProviderRegistry,
    @Inject(GoogleCredentials) google: GoogleCredentials,
  ) {
    super(
      new PostgresMailStore(db),
      {
        fail(message, status): never {
          throw new HttpException(message, status);
        },
        member: (board, user) => features.member(board, user),
        cardBoard: (card, user) => features.cardBoard(card, user),
        googleConnections: (owner) => google.available(owner, GOOGLE_MAIL_SCOPES),
      },
      providers,
    );
  }
}
