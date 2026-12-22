# Nimbus Shop: e-commerce with a shopping assistant that runs without an LLM

Nimbus Shop is a demo online store with a built-in shopping assistant. You can type requests like *"red running
shoes under $80"*, *"add the second one to my cart"* or *"does it have a warranty?"*, and the assistant opens the
right page, filters the products, updates the cart or answers from the product's details.

**Why:** the aim is to give shoppers an AI-like chat experience **without relying on an LLM**. LLMs are expensive to
run (API fees per message, or GPU servers to host your own) and slow (often seconds per reply). This assistant runs
on an ordinary CPU, replies in tens of milliseconds, costs nothing per message and keeps every message on your own server.

**How:** a small local embedding model (MiniLM, about 23 MB) and nearest-neighbour search over about 2,200
example messages detect what the shopper wants. Rules pull out values such as prices, colours, brands and
quantities. Short-term chat memory handles follow-ups like *"cheaper ones?"*. There is no LLM, no external API and
no GPU, and every reply comes from your own catalog and store data, so it can't make things up.

Built with Express + TypeScript and SQLite on the server, and React + TypeScript in the browser.

## What the assistant can do

- **Find products:** by category, product type, brand, colour, price range (*"under $50"*, *"between 100 and 200"*),
  minimum rating, on sale, and sort order (*"cheapest first"*, *"best rated"*). Typos and synonyms are handled
  (*"bleu snekers"*, *"sneakers"* → shoes).
- **Refine a search across messages:** *"cheaper ones?"*, *"what about in black?"*, *"only Summit"*, *"what else?"*,
  *"start over"*.
- **Refer to what it just showed:** *"the second one"*, *"the red one"*, *"show me similar to it"*.
- **Manage the cart:** add or remove items with quantities (*"add 2 of those mugs"*), show or empty the cart, go to checkout.
- **Answer product questions** from the product's specs and details (*"is it waterproof?"*, *"does it come with a
  charger?"*). For warranty it falls back to store policy, and it says so when the answer isn't in the data.
- **Orders and store help:** track an order (it asks for the order number if missing), list your orders, shipping,
  returns and payment information, contacting support.
- **Navigate:** open the right page for each request (product list with filters, product page, cart, orders,
  sign-in), and run cart actions straight away.
- **Show its work:** each reply lists what it understood and the API request it mapped the message to.

## Limitations

- **It only understands what it was taught.** It knows a fixed set of about 27 intents, learned from example
  messages. A request outside them, or worded very differently, gets *"I didn't understand"* rather than a guess.
  Adding a new kind of request means writing new example messages and code.
- **It can't write or reason freely.** Replies are fixed sentences filled in with data. No small talk beyond
  greetings, no advice, no summarising, and no comparisons such as *"which of these has the longest battery?"*.
- **One request per message.** *"Add the shoes and show my cart"* is treated as a single request.
- **Yes/no answers are quotes.** For *"is it waterproof?"* it quotes the matching sentence instead of saying yes or
  no, because embeddings can't reliably tell *"waterproof"* from *"not waterproof"*.
- **Answers are only as good as the data.** Product questions need specs and details written for each product. If a
  fact isn't there, the assistant says it isn't mentioned.
- **English only**, and synonyms or slang outside the vocabulary lists may be missed.
- **Memory lasts for the current browser tab only.** It doesn't remember past visits.
- **Tuned on made-up examples.** The similarity thresholds were tuned on test phrases written during development.
  Real shopper messages would show where the assistant is too strict or too loose.
- **First start downloads the model** (about 22 MB), and the server takes a few seconds to load it on each start.

## Run

```bash
npm install            # Node >= 22.5 (uses the built-in node:sqlite)
# npm 11+: approve the one install script the embedding runtime needs
npm install-scripts approve onnxruntime-node
npm run dev            # API on :3001, web on http://localhost:5173
npm test               # unit + API + intent routing tests
```

