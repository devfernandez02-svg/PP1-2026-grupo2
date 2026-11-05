/* ══════════════════════════════════════════════
   CONFIGURAR ASISTENCIA (Pantalla 2)
   Carga los días guardados del empleado, valida la
   selección, la guarda (Api.Asistencia) y navega a la
   Pantalla 3 con los días elegidos en la URL.
   ══════════════════════════════════════════════ */

// Ruta de la pantalla destino. Si tus HTML están en carpetas
// distintas, cambiá SOLO esta línea (ej: '/frontend/pages/...').
const RUTA_PEDIDO = 'Pantalla_3-registrar-pedido.html';

const checkboxesDias = document.querySelectorAll('.day-input');

// Se busca por id y, si el HTML es una versión anterior sin ids,
// por clase. Así el script no se rompe por una diferencia de HTML.
const btnConfirmar = document.querySelector('#btn-confirmar, .btn-confirm');
const btnCancelar = document.querySelector('#btn-cancelar, .btn-cancel');

// Si el HTML no trae el <p> del mensaje, se crea desde JS.
let mensajeError = document.querySelector('#mensaje-error');
if (!mensajeError) {
  mensajeError = document.createElement('p');
  mensajeError.id = 'mensaje-error';
  mensajeError.className = 'mensaje-error-dias';
  mensajeError.setAttribute('role', 'alert');
  mensajeError.hidden = true;
  document.querySelector('.days-grid').after(mensajeError);
}

// Personaliza el saludo con el nombre del usuario logueado.
const usuarioActual = Sesion.usuario();
if (usuarioActual) {
  const primerNombre = usuarioActual.nombre.split(' ')[0];
  document.querySelector('.welcome').textContent = `BIENVENIDO, ${primerNombre.toUpperCase()}!`;
}

// El id de cada checkbox (lunes, martes, miercoles...) coincide con el
// campo "dia" que devuelve /api/menu, así que se usa directamente como valor.
// Se recorre en orden del DOM, por lo que los días quedan Lunes → Sábado.
function obtenerDiasSeleccionados() {
  return Array.from(checkboxesDias)
    .filter(checkbox => checkbox.checked)
    .map(checkbox => checkbox.id);
}

function mostrarError(texto) {
  mensajeError.textContent = texto;
  mensajeError.hidden = false;
}

function ocultarError() {
  mensajeError.hidden = true;
  mensajeError.textContent = '';
}

// URL y URLSearchParams se encargan de codificar el parámetro correctamente.
function construirUrlPedido(dias) {
  const url = new URL(RUTA_PEDIDO, window.location.href);
  url.searchParams.set('dias', dias.join(','));
  return url.toString();
}

// Marca los días que el empleado guardó la última vez (GET /api/asistencia).
// defaultChecked también se actualiza: así "Cancelar" vuelve a este estado.
async function cargarAsistenciaGuardada() {
  try {
    const dias = await Api.Asistencia.obtener();
    if (!dias) return; // nunca configuró: queda el valor por defecto del HTML

    checkboxesDias.forEach(checkbox => {
      checkbox.checked = dias.includes(checkbox.id);
      checkbox.defaultChecked = checkbox.checked;
    });
  } catch (error) {
    console.error('No se pudo cargar la asistencia guardada:', error);
  }
}

/* ── Eventos ── */

btnConfirmar.addEventListener('click', async (evento) => {
  evento.preventDefault(); // el <a href="#"> no debe navegar por sí solo

  const dias = obtenerDiasSeleccionados();

  // Validación: sin días de asistencia no se generan pedidos (CU Configurar asistencia).
  if (dias.length === 0) {
    mostrarError('Seleccioná al menos un día para continuar. Sin días de asistencia no se generarán pedidos.');
    return;
  }

  btnConfirmar.classList.add('esta-cargando');
  try {
    await Api.Asistencia.guardar(dias); // PUT /api/asistencia
    window.location.href = construirUrlPedido(dias);
  } catch (error) {
    mostrarError(error.message);
    btnConfirmar.classList.remove('esta-cargando');
  }
});

// Cancelar: vuelve cada casilla al último estado guardado
// (o al del HTML si nunca guardó) sin recargar la página.
btnCancelar.addEventListener('click', (evento) => {
  evento.preventDefault();
  checkboxesDias.forEach(checkbox => {
    checkbox.checked = checkbox.defaultChecked;
  });
  ocultarError();
});

// Apenas el usuario toca un día, desaparece el mensaje de error.
checkboxesDias.forEach(checkbox => {
  checkbox.addEventListener('change', ocultarError);
});

if (Sesion.autorizado) cargarAsistenciaGuardada();
