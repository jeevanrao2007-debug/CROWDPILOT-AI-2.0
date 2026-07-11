# ==============================================================================
# Build Stage
# ==============================================================================
FROM node:22-slim AS builder

WORKDIR /app

# Copy dependency configuration files
COPY package*.json ./

# Install all dependencies (including devDependencies) to build the app
RUN npm ci

# Copy all source files
COPY . .

# Build the frontend assets (Vite) and bundle the Express server (esbuild)
RUN npm run build

# Prune non-production dependencies to keep runtime modules minimal
RUN npm prune --omit=dev

# ==============================================================================
# Runner Stage
# ==============================================================================
FROM node:22-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080

# Create a non-root system user for security
RUN groupadd -r nodeuser && useradd -r -g nodeuser nodeuser

# Copy built artifacts and production dependencies from builder stage
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json

# Adjust permissions so only nodeuser can execute/read files
RUN chown -R nodeuser:nodeuser /app

# Switch to non-root user
USER nodeuser

# Expose port 8080
EXPOSE 8080

# Start production server
CMD ["node", "dist/server.cjs"]