The first start downloads the ~25 MB `all-MiniLM-L6-v2` ONNX model into `server/.cache` and builds the intent vector
store (`server/data/intent-vectors.json`, ~10 s). Later starts reuse both. If the model cannot be downloaded the
server falls back to hashed n-gram vectors (weaker on paraphrases).

## Deploy

The `Dockerfile` builds one image for the whole shop: the Express server also serves the built storefront. The
build downloads the embedding model and embeds the intent examples, so the container is ready about 5 seconds
after it starts. It uses about 270 MB of memory.

**Try the image locally:**

```bash
docker build -t nimbus-shop .
docker run -p 8080:8080 -e PORT=8080 -e JWT_SECRET=change-me -e DB_FILE=/data/shop.db -v nimbus-data:/data nimbus-shop
# open http://localhost:8080
```

**Railway:** `railway.json` tells Railway to build the `Dockerfile` and use `/api/health` as the health check.

1. New Project → Deploy from GitHub repo → choose this repository.
2. Add a **volume** to the service, mounted at `/data`, so accounts, carts and orders survive redeploys.
3. Add the variables `JWT_SECRET` (a long random string, for example from `openssl rand -hex 32`) and
   `DB_FILE=/data/shop.db`. The server refuses to start in production without `JWT_SECRET`.
4. Settings → Networking → Generate Domain for a public URL. Each push to `main` redeploys.

Products are seeded on first start and their specs and details are refreshed from `productInfo.ts` on every start.

## How the assistant works

Parameters are extracted **first**, then the intent is detected on the message with those values masked out.
All vectors come from the same local MiniLM model.

```
"show me all phones max price 200"
 1. tokens      tokens.ts      spelled-out numbers -> digits ("two hundred", "a couple", "1.5k")
 2. words       linker.ts      phones -> product "phone" (electronics)      exact -> fuzzy (typos) -> vector (synonyms)
 3. numbers     numbers.ts     200 -> maxPrice                              value by rule, role by nearest context window
 4. mask        entities.ts    "show me all <products> max price <price>"
 5. intent      intentIndex.ts nearest masked template -> search_products
 6. API         router.ts      GET /api/products?q=phone&category=electronics&maxPrice=200
```

