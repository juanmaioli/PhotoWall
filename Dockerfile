FROM oven/bun:1-alpine

WORKDIR /app

# Copiar archivos de dependencias
COPY package.json bun.lock ./

# Instalar solo dependencias de producción
RUN bun install --frozen-lockfile --production

# Copiar código de la aplicación
COPY . .

# Exponer el puerto 3000
EXPOSE 3000

# Comando de ejecución
CMD ["bun", "server.js"]
