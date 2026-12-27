# Builds one image with the whole application: Express that also serves the React files.
# Railway finds this file by its name. On this computer: docker compose --profile app up

# ---------- Stage 1: build the React application ----------
FROM node:24-alpine AS build
WORKDIR /app

# Dependencies change less often than code. In a separate step they come from the cache
# until a package file changes. npm needs the files of all workspaces to check the lock file.
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
COPY mock-api/package.json mock-api/
RUN npm ci --workspace client

COPY client client
RUN npm run build

# ---------- Stage 2: the image that really runs ----------
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
COPY mock-api/package.json mock-api/
# Only what the server needs to run: no Vite, no React, no test tools
RUN npm ci --workspace server --omit=dev && npm cache clean --force

COPY server server
COPY --from=build /app/client/dist client/dist

# An ordinary user: a break-in through the application does not give the rights of root
USER node

EXPOSE 3000

# Node.js is started directly, not through "npm start". So it receives the stop command
# SIGTERM itself and has time to finish the current requests.
CMD ["node", "server/src/server.js"]
