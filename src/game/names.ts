export const SAMPLE_NAMES: readonly string[] = [
  'Ana', 'Ben', 'Carla', 'Dan', 'Ella',
  'Felix', 'Gabby', 'Hannah', 'Ivan', 'Jasmine',
  'Kyle', 'Lia', 'Miguel', 'Nina', 'Oscar',
  'Paula', 'Quinn', 'Rafael', 'Sofia', 'Tom',
  'Uma', 'Vince', 'Wendy', 'Xander', 'Yumi',
];

export const MAX_NAME_LENGTH = 24;

export function normalizeName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

export function nameKey(name: string): string {
  return normalizeName(name).toLocaleLowerCase();
}

export type NameCheck = { ok: true; name: string } | { ok: false; reason: string };

export function checkNewName(raw: string, existing: readonly string[]): NameCheck {
  const name = normalizeName(raw);
  if (!name) {
    return { ok: false, reason: 'Type a name first.' };
  }
  if (name.length > MAX_NAME_LENGTH) {
    return { ok: false, reason: `Names can be up to ${MAX_NAME_LENGTH} characters.` };
  }
  const key = nameKey(name);
  const existingName = existing.find((n) => nameKey(n) === key);
  if (existingName !== undefined) {
    return { ok: false, reason: `${existingName} is already in, so add a last initial.` };
  }
  return { ok: true, name };
}

// Splits on line breaks, commas and semicolons, so a list pasted from a group chat just works.
export function parseNameList(text: string): string[] {
  return text
    .split(/[\r\n,;]+/)
    .map(normalizeName)
    .filter((name) => name.length > 0);
}

export type AddNamesResult = {
  players: string[];
  added: string[];
  skipped: { name: string; reason: string }[];
};

export function addNames(existing: readonly string[], raw: readonly string[]): AddNamesResult {
  const players = [...existing];
  const added: string[] = [];
  const skipped: { name: string; reason: string }[] = [];

  for (const item of raw) {
    const check = checkNewName(item, players);
    if (check.ok) {
      players.push(check.name);
      added.push(check.name);
    } else {
      skipped.push({ name: normalizeName(item) || item, reason: check.reason });
    }
  }

  return { players, added, skipped };
}
