import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs/promises';
import { existsSync } from 'fs';

// Cargar variables de entorno
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const IMAGES_DIR = process.env.IMAGES_DIR || './imagenes_demo';

// Extensiones de imagen soportadas
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg']);

// Verificar y asegurar la existencia del directorio de imágenes y poblarlo si es local e inexistente o vacío
if (!existsSync(IMAGES_DIR)) {
  console.log(`\n\x1b[33m⚠️  El directorio "${IMAGES_DIR}" no existe.\x1b[0m`);
  console.log(`📂 Creando directorio de prueba "./imagenes_demo" y poblándolo con imágenes de muestra...\n`);
  try {
    await fs.mkdir('./imagenes_demo', { recursive: true });
    await populateDemoImages();
  } catch (err) {
    console.error('Error al crear directorio de demostración:', err);
  }
} else if (IMAGES_DIR === './imagenes_demo') {
  // Si existe pero está vacío, también lo poblamos
  try {
    const files = await fs.readdir(IMAGES_DIR);
    if (files.length === 0) {
      console.log(`📂 El directorio de prueba "./imagenes_demo" está vacío. Generando imágenes de muestra...`);
      await populateDemoImages();
    }
  } catch (err) {
    console.error('Error al leer directorio de demostración:', err);
  }
}

/**
 * Genera imágenes SVG de demostración en subcarpetas para pruebas rápidas
 */
async function populateDemoImages() {
  const categories = {
    '': ['Amanecer', 'Neblina', 'Montaña'],
    'Viajes': ['Paris', 'Tokio', 'Nueva_York'],
    'Naturaleza': ['Bosque', 'Lago', 'Desierto', 'Flores'],
    'Minimalista': ['Formas', 'Lineas']
  };

  const colors = [
    { start: '#7c3aed', end: '#f472b6' },
    { start: '#3b82f6', end: '#10b981' },
    { start: '#f59e0b', end: '#ef4444' },
    { start: '#14b8a6', end: '#06b6d4' },
    { start: '#8b5cf6', end: '#ec4899' },
    { start: '#6366f1', end: '#a855f7' }
  ];

  let colorIdx = 0;

  for (const [folder, files] of Object.entries(categories)) {
    const targetDir = folder ? path.join('./imagenes_demo', folder) : './imagenes_demo';
    await fs.mkdir(targetDir, { recursive: true });

    for (const name of files) {
      const color = colors[colorIdx % colors.length];
      colorIdx++;

      // Relaciones de aspecto mixtas: horizontal, vertical, cuadrado
      let width = 600;
      let height = 400; // Por defecto horizontal
      if (name.length % 3 === 0) {
        height = 800; // Vertical
      } else if (name.length % 2 === 0) {
        height = 600; // Cuadrado
      }

      const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" height="100%">
        <defs>
          <linearGradient id="grad-${name}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style="stop-color:${color.start};stop-opacity:1" />
            <stop offset="100%" style="stop-color:${color.end};stop-opacity:1" />
          </linearGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#grad-${name})" />
        <circle cx="${width/2}" cy="${height/2}" r="${Math.min(width, height)/4}" fill="#ffffff" opacity="0.15" />
        <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="'Outfit', sans-serif" font-size="32" font-weight="bold" fill="#ffffff" opacity="0.9">
          ${name}
        </text>
        <text x="50%" y="58%" dominant-baseline="middle" text-anchor="middle" font-family="'Outfit', sans-serif" font-size="16" fill="#ffffff" opacity="0.6">
          [Aspecto ${width}x${height}]
        </text>
      </svg>`;

      await fs.writeFile(path.join(targetDir, `${name}.svg`), svgContent, 'utf-8');
    }
  }
  console.log(`✅ Se generaron las imágenes de prueba exitosamente.\n`);
}

/**
 * Escanea recursivamente un directorio buscando imágenes
 * @param {string} dir Directorio actual a escanear
 * @param {string} rootDir Directorio raíz del cual obtener la ruta relativa
 * @returns {Promise<Array>} Lista de objetos con metadatos de las imágenes
 */
async function getImagesRecursively(dir, rootDir) {
  let results = [];
  try {
    const list = await fs.readdir(dir, { withFileTypes: true });
    
    for (const file of list) {
      const fullPath = path.join(dir, file.name);
      
      if (file.isDirectory()) {
        const subResults = await getImagesRecursively(fullPath, rootDir);
        results = results.concat(subResults);
      } else if (file.isFile()) {
        const ext = path.extname(file.name).toLowerCase();
        if (ALLOWED_EXTENSIONS.has(ext)) {
          // Obtener ruta relativa para la URL estática
          const relativePath = path.relative(rootDir, fullPath);
          // Reemplazar barras invertidas (Windows) por barras inclinadas
          const webPath = relativePath.split(path.sep).join('/');
          // Codificar URL manteniendo las barras inclinadas '/'
          const encodedPath = webPath.split('/').map(segment => encodeURIComponent(segment)).join('/');
          
          results.push({
            name: file.name,
            url: `/images-raw/${encodedPath}`,
            relativePath: webPath
          });
        }
      }
    }
  } catch (error) {
    console.error(`❌ Error leyendo el directorio ${dir}:`, error.message);
  }
  return results;
}

// Endpoint de la API que retorna las imágenes ordenadas alfabéticamente y paginadas
app.get('/api/images', async (req, res) => {
  const limit = parseInt(req.query.limit) || 100;
  const offset = parseInt(req.query.offset) || 0;

  const images = await getImagesRecursively(IMAGES_DIR, IMAGES_DIR);
  
  // Ordenar alfabéticamente por nombre de archivo usando comparación local en español
  images.sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base', numeric: true }));

  const paginated = images.slice(offset, offset + limit);
  
  res.json({
    total: images.length,
    limit,
    offset,
    images: paginated
  });
});

// Middleware para servir las imágenes del directorio configurado
app.use('/images-raw', express.static(IMAGES_DIR));

// Servir la interfaz web estática desde la carpeta 'public'
app.use(express.static(path.join(process.cwd(), 'public')));

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`\n🚀 \x1b[32mServidor de PhotoWall activo en:\x1b[0m http://localhost:${PORT}`);
  console.log(`📸 \x1b[34mDirectorio de imágenes:\x1b[0m ${path.resolve(IMAGES_DIR)}\n`);
});
