# 📷 PhotoWall

PhotoWall es una aplicación web moderna y liviana desarrollada en **Node.js** y **Vanilla CSS** que te permite explorar colecciones locales de fotos de manera ultra veloz. Utiliza una grilla fluida estilo Masonry (Pinterest) de 10 columnas con carga de ventana virtualizada y precarga (prefetching) en segundo plano.

---

## 🚀 Características principales

*   **📐 Grilla Masonry de 10 Columnas:** Distribución fluida y responsiva utilizando `Packery.js` e `imagesLoaded` para evitar huecos en blanco. Admite anchos dinámicos (1, 2 y 3 columnas) para una visualización premium y asimétrica.
*   **♻️ Reciclaje del DOM (Ventana Virtualizada):** El navegador solo mantiene un límite estricto de **70 imágenes** renderizadas de forma simultánea. Al cambiar de lote, las fotos anteriores se eliminan del DOM liberando memoria RAM de inmediato.
*   **⚡ Precarga en Segundo Plano (Prefetching):** Mientras navegás por el lote actual, el frontend descarga silenciosamente las fotos del lote siguiente desde la API. El cambio al avanzar es instantáneo (0ms de espera).
*   **🎮 Navegación Mixta y Botonera Flotante:** Avance automático al final del scroll para un flujo continuo, y retroceso manual a través de una barra de paginación flotante con Glassmorphism pegada en el borde inferior.
*   **🗂️ Orden Alfabético Natural:** Las imágenes se ordenan por nombre utilizando ordenación alfabética natural local (`foto_2` antes que `foto_10`).
*   **🔍 Visor Lightbox Integrado:** Abrí cualquier foto en pantalla completa, navegá entre ellas con las teclas de flechas (◀ / ▶) o cerralo con la tecla `Escape` o haciendo clic fuera. Cuenta con Focus Trap de accesibilidad.
*   **📽️ Presentación de Diapositivas (Slideshow Endless):** Inicia una presentación de fotos a pantalla completa con el botón flotante `📽️`. Incluye 9 transiciones aleatorias (desvanecimiento, zoom in/out, desplazamientos, rotación, desenfoque suave y giro 3D), reproducción sin fin (endless loop), mazo aleatorio sin repeticiones cercanas y botón para abrir la foto original en nueva pestaña (`↗`).
*   **⚙️ Panel de Configuración en Caliente (`/config`):** Configurá el directorio de fotos directamente desde la web sin necesidad de editar archivos `.env`. Los cambios se aplican de inmediato en caliente y se guardan de forma persistente en `config.json`.
*   **🗑️ Borrado Lógico Seguro:** Borrá fotos directamente desde el visor Lightbox. Las imágenes no se eliminan permanentemente, sino que se mueven de forma segura a `/home/juan/Imágenes/Borradas`.
*   **🔄 Rotación Física en Disco:** Rotá tus imágenes 90° directamente desde el visor Lightbox. Las imágenes se procesan mediante la librería `sharp` y se guardan sobreescritas físicamente en el disco de tu computadora de forma definitiva.
*   **🔒 Soporte HTTPS Automático:** Carga certificados SSL si están presentes en `./ssl` (`apache.key` y `apache.crt`), iniciando el servidor de forma segura en `https://localhost:3000` con fallback a HTTP.
*   **🛠️ Fallback Automático:** Si el directorio no cuenta con imágenes o es inexistente, el servidor autogenera 12 imágenes vectoriales de prueba en subcarpetas para validar el escaneo recursivo.

---

## ⚙️ Instalación y Configuración

### 1. Requisitos previos
Tener instalado [Node.js](https://nodejs.org/) (versión 18 o superior recomendada).

### 2. Clonar e Instalar dependencias
```bash
# Instalar las dependencias
npm install
```

### 3. Configurar variables de entorno
Crea un archivo `.env` en la raíz del proyecto para configurar el puerto (podés guiarte por `.env.example`):
```env
PORT=3000
```

### 4. Configurar el Directorio de Fotos
Al iniciar por primera vez, el sistema creará un archivo `config.json`. Podés cambiar el directorio de fotos accediendo a la vista `/config` desde el botón de engranaje ⚙️ de la página principal o navegando a `http://localhost:3000/config`.

---

## 🛠️ Comandos Disponibles

*   `npm start`: Inicia el servidor de producción.
*   `npm run dev`: Inicia el servidor de desarrollo utilizando el modo de escucha automática (`--watch`).

---

## 🐳 Despliegue con Docker y Docker Compose

Seguí estos pasos numerados para compilar y ejecutar el contenedor con límites de recursos optimizados (0.5 CPU, 512MB RAM):

1. **Compilar y levantar el servicio en segundo plano:**
   ```bash
   docker compose up -d --build
   ```

2. **Verificar el estado del contenedor:**
   ```bash
   docker compose ps
   ```

3. **Ver los registros en tiempo real:**
   ```bash
   docker compose logs -f
   ```

4. **Detener el contenedor:**
   ```bash
   docker compose down
   ```

---

## ♿ Accesibilidad (A11y)
La aplicación cumple con criterios esenciales de accesibilidad:
*   Uso de marcado HTML5 semántico.
*   Navegación completa por teclado (soporte de focos y Focus Trap en el visualizador Lightbox).
*   Etiquetado ARIA para lectores de pantalla.
*   Paleta de colores de alto contraste sobre fondo oscuro premium.
*   Botones de acción (como Borrar) diseñados con contraste alto (rojo coral sobre fondo oscuro).
