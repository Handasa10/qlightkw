# Build stage
FROM node:24-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy source code
COPY . .

# Which Supabase backend the site talks to. Set as build arguments in Dokploy;
# left empty, the build falls back to the hosted project in client.ts
ARG VITE_SUPABASE_URL=""
ARG VITE_SUPABASE_PUBLISHABLE_KEY=""
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL VITE_SUPABASE_PUBLISHABLE_KEY=$VITE_SUPABASE_PUBLISHABLE_KEY

# Build the application
RUN npm run build

# Production stage
FROM nginx:alpine AS production

# nginx config is a template: the nginx image fills in ${SUPABASE_HOST} at container start.
# Only SUPABASE_* variables are substituted, so nginx's own $variables are left alone.
# Change SUPABASE_HOST in Dokploy's environment to point the sitemap and link previews elsewhere.
ENV SUPABASE_HOST=yubebbfsmlopmnluajgf.supabase.co
ENV NGINX_ENVSUBST_FILTER=^SUPABASE_
COPY nginx.conf /etc/nginx/templates/default.conf.template

# Copy built assets from builder stage
COPY --from=builder /app/dist /usr/share/nginx/html

# Expose port
EXPOSE 8080

# Start nginx
CMD ["nginx", "-g", "daemon off;"]
