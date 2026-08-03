/**
 * PhotoWall - Frontend App Logic (es_AR)
 */

let imagesList = [];
let currentPhotoIndex = 0;
let packeryInstance = null;

// Paginación de ventana virtualizada fija (máximo 70 imágenes en el DOM)
let offset = 0;
const limit = 70;
let totalImages = 0;
let isLoading = false;

// Variables para precarga (prefetch) del siguiente lote en segundo plano
let nextImagesList = null;
let isPrefetching = false;

// Elementos del DOM
const loader = document.getElementById('loader');
const infiniteLoader = document.getElementById('infiniteLoader');
const masonryGrid = document.getElementById('masonryGrid');
const emptyMessage = document.getElementById('emptyMessage');
const paginationBar = document.getElementById('paginationBar');
const prevPageBtn = document.getElementById('prevPageBtn');
const nextPageBtn = document.getElementById('nextPageBtn');
const pageInfoLabel = document.getElementById('pageInfoLabel');

const lightboxModal = document.getElementById('photoLightboxModal');
const lightboxImg = document.getElementById('lightboxImg');
const lightboxCloseBtn = document.getElementById('lightboxCloseBtn');
const lightboxPrevBtn = document.getElementById('lightboxPrevBtn');
const lightboxNextBtn = document.getElementById('lightboxNextBtn');
const lightboxIndexLabel = document.getElementById('lightboxIndexLabel');
const lightboxExternalLink = document.getElementById('lightboxExternalLink');
const lightboxDeleteBtn = document.getElementById('lightboxDeleteBtn');
const lightboxRotateBtn = document.getElementById('lightboxRotateBtn');

// Elementos del DOM para la Presentación (Slideshow)
const btnSlideshowFloat = document.getElementById('btnSlideshowFloat');
const slideshowModal = document.getElementById('slideshowModal');
const slideshowImgA = document.getElementById('slideshowImgA');
const slideshowImgB = document.getElementById('slideshowImgB');
const slideshowCloseBtn = document.getElementById('slideshowCloseBtn');
const slideshowPrevBtn = document.getElementById('slideshowPrevBtn');
const slideshowPlayPauseBtn = document.getElementById('slideshowPlayPauseBtn');
const slideshowNextBtn = document.getElementById('slideshowNextBtn');
const slideshowShuffleBtn = document.getElementById('slideshowShuffleBtn');
const slideshowExternalLink = document.getElementById('slideshowExternalLink');
const slideshowCounter = document.getElementById('slideshowCounter');
const slideshowEffectBadge = document.getElementById('slideshowEffectBadge');
const slideshowProgressFill = document.getElementById('slideshowProgressFill');

// Estado de la Presentación de Fotos
let slideshowImagesAll = [];
let slideshowCurrentIndex = 0;
let isSlideshowActive = false;
let isSlideshowPlaying = true;
let isSlideshowShuffle = true;
let slideshowActiveSlot = 'A';
let slideshowShuffleDeck = [];
let slideshowDeckPointer = 0;
let slideshowTimerId = null;
let slideshowProgressIntervalId = null;
let slideshowIdleTimeout = null;
const SLIDESHOW_DELAY = 4500; // 4.5 segundos por diapositiva

// Transiciones aleatorias disponibles
const TRANSITION_EFFECTS = [
  { class: 'effect-fade', name: '✨ Desvanecimiento' },
  { class: 'effect-zoom-in', name: '🔍 Zoom Entrante' },
  { class: 'effect-zoom-out', name: '🔎 Zoom Saliente' },
  { class: 'effect-slide-left', name: '◀ Desplazamiento Izq.' },
  { class: 'effect-slide-right', name: '▶ Desplazamiento Der.' },
  { class: 'effect-slide-up', name: '▲ Desplazamiento Arriba' },
  { class: 'effect-rotate', name: '🔄 Rotación Dinámica' },
  { class: 'effect-blur', name: '🌫️ Desenfoque Suave' },
  { class: 'effect-flip', name: '🔄 Giro 3D' }
];

