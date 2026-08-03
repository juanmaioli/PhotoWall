FROM node:22-alpine

WORKDIR /app

# Copiar archivos de dependencias
COPY package.json package-lock.json* ./

# Instalar solo dependencias de producción
RUN npm install --omit=dev

# Copiar código de la aplicación
COPY . .

# Exponer el puerto 3000
EXPOSE 3000

# Comando de ejecución
CMD ["node", "server.js"]
