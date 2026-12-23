export type PluginOutput = { type: string; label?: string; value: unknown };
export type PluginIntegration = { plugin: string; action: string; connection_id?: string; config?: Record<string, unknown> };
/** Public portion of an execution. Host-owned context delivery and Bridge handles are private. */
export type PluginExecutionContext = {
  runId: string;
  cardId: string;
  userId: string;
  projectId: string;
  title: string;
  prompt: string;
  projectRoot: string;
  workingDirectory: string;
  permissions: string[];
  action: string;
  integrations: PluginIntegration[];
  signal: AbortSignal;
  model?: string;
  usageBudget?: import('../execution/token-budget').TokenBudgetPlan;
  onUsage?: (receipt: import('../execution/token-budget').ExecutionUsage) => void;
  writeScope?: string[];
  onProgress?: (message: string) => Promise<void> | void;
};

export type JsonSchema = Record<string, unknown>;
/** Every executable action returns a structured envelope, even when it has no specialized output schema. */
export const pluginOutputSchema:JsonSchema={type:'object',required:['type','value'],properties:{type:{type:'string',minLength:1},label:{type:'string'},value:{}},additionalProperties:true};
export type PluginScope = "board" | "workspace" | "account";

export type CapabilityDefinition = {
  id: string;
  name: string;
  description?: string;
  permissions?: string[];
};

export type PluginActionContext = {
  userId?: string;
  workspaceId?: string;
  projectId?: string;
  cardId?: string;
  runId?: string;
  connectionId?: string;
  execution?: PluginExecutionContext;
  logger?: {
    info(message: string, metadata?: Record<string, unknown>): void;
    warn(message: string, metadata?: Record<string, unknown>): void;
  };
  services?: Readonly<Record<string, unknown>> & {
    notifications?: { publish(input: import("./notification-contract").PluginNotificationInput): Promise<unknown> };
  };
};

export type ActionDefinition = {
  id: string;
  name: string;
  description?: string;
  permissions?: string[];
  requiredCapabilities?: string[];
  inputSchema: JsonSchema;
  outputSchema?: JsonSchema;
  execute?: (
    input: Record<string, unknown>,
    context: PluginActionContext,
  ) => Promise<PluginOutput>;
};

export type ConnectionProviderDefinition = {
  id: string;
  name: string;
  supportsMultiple: boolean;
  capabilities: string[];
  metadata?: Record<string, unknown>;
};

export type PluginConfigurationField = {
  key: string;
  label: string;
  secret: boolean;
  type?: "text" | "textarea" | "number" | "boolean" | "url" | "select";
  required?: boolean;
  description?: string;
  placeholder?: string;
  min?: number;
  max?: number;
  maxLength?: number;
  options?: Array<{ value: string; label: string }>;
  allowVaultReference?: boolean;
};

