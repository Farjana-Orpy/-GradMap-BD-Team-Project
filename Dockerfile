FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json ./
COPY server.js ./
COPY public ./public
COPY data ./data
EXPOSE 8080
ENV PORT=8080 HOST=0.0.0.0 GRADMAP_STORAGE_DIR=/var/lib/gradmap-bd COOKIE_SECURE=true
VOLUME ["/var/lib/gradmap-bd"]
CMD ["node", "server.js"]