// Estado de rotación actual en el Lightbox
let currentRotation = 0;

// Almacenar el elemento que tenía el foco antes de abrir el modal (A11y)
let previousFocusedElement = null;

/**
 * Inicialización al cargar la página
 */
document.addEventListener('DOMContentLoaded', () => {
  fetchImages();
  setupListeners();
});

/**
 * Obtiene las imágenes desde el backend para el offset actual
 * @param {boolean} forceConventional Si se debe omitir el uso del prefetch precargado (ej. al ir hacia atrás)
 */
async function fetchImages(forceConventional = false) {
  if (isLoading) return;
  
  // Si ya tenemos el siguiente lote precargado en memoria y no forzamos la carga tradicional
  if (!forceConventional && nextImagesList) {
    isLoading = true;
    
    // Avanzar el offset al lote precargado
    offset += limit;
    imagesList = nextImagesList;
    nextImagesList = null; // Liberar buffer

    // Limpiar el DOM anterior para liberar memoria
    clearGridElements();

    // Renderizar el nuevo lote precargado
    renderGallery();
    
    // Actualizar barra de paginación e info
    updatePaginationControls();
    
    // Subir scroll al tope para iniciar la lectura del nuevo lote
    window.scrollTo({ top: 0, behavior: 'instant' });
    
    isLoading = false;
    
    // Disparar inmediatamente la precarga del siguiente lote en segundo plano
    prefetchNextChunk();
    return;
  }

  // Carga convencional de emergencia o de lote inicial
  isLoading = true;
  
  // Mostrar loaders adecuados en segundo plano
  if (offset === 0 && imagesList.length === 0) {
    loader.style.display = 'flex';
    masonryGrid.style.display = 'none';
  } else {
    infiniteLoader.style.display = 'flex';
  }

  try {
    const response = await fetch(`/api/images?limit=${limit}&offset=${offset}`);
    if (!response.ok) {
      throw new Error('Error al obtener la lista de imágenes');
    }
    
    const data = await response.json();
    
    // Ocultar loaders
    loader.style.display = 'none';
    infiniteLoader.style.display = 'none';

    if (data.images.length === 0) {
      if (offset === 0) {
        showEmptyState();
      }
      return;
    }

    totalImages = data.total;
    imagesList = data.images;

    // Limpiar el DOM anterior para liberar memoria
    clearGridElements();

    // Renderizar el nuevo lote
    renderGallery();
    
    // Actualizar barra de paginación e info
    updatePaginationControls();
    
    // Subir scroll al tope
    window.scrollTo({ top: 0, behavior: 'instant' });

    // Disparar inmediatamente la precarga del siguiente lote en segundo plano
    prefetchNextChunk();

  } catch (error) {
    console.error('Error cargando imágenes:', error);
    loader.style.display = 'none';
    infiniteLoader.style.display = 'none';
    if (offset === 0) {
      showEmptyState();
    }
  } finally {
    isLoading = false;
  }
}

/**
 * Precarga el siguiente lote de imágenes en memoria en segundo plano
 */
async function prefetchNextChunk() {
  const nextOffset = offset + limit;
  
  // Evitar prefetch si ya se está cargando, si el buffer está lleno o si ya no hay más fotos
  if (isPrefetching || nextImagesList || nextOffset >= totalImages) return;

  isPrefetching = true;
  try {
    const response = await fetch(`/api/images?limit=${limit}&offset=${nextOffset}`);
    if (response.ok) {
      const data = await response.json();
      nextImagesList = data.images;
    }
  } catch (error) {
    console.error('❌ Error al precargar el siguiente lote:', error.message);
  } finally {
    isPrefetching = false;
  }
}

/**
 * Limpia la grilla en el DOM y destruye Packery para recrearla limpiamente
 */
