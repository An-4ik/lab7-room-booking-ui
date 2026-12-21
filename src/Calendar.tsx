import { useState } from 'react';
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react';
import { localDate, formatDate, addDays } from './model';

function shift(month: string, n: number) {
  const d = new Date(month + 'T12:00:00');
  d.setMonth(d.getMonth() + n);
  return localDate(d);
}

export default function Calendar({
  date,
  select,
}: {
  date: string;
  select: (date: string) => void;
}) {
  const today = localDate();
  const [start, setStart] = useState((date || today).slice(0, 7) + '-01');
  const first = new Date(start + 'T12:00:00');
  const firstCell = addDays(start, -((first.getDay() + 6) % 7));
  const days = Array.from({ length: 42 }, (_, i) => addDays(firstCell, i));
  const month = first
    .toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })
    .replace(/ г\.$/, '');
  return (
    <section className="calendar panel" aria-label="Календарь">
      <div className="month">
        <strong>{month}</strong>
        <button
          className="icon"
          aria-label="Предыдущий месяц"
          disabled={start === '1000-01-01'}
          onClick={() => setStart(shift(start, -1))}
        >
          <ChevronLeft />
        </button>
        <button
          className="icon"
          aria-label="Следующий месяц"
          disabled={start === '9999-12-01'}
          onClick={() => setStart(shift(start, 1))}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="days">
        {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((label) => (
          <small key={label}>{label}</small>
        ))}
        {days.map((day) => (
          <button
            type="button"
            key={day}
            aria-label={formatDate(day)}
            aria-pressed={day === date}
            className={day === today ? 'today' : ''}
            disabled={day.slice(0, 7) !== start.slice(0, 7)}
            onClick={() => select(day)}
          >
            {Number(day.slice(-2))}
          </button>
        ))}
      </div>
      <div className="cal-actions">
        <button
          className="subtle"
          onClick={() => {
            setStart(today.slice(0, 7) + '-01');
            select(today);
          }}
        >
          Сегодня
        </button>
        <button className="subtle" aria-pressed={!date} onClick={() => select('')}>
          <CalendarDays size={16} />
          Все даты
        </button>
      </div>
    </section>
  );
}
