export type Lesson = {
  room: string;
  title: string;
  date: string;
  start: string;
  end: string;
};
export type Booking = Lesson & { id: number };

export const storageKey = 'lab7:booking-server';
export const defaultAddress = 'http://127.0.0.1:3000';

export function normalizeAddress(value: string) {
  const input = value.trim();
  const error = new Error('Введите адрес сервера, например localhost:3000.');
  if (!input || /[\s\\?#@]/.test(input) || /^\/|^https?:(?!\/\/)/i.test(input)) throw error;
  const withScheme = input.includes('://') ? input : 'http://' + input;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    throw error;
  }
  if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || url.username || url.password)
    throw error;
  return url.href.replace(/\/+$/, '');
}

export function savedAddress() {
  try {
    const saved = localStorage.getItem(storageKey);
    return saved ? normalizeAddress(saved) : '';
  } catch {
    return '';
  }
}

export function rememberAddress(address: string) {
  try {
    if (address) localStorage.setItem(storageKey, address);
    else localStorage.removeItem(storageKey);
    return true;
  } catch {
    return false;
  }
}

export function localDate(d = new Date()) {
  return [
    String(d.getFullYear()).padStart(4, '0'),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}

export function addDays(date: string, amount: number) {
  const day = new Date(date + 'T12:00:00');
  day.setDate(day.getDate() + amount);
  return localDate(day);
}

export function formatDate(date: string) {
  return new Date(date + 'T12:00:00').toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function validateLesson(lesson: Lesson) {
  if (!/^[A-Z][0-9]{3}$/.test(lesson.room))
    return 'Укажите латинскую букву и три цифры, например A101.';
  if (!lesson.title.trim() || Array.from(lesson.title).length > 100)
    return 'Введите название занятия длиной до 100 символов.';
  if (
    !/^[1-9]\d{3}-\d\d-\d\d$/.test(lesson.date) ||
    !Number.isFinite(Date.parse(lesson.date)) ||
    new Date(lesson.date).toISOString().slice(0, 10) !== lesson.date
  )
    return 'Проверьте дату занятия.';
  if (![lesson.start, lesson.end].every((v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v)))
    return 'Укажите время начала и окончания.';
  if (lesson.start >= lesson.end)
    return 'Окончание должно быть позже начала в пределах одного дня.';
  return '';
}

export function overlaps(lesson: Lesson, bookings: Booking[]) {
  return bookings.some(
    (b) =>
      b.room === lesson.room &&
      b.date === lesson.date &&
      b.start < lesson.end &&
      b.end > lesson.start,
  );
}

export function groupBookings(rows: Booking[]) {
  const groups = new Map<string, Booking[]>();
  for (const row of rows) {
    if (!groups.has(row.date)) groups.set(row.date, []);
    groups.get(row.date)!.push(row);
  }
  return [...groups];
}
