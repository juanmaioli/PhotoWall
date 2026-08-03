import express from 'express';
import path from 'path';
import fs from 'fs/promises';
import { existsSync, readFileSync } from 'fs';
import https from 'https';
import dotenv from 'dotenv';
import sharp from 'sharp';

// Cargar variables de entorno del archivo .env si existe
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Configuración por defecto
const CONFIG_FILE = path.join(process.cwd(), 'config.json');
let config = {
  IMAGES_DIR: './imagenes_demo'
};

/**
 * Carga o inicializa el archivo config.json
 */
async function loadOrInitializeConfig() {
  try {
    if (existsSync(CONFIG_FILE)) {
      const data = await fs.readFile(CONFIG_FILE, 'utf-8');
      config = JSON.parse(data);
    }

    // Migración del .env viejo si existe y config tiene el valor por defecto o está vacío
    if (process.env.IMAGES_DIR && (!config.IMAGES_DIR || config.IMAGES_DIR === './imagenes_demo')) {
      console.log(`🚚 Migrando IMAGES_DIR desde .env: "${process.env.IMAGES_DIR}"`);
      config.IMAGES_DIR = process.env.IMAGES_DIR;
      await fs.writeFile(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf-8');
    } else if (!existsSync(CONFIG_FILE)) {
      // Guardar configuración inicial por defecto
      await fs.writeFile(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf-8');
    }
  } catch (err) {
    console.error('⚠️ Error al cargar config.json. Usando valores por defecto:', err.message);
  }
}

// Cargar la configuración de forma inmediata
await loadOrInitializeConfig();

// Extensiones de imagen soportadas
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg']);

/**
 * Verifica y asegura la existencia del directorio de imágenes actual
 */
async function ensureImagesDirectory() {
  const dir = config.IMAGES_DIR;
  if (!existsSync(dir)) {
    console.log(`\n\x1b[33m⚠️  El directorio "${dir}" no existe.\x1b[0m`);
    if (dir === './imagenes_demo') {
      console.log(`📂 Creando directorio de prueba "./imagenes_demo" y poblándolo con imágenes de muestra...\n`);
      try {
        await fs.mkdir('./imagenes_demo', { recursive: true });
        await populateDemoImages();
      } catch (err) {
        console.error('Error al crear directorio de demostración:', err);
      }
    } else {
      // Intentar crear la ruta del usuario
      try {
        await fs.mkdir(dir, { recursive: true });
        console.log(`📂 Directorio creado: ${dir}`);
      } catch (err) {
        console.error(`Error al crear el directorio configurado "${dir}":`, err.message);
      }
    }
  } else if (dir === './imagenes_demo') {
    // Si existe pero está vacío, también lo poblamos
    try {
      const files = await fs.readdir(dir);
      if (files.length === 0) {
        console.log(`📂 El directorio de prueba "./imagenes_demo" está vacío. Generando imágenes de muestra...`);
        await populateDemoImages();
      }
    } catch (err) {
      console.error('Error al leer directorio de demostración:', err);
    }
  }
}

// Asegurar directorio inicial
await ensureImagesDirectory();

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
 */
async function getImagesRecursively(dir, rootDir) {
  let results = [];
  try {
    if (!existsSync(dir)) return results;
    const list = await fs.readdir(dir, { withFileTypes: true });
    
    for (const file of list) {
      const fullPath = path.join(dir, file.name);
      
      if (file.isDirectory()) {
        const subResults = await getImagesRecursively(fullPath, rootDir);
        results = results.concat(subResults);
      } else if (file.isFile()) {
        const ext = path.extname(file.name).toLowerCase();
        if (ALLOWED_EXTENSIONS.has(ext)) {
          const relativePath = path.relative(rootDir, fullPath);
          const webPath = relativePath.split(path.sep).join('/');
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

// --- Endpoints de la API ---

// Endpoint de imágenes paginado y ordenado alfabéticamente
app.get('/api/images', async (req, res) => {
  const limit = parseInt(req.query.limit) || 70;
  const offset = parseInt(req.query.offset) || 0;

  const images = await getImagesRecursively(config.IMAGES_DIR, config.IMAGES_DIR);
  
  images.sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base', numeric: true }));

  const paginated = images.slice(offset, offset + limit);
  
  res.json({
    total: images.length,
    limit,
    offset,
    images: paginated
  });
});

// Endpoint para leer la configuración en caliente
app.get('/api/config', (req, res) => {
  res.json(config);
});

// Endpoint para guardar la configuración en caliente
app.post('/api/config', express.json(), async (req, res) => {
  const { IMAGES_DIR } = req.body;
  if (!IMAGES_DIR || typeof IMAGES_DIR !== 'string') {
    return res.status(400).json({ error: 'La ruta de imágenes especificada es inválida.' });
  }

  try {
    const resolvedPath = path.resolve(IMAGES_DIR);
    
    // Asegurar que el directorio exista (o crearlo)
    if (!existsSync(resolvedPath)) {
      await fs.mkdir(resolvedPath, { recursive: true });
    }

    config.IMAGES_DIR = IMAGES_DIR;
    await fs.writeFile(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf-8');
    
    // Asegurar que el directorio esté poblado si es de prueba
    await ensureImagesDirectory();
    
    console.log(`⚙️  Configuración actualizada: IMAGES_DIR = ${resolvedPath}`);
    res.json({ success: true, config });
  } catch (error) {
    console.error('❌ Error al actualizar config.json:', error.message);
    res.status(500).json({ error: 'No se pudo guardar la configuración o crear el directorio.' });
  }
});

// Endpoint para rotar físicamente una imagen y guardarla en disco
app.post('/api/rotate', express.json(), async (req, res) => {
  const { relativePath, degrees = 90 } = req.body;
  if (!relativePath || typeof relativePath !== 'string') {
    return res.status(400).json({ error: 'La ruta de la imagen es inválida.' });
  }

  try {
    const srcPath = path.resolve(config.IMAGES_DIR, relativePath);
    
    // Evitar Directory Traversal
    const resolvedBase = path.resolve(config.IMAGES_DIR);
    if (!srcPath.startsWith(resolvedBase)) {
      return res.status(403).json({ error: 'Acceso denegado.' });
    }

    if (!existsSync(srcPath)) {
      return res.status(404).json({ error: 'La imagen no existe.' });
    }

    console.log(`🔄 Rotando imagen físicamente en disco: ${srcPath} en ${degrees}°`);
    
    // Leer el archivo a un buffer para evitar bloqueos de stream de lectura/escritura en el mismo archivo
    const buffer = await fs.readFile(srcPath);
    
    // Rotar y guardar la imagen
    await sharp(buffer)
      .rotate(degrees)
      .toFile(srcPath);

    console.log(`✅ Rotación física completada exitosamente: ${srcPath}`);
    res.json({ success: true, message: 'La imagen fue rotada y guardada exitosamente.' });
  } catch (error) {
    console.error('❌ Error al rotar la imagen en disco:', error.message);
    res.status(500).json({ error: 'No se pudo aplicar la rotación física a la imagen.' });
  }
});

// Endpoint para mover una imagen a la papelera (borrado lógico de PhotoWall)
app.post('/api/delete', express.json(), async (req, res) => {
  const { relativePath } = req.body;
  if (!relativePath || typeof relativePath !== 'string') {
    return res.status(400).json({ error: 'La ruta de la imagen es inválida.' });
  }

  try {
    const srcPath = path.resolve(config.IMAGES_DIR, relativePath);
    
    // Evitar Directory Traversal
    const resolvedBase = path.resolve(config.IMAGES_DIR);
    if (!srcPath.startsWith(resolvedBase)) {
      return res.status(403).json({ error: 'Acceso denegado.' });
    }

    if (!existsSync(srcPath)) {
      return res.status(404).json({ error: 'La imagen no existe.' });
    }

    // Ruta de la carpeta "Borradas"
    const trashDir = '/home/juan/Imágenes/Borradas';
    
    // Crear el directorio de papelera si no existe
    if (!existsSync(trashDir)) {
      await fs.mkdir(trashDir, { recursive: true });
    }

    const baseName = path.basename(srcPath);
    let destPath = path.join(trashDir, baseName);

    // Evitar colisiones de nombres si ya existe una imagen idéntica en papelera
    if (existsSync(destPath)) {
      const ext = path.extname(baseName);
      const nameWithoutExt = path.basename(baseName, ext);
      destPath = path.join(trashDir, `${nameWithoutExt}_${Date.now()}${ext}`);
    }

    // Mover el archivo (manejando posible error EXDEV por cruce de particiones)
    try {
      await fs.rename(srcPath, destPath);
    } catch (err) {
      if (err.code === 'EXDEV') {
        await fs.copyFile(srcPath, destPath);
        await fs.unlink(srcPath);
      } else {
        throw err;
      }
    }

    console.log(`🗑️  Imagen movida a papelera: ${srcPath} -> ${destPath}`);
    res.json({ success: true, message: 'La imagen fue movida a la papelera con éxito.' });
  } catch (error) {
    console.error('❌ Error al mover imagen a papelera:', error.message);
    res.status(500).json({ error: 'No se pudo mover la imagen a la papelera.' });
  }
});

// Middleware dinámico para servir las imágenes físicas en caliente
app.get('/images-raw/*path', (req, res) => {
  try {
    const relativePath = decodeURIComponent(req.params.path || '');
    const fullPath = path.resolve(config.IMAGES_DIR, relativePath);
    
    // Validar de forma segura contra Directory Traversal
    const resolvedBase = path.resolve(config.IMAGES_DIR);
    if (!fullPath.startsWith(resolvedBase)) {
      return res.status(403).send('Acceso denegado');
    }
    
    res.sendFile(fullPath, (err) => {
      if (err) {
        res.status(404).send('Imagen no encontrada');
      }
    });
  } catch (err) {
    res.status(500).send('Error interno del servidor');
  }
});

// Servir la página de configuración
app.get('/config', (req, res) => {
  res.sendFile(path.join(process.cwd(), 'public', 'config.html'));
});

// Servir la interfaz web estática general desde la carpeta 'public'
app.use(express.static(path.join(process.cwd(), 'public')));

// Iniciar el servidor (HTTPS si existen los certificados en ./ssl)
const SSL_KEY_PATH = path.join(process.cwd(), 'ssl', 'apache.key');
const SSL_CERT_PATH = path.join(process.cwd(), 'ssl', 'apache.crt');

if (existsSync(SSL_KEY_PATH) && existsSync(SSL_CERT_PATH)) {
  const options = {
    key: readFileSync(SSL_KEY_PATH),
    cert: readFileSync(SSL_CERT_PATH)
  };
  
  https.createServer(options, app).listen(PORT, () => {
    console.log(`\n🔒 \x1b[32mServidor HTTPS de PhotoWall activo en:\x1b[0m https://localhost:${PORT}`);
    console.log(`🔑 \x1b[34mCertificado SSL cargado exitosamente desde ./ssl (apache.key / apache.crt)\x1b[0m\n`);
  });
} else {
  app.listen(PORT, () => {
    console.log(`\n🚀 \x1b[32mServidor HTTP de PhotoWall activo en:\x1b[0m http://localhost:${PORT}`);
    console.log(`⚙️  \x1b[34mConfiguración inicial cargada de config.json\x1b[0m\n`);
  });
}
