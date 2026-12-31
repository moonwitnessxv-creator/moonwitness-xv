FROM node:24-alpine AS web
WORKDIR /src
COPY . .
RUN npm ci && npm run build

FROM golang:1.24-alpine AS build
WORKDIR /src
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -o /api ./services/api

FROM scratch
WORKDIR /app
COPY --from=web /src/dist ./dist
COPY --from=build /api ./api
USER 65532:65532
ENV LISTEN_ADDR=:8080
ENTRYPOINT ["/app/api"]