function clearGridElements() {
  if (packeryInstance) {
    packeryInstance.destroy();
    packeryInstance = null;
  }
  
  // Mantener solo el sizer de columnas
  const sizer = document.querySelector('.masonry-grid-sizer');
  masonryGrid.innerHTML = '';
  if (sizer) {
    masonryGrid.appendChild(sizer);
  } else {
    const newSizer = document.createElement('div');
    newSizer.className = 'masonry-grid-sizer';
    masonryGrid.appendChild(newSizer);
  }
}

/**
 * Muestra el estado vacío si no se encuentran imágenes
 */
function showEmptyState() {
  loader.style.display = 'none';
  infiniteLoader.style.display = 'none';
  masonryGrid.style.display = 'none';
  paginationBar.style.display = 'none';
  emptyMessage.style.display = 'flex';
}

/**
 * Renderiza la galería Masonry en el DOM
 */
function renderGallery() {
  masonryGrid.style.display = 'block';

  // Generador pseudo-aleatorio determinista para asignar anchos variables
  const getHashCode = (str) => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    return Math.abs(hash);
  };

  imagesList.forEach((img, idx) => {
    const item = document.createElement('div');
    item.className = 'masonry-grid-item';
    
    // Determinar si el elemento será de triple, doble o simple ancho
    // Para que la última fila visual quede nivelada y prolija, las últimas 12 imágenes del lote se fuerzan a ser de 1 columna (ancho simple)
    const hash = getHashCode(img.url);
    const isNearEnd = (idx >= imagesList.length - 12);
    
    if (!isNearEnd && hash % 19 === 0) {
      item.classList.add('grid-item-triple');
    } else if (!isNearEnd && hash % 9 === 0) {
      item.classList.add('grid-item-double');
    }

    const card = document.createElement('div');
    card.className = 'masonry-card';
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', `Ver imagen ${img.name}`);

    const imageEl = document.createElement('img');
    imageEl.src = img.url;
    imageEl.alt = `Imagen: ${img.name}`;
    imageEl.loading = 'lazy';

    imageEl.addEventListener('load', () => {
      imageEl.classList.add('loaded');
      if (packeryInstance) {
        packeryInstance.layout();
      }
    });

    const overlay = document.createElement('div');
    overlay.className = 'masonry-overlay';

    const overlayTop = document.createElement('div');
    overlayTop.className = 'overlay-top';

    const extLink = document.createElement('a');
    extLink.href = img.url;
    extLink.target = '_blank';
    extLink.className = 'btn-external-link';
    extLink.title = 'Abrir en pestaña nueva';
    extLink.innerHTML = '↗';
    extLink.addEventListener('click', (e) => e.stopPropagation());

    overlayTop.appendChild(extLink);

    const overlayBottom = document.createElement('div');
    overlayBottom.className = 'overlay-bottom';

    const badge = document.createElement('span');
    badge.className = 'image-name-badge';
    badge.textContent = img.name;

    overlayBottom.appendChild(badge);
    overlay.appendChild(overlayTop);
    overlay.appendChild(overlayBottom);

    card.appendChild(imageEl);
    card.appendChild(overlay);
    item.appendChild(card);
    masonryGrid.appendChild(item);

    card.addEventListener('click', () => openPhotoLightbox(idx, card));
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openPhotoLightbox(idx, card);
      }
    });
  });

  // Inicializar Packery para este lote
  imagesLoaded(masonryGrid, () => {
    packeryInstance = new Packery(masonryGrid, {
      itemSelector: '.masonry-grid-item',
      columnWidth: '.masonry-grid-sizer',
      percentPosition: true,
      gutter: 6
    });

    // Restablecer el scroll al tope de la pantalla al cambiar de página
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
}

/**
 * Actualiza el estado y etiquetas de los botones de paginación
 */
function updatePaginationControls() {
  paginationBar.style.display = 'flex';
  
  const startNum = offset + 1;
  const endNum = Math.min(offset + imagesList.length, totalImages);
  
  pageInfoLabel.textContent = `Fotos ${startNum} - ${endNum} de ${totalImages}`;
  
  prevPageBtn.disabled = (offset === 0);
  nextPageBtn.disabled = (offset + limit >= totalImages);
}

/**
 * Carga el siguiente lote de imágenes
 */
function loadNextChunk() {
  if (offset + limit < totalImages) {
    fetchImages(false);
  }
}

/**
 * Carga el lote anterior de imágenes
 */
function loadPrevChunk() {
  if (offset - limit >= 0) {
    offset -= limit;
    nextImagesList = null; // Invalida el prefetch ya que cambiamos la dirección
    fetchImages(true); // Fuerza la carga convencional
  }
}

/**
 * Abre el visualizador Lightbox
 * @param {number} index Índice dentro del lote actual
 * @param {HTMLElement} triggerElement Elemento que activó el modal
 */
function openPhotoLightbox(index, triggerElement) {
  previousFocusedElement = triggerElement;
  currentPhotoIndex = index;
  
  updateLightboxContent();

  lightboxModal.classList.add('active');
  lightboxModal.setAttribute('aria-hidden', 'false');
  lightboxCloseBtn.focus();
}

/**
 * Actualiza el contenido del visor Lightbox
 */
function updateLightboxContent() {
  const currentImg = imagesList[currentPhotoIndex];
  if (!currentImg) return;

  // Reiniciar rotación al cambiar de imagen
  currentRotation = 0;
  lightboxImg.style.transform = 'none';

  lightboxImg.classList.remove('loaded');
  
  lightboxImg.src = currentImg.url;
  lightboxImg.alt = `Vista ampliada de: ${currentImg.name}`;
  
  lightboxIndexLabel.textContent = `Foto ${currentPhotoIndex + 1} de ${imagesList.length} (Lote actual)`;
  lightboxExternalLink.href = currentImg.url;

  lightboxImg.onload = () => {
    lightboxImg.classList.add('loaded');
  };
}

/**
 * Cierra la vista Lightbox y devuelve el foco
 */
function closePhotoLightbox() {
  lightboxModal.classList.remove('active');
  lightboxModal.setAttribute('aria-hidden', 'true');
  
  if (previousFocusedElement) {
    previousFocusedElement.focus();
  }
}

/**
 * Navega por las imágenes del visor
 * @param {number} direction -1 para anterior, 1 para siguiente
 */
function navigateLightbox(direction) {
  if (imagesList.length <= 1) return;
  currentPhotoIndex = (currentPhotoIndex + direction + imagesList.length) % imagesList.length;
  updateLightboxContent();
}

/**
 * Solicita al servidor mover la imagen actual a la papelera (Borradas)
 */
async function deleteCurrentImage() {
  const currentImg = imagesList[currentPhotoIndex];
  if (!currentImg) return;

  const confirmacion = confirm(`¿Estás seguro de que querés mover la foto "${currentImg.name}" a la papelera de Borradas?`);
  if (!confirmacion) return;

  lightboxDeleteBtn.disabled = true;
  const originalText = lightboxDeleteBtn.innerHTML;
  lightboxDeleteBtn.innerHTML = '<span>⏳</span> Borrando...';

  try {
    const response = await fetch('/api/delete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ relativePath: currentImg.relativePath })
    });

    const data = await response.json();

    if (response.ok && data.success) {
      closePhotoLightbox();
      // Recargar el lote actual para refrescar la grilla y traer nuevas fotos si corresponde
      fetchImages(true);
    } else {
      alert(`Error: ${data.error || 'No se pudo borrar la imagen.'}`);
    }
  } catch (error) {
    console.error('❌ Error de conexión al borrar imagen:', error);
    alert('Error de conexión con el servidor. No se pudo borrar la imagen.');
  } finally {
    lightboxDeleteBtn.disabled = false;
    lightboxDeleteBtn.innerHTML = originalText;
  }
}

