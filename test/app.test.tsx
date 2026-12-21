import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, act, fireEvent, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../src/App';
import { api } from '../src/api';
import { storageKey, defaultAddress, localDate, formatDate, addDays } from '../src/model';

const today = localDate();
const data = {
  id: 7,
  date: today,
  room: 'A101',
  title: 'Базы данных',
  start: '09:00',
  end: '10:30',
};
const json = (value: unknown, status = 200) => Response.json(value, { status });
const button = (name: string) => screen.getByRole('button', { name });
const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
  localStorage.clear();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
    };
  }
});
afterEach(cleanup);

it('проверяет сервер, запоминает адрес и восстанавливает его после перезагрузки', async () => {
  const user = userEvent.setup();
  fetchMock.mockResolvedValueOnce(json({ status: 'ok' })).mockImplementation(async () => json([]));
  const view = render(<App />);
  const input = screen.getByLabelText('Адрес сервера');
  await user.clear(input);
  await user.type(input, 'localhost:4010/');
  await user.click(button('Подключиться'));
  await screen.findByText('Занятий пока нет');
  expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:4010/health');
  expect(localStorage.getItem(storageKey)).toBe('http://localhost:4010');
  view.unmount();
  render(<App />);
  await screen.findByText('Занятий пока нет');
  expect(fetchMock.mock.calls.at(-1)?.[0]).toBe('http://localhost:4010/bookings?date=' + today);
  await user.click(button('Сменить сервер'));
  expect(localStorage.getItem(storageKey)).toBeNull();
  expect((screen.getByLabelText('Адрес сервера') as HTMLInputElement).value).toBe(
    'http://localhost:4010',
  );
});

it('при ошибке сети оставляет форму и не сохраняет адрес', async () => {
  fetchMock.mockRejectedValue(new TypeError('network'));
  render(<App />);
  await userEvent.click(button('Подключиться'));
  expect((await screen.findByRole('alert')).textContent).toContain('Нет связи');
  expect(localStorage.getItem(storageKey)).toBeNull();
});

it('запрашивает выбранную дату и применяет или снимает фильтр аудитории', async () => {
  localStorage.setItem(storageKey, defaultAddress);
  fetchMock.mockImplementation(async () => json([]));
  const user = userEvent.setup();
  render(<App />);
  await screen.findByText('Занятий пока нет');
  const other = addDays(today, today.endsWith('-01') ? 1 : -1);
  await user.click(button(formatDate(other)));
  await user.type(screen.getByLabelText('Аудитория'), 'a101');
  await user.click(button('Найти аудиторию'));
  expect(fetchMock.mock.calls.at(-1)?.[0]).toBe(
    defaultAddress + '/bookings?date=' + other + '&room=A101',
  );
  await user.click(button('Все даты'));
  expect(fetchMock.mock.calls.at(-1)?.[0]).toBe(defaultAddress + '/bookings?room=A101');
  await user.click(button('Сбросить фильтр'));
  expect(fetchMock.mock.calls.at(-1)?.[0]).toBe(defaultAddress + '/bookings');
});

it('устаревший ответ не затирает более свежие данные', async () => {
  localStorage.setItem(storageKey, defaultAddress);
  let resolve!: (r: Response) => void;
  fetchMock
    .mockReturnValueOnce(
      new Promise((r) => {
        resolve = r;
      }),
    )
    .mockResolvedValueOnce(json([data]));
  render(<App />);
  await userEvent.click(button('Все даты'));
  await screen.findByText(data.title);
  await act(async () => resolve(json([])));
  expect(screen.queryByText(data.title)).not.toBeNull();
});

it('показывает 409, сохраняет форму и после исправления создаёт бронь', async () => {
  const user = userEvent.setup();
  localStorage.setItem(storageKey, defaultAddress);
  let posts = 0;
  fetchMock.mockImplementation(async (url, init) => {
    if (init?.method === 'POST') {
      posts++;
      if (posts === 1) return json({ error: 'Аудитория уже занята в это время.' }, 409);
      return json({ ...data, start: '08:00', end: '09:00' }, 201);
    }
    if (String(url).includes('room=')) return json([data]);
    return json(posts === 2 ? [{ ...data, start: '08:00', end: '09:00' }] : []);
  });
  render(<App />);
  await user.click(button('Новая бронь'));
  const form = within(screen.getByRole('dialog'));
  await user.type(form.getByLabelText('Название занятия'), data.title);
  await user.type(form.getByLabelText('Аудитория'), 'a101');
  await form.findByText('Занято в A101');
  await user.click(button('Забронировать'));
  expect((await form.findByRole('alert')).textContent).toContain('занята');
  expect((form.getByLabelText('Название занятия') as HTMLInputElement).value).toBe(data.title);
  fireEvent.change(form.getByLabelText('Начало'), { target: { value: '08:00' } });
  fireEvent.change(form.getByLabelText('Окончание'), { target: { value: '09:00' } });
  await user.click(button('Забронировать'));
  await screen.findByText('Бронь № 7 создана');
  expect(screen.getByText('08:00–09:00')).toBeTruthy();
  const posted = fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST');
  expect(JSON.parse(String(posted[1][1]?.body))).toEqual({
    title: data.title,
    room: 'A101',
    date: today,
    start: '08:00',
    end: '09:00',
  });
});

it('загружает детали, требует подтверждения и убирает отменённую запись', async () => {
  localStorage.setItem(storageKey, defaultAddress);
  const user = userEvent.setup();
  fetchMock
    .mockResolvedValueOnce(json([data]))
    .mockResolvedValueOnce(json(data))
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(json([]));
  render(<App />);
  await user.click(await screen.findByText(data.title));
  await user.click(await screen.findByRole('button', { name: 'Отменить бронь' }));
  expect(fetchMock).toHaveBeenCalledTimes(2);
  await user.click(button('Да, отменить'));
  await screen.findByText('Занятий пока нет');
  expect(fetchMock.mock.calls[1][0]).toBe(defaultAddress + '/bookings/7');
  expect(fetchMock.mock.calls[2][1]?.method).toBe('DELETE');
  expect(fetchMock.mock.calls[2][0]).toBe(defaultAddress + '/bookings/7');
});
it('отклоняет неожиданный ответ API вместо пустого расписания', async () => {
  fetchMock.mockResolvedValueOnce(json({})).mockResolvedValueOnce(json([{ id: 1 }]));
  await expect(api(defaultAddress).list('', '')).rejects.toThrow('список');
  await expect(api(defaultAddress).list('', '')).rejects.toThrow('корректной брони');
});
