# Imagen para desarrollo local: conserva las dependencias de desarrollo porque
# las migraciones (prisma) y la semilla (tsx) se ejecutan al arrancar.
FROM node:22-alpine

# Prisma necesita OpenSSL en Alpine.
RUN apk add --no-cache openssl

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY prisma ./prisma
RUN npx prisma generate

COPY tsconfig.json ./
COPY src ./src
RUN npm run build

EXPOSE 3001

# La semilla no pisa datos existentes: solo crea lo que falte.
CMD ["sh", "-c", "npx prisma migrate deploy && npm run prisma:seed && exec node dist/server.js"]
