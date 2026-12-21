import { createApp } from './src/app.js';
import { withCors } from './cors.mjs';

// Этот файл запускается в /app поверх исходного образа ЛР6.
const server = withCors(createApp(process.env.DB_PATH));
server.listen(Number(process.env.PORT), process.env.HOST);
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close());
