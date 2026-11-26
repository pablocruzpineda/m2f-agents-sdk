import { readFileSync } from 'node:fs';
import { basename, extname } from 'node:path';
import type { PanelGroupSendParams } from '@mind2flow/agents-sdk';

/** What `m2f panels send-group` takes besides the device and the group. */
export interface GroupSendOptions {
  image?: string;
  video?: string;
  document?: string;
  audio?: string;
  mime?: string;
  fileName?: string;
}

const MIME_BY_EXTENSION: Record<string, string> = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
  '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.3gp': 'video/3gpp',
  '.pdf': 'application/pdf', '.txt': 'text/plain', '.csv': 'text/csv',
  '.doc': 'application/msword', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel', '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ppt': 'application/vnd.ms-powerpoint', '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.wav': 'audio/wav',
};

/** The mime type a file name or URL suggests, when its extension is a common one. */
export function mimeFor(source: string): string | undefined {
  const path = /^https?:\/\//i.test(source) ? new URL(source).pathname : source;
  return MIME_BY_EXTENSION[extname(path).toLowerCase()];
}

/**
 * Turn the command's arguments into the request: one of --image/--video/
 * --document/--audio, each a public URL (sent as mediaUrl) or a local file
 * (read and sent as base64); the message, if any, is the text or the caption.
 */
export function groupSendParams(message: string | undefined, options: GroupSendOptions, readFile: (path: string) => Buffer = readFileSync): PanelGroupSendParams {
  const given = (['image', 'video', 'document', 'audio'] as const).filter((kind) => options[kind] !== undefined);
  if (given.length > 1) throw new Error('Use only one of --image, --video, --document or --audio');
  if (given.length === 0) {
    if (!message?.trim()) throw new Error('Give a message, or a file with --image, --video, --document or --audio');
    return { message };
  }
  const messageType = given[0];
  const source = options[messageType] as string;
  const isUrl = /^https?:\/\//i.test(source);
  const params: PanelGroupSendParams = { messageType };
  if (isUrl) params.mediaUrl = source;
  else params.mediaData = readFile(source).toString('base64');
  if (message?.trim()) params.message = message;
  const mimeType = options.mime ?? mimeFor(source);
  if (mimeType) params.mimeType = mimeType;
  else if (messageType !== 'audio') throw new Error(`Could not tell the file type of ${source}: pass --mime (e.g. image/png, application/pdf)`);
  const fileName = options.fileName ?? (isUrl ? undefined : basename(source));
  if (fileName && messageType === 'document') params.fileName = fileName;
  return params;
}
