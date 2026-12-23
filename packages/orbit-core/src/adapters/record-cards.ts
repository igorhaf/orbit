import { Inject, Injectable, HttpException } from '@nestjs/common';
import { RecordCardsRepository } from '../infrastructure/record-cards';
import { openCard, applyTemplate } from '../application/record-cards';
import { RecordConflict } from '../domain/record-cards';
import { boardCreationFields } from '../runtime-identity';
async function translate<T>(operation: Promise<T>) {
  try {
    return await operation;
  } catch (error) {
    if (error instanceof RecordConflict) throw new HttpException(error.message, 409);
    throw error;
  }
}
import type { Request, Response, NextFunction } from 'express';
import { Db } from '../db';
import { AccessService, id } from '../access/access';
import { PluginRegistry } from '../execution/registries';
import { ExtensionRecords } from '../plugins/records/records.service';
import type { CalendarItem } from '../calendar/types';
@Injectable()
export class RecordCardsService {
  private readonly store: RecordCardsRepository;
  constructor(
    @Inject(Db) db: Db,
    @Inject(ExtensionRecords) private records: ExtensionRecords,
    @Inject(AccessService) private access: AccessService,
    @Inject(PluginRegistry) private plugins: PluginRegistry,
  ) {
    this.store = new RecordCardsRepository(
      db,
      (boardCreationFields as readonly string[]).includes('project_environment_id'),
    );
  }
  private async authorize(plugin: string, recordId: string, user: string, write = false) {
    if (!this.plugins.isEnabled('record-cards') || !this.plugins.isEnabled(plugin))
      throw new HttpException('O plugin de cartões ou uma dependência está desativado.', 409);
    await this.access.require(user, `plugin.record-cards.${write ? 'write' : 'read'}`);
    const record = await this.records.cardProjection(plugin, id(recordId), user);
    if (write && record.record_permissions?.write !== true)
      throw new HttpException('A gravação no cartão exige permissão de escrita no prontuário de origem.', 403);
    const projection = this.plugins
      .getById(plugin)
      .contributions?.recordCards?.find((item) => item.kind === record.kind);
    if (!projection) throw new HttpException('Este registro não contribui cartões.', 404);
    let title = record.title;
    if (projection.titleReference) {
      const ref = projection.titleReference;
      const key = record.payload[ref.idField],
        revision = record.payload[ref.revisionField];
      if (typeof key !== 'string' || typeof revision !== 'number')
        throw new HttpException('A referência do cartão está incompleta.', 409);
      const source = await this.records.versionSnapshot(ref.plugin, key, revision, user);
      title = String(source.payload[ref.titleField] || source.title);
    }
    return { record, projection, title };
  }
  mapping(board: string) {
    return this.store.mapping(board);
  }
  async target(board: string, user: string) {
    const map = await this.mapping(board);
    if (!map) return null;
    const { record, projection } = await this.authorize(map.plugin_id, map.record_id, user);
    return `${projection.href || `/extensions/${map.plugin_id}`}?workspace=${record.workspace_id}&${projection.recordParam || 'record'}=${record.id}`;
  }
  async visibleBoards(user: string, status: string) {
    if (
      status !== 'active' ||
      !this.plugins.isEnabled('record-cards') ||
      !(await this.access.has(user, 'plugin.record-cards.read'))
    )
      return [];

    const visible = (await this.authorizedCards(user)).filter((row) => row.visible);
    if (!visible.length) return [];
    const boards = new Map(
      (await this.store.boards(visible.map((row) => row.work.board_id))).map((board) => [board.id, board]),
    );
    return visible.flatMap(({ work }) => {
      const board = boards.get(work.board_id);
      return board
        ? [
            {
              ...board,
              workspace_id: work.workspace_id,
              is_collection: false,
              is_inbox: false,
              completed_card_count: 0,
              record_scope: true,
            },
          ]
        : [];
    });
  }
  async scope(board: string, user: string) {
    const map = await this.mapping(board);
    if (!map) return null;
    const { record, projection } = await this.authorize(map.plugin_id, map.record_id, user);
    if (!projection.board) return null;
    const phases = await this.store.phases(board);
    return {
      board_id: board,
      record_id: map.record_id,
      plugin_id: map.plugin_id,
      workspace_id: record.workspace_id,
      primary_card_id: map.card_id,
      label: projection.label,
      fixed_scope: true,
      state: record.state,
      record_href: `${projection.href || `/extensions/${map.plugin_id}`}?workspace=${record.workspace_id}&${projection.recordParam || 'record'}=${record.id}`,
      phases: projection.board.phases.map((phase) => ({
        ...phase,
        list_id: phases.find((row) => row.phase_id === phase.id)?.list_id,
      })),
      templates: projection.board.templates,
      can_write:
        record.record_permissions?.write === true && (await this.access.has(user, 'plugin.record-cards.write')),
    };
  }
  async fromTemplate(board: string, templateId: string, user: string, operationKey: string) {
    const map = await this.mapping(id(board));
    if (!map) throw new HttpException('Quadro não encontrado.', 404);
    const { projection, record } = await this.authorize(map.plugin_id, map.record_id, user, true);
    const template = projection.board?.templates.find((item) => item.id === templateId);
    if (!template) throw new HttpException('Modelo fora do escopo deste quadro.', 404);

    return translate(
      applyTemplate(
        this.store,
        map.plugin_id,
        record,
        map,
        template,
        id(operationKey),
        user,
        this.plugins.isEnabled('structured-view'),
      ),
    );
  }
  async members(board: string, user: string) {
    const map = await this.mapping(board);
    if (!map) return null;
    await this.authorize(map.plugin_id, map.record_id, user);
    const users = await this.store.members(map);
    const allowed = [];
    for (const candidate of users)
      if (await this.access.boardPermission(board, candidate.id)) allowed.push({ ...candidate, role: 'member' });
    return allowed;
  }
  install() {
    this.access.registerBoardListProvider((user, status) => this.visibleBoards(user, status), 'native-editorial-scope');
    this.access.registerBoardScopeProvider((board, user) => this.scope(board, user), 'native-editorial-scope');
    this.access.registerBoardMembersProvider((board, user) => this.members(board, user), 'native-editorial-scope');
    this.access.registerBoardListingPolicy(async (board) => !(await this.mapping(board)), 'native-editorial-scope');
    this.access.registerBoardAccessProvider(async (board, user, permission) => {
      const map = await this.mapping(board);
      if (!map) return null;
      try {
        await this.authorize(map.plugin_id, map.record_id, user, permission === 'boards.write');
        return true;
      } catch (error) {
        if (error instanceof HttpException && [403, 404, 409].includes(error.getStatus())) return false;
        throw error;
      }
    }, 'native-editorial-scope');
  }
  async card(plugin: string, recordId: string, user: string, create = false) {
    const { record, projection, title } = await this.authorize(plugin, recordId, user, create);

    const link = create
      ? await translate(openCard(this.store, plugin, record, title, projection))
      : await this.store.byRecord(record.id);
    if (!link) throw new HttpException('Cartão ainda não aberto.', 404);
    const permissions = {
      write: record.record_permissions?.write === true && (await this.access.has(user, 'plugin.record-cards.write')),
    };
    return {
      ...link,
      plugin_id: plugin,
      record_id: record.id,
      workspace_id: record.workspace_id,
      record_state: record.state,
      record_revision: record.revision,
      title,
      permissions,
    };
  }

