FROM node:24-bookworm-slim AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
RUN npm ci
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN npm run generate
COPY nest-cli.json tsconfig*.json ./
COPY src ./src
RUN npm run build
COPY docker-cmd.sh ./
RUN sed -i 's/\r$//' docker-cmd.sh && mkdir -p static
EXPOSE 8080
CMD ["sh", "./docker-cmd.sh"]
