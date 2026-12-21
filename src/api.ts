import { type Booking, type Lesson, validateLesson } from './model';

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

function booking(data: unknown): Booking {
  const row = data as Booking;
  if (
    !row ||
    !Number.isSafeInteger(row.id) ||
    row.id < 1 ||
    [row.room, row.date, row.title, row.start, row.end].some((v) => typeof v !== 'string') ||
    validateLesson(row)
  ) {
    throw new Error('В ответе сервера нет корректной брони.');
  }
  return row;
}

export function api(server: string) {
  async function request(path: string, method = 'GET', body?: Lesson) {
    let response: Response;
    try {
      response = await fetch(server + path, {
        method,
        credentials: 'omit',
        cache: 'no-store',
        signal: AbortSignal.timeout(10000),
        ...(body && {
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }),
      });
    } catch {
      throw new Error(
        'Нет связи с сервером. Проверьте адрес, запуск контейнера и доступ браузера к локальной сети.',
      );
    }
    if (response.status === 204) return;
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      throw new ApiError(
        typeof data?.error === 'string' ? data.error : 'Ошибка сервера HTTP ' + response.status,
        response.status,
      );
    }
    if (!data) throw new Error('Сервер не вернул JSON. Проверьте адрес API.');
    return data;
  }
  return {
    async health() {
      if ((await request('/health'))?.status !== 'ok')
        throw new Error('Сервер не подтвердил готовность. Проверьте адрес API.');
    },
    async list(date: string, room: string) {
      const params = new URLSearchParams();
      if (date) params.set('date', date);
      if (room) params.set('room', room);
      const data = await request('/bookings' + (params.size ? '?' + params : ''));
      if (!Array.isArray(data)) throw new Error('Сервер не вернул список броней.');
      return data.map(booking);
    },
    async get(id: number) {
      return booking(await request('/bookings/' + id));
    },
    async create(lesson: Lesson) {
      return booking(await request('/bookings', 'POST', lesson));
    },
    async cancel(id: number) {
      await request('/bookings/' + id, 'DELETE');
    },
  };
}
export type Client = ReturnType<typeof api>;
export const message = (e: unknown) => (e instanceof Error ? e.message : 'Запрос не выполнен.');
