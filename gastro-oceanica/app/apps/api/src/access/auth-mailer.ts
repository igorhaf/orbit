export interface AuthMailer {
  send(to: string, subject: string, url: string): Promise<void>;
  sendMessage?(to: string[], subject: string, text: string): Promise<{ messageId?: string }>;
}
