import { createApp } from './app.js';
import { brands, indexProducts } from './catalog.js';
import { initChat } from './chat/router.js';
import { seedIfEmpty } from './seed.js';

seedIfEmpty();
await indexProducts();
await initChat(brands());

const port = Number(process.env.PORT ?? 3001);
createApp().listen(port, () => console.log(`API listening on http://localhost:${port}`));
