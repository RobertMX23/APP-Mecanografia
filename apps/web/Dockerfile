# @adr ADR-0002, ADR-0006
# Multi-stage build for apps/web (Vite + SolidJS) -> lightweight Nginx SPA container
FROM node:22-alpine AS builder
WORKDIR /workspace

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages ./packages
COPY apps/web ./apps/web

RUN npm ci && npm run build:web

FROM nginx:1.27-alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /workspace/apps/web/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
