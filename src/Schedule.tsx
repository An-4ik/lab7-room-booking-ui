import { useMemo, useState, useEffect, type FormEvent } from 'react';
import {
  Plus,
  RefreshCw,
  Search,
  CalendarDays,
  ChevronRight,
  Clock3,
  X,
  CheckCircle2,
} from 'lucide-react';
import { api, message } from './api';
import { type Booking, formatDate, localDate, groupBookings } from './model';
import { NewBooking, Details } from './BookingDialog';
import Calendar from './Calendar';

export default function Schedule({
  server,
  disconnect,
}: {
  server: string;
  disconnect: () => void;
}) {
  const client = useMemo(() => api(server), [server]);
  const [date, setDate] = useState(localDate);
  const [room, setRoom] = useState('');
  const [input, setInput] = useState('');
  const [data, setData] = useState<Booking[]>([]);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [modal, setModal] = useState<'new' | number | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    client
      .list(date, room)
      .then((rows) => {
        if (active) setData(rows);
      })
      .catch((e) => {
        if (active) setError(message(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [client, date, room, revision]);

  useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => setStatus(''), 4500);
    return () => clearTimeout(timer);
  }, [status]);

  function refresh() {
    setRevision((n) => n + 1);
  }
  function reset() {
    setInput('');
    setRoom('');
  }
  function filter(event: FormEvent) {
    event.preventDefault();
    setRoom(input);
  }
  function created(row: Booking) {
    setModal(null);
    setDate(row.date);
    if (row.room !== room) reset();
    setStatus('Бронь № ' + row.id + ' создана');
    refresh();
  }
  function removed() {
    setModal(null);
    setStatus('Бронь отменена');
    refresh();
  }
  return (
    <main className="workspace">
      <div className="heading">
        <h1>Расписание</h1>
        <button className="primary" onClick={() => setModal('new')}>
          <Plus size={20} />
          Новая бронь
        </button>
      </div>
      <div className="layout">
        <aside>
          <Calendar key={date} date={date} select={setDate} />
          <form className="panel filter" onSubmit={filter}>
            <label htmlFor="room">Аудитория</label>
            <div className="field">
              <input
                id="room"
                placeholder="Все аудитории"
                maxLength={4}
                pattern="[A-Z][0-9]{3}"
                title="Латинская буква и три цифры, например A101"
                value={input}
                onChange={(e) => {
                  const code = e.target.value.toUpperCase();
                  setInput(code);
                  if (!code) setRoom('');
                }}
              />
              {(input || room) && (
                <button
                  type="button"
                  className="icon"
                  aria-label="Очистить поле аудитории"
                  onClick={reset}
                >
                  <X />
                </button>
              )}
              <button className="icon" aria-label="Найти аудиторию">
                <Search />
              </button>
            </div>
          </form>
        </aside>
        <section className="panel agenda" aria-label="Расписание занятий">
          <div className="agenda-title">
            <h2>
              {date ? formatDate(date) : 'Все даты'}
              {room ? ' · ' + room : ''}
            </h2>
            <button
              className="icon"
              disabled={loading}
              onClick={refresh}
              aria-label="Обновить расписание"
              title="Обновить"
            >
              <RefreshCw className={loading ? 'spin' : ''} />
            </button>
          </div>
          {loading ? (
            <div className="empty" role="status">
              Загружаем расписание…
            </div>
          ) : error ? (
            <div className="empty">
              <p className="error" role="alert">
                {error}
              </p>
              <button className="secondary" onClick={disconnect}>
                Сменить сервер
              </button>
            </div>
          ) : data.length ? (
            groupBookings(data).map(([day, bookings]) => (
              <div key={day} className="rows">
                {!date && <h3>{formatDate(day)}</h3>}
                {bookings.map((b) => (
                  <button key={b.id} className="lesson" onClick={() => setModal(b.id)}>
                    <span className="time">
                      <Clock3 size={16} /> {b.start}–{b.end}
                    </span>
                    <span className="room">{b.room}</span>
                    <strong>{b.title}</strong>
                    <ChevronRight size={19} />
                  </button>
                ))}
              </div>
            ))
          ) : (
            <div className="empty">
              <div className="empty-art">
                <CalendarDays size={34} />
              </div>
              <h3>Занятий пока нет</h3>
              <p>
                {room
                  ? 'Попробуйте выбрать другую аудиторию или дату.'
                  : 'Создайте бронь, и она появится в расписании.'}
              </p>
              {room ? (
                <button className="subtle" onClick={reset}>
                  Сбросить фильтр
                </button>
              ) : (
                <button className="subtle" onClick={() => setModal('new')}>
                  <Plus size={18} />
                  Забронировать аудиторию
                </button>
              )}
            </div>
          )}
        </section>
      </div>
      {status && (
        <div className="toast" role="status">
          <CheckCircle2 size={19} />
          {status}
        </div>
      )}
      {modal === 'new' && (
        <NewBooking
          client={client}
          day={date}
          room={room}
          close={() => setModal(null)}
          saved={created}
        />
      )}
      {typeof modal === 'number' && (
        <Details
          id={modal}
          client={client}
          close={() => {
            setModal(null);
            refresh();
          }}
          removed={removed}
        />
      )}
    </main>
  );
}