/**
 * Rota la imagen actual 90 grados en el sentido de las agujas del reloj y la guarda en disco
 */
async function rotateCurrentImage() {
  const currentImg = imagesList[currentPhotoIndex];
  if (!currentImg) return;

  // Deshabilitar botón temporalmente para evitar doble clic y procesamiento concurrente
  lightboxRotateBtn.disabled = true;
  const originalText = lightboxRotateBtn.innerHTML;
  lightboxRotateBtn.innerHTML = '<span>⏳</span> Rotando...';

  // 1. Rotación visual instantánea en el frontend para buena UX
  currentRotation = (currentRotation + 90) % 360;
  
  if (currentRotation % 180 !== 0) {
    const imgWidth = lightboxImg.naturalWidth || lightboxImg.clientWidth || 1;
    const imgHeight = lightboxImg.naturalHeight || lightboxImg.clientHeight || 1;
    const wrapper = document.querySelector('.lightbox-image-wrapper');
    const wrapperWidth = wrapper.clientWidth || window.innerWidth * 0.8;
    const wrapperHeight = wrapper.clientHeight || window.innerHeight * 0.8;
    
    const scaleX = wrapperHeight / imgWidth;
    const scaleY = wrapperWidth / imgHeight;
    const scale = Math.min(scaleX, scaleY, 1);
    
    lightboxImg.style.transform = `rotate(${currentRotation}deg) scale(${scale})`;
  } else {
    lightboxImg.style.transform = `rotate(${currentRotation}deg) scale(1)`;
  }

  // 2. Guardar físicamente en el disco mediante el backend
  try {
    const response = await fetch('/api/rotate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ relativePath: currentImg.relativePath, degrees: 90 })
    });

    const data = await response.json();

    if (response.ok && data.success) {
      // 3. Cuando se guarda exitosamente:
      // Reiniciamos rotación visual y recargamos la imagen con un query string para evitar la caché
      currentRotation = 0;
      lightboxImg.style.transform = 'none';
      
      const uniqueUrl = currentImg.url + '?t=' + Date.now();
      lightboxImg.src = uniqueUrl;
      lightboxExternalLink.href = uniqueUrl;
    } else {
      alert(`Error: ${data.error || 'No se pudo guardar la rotación en el disco.'}`);
      // Revertir rotación en el cliente si falla
      currentRotation = (currentRotation - 90 + 360) % 360;
      lightboxImg.style.transform = currentRotation === 0 ? 'none' : `rotate(${currentRotation}deg)`;
    }
  } catch (error) {
    console.error('❌ Error de conexión al rotar imagen:', error);
    alert('Error de conexión con el servidor. No se pudo guardar la rotación.');
    // Revertir rotación
    currentRotation = (currentRotation - 90 + 360) % 360;
    lightboxImg.style.transform = currentRotation === 0 ? 'none' : `rotate(${currentRotation}deg)`;
  } finally {
    lightboxRotateBtn.disabled = false;
    lightboxRotateBtn.innerHTML = originalText;
  }
}

