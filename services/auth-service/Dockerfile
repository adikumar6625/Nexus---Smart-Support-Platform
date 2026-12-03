FROM node:20-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund --fetch-retries=2 --fetch-timeout=20000
COPY --chown=node:node . .
USER node
EXPOSE 4001
CMD ["node", "src/index.js"]
