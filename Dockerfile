# Stage 1: Build React frontend
FROM node:22-alpine AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Stage 2: Production backend
FROM node:22-alpine AS production
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --omit=dev
COPY backend/ ./
# Copy compiled React build into backend/dist so Express can serve it
COPY --from=frontend-builder /app/frontend/dist ./dist
EXPOSE 3000
CMD ["node", "src/index.js"]