/**
 * ==========================================================================
 * Funciones de la Presentación de Fotos (Slideshow)
 * ==========================================================================
 */

/**
 * Genera un mazo completo de índices mezclados (Fisher-Yates) para reproducción infinita sin repeticiones cercanas
 */
function buildShuffledDeck() {
  if (slideshowImagesAll.length === 0) return;
  
  slideshowShuffleDeck = Array.from({ length: slideshowImagesAll.length }, (_, i) => i);

  for (let i = slideshowShuffleDeck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [slideshowShuffleDeck[i], slideshowShuffleDeck[j]] = [slideshowShuffleDeck[j], slideshowShuffleDeck[i]];
  }

  // Evitar repetir inmediatamente la foto que se está mostrando actualmente
  if (slideshowShuffleDeck.length > 1 && slideshowShuffleDeck[0] === slideshowCurrentIndex) {
    const lastIndex = slideshowShuffleDeck.length - 1;
    [slideshowShuffleDeck[0], slideshowShuffleDeck[lastIndex]] = [slideshowShuffleDeck[lastIndex], slideshowShuffleDeck[0]];
  }

  slideshowDeckPointer = 0;
}

/**
 * Refresca la lista completa de fotos en segundo plano sin interrumpir la reproducción actual
 */
async function refreshSlideshowImagesAsync() {
  try {
    const response = await fetch('/api/images?limit=10000');
    if (response.ok) {
      const data = await response.json();
      if (data.images && data.images.length > 0) {
        slideshowImagesAll = data.images;
      }
    }
  } catch (err) {
    // Falla silenciosa si no hay red
  }
}