export type CardLayoutContribution = { id: string; name: string; slots: string[]; fields?: Array<{key:string;label:string;type:"text"|"textarea"|"select";maxLength?:number;showOnCard?:boolean;childDefault?:string;options?:Array<{value:string;label:string;color?:string;blocksExecution?:boolean}>}> };
export type CardTypeContribution = { id: string; name: string; description?: string; slots?: string[] };
export type BoardViewContribution = { id:string; name:string; description?:string; renderer:string; permission:string };
export type RecordValidationIssue = { severity: "error" | "warning"; code: string; path: string; message: string };
export type ResolvedRecordReference = { id: string; pluginId: string; kind: string; state: string; revision: number; payload: Record<string, unknown> };
export type RecordTransitionEffect = { recordId: string; expectedRevision: number; expectedState: string; nextState: string; payload?: Record<string, unknown>; reason: string };
export type RecordTransitionCreateEffect = { recordId: string; kind: string; title: string; payload: Record<string, unknown>; reason: string; linkRelation?: string };
export type RecordValidationContext = {
  resolveRecord: (recordId: string, revision: number) => Promise<ResolvedRecordReference | null>;
  /** Resolves the current version of a record in the same workspace, for live entity relationships. */
  resolveLatestRecord?: (recordId: string) => Promise<ResolvedRecordReference | null>;
  /** Lists MIME types for attachments on the current record revision, without exposing file contents or uploader identity. */
  listCurrentRecordAttachments?: () => Promise<Array<{ mime_type: string }> | null>;
  /** Returns an aggregate count over latest versions in this workspace without returning record contents. */
  countLatestRecordsByPayloadValue?: (pluginId: string, kind: string, state: string, field: string, value: string, lockScope?: string, excludeRecordId?: string) => Promise<number | null>;
  /** Counts latest versions whose JSON payload contains all supplied scalar values. */
  countLatestRecordsMatchingPayload?: (pluginId: string, kind: string, state: string, match: Record<string, string>, lockScope?: string, excludeRecordId?: string) => Promise<number | null>;
  /** Returns only group counts and means from a numeric field inside a JSON array; source records/answers are never projected. */
  aggregateLatestNumericArrayValues?: (pluginId: string, kind: string, state: string, parentField: string, parentId: string,
    arrayField: string, keyField: string, valueField: string) => Promise<{ recordCount: number; groups: Array<{ key: string; count: number; average: number }> } | null>;
  /** Lists a bounded set of current records from this workspace for plugin-owned validation rules. */
  listLatestRecords?: (pluginId: string, kind: string, match: Record<string, string>, state?: string, limit?: number, lockScope?: string) => Promise<ResolvedRecordReference[] | null>;
  /** Policy-only lookup for declared same-workspace targets while their plugin is suspended. */
  listPolicyLinkedRecords?: (pluginId: string, kind: string, match: Record<string, string>, state?: string, limit?: number, lockScope?: string) => Promise<ResolvedRecordReference[] | null>;
  /** Returns the next positive integer after the highest ordinal among matching latest versions. */
  nextLatestRecordOrdinal?: (pluginId: string, kind: string, state: string, field: string, match: Record<string, string>, lockScope?: string, excludeRecordId?: string) => Promise<number | null>;
  /** Checks authorship without exposing the linked record payload. */
  isRecordOwner?: (recordId: string, userId: string) => Promise<boolean>;
  nextSequence?: () => Promise<string>;
  actorId?: string;
  recordId?: string;
  /** The pending record-state transition, available to plugin validation without changing the persisted payload. */
  transition?: { from: string; to: string };
  hasPermission?: (permission: string) => Promise<boolean>;
  /** Checks a global capability independently from access to this record's exact scope. */
  hasGlobalPermission?: (permission: string) => Promise<boolean>;
  /** Checks a permission with membership in the current workspace. */
  hasWorkspacePermission?: (permission: string) => Promise<boolean>;
  /** Checks a permission on an exact record scope, independent of the current record being validated. */
  hasPermissionOnResource?: (permission: string, recordId: string) => Promise<boolean>;
  /** Checks whether a particular user accepted the exact published terms revision. */
  hasAcceptedTerm?: (recordId: string, revision: number, userId: string) => Promise<boolean>;
};
export type RecordKindContribution = {
  label: string;
  schema: JsonSchema;
  initial: string;
  transitions: Record<string, string[]>;
  /** Localized labels for this kind's states, supplied by its owning plugin. */
  stateLabels?: Record<string, string>;
  /** States omitted from the shared transition menu while remaining available to plugin-owned actions. */
  hiddenTransitions?: string[];
  immutable?: string[];
  example: Record<string, unknown>;
  /** Payload properties that must remain unique within a workspace for this plugin and kind. */
  uniqueFields?: string[];
  /** Top-level string payload fields that listing search may compare after resource authorization and decryption. */
  searchableFields?: string[];
  /** Keeps sensitive display values out of the plaintext record title while allowing an authorized payload field in the UI. */
  titlePolicy?: { mode: "fixed"; value: string; displayField?: string };
  /** Local-only token substitution preview for explicitly declared string fields; never delivers a message. */
  templatePreview?: { fields: string[]; tokens: Record<string, string> };
  /** Payload paths encrypted at rest by the shared record store; database-side ownership, state, references and uniqueness keys must remain unencrypted. */
  sensitiveFields?: string[];
  /** Optional top-level field ACL with distinct read/write permissions; protected values must also be encrypted at rest. */
  fieldAccess?: Record<string, { read: string; write: string }>;
  /** Encrypts uploaded attachment bytes at rest using the shared data-encryption key. */
  sensitiveAttachments?: boolean;
  /** Optional allowlist for cross-plugin record links on document records. Omitted means the host retains its existing generic policy. */
  relatedRecordKinds?: Array<{ pluginId: string; kind: string; label: string }>;
  /** Payload fields that become immutable after the record leaves its initial state. */
  immutablePayloadFieldsAfterInitial?: string[];
  /** When enabled, each record requires an `extension_record` scoped grant or its creator's membership. */
  resourceScoped?: boolean;
  /** Optional global capability for staff who administer every record of this kind. */
  managePermission?: string;
  /** Additional global capabilities that can manage this kind; checked as alternatives to managePermission. */
  managePermissions?: string[];
  /** Identifies the actor-owned payload field that can be listed in a personal dashboard. */
  personalOwnerField?: string;
  /** Allows the shared record editor to offer a self-service create action; server authorization remains authoritative. */
  selfServiceCreate?: boolean;
  /** Supplies plugin-owned defaults for new records; caller values always take precedence. */
  defaultsForCreate?: (payload: Record<string, unknown>, context: RecordValidationContext) => Record<string, unknown> | Promise<Record<string, unknown>>;
  /** Whitelisted anonymous read projection for published records, used by public catalog pages. */
  publicRead?: { states: string[]; fields: string[] };
  /** Computes the number of unoccupied capacity slots for a public listing. */
  seatAvailability?: { capacityField: string; reservationKind: string; relationField: string; reservedStates: string[]; outputField: string };
  /** Optional authoritative record policy for assignments that must override broad plugin grants. */
  authorizeRecord?: (actorId: string, action: string, state: string, payload: Record<string, unknown>, context: RecordValidationContext) => boolean | Promise<boolean>;
  /** Optional resource-aware authorization for creating a record without granting workspace-wide write access. */
  authorizeCreate?: (actorId: string, payload: Record<string, unknown>, context: RecordValidationContext) => boolean | Promise<boolean>;
  /** Optional record-scoped policy for uploading or reading generic files attached to a specific immutable revision. */
  authorizeAttachment?: (actorId: string, action: "upload" | "read" | "preview", state: string, payload: Record<string, unknown>, context: RecordValidationContext) => boolean | Promise<boolean>;
  /** Marks records created only by plugin-owned operations, not by the generic record form. */
  serverCreated?: boolean;
  /** Copies immutable file attachments into each new record revision, retaining the same files across state and payload edits. */
  carryAttachmentsOnVersion?: boolean;
  /** Declarative plugin-owned operations shown in the shared record detail view. */
  detailActions?: Array<{
    id: string;
    label: string;
    retryLabel?: string;
    description?: string;
    states: string[];
    permission: "write" | "publish";
    path?: string;
    ownsTransitions?: boolean;
    when?: Record<string, string | number | boolean | null>;
    transition?: {
      state: string;
      reason?: string;
      reasonChoices?: Array<{ value: string; label: string }>;
      noOpValue?: string;
      noOpLabel?: string;
      confirmation?: string;
    };
    download?: { recordIdField: string; revisionField: string; fileNameField: string; path: string };
  }>;
  /** Computes allowed states from a pinned, plugin-owned workflow definition. */
  availableTransitions?: (state: string, payload: Record<string, unknown>, context: RecordValidationContext) => string[] | Promise<string[]>;
  /** Performs a plugin-owned role check after the transition has passed the state-machine check. */
  authorizeTransition?: (from: string, to: string, payload: Record<string, unknown>, context: RecordValidationContext) => boolean | Promise<boolean>;
  /** Lets a plugin prepare its own payload when a validated state transition occurs. */
  prepareTransition?: (from: string, to: string, payload: Record<string, unknown>, context: RecordValidationContext) => Record<string, unknown> | Promise<Record<string, unknown>>;
  /** Returns bounded, same-kind related state transitions to apply atomically after this transition. */
  transitionEffects?: (from: string, to: string, payload: Record<string, unknown>, context: RecordValidationContext) => RecordTransitionEffect[] | Promise<RecordTransitionEffect[]>;
  /** Creates bounded, same-plugin records and optional source links atomically with this transition. */
  transitionCreates?: (from: string, to: string, payload: Record<string, unknown>, context: RecordValidationContext) => RecordTransitionCreateEffect[] | Promise<RecordTransitionCreateEffect[]>;
  /** Lets a plugin pause or resume linked generic deadline clocks as part of the same atomic transition. */
  deadlineEffects?: (from: string, to: string, payload: Record<string, unknown>, context: RecordValidationContext) => Array<{ recordId: string; event: "pause" | "resume"; reason: string }> | Promise<Array<{ recordId: string; event: "pause" | "resume"; reason: string }>>;
  /** Applies exact resource-role grants atomically with a validated state transition. */
  recordRoleEffects?: (from: string, to: string, payload: Record<string, unknown>, context: RecordValidationContext) => Array<{ userId: string; roleId: string; recordId: string; effect: "grant" | "revoke" }> | Promise<Array<{ userId: string; roleId: string; recordId: string; effect: "grant" | "revoke" }>>;
  /** Optional semantic checks owned by the plugin; warnings remain reviewable, errors prevent persistence. */
  validate?: (payload: Record<string, unknown>, context: RecordValidationContext) => RecordValidationIssue[] | Promise<RecordValidationIssue[]>;
};

