# Stage 1: Build
FROM node:22-alpine AS builder
WORKDIR /app
COPY apps/radar/package*.json ./
RUN npm ci
COPY apps/radar/ ./
RUN npm run build

# Stage 2: Runtime Cloud Run
FROM nginx:1.27-alpine
COPY apps/radar/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