/**
 * Inicia la presentación de fotos a pantalla completa
 */
async function startSlideshow() {
  if (imagesList.length === 0) {
    alert('No hay fotos disponibles para iniciar la presentación.');
    return;
  }

  previousFocusedElement = document.activeElement;
  
  // Cargar lista completa de imágenes para la presentación
  try {
    const response = await fetch('/api/images?limit=10000');
    if (response.ok) {
      const data = await response.json();
      if (data.images && data.images.length > 0) {
        slideshowImagesAll = data.images;
      } else {
        slideshowImagesAll = [...imagesList];
      }
    } else {
      slideshowImagesAll = [...imagesList];
    }
  } catch (err) {
    slideshowImagesAll = [...imagesList];
  }

  slideshowCurrentIndex = 0;
  isSlideshowActive = true;
  isSlideshowPlaying = true;
  slideshowActiveSlot = 'A';

  // Inicializar mazo si está en modo aleatorio
  if (isSlideshowShuffle) {
    buildShuffledDeck();
    slideshowCurrentIndex = slideshowShuffleDeck[0];
    slideshowDeckPointer = 1;
  }

  slideshowModal.classList.add('active');
  slideshowModal.setAttribute('aria-hidden', 'false');
  slideshowCloseBtn.focus();

  slideshowShuffleBtn.classList.toggle('active', isSlideshowShuffle);
  slideshowPlayPauseBtn.innerHTML = '⏸️';

  displaySlideshowSlide(true);
  resetSlideshowTimer();
  setupSlideshowIdleDetector();
}

/**
 * Muestra la diapositiva actual en el slot activo con una transición aleatoria
 * @param {boolean} isFirstSlide Si es la primera diapositiva de la sesión
 */
function displaySlideshowSlide(isFirstSlide = false) {
  if (!isSlideshowActive || slideshowImagesAll.length === 0) return;

  const currentImgData = slideshowImagesAll[slideshowCurrentIndex];
  if (!currentImgData) return;

  // Seleccionar efecto aleatorio
  const randomEffect = TRANSITION_EFFECTS[Math.floor(Math.random() * TRANSITION_EFFECTS.length)];

  const incomingImg = slideshowActiveSlot === 'A' ? slideshowImgA : slideshowImgB;
  const outgoingImg = slideshowActiveSlot === 'A' ? slideshowImgB : slideshowImgA;

  incomingImg.className = 'slideshow-img';
  incomingImg.src = currentImgData.url;
  incomingImg.alt = `Foto de presentación: ${currentImgData.name}`;

  if (isFirstSlide) {
    incomingImg.classList.add('active', 'effect-fade');
  } else {
    incomingImg.classList.add('active', randomEffect.class);
  }

  outgoingImg.classList.remove('active');

  slideshowCounter.textContent = `Foto ${slideshowCurrentIndex + 1} de ${slideshowImagesAll.length} ♾️`;
  slideshowEffectBadge.textContent = randomEffect.name;
  slideshowExternalLink.href = currentImgData.url;

  slideshowActiveSlot = (slideshowActiveSlot === 'A') ? 'B' : 'A';
}

