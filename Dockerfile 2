# ─────────────────────────────────────────────────────────────
# CivicLens — single-service container (React build + Express API)
# Suitable for Google Cloud Run (and the runtime AI Studio deploys to).
# ─────────────────────────────────────────────────────────────

# 1. Build the React client
FROM node:20-alpine AS build
WORKDIR /app
# Vite bakes VITE_* vars into the bundle at build time, so the Maps key must be
# passed as a build arg here (a runtime Cloud Run env var would arrive too late).
ARG VITE_GOOGLE_MAPS_API_KEY=""
ENV VITE_GOOGLE_MAPS_API_KEY=$VITE_GOOGLE_MAPS_API_KEY
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# 2. Lean runtime image — server + built assets only
FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
# Cloud Run sets PORT (defaults to 8080); the server reads process.env.PORT.
ENV PORT=8080
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
COPY server ./server
EXPOSE 8080
CMD ["node", "server/index.js"]
