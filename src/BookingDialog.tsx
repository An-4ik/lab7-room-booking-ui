import { useEffect, useState, type FormEvent } from 'react';
import { Clock, CalendarDays, DoorOpen, Trash2 } from 'lucide-react';
import { Dialog } from './Dialog';
import { ApiError, type Client, message } from './api';
import {
  type Booking,
  type Lesson,
  localDate,
  formatDate,
  overlaps,
  validateLesson,
} from './model';

export function NewBooking({
  client,
  day,
  room,
  close,
  saved,
}: {
  client: Client;
  day: string;
  room: string;
  close: () => void;
  saved: (b: Booking) => void;
}) {
  const [lesson, set] = useState<Lesson>({
    room,
    date: day || localDate(),
    title: '',
    start: '09:00',
    end: '10:30',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [slots, setSlots] = useState<Booking[]>([]);
  function change(key: keyof Lesson, value: string) {
    set({ ...lesson, [key]: value });
    setError('');
  }
  useEffect(() => {
    let active = true;
    setSlots([]);
    if (/^[A-Z]\d{3}$/.test(lesson.room) && lesson.date) {
      client
        .list(lesson.date, lesson.room)
        .then((b) => {
          if (active) setSlots(b);
        })
        .catch(() => {
          /* Проверку при записи всегда выполняет сервер. */
        });
    }
    return () => {
      active = false;
    };
  }, [lesson.date, lesson.room, client]);

  async function create(event: FormEvent) {
    event.preventDefault();
    const data = { ...lesson, title: lesson.title.trim() };
    const issue = validateLesson(data);
    if (issue) {
      setError(issue);
      return;
    }
    setBusy(true);
    try {
      saved(await client.create(data));
    } catch (e) {
      setError(message(e));
      setBusy(false);
    }
  }
  return (
    <Dialog title="Новая бронь" onClose={close} busy={busy}>
      <form onSubmit={create}>
        <fieldset disabled={busy}>
          <label>
            Название занятия
            <input
              required
              maxLength={100}
              placeholder="Например, практикум по сетям"
              value={lesson.title}
              onChange={(e) => change('title', e.target.value)}
            />
          </label>
          <div className="pair">
            <label>
              Аудитория
              <input
                required
                autoCapitalize="characters"
                placeholder="A101"
                maxLength={4}
                value={lesson.room}
                onChange={(e) => change('room', e.target.value.toUpperCase())}
              />
            </label>
            <label>
              Дата
              <input
                required
                type="date"
                min="1000-01-01"
                max="9999-12-31"
                value={lesson.date}
                onChange={(e) => change('date', e.target.value)}
              />
            </label>
          </div>
          <div className="pair">
            <label>
              Начало
              <input
                required
                type="time"
                value={lesson.start}
                onChange={(e) => change('start', e.target.value)}
              />
            </label>
            <label>
              Окончание
              <input
                required
                type="time"
                value={lesson.end}
                onChange={(e) => change('end', e.target.value)}
              />
            </label>
          </div>
          {!!slots.length && (
            <div className="slots">
              <strong>Занято в {lesson.room}</strong>
              {slots.map((b) => (
                <span key={b.id} className={overlaps(lesson, [b]) ? 'conflict' : ''}>
                  {b.start}–{b.end}
                </span>
              ))}
            </div>
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <div className="actions">
            <button type="button" className="secondary" onClick={close}>
              Назад
            </button>
            <button className="primary">{busy ? 'Сохраняем…' : 'Забронировать'}</button>
          </div>
        </fieldset>
      </form>
    </Dialog>
  );
}

export function Details({
  client,
  id,
  close,
  removed,
}: {
  client: Client;
  id: number;
  close: () => void;
  removed: () => void;
}) {
  const [row, setRow] = useState<Booking>();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    client
      .get(id)
      .then((data) => {
        if (active) setRow(data);
      })
      .catch((e) => {
        if (active) setError(message(e));
      });
    return () => {
      active = false;
    };
  }, [client, id]);
  async function cancel() {
    setBusy(true);
    try {
      await client.cancel(id);
      removed();
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) {
        removed();
        return;
      }
      setError(message(e));
      setBusy(false);
    }
  }
  return (
    <Dialog title={confirm ? 'Отменить бронь?' : 'Бронь № ' + id} onClose={close} busy={busy}>
      {row ? (
        <div className="detail">
          <h3>{row.title}</h3>
          <p>
            <DoorOpen /> Аудитория {row.room}
          </p>
          <p>
            <CalendarDays /> {formatDate(row.date)}
          </p>
          <p>
            <Clock /> {row.start}–{row.end}
          </p>
          {confirm && <p>Аудитория снова станет доступна для бронирования.</p>}
          <div className="actions">
            {confirm ? (
              <>
                <button className="secondary" disabled={busy} onClick={() => setConfirm(false)}>
                  Назад
                </button>
                <button className="danger" disabled={busy} onClick={cancel}>
                  {busy ? 'Отменяем…' : 'Да, отменить'}
                </button>
              </>
            ) : (
              <button className="danger-link" onClick={() => setConfirm(true)}>
                <Trash2 size={17} /> Отменить бронь
              </button>
            )}
          </div>
        </div>
      ) : (
        !error && <p role="status">Загружаем бронь…</p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </Dialog>
  );
}
