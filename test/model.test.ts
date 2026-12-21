import { describe, it, expect } from 'vitest';
import { addDays, normalizeAddress, validateLesson, overlaps, groupBookings } from '../src/model';

const row = {
  id: 1,
  room: 'A101',
  date: '2028-02-29',
  start: '09:00',
  end: '10:30',
  title: 'Сети',
};

describe('Адрес сервера', () => {
  it.each([
    [' localhost:3000/ ', 'http://localhost:3000'],
    ['127.0.0.1:8080', 'http://127.0.0.1:8080'],
    ['https://Example.org/api///', 'https://example.org/api'],
    ['http://[::1]:3000', 'http://[::1]:3000'],
  ])('нормализует %s', (input, expected) => expect(normalizeAddress(input)).toBe(expected));
  it.each([
    '',
    'ftp://example.org',
    'https://',
    'javascript:alert(1)',
    'http://a:p@host',
    'localhost:65536',
    'a b',
    'http://server?x=3',
    '//example.org',
  ])('отклоняет %s', (input) => expect(() => normalizeAddress(input)).toThrow());
});
describe('Расписание', () => {
  it('переходит через конец месяца, года и високосный день', () => {
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('принимает корректную бронь', () => expect(validateLesson(row)).toBe(''));
  it.each([
    { room: 'А101' },
    { room: 'A11' },
    { date: '2027-02-29' },
    { end: '25:00' },
    { end: '09:00' },
    { end: '08:59' },
    { title: ' ' },
    { title: 'я'.repeat(101) },
  ])('проверяет %o', (part) => {
    expect(validateLesson({ ...row, ...part })).toBeTruthy();
  });
  it('учитывает аудиторию, дату и невключённую правую границу', () => {
    expect(overlaps({ ...row, start: '10:29', end: '10:50' }, [row])).toBe(true);
    expect(overlaps({ ...row, start: '10:30', end: '11:00' }, [row])).toBe(false);
    expect(overlaps({ ...row, room: 'B101' }, [row])).toBe(false);
    expect(overlaps({ ...row, date: '2028-03-01' }, [row])).toBe(false);
  });
  it('сохраняет порядок при группировке по дням', () => {
    const b = { ...row, id: 2, room: 'A102' };
    const c = { ...row, id: 3, date: '2028-03-01' };
    expect(groupBookings([row, b, c])).toEqual([
      [row.date, [row, b]],
      [c.date, [c]],
    ]);
  });
});
