import { Controller, Get, Headers, HttpException, Inject, Param, Post, Query, Req, Res } from "@nestjs/common";
import { Request, Response } from "express";
import { FeaturesService } from "../features";
import { PluginActionContext, PluginDefinition } from "../plugins/contract";
import { CalendarMutation } from "./types";
import { GoogleCalendarPlugin } from "../adapters/google-calendar";
export { GoogleCalendarPlugin };

export const googleCalendarPluginDefinition = (
  plugin: GoogleCalendarPlugin,
): PluginDefinition => ({
  id: plugin.id,
  name: plugin.name,
  version: "1.0.0",
  scope: "account",
  configuration:[
    {key:'GOOGLE_CALENDAR_REDIRECT_URI',label:'URL de retorno OAuth do Calendar',secret:false},
    {key:'GOOGLE_CALENDAR_WEBHOOK_URL',label:'URL pública do webhook',secret:false},
  ],
  capabilities: [
    { id: "calendar.events.read", name: "Ler eventos" },
    { id: "calendar.events.write", name: "Alterar eventos" },
    { id: "calendar.availability.read", name: "Consultar disponibilidade" },
  ],
  actions: plugin.contributions.pluginActions.map((action) => ({
    id: action.id,
    name: action.label,
    requiredCapabilities: [
      action.id.endsWith(".create_event") || action.id.endsWith(".update_event") || action.id.endsWith(".delete_event")
        ? "calendar.events.write"
        : action.id.endsWith(".list_calendars") || action.id.endsWith(".list_events") || action.id.endsWith(".get_event") || action.id.endsWith(".get_availability")
          ? action.id.endsWith(".get_availability") ? "calendar.availability.read" : "calendar.events.read"
          : "calendar.events.read",
    ],
    permissions: [
      action.id.endsWith(".create_event") || action.id.endsWith(".update_event") || action.id.endsWith(".delete_event")
        ? "calendar.events.write"
        : action.id.endsWith(".get_availability") ? "calendar.availability.read" : "calendar.events.read",
    ],
    inputSchema: action.inputSchema,
    outputSchema: {
      type: "object", required: ["type", "label", "value"],
      properties: { type: { const: "calendar" }, label: { type: "string" }, value: {} },
      additionalProperties: false,
    },
    async execute(input: Record<string, unknown>, context: PluginActionContext) {
      if (!context.userId) throw new Error("Usuário ausente.");
      const itemId = String(input.itemId || "");
      let value: unknown;
      switch (action.id) {
        case "google_calendar.list_calendars":
          value = await plugin.listSources(context.userId, input.connectionId as string | undefined);
          break;
        case "google_calendar.list_events":
          value = await plugin.listItems(context.userId, [String(input.sourceId)], new Date(String(input.start)), new Date(String(input.end)));
          break;
        case "google_calendar.get_event":
          value = await plugin.getItem(context.userId, itemId);
          break;
        case "google_calendar.create_event":
          value = await plugin.createItem(context.userId, String(input.sourceId), input as unknown as CalendarMutation);
          break;
        case "google_calendar.update_event":
          value = await plugin.updateItem(context.userId, itemId, input as Partial<CalendarMutation>);
          break;
        case "google_calendar.delete_event":
          await plugin.deleteItem(context.userId, itemId);
          value = { deleted: true };
          break;
        case "google_calendar.get_availability":
          value = await plugin.getAvailability(context.userId, {
            sourceIds: input.sourceIds as string[], start: String(input.start),
            end: String(input.end), timeZone: input.timeZone as string | undefined,
          });
          break;
        default:
          throw new Error(`Action Google desconhecida: ${action.id}`);
      }
      return { type: "calendar", label: action.label, value };
    },
  })),
    connectionProvider: {
    id: "google-oauth",
    name: "Google OAuth",
    supportsMultiple: true,
    capabilities: [
      "calendar.events.read",
      "calendar.events.write",
      "calendar.availability.read",
    ],
  },
  contributions: {
    navigation: [{ id: "calendar", label: "Calendar", href: "/calendar" }],
    calendarSources: plugin.contributions.calendarSources,
        settings: plugin.contributions.settingsPanels,
  },
});

@Controller("calendar/google")
export class GoogleCalendarController {
  constructor(
    @Inject(GoogleCalendarPlugin) private google: GoogleCalendarPlugin,
    @Inject(FeaturesService) private features: FeaturesService,
  ) {}
  @Get("status") status(@Req() req: Request) {
    const owner = this.features.user(req);
    return Promise.all([
      this.google.connections(owner),
      Promise.resolve(this.google.configured()),
    ]).then(([connections, configured]) => ({ configured, connections }));
  }
  @Get("oauth/start") start(@Req() req: Request) {
    return this.google.oauthUrl(this.features.user(req));
  }
  @Get("oauth/callback") async callback(
    @Query("code") code: string,
    @Query("state") state: string,
    @Res() response: Response,
  ) {
    try {
      await this.google.oauthCallback(code, state);
      response.redirect(
        `${process.env.WEB_ORIGIN || "http://localhost:3000"}/calendar?connected=google_calendar`,
      );
    } catch (error) {
      const message =
        error instanceof HttpException
          ? String(
              (error.getResponse() as { message?: string }).message ||
                error.message,
            )
          : "Falha na conexão Google.";
      response.redirect(
        `${process.env.WEB_ORIGIN || "http://localhost:3000"}/calendar?error=${encodeURIComponent(message)}`,
      );
    }
  }
  @Post("connections/:id/discover") discover(
    @Req() req: Request,
    @Param("id") id: string,
  ) {
    return this.google.discover(this.features.user(req), id);
  }
  @Post("sources/:id/sync") async sync(
    @Req() req: Request,
    @Param("id") id: string,
  ) {
    const owner = this.features.user(req);
    const source = (await this.google.listSources(owner)).find(
      (item) => item.id === id,
    );
    if (!source) throw new HttpException({ message: "Calendário não encontrado." }, 404);
    await this.google.syncSource(id);
    return { ok: true };
  }
  @Post("webhook") async webhook(
    @Headers("x-goog-channel-id") channel: string,
    @Headers("x-goog-channel-token") token: string | undefined,
    @Res() response: Response,
  ) {
    if (!channel || !(await this.google.notification(channel, token)))
      return response.status(404).end();
    return response.status(204).end();
  }
}