/**
 * Avanza o retrocede en la presentación de forma infinita (endless loop)
 * @param {number} direction 1 para siguiente, -1 para anterior
 */
function navigateSlideshow(direction = 1) {
  if (slideshowImagesAll.length === 0) return;

  if (isSlideshowShuffle && direction === 1) {
    // Si se completó el mazo completo, lo regeneramos y sincronizamos nuevas fotos del disco
    if (slideshowShuffleDeck.length === 0 || slideshowDeckPointer >= slideshowShuffleDeck.length) {
      buildShuffledDeck();
      refreshSlideshowImagesAsync();
    }
    
    slideshowCurrentIndex = slideshowShuffleDeck[slideshowDeckPointer];
    slideshowDeckPointer++;
  } else {
    // Modo secuencial continuo e infinito (wrap-around)
    slideshowCurrentIndex = (slideshowCurrentIndex + direction + slideshowImagesAll.length) % slideshowImagesAll.length;
    
    // Al dar la vuelta completa, refrescar en segundo plano fotos agregadas al disco
    if (slideshowCurrentIndex === 0 && direction === 1) {
      refreshSlideshowImagesAsync();
    }
  }

  displaySlideshowSlide(false);
  if (isSlideshowPlaying) {
    resetSlideshowTimer();
  }
}

/**
 * Alterna reproducción / pausa de la presentación
 */
function togglePlayPauseSlideshow() {
  isSlideshowPlaying = !isSlideshowPlaying;
  slideshowPlayPauseBtn.innerHTML = isSlideshowPlaying ? '⏸️' : '▶️';

  if (isSlideshowPlaying) {
    navigateSlideshow(1);
  } else {
    clearSlideshowTimers();
  }
}

/**
 * Alterna el modo de orden aleatorio (Shuffle)
 */
function toggleShuffleSlideshow() {
  isSlideshowShuffle = !isSlideshowShuffle;
  slideshowShuffleBtn.classList.toggle('active', isSlideshowShuffle);
}

/**
 * Reinicia el temporizador de diapositivas y la barra de progreso
 */
function resetSlideshowTimer() {
  clearSlideshowTimers();

  if (!isSlideshowPlaying) return;

  const startTime = Date.now();
  
  slideshowProgressIntervalId = setInterval(() => {
    const elapsed = Date.now() - startTime;
    const progress = Math.min((elapsed / SLIDESHOW_DELAY) * 100, 100);
    slideshowProgressFill.style.width = `${progress}%`;
  }, 50);

  slideshowTimerId = setTimeout(() => {
    navigateSlideshow(1);
  }, SLIDESHOW_DELAY);
}

/**
 * Limpia los temporizadores del slideshow
 */
function clearSlideshowTimers() {
  if (slideshowTimerId) clearTimeout(slideshowTimerId);
  if (slideshowProgressIntervalId) clearInterval(slideshowProgressIntervalId);
  slideshowProgressFill.style.width = '0%';
}

/**
 * Cierra la presentación de diapositivas
 */
function stopSlideshow() {
  isSlideshowActive = false;
  isSlideshowPlaying = false;
  clearSlideshowTimers();

  if (slideshowIdleTimeout) clearTimeout(slideshowIdleTimeout);

  slideshowModal.classList.remove('active', 'idle');
  slideshowModal.setAttribute('aria-hidden', 'true');

  if (previousFocusedElement) {
    previousFocusedElement.focus();
  }
}

/**
 * Manejador de inactividad de mouse para ocultar controles
 */
function setupSlideshowIdleDetector() {
  const resetIdleTimer = () => {
    slideshowModal.classList.remove('idle');
    if (slideshowIdleTimeout) clearTimeout(slideshowIdleTimeout);
    slideshowIdleTimeout = setTimeout(() => {
      if (isSlideshowActive && isSlideshowPlaying) {
        slideshowModal.classList.add('idle');
      }
    }, 3000);
  };

  slideshowModal.addEventListener('mousemove', resetIdleTimer);
  slideshowModal.addEventListener('click', resetIdleTimer);
  resetIdleTimer();
}

