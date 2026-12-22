# One image for the whole shop: the Express API also serves the built React storefront.
FROM node:24-bookworm-slim

WORKDIR /app

# Install dependencies first so this layer is reused when only source files change.
# Dev dependencies are needed too: Vite builds the client and tsx runs the TypeScript server.
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci --include=dev --no-audit --no-fund \
 # onnxruntime ships GPU providers and macOS/Windows builds (~450 MB) that a CPU-only Linux server never loads.
 && cd node_modules/onnxruntime-node/bin/napi-v3 \
 && rm -rf darwin win32 linux/*/libonnxruntime_providers_cuda.so linux/*/libonnxruntime_providers_tensorrt.so

COPY . .

# Build the storefront, then download the embedding model and embed the intent examples now,
# so a deploy starts in seconds instead of downloading the model on every start.
RUN npm run build -w client \
 && npm run build:intents \
 && rm -f server/data/shop.db*

ENV NODE_ENV=production
EXPOSE 3001
WORKDIR /app/server
# Railway sets PORT; the server defaults to 3001. Set DB_FILE to a path on a volume to keep data across deploys.
CMD ["node", "--import", "tsx", "src/index.ts"]
