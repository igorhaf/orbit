import { Body, Controller, Delete, Get, Inject, Param, Post, Query, Req, Res } from "@nestjs/common";
import { Request, Response } from "express";
import { FeaturesService } from "../features";
import { PluginActionContext, PluginDefinition } from "../plugins/contract";
import { CalendarMutation } from "./types";
import { MicrosoftGraphClient } from "./microsoft-graph";
import { OutlookCalendarPlugin } from "../adapters/outlook-calendar";
export { OutlookCalendarPlugin };

const actionSchema = {
  list: { type: "object", properties: { connectionId: { type: "string" } } },
  events: {
    type: "object",
    required: ["sourceId", "start", "end"],
    properties: {
      sourceId: { type: "string" },
      start: { type: "string" },
      end: { type: "string" },
    },
  },
  get: {
    type: "object",
    required: ["itemId"],
    properties: { itemId: { type: "string" } },
  },
  create: {
    type: "object",
    required: ["sourceId", "title", "start"],
    properties: {
      sourceId: { type: "string" },
      title: { type: "string" },
      start: { type: "string" },
      end: { type: "string" },
      conference: { type: "boolean" },
    },
  },
  availability: {
    type: "object",
    required: ["sourceIds", "start", "end"],
    properties: {
      sourceIds: { type: "array", items: { type: "string" } },
      start: { type: "string" },
      end: { type: "string" },
    },
  },
};
const output = {
  type: "object",
  required: ["type", "value"],
  properties: { type: { type: "string" }, label: { type: "string" }, value: {} },
};
export const outlookCalendarPluginDefinition = (
  plugin: OutlookCalendarPlugin,
): PluginDefinition => {
  const execute = (
    name: string,
    run: (
      ownerId: string,
      input: Record<string, unknown>,
      context: PluginActionContext,
    ) => Promise<unknown>,
  ) => async (input: Record<string, unknown>, context: PluginActionContext) => {
    if (!context.userId) throw new Error("Usuário ausente.");
    return {
      type: "calendar",
      label: name,
      value: await run(context.userId, input, context),
    };
  };
  const actions = [
    {
      id: "list_calendars",
      name: "Listar calendários Outlook",
      inputSchema: actionSchema.list,
      run: (owner: string, input: Record<string, unknown>) =>
        plugin.listSources(owner, input.connectionId as string | undefined),
    },
    {
      id: "list_events",
      name: "Listar eventos Outlook",
      inputSchema: actionSchema.events,
      run: (owner: string, input: Record<string, unknown>) =>
        plugin.listItems(
          owner,
          [String(input.sourceId)],
          new Date(String(input.start)),
          new Date(String(input.end)),
        ),
    },
    {
      id: "get_event",
      name: "Obter evento Outlook",
      inputSchema: actionSchema.get,
      run: (owner: string, input: Record<string, unknown>) =>
        plugin.getItem(owner, String(input.itemId)),
    },
    {
      id: "create_event",
      name: "Criar evento Outlook",
      inputSchema: actionSchema.create,
      run: (owner: string, input: Record<string, unknown>) =>
        plugin.createItem(owner, String(input.sourceId), input as CalendarMutation),
    },
    {
      id: "update_event",
      name: "Atualizar evento Outlook",
      inputSchema: actionSchema.get,
      run: (owner: string, input: Record<string, unknown>) =>
        plugin.updateItem(owner, String(input.itemId), input),
    },
    {
      id: "delete_event",
      name: "Excluir evento Outlook",
      inputSchema: actionSchema.get,
      run: (owner: string, input: Record<string, unknown>) =>
        plugin.deleteItem(owner, String(input.itemId)),
    },
    {
      id: "get_availability",
      name: "Consultar disponibilidade Microsoft",
      inputSchema: actionSchema.availability,
      run: (owner: string, input: Record<string, unknown>) =>
        plugin.getAvailability(owner, {
          sourceIds: input.sourceIds as string[],
          start: String(input.start),
          end: String(input.end),
          timeZone: input.timeZone as string | undefined,
        }),
    },
  ];
  return {
    id: plugin.id,
    name: plugin.name,
    version: "1.0.0",
    scope: "account",
    configuration:[{key:'MICROSOFT_GRAPH_WEBHOOK_URL',label:'URL pública do webhook Microsoft Graph',secret:false}],
    capabilities: [
      { id: "calendar.events.read", name: "Ler eventos Outlook" },
      { id: "calendar.events.write", name: "Alterar eventos Outlook" },
      {
        id: "calendar.availability.read",
        name: "Consultar disponibilidade Microsoft",
      },
    ],
    actions: actions.map((action) => ({
      id: action.id,
      name: action.name,
      inputSchema: action.inputSchema,
      outputSchema: output,
      execute: execute(action.name, action.run),
    })),
    connectionProvider: {
      id: "microsoft-oauth",
      name: "Microsoft OAuth",
      supportsMultiple: true,
      capabilities: [
        "calendar.events.read",
        "calendar.events.write",
        "calendar.availability.read",
      ],
    },
    contributions: {
        calendarSources: [
        {
          providerId: plugin.id,
          label: plugin.name,
          connectPath: "/calendar/microsoft/oauth/start",
        },
      ],
      cardActions: [
        { id: "outlook_calendar.create_event", label: "Criar evento Outlook" },
        {
          id: "outlook_calendar.create_teams_event",
          label: "Criar evento Outlook com Teams",
        },
      ],
      settings: [
        {
          id: plugin.id,
          label: plugin.name,
          href: "/calendar?settings=outlook_calendar",
        },
      ],
    },
  };
};

@Controller("calendar/microsoft")
export class OutlookCalendarController {
  constructor(
    @Inject(OutlookCalendarPlugin) private outlook: OutlookCalendarPlugin,
    @Inject(MicrosoftGraphClient) private graph: MicrosoftGraphClient,
    @Inject(FeaturesService) private features: FeaturesService,
  ) {}
  @Get("status") async status(@Req() req: Request) {
    return {
      configured: this.graph.configured(),
      connections: await this.outlook.connections(this.features.user(req)),
    };
  }
  @Get("oauth/start") start(@Req() req: Request, @Query("capability") capability?: string) {
    return this.graph.oauthUrl(
      this.features.user(req),
      capability === "teams" ? "teams" : capability === "mail" ? "mail" : "calendar",
    );
  }
  @Get("oauth/callback") async callback(
    @Query("code") code: string,
    @Query("state") state: string,
    @Res() response: Response,
  ) {
    try {
      await this.graph.oauthCallback(code, state);
      response.redirect(
        `${process.env.WEB_ORIGIN || "http://localhost:3000"}/calendar?connected=outlook_calendar`,
      );
    } catch (error) {
      response.redirect(
        `${process.env.WEB_ORIGIN || "http://localhost:3000"}/calendar?error=${encodeURIComponent((error as Error).message)}`,
      );
    }
  }
  @Post("connections/:id/discover") discover(
    @Req() req: Request,
    @Param("id") id: string,
  ) {
    return this.outlook.discover(this.features.user(req), id);
  }
  @Delete("connections/:id") disconnect(
    @Req() req: Request,
    @Param("id") id: string,
  ) {
    return this.outlook.disconnect(this.features.user(req), id);
  }
  @Post("webhook") webhook(
    @Query("validationToken") validationToken: string | undefined,
    @Body() body: { value?: unknown[] },
    @Res({ passthrough: true }) response: Response,
  ) {
    if (validationToken !== undefined) {
      response.type("text/plain");
      return validationToken;
    }
    return this.outlook.notification(body);
  }
}
