import type { HttpClient } from '../http.js';
import type { ForgetContactResult } from '../types.js';

/** The people your agents talk to. */
export class ContactsResource {
  constructor(private readonly http: HttpClient) {}

  /**
   * How much the platform holds about one contact, deleting nothing.
   * `contact` is a phone with country code, a WhatsApp id or a conversation's sessionId.
   */
  async preview(contact: string, options: { agentId?: string } = {}): Promise<ForgetContactResult> {
    return this.send({ contact, agentId: options.agentId, dryRun: true });
  }

  /**
   * Delete everything held about one contact: conversations, calls, the agents' memory and
   * images, the WhatsApp copy, what agents learned and workflow runs. Cannot be undone.
   *
   * Check `complete`: when it is false a service did not answer and the history was kept, so
   * call it again. `remaining` lists what the platform cannot delete.
   */
  async forget(contact: string, options: { agentId?: string } = {}): Promise<ForgetContactResult> {
    return this.send({ contact, agentId: options.agentId, confirm: true });
  }

  private async send(body: Record<string, unknown>): Promise<ForgetContactResult> {
    const res = await this.http.post<ForgetContactResult>('/contacts/forget', body, { timeoutMs: 180_000 });
    return res.payload!;
  }
}
