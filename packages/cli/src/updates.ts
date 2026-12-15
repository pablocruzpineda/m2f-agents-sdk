import fs from 'fs';

/**
 * The body of an `update` command: the fields of `--from <file.json>` (any
 * field the API accepts, e.g. an agent's toolsConfig), then the flags, which
 * win. Flags left out are not sent, so the API keeps those fields as they are.
 * Throws when there is nothing to change.
 */
export function buildUpdate(fromFile: unknown, flags: Record<string, unknown>): Record<string, unknown> {
    if (fromFile !== undefined && (typeof fromFile !== 'object' || fromFile === null || Array.isArray(fromFile))) {
        throw new Error('--from must be a JSON object with the fields to change');
    }
    const body: Record<string, unknown> = { ...((fromFile as Record<string, unknown> | undefined) ?? {}) };
    for (const [key, value] of Object.entries(flags)) {
        if (value !== undefined) body[key] = value;
    }
    if (Object.keys(body).length === 0) throw new Error('Nothing to change: pass a flag or --from <file.json>');
    return body;
}

/** The parsed JSON of `--from`, or undefined when not given. */
export function readFrom(file: string | undefined): unknown {
    if (!file) return undefined;
    return JSON.parse(fs.readFileSync(file, 'utf-8'));
}

/** A system prompt flag: the text itself, or `@file.txt` to read it from a file. */
export function textOrFile(value: string | undefined): string | undefined {
    if (value === undefined) return undefined;
    return value.startsWith('@') ? fs.readFileSync(value.slice(1), 'utf-8') : value;
}

/** A number flag, or undefined when not given; anything that is not a number is an error. */
export function numberFlag(value: string | undefined, name: string): number | undefined {
    if (value === undefined) return undefined;
    const n = Number(value);
    if (!Number.isFinite(n)) throw new Error(`${name} must be a number`);
    return n;
}

/** --enable / --disable as the API's enabled field (undefined when neither). */
export function enabledFlag(enable: boolean | undefined, disable: boolean | undefined): boolean | undefined {
    if (enable && disable) throw new Error('Pass --enable or --disable, not both');
    return enable ? true : disable ? false : undefined;
}
