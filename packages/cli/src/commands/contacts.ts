import { Command } from 'commander';
import { getClient } from '../config';
import { printJson, fail } from '../output';

export function registerContactCommands(program: Command): void {
  const contacts = program.command('contacts').description('The people your agents talk to');

  contacts
    .command('forget <contact>')
    .description('Delete everything held about one contact (phone with country code, WhatsApp id or sessionId). Without --yes it only shows how much there is')
    .option('--agent <agentId>', 'Only this agent (default: all of your agents)')
    .option('--yes', 'Delete: this cannot be undone')
    .option('--json', 'Output raw JSON')
    .action(async (contact: string, opts: { agent?: string; yes?: boolean; json?: boolean }) => {
      try {
        const api = getClient().contacts;
        const r = opts.yes
          ? await api.forget(contact, { agentId: opts.agent })
          : await api.preview(contact, { agentId: opts.agent });
        if (opts.json) return printJson(r);
        if (opts.yes && !r.complete) {
          throw new Error(`Not finished: ${r.failed.join(', ')} did not answer. The history was kept; run it again in a few minutes.`);
        }
        const d = r.deleted;
        console.log(opts.yes ? 'Deleted:' : 'Stored about this contact:');
        console.log(`  messages ${d.messages} · calls ${d.calls} · in memory ${d.memories} · WhatsApp copy ${d.whatsappMessages} · learned ${d.learned ?? 'known after deleting'} · workflow runs ${d.workflowRuns}`);
        if (r.failed.length) console.log(`  (${r.failed.join(', ')} did not answer, so this may be incomplete)`);
        console.log('Not deletable from here:');
        for (const item of r.remaining) console.log(`  - ${item.detail}`);
        if (!opts.yes) console.log('\nNothing was deleted. Run again with --yes to delete it permanently.');
      } catch (error) {
        fail(error);
      }
    });
}
