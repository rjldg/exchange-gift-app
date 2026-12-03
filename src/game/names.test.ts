import { describe, it, expect } from 'vitest';
import { SAMPLE_NAMES, MAX_NAME_LENGTH, normalizeName, nameKey, checkNewName, parseNameList, addNames } from './names';

describe('names', () => {
  it('has the 25 sample names A–Y', () => {
    expect(SAMPLE_NAMES).toEqual(['Ana', 'Ben', 'Carla', 'Dan', 'Ella', 'Felix', 'Gabby', 'Hannah', 'Ivan', 'Jasmine', 'Kyle', 'Lia', 'Miguel', 'Nina', 'Oscar', 'Paula', 'Quinn', 'Rafael', 'Sofia', 'Tom', 'Uma', 'Vince', 'Wendy', 'Xander', 'Yumi']);
  });
  it('normalizes whitespace', () => expect(normalizeName('  Ana   Rose \t')).toBe('Ana Rose'));
  it('compares names ignoring case and spaces but not accents', () => {
    expect(nameKey(' ANA ')).toBe(nameKey('ana'));
    expect(nameKey('José')).not.toBe(nameKey('Jose'));
  });
  it('accepts a new name, normalized', () => expect(checkNewName('  Zoe ', ['Ana'])).toEqual({ ok: true, name: 'Zoe' }));
  it('rejects blanks', () => expect(checkNewName('   ', [])).toEqual({ ok: false, reason: 'Type a name first.' }));
  it('rejects names over 24 characters', () => {
    expect(MAX_NAME_LENGTH).toBe(24);
    expect(checkNewName('A'.repeat(24), []).ok).toBe(true);
    expect(checkNewName('A'.repeat(25), [])).toEqual({ ok: false, reason: 'Names can be up to 24 characters.' });
  });
  it('rejects duplicates, naming the stored spelling', () =>
    expect(checkNewName('ana', ['Ana'])).toEqual({ ok: false, reason: 'Ana is already in, so add a last initial.' }));
  it('parses pasted lists with \\r\\n and blank lines', () =>
    expect(parseNameList('Ana\r\n\r\n  Ben  \nCarla\n')).toEqual(['Ana', 'Ben', 'Carla']));
  it('splits pasted chat lists on commas and semicolons', () =>
    expect(parseNameList('Ana, Ben;Carla\r\nDan,,')).toEqual(['Ana', 'Ben', 'Carla', 'Dan']));
  it('adds many, reporting each skip with its reason', () => {
    const r = addNames(['Ana'], ['Ben', 'ana', 'B'.repeat(30), 'ben']);
    expect(r.players).toEqual(['Ana', 'Ben']);
    expect(r.added).toEqual(['Ben']);
    expect(r.skipped).toEqual([
      { name: 'ana', reason: 'Ana is already in, so add a last initial.' },
      { name: 'B'.repeat(30), reason: 'Names can be up to 24 characters.' },
      { name: 'ben', reason: 'Ben is already in, so add a last initial.' },
    ]);
  });
});
