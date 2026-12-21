import { Dialog } from './Dialog';
import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  Database,
  ExternalLink,
  LoaderCircle,
  LockKeyhole,
  Server,
} from 'lucide-react';
import { api, message } from './api';
import { defaultAddress, normalizeAddress, rememberAddress, savedAddress } from './model';
import Schedule from './Schedule';

const runCommand =
  'docker run --rm -p 127.0.0.1:3000:3000 ghcr.io/an-4ik/lab7-room-booking-ui:latest';

function Help({ close }: { close: () => void }) {
  const [copy, setCopy] = useState('');
  async function copyCommand() {
    try {
      await navigator.clipboard.writeText(runCommand);
      setCopy('Скопировано');
    } catch {
      setCopy('Выделите команду и скопируйте вручную.');
    }
  }
  return (
    <Dialog title="Как подключиться" onClose={close}>
      <p>1. Запустите Docker и выполните в терминале команду для сервера ЛР6.</p>
      <div className="snippet">
        <code>{runCommand}</code>
        <button className="icon" aria-label="Скопировать команду" onClick={copyCommand}>
          {copy === 'Скопировано' ? <Check /> : <Copy />}
        </button>
      </div>
      <span role="status">{copy}</span>
      <p>
        2. Введите <strong>127.0.0.1:3000</strong> и нажмите «Подключиться». Если контейнер запущен
        на другом порту, укажите его.
      </p>
      <p>
        3. Если браузер запросит доступ к локальной сети, разрешите его для этого сайта. Указывайте
        только доверенный адрес.
      </p>
      <a
        className="inline"
        href="https://an-4ik.github.io/lab6-room-booking/"
        target="_blank"
        rel="noreferrer"
      >
        Документация API <ExternalLink size={16} />
      </a>
    </Dialog>
  );
}

function Connection({ initial, connect }: { initial: string; connect: (url: string) => void }) {
  const [value, setValue] = useState(initial || defaultAddress);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const url = normalizeAddress(value);
      await api(url).health();
      connect(url);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="welcome">
      <section className="connect">
        <div className="intro">
          <h1>
            Бронирование
            <br />
            <span>аудиторий</span>
          </h1>
          <p>Подключитесь к серверу, чтобы посмотреть расписание и забронировать аудиторию.</p>
          <form onSubmit={submit}>
            <label htmlFor="server">Адрес сервера</label>
            <div className="field">
              <Server size={19} />
              <input
                id="server"
                autoCapitalize="none"
                spellCheck={false}
                autoComplete="url"
                required
                placeholder="localhost:3000"
                disabled={busy}
                value={value}
                onChange={(e) => {
                  setValue(e.target.value);
                  setError('');
                }}
              />
            </div>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button className="primary full" disabled={busy}>
              {busy ? (
                <>
                  <LoaderCircle className="spin" />
                  Подключаемся…
                </>
              ) : (
                <>
                  Подключиться
                  <ArrowRight size={19} />
                </>
              )}
            </button>
            <small>
              <LockKeyhole size={15} /> Адрес сохранится в этом браузере
            </small>
          </form>
        </div>
        <div className="illustration">
          <img src="./classroom.svg" alt="" />
        </div>
      </section>
    </main>
  );
}

export default function App() {
  const [server, setServer] = useState(savedAddress);
  const [initial, setInitial] = useState(server);
  const [help, setHelp] = useState(false);
  const [storageError, setStorageError] = useState(false);
  function changeServer(address: string) {
    setStorageError(!rememberAddress(address));
    setServer(address);
    if (address) setInitial(address);
  }
  return (
    <>
      <header className="top">
        <div className="bar">
          <div className="brand">
            <img src="./mark.svg" alt="" />
            Аудитории
          </div>
          <div className="toolbar">
            {server && (
              <button
                className="server-change"
                aria-label="Сменить сервер"
                title={server + ' · Сменить сервер'}
                onClick={() => changeServer('')}
              >
                <Database size={16} />
                <span>{new URL(server).host}</span>
              </button>
            )}
            <button className="help" aria-label="Как подключиться" onClick={() => setHelp(true)}>
              <BookOpen size={19} />
              <span>Как подключиться</span>
            </button>
          </div>
        </div>
      </header>
      {storageError && (
        <p role="alert" className="error center">
          Браузер заблокировал сохранение адреса. Разрешите локальное хранилище для этого сайта.
        </p>
      )}
      {server ? (
        <Schedule server={server} disconnect={() => changeServer('')} />
      ) : (
        <Connection initial={initial} connect={changeServer} />
      )}
      {help && <Help close={() => setHelp(false)} />}
    </>
  );
}