/**
 * Configura los eventos e interacciones del Lightbox, Slideshow, Botones y Scroll Infinito
 */
function setupListeners() {
  // Paginación manual por botones
  prevPageBtn.addEventListener('click', loadPrevChunk);
  nextPageBtn.addEventListener('click', loadNextChunk);

  // Iniciar presentación
  btnSlideshowFloat.addEventListener('click', startSlideshow);

  // Controles de la presentación
  slideshowCloseBtn.addEventListener('click', stopSlideshow);
  slideshowPlayPauseBtn.addEventListener('click', togglePlayPauseSlideshow);
  slideshowPrevBtn.addEventListener('click', () => navigateSlideshow(-1));
  slideshowNextBtn.addEventListener('click', () => navigateSlideshow(1));
  slideshowShuffleBtn.addEventListener('click', toggleShuffleSlideshow);

  // Navegación de Lightbox
  lightboxPrevBtn.addEventListener('click', () => navigateLightbox(-1));
  lightboxNextBtn.addEventListener('click', () => navigateLightbox(1));
  
  // Acción de rotar
  lightboxRotateBtn.addEventListener('click', rotateCurrentImage);
  
  // Acción de borrar
  lightboxDeleteBtn.addEventListener('click', deleteCurrentImage);
  
  // Cerrar modal
  lightboxCloseBtn.addEventListener('click', closePhotoLightbox);
  
  // Cerrar al hacer clic fuera del wrapper de la imagen o del panel
  lightboxModal.addEventListener('click', (e) => {
    const clickedInteractive = e.target.closest('.lightbox-img') || 
                               e.target.closest('.lightbox-nav-btn') || 
                               e.target.closest('.lightbox-info-bar');
    if (!clickedInteractive) {
      closePhotoLightbox();
    }
  });

  // Manejo de teclado (A11y)
  document.addEventListener('keydown', (e) => {
    // Teclado en Slideshow
    if (slideshowModal.classList.contains('active')) {
      if (e.key === 'Escape') {
        stopSlideshow();
      } else if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        togglePlayPauseSlideshow();
      } else if (e.key === 'ArrowRight') {
        navigateSlideshow(1);
      } else if (e.key === 'ArrowLeft') {
        navigateSlideshow(-1);
      }
      return;
    }

    // Teclado en Lightbox
    if (lightboxModal.classList.contains('active')) {
      if (e.key === 'Escape') {
        closePhotoLightbox();
      } else if (e.key === 'ArrowRight') {
        navigateLightbox(1);
      } else if (e.key === 'ArrowLeft') {
        navigateLightbox(-1);
      } else if (e.key === 'Tab') {
        const focusableElements = [lightboxCloseBtn, lightboxPrevBtn, lightboxNextBtn, lightboxExternalLink, lightboxRotateBtn, lightboxDeleteBtn];
        const activeEl = document.activeElement;
        
        const firstEl = focusableElements[0];
        const lastEl = focusableElements[focusableElements.length - 1];

        if (e.shiftKey) {
          if (activeEl === firstEl) {
            lastEl.focus();
            e.preventDefault();
          }
        } else {
          if (activeEl === lastEl) {
            firstEl.focus();
            e.preventDefault();
          }
        }
      }
    }
  });

  // Listener para avanzar automáticamente de página al llegar al fondo
  window.addEventListener('scroll', () => {
    if (isLoading || (offset + limit >= totalImages)) return;

    // Cargar siguiente lote si estamos a menos de 100px del fondo de la pantalla
    if ((window.innerHeight + window.scrollY) >= (document.documentElement.scrollHeight - 100)) {
      loadNextChunk();
    }
  });
}
