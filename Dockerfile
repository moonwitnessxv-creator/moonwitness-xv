FROM node:24-alpine AS build
WORKDIR /app
RUN --mount=type=secret,id=ca if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; npm install -g pnpm@11.25.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY package/ts-client/package.json package/ts-client/
COPY package/ts-ui/package.json package/ts-ui/
COPY package/ts-design/package.json package/ts-design/
COPY package/ts-assets/package.json package/ts-assets/
RUN --mount=type=secret,id=ca if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; pnpm install --frozen-lockfile
COPY . .
RUN pnpm compile && pnpm prune --prod --config.confirmModulesPurge=false

FROM node:24-alpine
WORKDIR /app
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json ./
COPY --chown=node:node database ./database
USER node
ENV HOST=0.0.0.0
CMD ["node","dist/apps/cli/xv.js","start"]