- **Words (`linker.ts`, vocabulary in `vocab.ts`).** Spans are matched against colours, brands (from the DB),
  departments and product nouns with synonyms. Exact match first, then edit distance for typos ("bleu snekers"),
  then embedding similarity for words that are not listed. A word right before a product is a modifier ("leather
  wallet"), not a second product.
- **Numbers (`numbers.ts`).** Rules find the value and fixed structures (`#123` order id, `50-100` / `between 50 and
  100` ranges). Every other number gets a role (max/min/around price, rating, quantity, order id) from the nearest
  labelled context window: `"<products> NUM or less"` → maxPrice. The labelled windows come from `ROLE_TEMPLATES`.
  Negation ("not more than", "can't go over") is a rule: the negator is removed and min/max flipped, because
  embeddings barely register negation. Constraints prune impossible roles (a rating is ≤ 5, `$` means price).
- **Intent (`intents.ts`, `generate.ts`, `intentIndex.ts`).** Templates are written with placeholders (`<product>`,
  `<products>`, `<color>`, `<brand>`, `<price>`, `<rating>`, `<qty>`, `<order>`), so the index learns sentence shape,
  not catalog values. About 2,200 utterances; below 0.6 similarity the bot says it did not understand.
- **Routing (`router.ts`).** Intent + parameters → API request + page. Product references ("add the yoga mat") are
  resolved against the product vectors. Mutating requests run in the browser with the shopper's session; reads are
  run by the destination page. The reply lists what was understood (`max $200`, `category: electronics`).

`POST /api/chat` returns a `debug` object with the masked text, spans, number roles and nearest templates: the place
to look when something is misread.

**Teaching it:** a new synonym → `vocab.ts`; a new way to say a number → `ROLE_TEMPLATES` in `numbers.ts`;
a new way to ask for something → `intents.ts`. Restart; the vector stores rebuild themselves.

### Conversation memory (`chat/state.ts`)

Each reply carries a small `state` (last search filters, ids of the products listed, their price/rating spread,
the product being discussed, a question the bot is waiting on). The widget sends it back with the next message and
keeps it in `sessionStorage`, so memory lasts for the current chat only; **New chat** clears it. The server stores
nothing and validates the state it receives (a malformed one is ignored).

```
show me sneakers            → q=sneakers, category=shoes
only the red ones           → refine_search: + color=red
under 100 instead           → + maxPrice=100
what about hoodies?         → new subject: q=hoodie, keeps maxPrice, drops colour
the second one              → <ordinal> → product page of the 2nd listed item
add it to my cart           → "it" = the product being discussed
cheaper / better rated      → maxPrice = median of the last results / minRating raised
start over                  → reset
```

- Follow-ups are recognised by the `refine_search` intent, or by rule: a message with filters but no product noun
  ("black", "under 100") builds on the previous search when there is one.
- Ordinals ("the second one", "2nd", "the last one") and relative words ("cheaper", "more expensive",
  "better rated") are rules, masked as `<ordinal>` / `<relative>` for intent detection.
- "the red one" / "the Sonic one" / "the cheaper one" pick from the list just shown.
- When the bot asks "Which product?" or "What's your order number?", the next message is read as the answer.
- A search with no results keeps the previous list, so "the first one" still works afterwards.

### Product questions (`chat/answers.ts`)

"Does it have a warranty?", "is the backpack waterproof?", "does the bike come with pedals?" are answered from
the product's own data. Nothing is generated: the bot returns a stored value or quotes a sentence.

```
does the second one have a warranty?
1. intent    product_question                (masked: "does the <ordinal> one have a warranty?")
2. product   the 2nd item listed / the open page / the product being discussed / a name in the question
3. aspect    warranty                        (aspect words first, else nearest example question)
4. answer    a. the product's spec for it           "Yes. … comes with a warranty: 2 years …"
             b. else its best details sentence      From the … details: “Covered by a 2-year limited warranty.”
             c. else store policy (warranty only)   "… doesn't list its own warranty, but under our store policy …"
             d. else "the details don't mention it", plus a pointer to support
```

- Product data: `server/src/productInfo.ts` holds `specs` (warranty, material, dimensions, weight, battery, water,
  care, inBox, sizes, compatibility, capacity) and `details` (a few sentences) per product. On every start they are
  written into the `specs` / `details` columns, so edits take effect after a restart. The product page shows both.
- Sentences and spec lines are embedded at startup (~500). Ranking combines meaning, whether the sentence names
  the asked aspect, and shared rare words ("portugal", "carpet", "pedals"). Below the thresholds it says it doesn't
  know rather than quoting something loosely related.
- Yes/no questions get the source sentence quoted, never a bare "yes": embeddings can't reliably tell
  "waterproof" from "not waterproof", but the shopper can read the quote.
- The reply chips show the product, the aspect and the source (`spec`, `details`, `policy` or `none`).
- **To answer more:** add a spec or a sentence to the product in `productInfo.ts`; new kinds of fact go in
  `ASPECTS` (answers.ts) and `SPEC_KEYS` (productInfo.ts).

## API

`GET /api/products` (q, category, color, brand, minPrice, maxPrice, minRating, onSale, sort, similarTo),
`GET /api/products/:id`, `GET /api/meta`, `GET/POST/DELETE /api/cart…` (guest via `X-Cart-Id`, or user),
`POST /api/auth/register|login`, `POST /api/orders` (no payment), `GET /api/orders`, `GET /api/orders/:id`
(owner, or guest with `?email=`), `POST /api/chat`.

Set `JWT_SECRET` for anything beyond local development.
