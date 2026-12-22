import cors from 'cors';
import express from 'express';
import { z } from 'zod';
import { authOptional, userOf } from './auth.js';
import { cartIdFor } from './cart.js';
import { handleMessage } from './chat/router.js';
import { ChatStateSchema } from './chat/state.js';
import { api } from './routes/api.js';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '50kb' }));

  app.get('/api/health', (_req, res) => res.json({ ok: true }));

  app.post('/api/chat', authOptional, async (req, res) => {
    const body = z
      .object({
        message: z.string().trim().min(1).max(300),
        context: z.object({ productId: z.coerce.number().int().optional() }).optional(),
        state: ChatStateSchema,
      })
      .safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: 'Please type a short message' });
    const reply = await handleMessage(body.data.message, {
      state: body.data.state,
      productId: body.data.context?.productId,
      cartId: cartIdFor(req, res),
      loggedIn: !!userOf(res),
    });
    res.json(reply);
  });

  app.use('/api', api);

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  });
  return app;
}
