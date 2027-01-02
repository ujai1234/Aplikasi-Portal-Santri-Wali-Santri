# Stage 1: Build Vite app
FROM node:22-slim AS builder

WORKDIR /app

# Copy package files
COPY package.json package-lock.json ./
# Include devDependencies (vite, typescript) even if NODE_ENV=production
RUN --mount=type=secret,id=build_ca if [ -f /run/secrets/build_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/build_ca; fi; npm ci --legacy-peer-deps --include=dev --no-audit

# Copy source
COPY . .

# Build args for API URL (must be set at build time for Vite)
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL

# Build static assets
RUN npm run build

# Stage 2: Serve with Nginx
FROM nginx:alpine AS runner

# Copy built assets
COPY --from=builder /app/dist /usr/share/nginx/html
RUN chmod -R a+rX /usr/share/nginx/html

# Nginx config for SPA routing (handle client-side routes)
RUN printf 'server {\n\
    listen 80;\n\
    server_name _;\n\
    root /usr/share/nginx/html;\n\
    index index.html;\n\
\n\
    # Handle client-side routing (React Router)\n\
    location / {\n\
        add_header Cache-Control "no-store" always;\n\
        add_header X-Content-Type-Options "nosniff" always;\n\
        add_header X-Frame-Options "DENY" always;\n\
        add_header Referrer-Policy "no-referrer" always;\n\
        add_header Content-Security-Policy "script-src \047self\047; frame-ancestors \047none\047; base-uri \047self\047; object-src \047none\047" always;\n\
        try_files $uri $uri/ /index.html;\n\
    }\n\
\n\
    location ~ ^/(sw|pwa)[.](js|css)$ {\n\
        add_header Cache-Control "no-cache" always;\n\
        try_files $uri =404;\n\
    }\n\
    # Cache static assets\n\
    location ~* \\.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {\n\
        expires 1y;\n\
        add_header Cache-Control "public, immutable";\n\
    }\n\
\n\
    gzip on;\n\
    gzip_types text/plain application/javascript text/css application/json;\n\
}' > /etc/nginx/conf.d/default.conf

EXPOSE 80


# Healthcheck for Coolify
HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
  CMD wget -Y off -q -O /dev/null http://127.0.0.1:80/ || exit 1

CMD ["nginx", "-g", "daemon off;"]

