export type Destination = { boardId: string; columnId: string };
export type Configuration = {
  aiEffort?: 'low' | 'medium' | 'high';
  skillId: string;
  allowedUserIds: string[];
  publicEndpoint: string;
  timeZone: string;
  taskDestination: Destination | null;
  purchaseDestination: Destination | null;
  appointmentDestination: { calendarId: string; boardId?: string; columnId?: string } | null;
  developmentSimulation: boolean;
};
export type VoiceResponse = {
  version: '1.0';
  sessionAttributes?: {
    clarificationJobId?: string;
    conversationJobId?: string;
    dialogPhase?: 'waiting' | 'clarification' | 'more';
  };
  response: {
    outputSpeech?: { type: 'PlainText'; text: string };
    reprompt?: { outputSpeech: { type: 'PlainText'; text: string } };
    shouldEndSession: boolean;
    directives?: Array<{
      type: 'Dialog.ElicitSlot';
      slotToElicit: string;
      updatedIntent?: {
        name: string;
        confirmationStatus: 'NONE';
        slots: Record<string, { name: string; confirmationStatus: 'NONE' }>;
      };
    }>;
  };
};
export interface VoiceStore {
  resolveSkill(reference: string, owner: string): Promise<string>;
  configuration(): Promise<{ owner_id: string; configuration: Configuration } | null>;
  saveConfiguration(owner: string, value: Configuration): Promise<{ owner_id: string } | null>;
  destination(columnId: string, boardId: string, owner: string): Promise<Record<string, unknown> | null>;
  calendar(
    id: string,
    owner: string,
  ): Promise<{
    provider_id: string;
    time_zone: string | null;
    capabilities: { create?: boolean };
    connection_enabled: boolean | null;
  } | null>;
  countJobs(owner: string): Promise<{ n: string } | null>;
  boards(owner: string): Promise<Record<string, unknown>[]>;
  columns(owner: string): Promise<Record<string, unknown>[]>;
  claimRequest(skill: string, request: string, owner: string, hash: string): Promise<Record<string, unknown> | null>;
  getRequest(
    skill: string,
    request: string,
  ): Promise<{ owner_id: string; request_hash: string; response: VoiceResponse | null } | null>;
  completeRequest(
    skill: string,
    request: string,
    state: string,
    value: VoiceResponse,
  ): Promise<Record<string, unknown>[]>;
  recentJobs(
    owner: string,
  ): Promise<{ id: string; state: string; created_at: Date; encrypted_result: string | null }[]>;
  preferences(owner: string): Promise<{ ai_default_model: string | null; ai_default_effort: string | null } | null>;
  countPending(owner: string): Promise<{ n: string } | null>;
  previousJob(
    id: string,
    owner: string,
    skill: string,
    speaker: string,
  ): Promise<{ state: string; encrypted_input: string; encrypted_result: string | null } | null>;
  queue(
    id: string,
    owner: string,
    skill: string,
    request: string,
    speaker: string,
    ciphertext: string,
  ): Promise<Record<string, unknown>[]>;
  pollJob(
    id: string,
    owner: string,
    skill: string,
    speaker: string,
  ): Promise<{ id: string; state: string; encrypted_result: string | null; updated_at: Date } | null>;
  latestJob(
    owner: string,
    skill: string,
    speaker: string,
  ): Promise<{ id: string; state: string; encrypted_result: string | null; updated_at: Date } | null>;
  claimJob(
    id: string | null,
  ): Promise<{ id: string; owner_id: string; skill_id: string; encrypted_input: string; created_at: Date } | null>;
  projects(boardIds: string[], owner: string): Promise<{ ai_default_project_id: string | null }[]>;
  executing(id: string): Promise<Record<string, unknown>[]>;
  finishJob(id: string, state: string, ciphertext: string): Promise<Record<string, unknown>[]>;
}