  private async authorizedCards(user: string) {
    await this.access.require(user, 'plugin.record-cards.read');
    const allowed = [];
    for (const map of await this.store.candidates()) {
      try {
        const original = await this.authorize(map.plugin_id, map.record_id, user);
        allowed.push({ map, original });
      } catch (error) {
        if (!(error instanceof HttpException) || ![403, 404, 409].includes(error.getStatus())) throw error;
      }
    }
    if (!allowed.length) return [];
    const cards = new Map((await this.store.cards(allowed.map((row) => row.map))).map((card) => [card.id, card]));
    return allowed.flatMap(({ map, original }) => {
      const card = cards.get(map.card_id);
      if (!card) return [];
      const { id, url_token, title, due_date, completed, comments, pending_items } = card;
      const work = {
        id,
        url_token,
        title,
        due_date,
        completed,
        comments,
        pending_items,
        board_id: map.board_id,
        record_id: map.record_id,
        plugin_id: map.plugin_id,
        board_href: `/board/${map.board_id}`,
        workspace_id: original.record.workspace_id,
        state: original.record.state,
        record_href: `${original.projection.href || `/extensions/${map.plugin_id}`}?workspace=${original.record.workspace_id}&${original.projection.recordParam || 'record'}=${map.record_id}`,
      };
      return [{ work, card, visible: original.projection.board?.visible }];
    });
  }
  async mine(user: string) {
    return (await this.authorizedCards(user)).map((row) => row.work);
  }
  async reminders(user: string) {
    if (!this.plugins.isEnabled('record-cards') || !(await this.access.has(user, 'plugin.record-cards.read'))) return;
    const cards = await this.mine(user);
    if (cards.length) await this.store.remind(user, cards);
  }
  async calendarItems(user: string, sourceId: string, start: Date, end: Date): Promise<CalendarItem[]> {
    if (!this.plugins.isEnabled('record-cards') || !(await this.access.has(user, 'plugin.record-cards.read')))
      return [];
    const items: CalendarItem[] = [];
    for (const { work, card } of await this.authorizedCards(user)) {
      if (
        !card.schedule_start_at ||
        new Date(card.schedule_start_at) >= end ||
        new Date(card.schedule_end_at ?? card.schedule_start_at) < start
      )
        continue;
      items.push({
        id: `card:${work.id}`,
        sourceId,
        resourceType: 'card',
        cardId: String(work.id),
        cardUrlToken: String(work.url_token),
        title: String(work.title),
        description: String(card.description || ''),
        start: new Date(card.schedule_start_at).toISOString(),
        end: card.schedule_end_at ? new Date(card.schedule_end_at).toISOString() : null,
        allDay: Boolean(card.schedule_all_day),
        timeZone: card.schedule_time_zone,
        metadata: { boardId: work.board_id, recordHref: work.record_href },
      });
    }
    return items;
  }
  middleware() {
    return (req: Request, res: Response, next: NextFunction) => {
      void this.checkRequest(req)
        .then(() => next())
        .catch((error) =>
          res.status(error instanceof HttpException ? error.getStatus() : 500).json({
            message: error instanceof Error ? error.message : 'Não foi possível verificar o acesso ao cartão.',
          }),
        );
    };
  }
  private async checkRequest(req: Request) {
    const path = req.path.toLowerCase().replace(/\/+$/, '');
    if (
      !['GET', 'HEAD'].includes(req.method) &&
      typeof req.body?.list_id === 'string' &&
      /^[0-9a-f-]{36}$/i.test(req.body.list_id)
    ) {
      const target = await this.store.linkedBoard(req.body.list_id);
      if (target) {
        const source = path.match(/^\/cards\/([0-9a-f-]{36})$/i);
        const same = source && (await this.store.sameBoard(source[1], target.board_id));
        if (!same)
          throw new HttpException(
            'Crie atividades pelos modelos do próprio quadro; não transfira cartões de outros registros.',
            409,
          );
      }
    }
    if (
      req.method === 'POST' &&
      /^\/cards\/(move|copy|merge|archive|delete)$/.test(path) &&
      Array.isArray(req.body?.card_ids)
    ) {
      const source = await this.store.linkedCards(req.body.card_ids);
      if (source) throw new HttpException('Os cartões de registros permanecem vinculados ao registro original.', 409);
    }
    const match = path.match(
      /^\/(boards|lists|cards|comments|checklists|checklist-items|checklist|card-attachments|comment-attachments|labels)\/([0-9a-f-]{36})(?:\/|$)/i,
    );
    if (!match) return;
    const kind = match[1],
      key = match[2];
    const board = kind === 'boards' ? key : await this.store.resourceBoard(kind, key);
    if (!board) return;
    const map = await this.mapping(board);
    if (!map) return;
    const account = await this.access.authenticate(String(req.headers.authorization || '').replace(/^Bearer /i, ''));
    const writing = !['GET', 'HEAD'].includes(req.method);
    await this.authorize(map.plugin_id, map.record_id, account.id, writing);
    if (!writing) return;
    if (kind === 'boards' && !/^\/boards\/[^/]+\/(?:labels|views(?:\/.*)?)$/.test(path))
      throw new HttpException('Este quadro é administrado pelo plugin do registro.', 409);
    if (kind === 'lists') throw new HttpException('A organização deste cartão pertence ao registro original.', 409);
    if (kind === 'cards' && Object.hasOwn(req.body || {}, 'list_id')) {
      const same = typeof req.body.list_id === 'string' && (await this.store.samePhase(board, req.body.list_id));
      if (key === map.card_id || !same) throw new HttpException('O cartão permanece no escopo do seu registro.', 409);
    }
    if (
      kind === 'cards' &&
      ((key === map.card_id && (req.method === 'DELETE' || /(?:archive|restore|template)(?:\/|$)/.test(path))) ||
        /(?:copy|merge|mirror)(?:\/|$)/.test(path) ||
        ['board_id', 'kind'].some((field) => Object.hasOwn(req.body || {}, field)))
    )
      throw new HttpException(
        'Mantenha o cartão no registro original; alterações de fase são feitas pelo fluxo formal.',
        409,
      );
  }
}
