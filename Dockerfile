# Build stage
FROM node:22-alpine AS build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# Production stage
FROM node:22-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY --from=build /app/build ./build
COPY --from=build /app/public/landing ./public/landing
COPY server.cjs .

ENV NODE_ENV=production
USER node

EXPOSE 3000

CMD ["node", "server.cjs"]