export type RecordAccessPolicy = {
  targetPluginId: string;
  targetKind: string;
  /** Keeps this policy active when its owning child plugin is suspended. */
  enforceWhenDisabled?: boolean;
  /** Same-workspace record kinds this policy may inspect while a plugin is suspended. */
  policyReadTargets?: Array<{ pluginId: string; kind: string }>;
  validateSelfServiceCreate?: (payload: Record<string, unknown>, context: RecordValidationContext) => RecordValidationIssue[] | Promise<RecordValidationIssue[]>;
  validateSelfServiceSubmit?: (payload: Record<string, unknown>, context: RecordValidationContext) => RecordValidationIssue[] | Promise<RecordValidationIssue[]>;
  isPubliclyAvailable?: (record: ResolvedRecordReference, context: RecordValidationContext) => boolean | Promise<boolean>;
};

export type RecordWebhookEvent = { type: string; label: string; version: number };
export type RecordWebhookResource = { workspace_id: string; id: string; plugin_id: string; kind: string; state: string; revision: number; payload: Record<string, unknown> };
export type ProfileSimulationExample = { id: string; title: string; type: string; state: string; description: string; is_demo: true };
export type ProfileSimulationExampleContext = { roleId: string; roleName: string; permissions: readonly string[] };
export type RecordWebhookContribution = {
  sourcePluginId: string;
  events: RecordWebhookEvent[];
  onSnapshot: (record: RecordWebhookResource, previousState?: string) => string[];
};

