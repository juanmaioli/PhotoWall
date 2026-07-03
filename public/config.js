/**
 * PhotoWall - Lógica interactiva de configuración (es_AR)
 */

const configForm = document.getElementById('configForm');
const imagesDirInput = document.getElementById('imagesDirInput');
const submitBtn = document.getElementById('submitBtn');
const statusAlert = document.getElementById('statusAlert');

// Obtener la configuración actual al cargar la pantalla
document.addEventListener('DOMContentLoaded', fetchCurrentConfig);

/**
 * Obtiene la configuración activa del servidor
 */
async function fetchCurrentConfig() {
  try {
    const response = await fetch('/api/config');
    if (response.ok) {
      const data = await response.json();
      if (data.IMAGES_DIR) {
        imagesDirInput.value = data.IMAGES_DIR;
      }
    }
  } catch (error) {
    console.error('❌ Error al obtener la configuración actual:', error);
  }
}

// Escuchar envío del formulario
configForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const imagesDir = imagesDirInput.value.trim();
  if (!imagesDir) return;

  // Cambiar estado visual a cargando
  submitBtn.disabled = true;
  submitBtn.innerHTML = '<span>Guardando...</span>';
  
  statusAlert.style.display = 'none';
  statusAlert.className = 'alert';

  try {
    const response = await fetch('/api/config', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ IMAGES_DIR: imagesDir })
    });

    const data = await response.json();

    if (response.ok && data.success) {
      showStatus('✅ Configuración guardada con éxito. Los cambios se aplicaron en caliente.', 'success');
      imagesDirInput.value = data.config.IMAGES_DIR;
    } else {
      showStatus(`❌ Error: ${data.error || 'No se pudo guardar la configuración.'}`, 'error');
    }
  } catch (error) {
    console.error('❌ Error al enviar configuración:', error);
    showStatus('❌ Error de conexión con el servidor. Intentalo de nuevo.', 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = '<span>Guardar Cambios</span>';
  }
});

/**
 * Muestra alertas visuales de estado
 * @param {string} message Mensaje a mostrar
 * @param {'success'|'error'} type Tipo de alerta
 */
function showStatus(message, type) {
  statusAlert.textContent = message;
  statusAlert.style.display = 'block';
  statusAlert.className = `alert alert-${type}`;
}
