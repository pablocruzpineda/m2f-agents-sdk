import { Command } from 'commander';
import { getClient } from '../config';
import { printJson, fail } from '../output';
import { groupSendParams, type GroupSendOptions } from '../groupMedia';

export function registerPanelCommands(program: Command): void {
  const panels = program
    .command('panels')
    .description('External panels (CRMs, inboxes): subscribe to a WhatsApp device and send through it');

  panels
    .command('subscribe <deviceId> <url>')
    .description("Deliver the device's messages, statuses and connection changes to a signed webhook")
    .action(async (deviceId: string, url: string) => {
      try {
        const subscription = await getClient().panels.subscribe(deviceId, url);
        console.log(`Subscribed. Store this secret on your server — it verifies every delivery:\n${subscription.secret}`);
      } catch (error) {
        fail(error);
      }
    });

  panels
    .command('show <deviceId>')
    .description("Show the device's subscription")
    .action(async (deviceId: string) => {
      try {
        const subscription = await getClient().panels.getSubscription(deviceId);
        if (!subscription) return console.log('This device has no subscription.');
        printJson(subscription);
      } catch (error) {
        fail(error);
      }
    });

  panels
    .command('unsubscribe <deviceId>')
    .description("Stop delivering the device's events")
    .action(async (deviceId: string) => {
      try {
        await getClient().panels.unsubscribe(deviceId);
        console.log(`Device ${deviceId} unsubscribed.`);
      } catch (error) {
        fail(error);
      }
    });

  panels
    .command('send <deviceId> <phoneNumber> <message>')
    .description('Send a WhatsApp text through the device')
    .action(async (deviceId: string, phoneNumber: string, message: string) => {
      try {
        printJson(await getClient().panels.sendMessage(deviceId, { phoneNumber, message }));
      } catch (error) {
        fail(error);
      }
    });

  panels
    .command('groups <deviceId>')
    .description("List the WhatsApp groups of the device's number (QR numbers only), with their members")
    .option('--json', 'Print the full answer, members included')
    .action(async (deviceId: string, options: { json?: boolean }) => {
      try {
        const list = await getClient().panels.listGroups(deviceId);
        if (options.json) return printJson(list);
        console.log(`Number: ${list.me.phone ?? '?'}  lid: ${list.me.lid ?? '(not listed yet)'}`);
        if (list.groups.length === 0) return console.log('This number is in no group.');
        for (const group of list.groups) console.log(`${group.jid}  ${group.name}  (${group.size} members)`);
      } catch (error) {
        fail(error);
      }
    });

  panels
    .command('send-group <deviceId> <groupJid> [message]')
    .description('Send a WhatsApp message into one of those groups (everyone in it sees it): a text, or a file with its caption')
    .option('--image <urlOrPath>', 'An image: public URL or local file')
    .option('--video <urlOrPath>', 'A video: public URL or local file')
    .option('--document <urlOrPath>', 'A document (PDF, Excel…): public URL or local file')
    .option('--audio <urlOrPath>', 'A voice note: public URL or local file')
    .option('--mime <type>', 'Mime type, when the extension does not tell it (e.g. image/png)')
    .option('--file-name <name>', 'Name shown for a document')
    .action(async (deviceId: string, groupJid: string, message: string | undefined, options: GroupSendOptions) => {
      try {
        printJson(await getClient().panels.sendGroupMessage(deviceId, groupJid, groupSendParams(message, options)));
      } catch (error) {
        fail(error);
      }
    });

  panels
    .command('typing-group <deviceId> <groupJid>')
    .description('Show "typing…" in a group as the number (up to 20 s; run again to keep it on), or stop it with --off')
    .option('--off', 'Stop showing it')
    .option('--seconds <n>', 'How long it shows, 1–20 (default 20)')
    .action(async (deviceId: string, groupJid: string, options: { off?: boolean; seconds?: string }) => {
      try {
        const seconds = options.seconds === undefined ? undefined : Number(options.seconds);
        printJson(await getClient().panels.setGroupTyping(deviceId, groupJid, !options.off, options.off ? undefined : seconds));
      } catch (error) {
        fail(error);
      }
    });
}