export type RecordBoardDefinition={
 visible:boolean;fixedScope:true;phases:Array<{id:string;label:string}>;
 templates:Array<{id:string;name:string;phase:string;description:string;checklist:string[]}>;
};
export type PluginContribution = {
  /** Static, read-only examples shown only in ROOT profile simulation; never persisted or used to authorize domain routes. */
  profileSimulationExamples?: (context: ProfileSimulationExampleContext) => readonly ProfileSimulationExample[];
 boardCreators?:Array<{id:string;name:string;href:string;permission:string}>;
  /** Opt-in native collaboration, with sensitive title references checked per user. */
  recordCards?:Array<{projectEnvironmentId?:string;kind:string;label:string;description?:string;href?:string;recordParam?:string;board?:RecordBoardDefinition;titleReference?:{plugin:string;idField:string;revisionField:string;titleField:string}}>;

  /** Domain adapters expose a board backed by their existing authorized records. */
  processBoards?: Array<{id:string;name:string;href:string;permission:string}>;
  cardLayouts?: CardLayoutContribution[];
  cardTypes?: CardTypeContribution[];
  boardViews?: BoardViewContribution[];
  navigation?: Array<{id:string;label:string;href:string;permission?:string;order?:number;
    group?:{id:string;label:string;order?:number};section?:{id:string;label:string;order?:number}}> ;
  settings?: Array<Record<string, unknown>>;
  cardActions?: Array<Record<string, unknown>>;
  calendarSources?: Array<Record<string, unknown>>;
  resourceRenderers?: Array<Record<string, unknown>>;
  notifications?: Array<{ id: string; label: string }>;
  /** Versioned domain records provided by this plugin over the shared records engine. */
  recordKinds?: Record<string, RecordKindContribution>;
};

export type PluginDefinition = {
  coreCompatibility?: import("../domain/core-compatibility-policy").CoreCompatibility;
  id: string;
  name: string;
  version: string;
  description?: string;
  /** Explicit parent for product-owned child plugins that extend a reusable Orbit capability. */
  parentPlugin?: string;
  dependencies?: string[];
  /** Plugin-owned API route matcher; the host uses it for routing and access control. */
  handlesRoute?: (path: string) => boolean;
  /** Return null when a plugin route performs its own resource-level authorization. */
  routePermission?: (path: string, method: string) => string | null;
  scope?: PluginScope;
  configurable?: boolean;
  configuration?: PluginConfigurationField[];
  capabilities?: CapabilityDefinition[];
  actions?: ActionDefinition[];
  connectionProvider?: ConnectionProviderDefinition;
  /** Optional child-plugin policies for public visibility and self-service creation in another record domain. */
  recordAccessPolicies?: RecordAccessPolicy[];
  /** Plugin-owned domain events over the reusable Orbit webhook outbox. */
  recordEvents?: RecordWebhookContribution;
  contributions?: PluginContribution;
};

export type ExternalResource = {
  id: string;
  ownerId: string;
  pluginId: string;
  connectionId?: string | null;
  resourceType: string;
  externalId: string;
  externalParentId?: string | null;
  url?: string | null;
  etag?: string | null;
  orbitEntityType?: string | null;
  orbitEntityId?: string | null;
  metadata: Record<string, unknown>;
};
