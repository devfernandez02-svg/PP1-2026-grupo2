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

/* ── Semana que se configura y fecha de cada día ──
   Es la semana de PEDIDO (la próxima, lunes a sábado): la misma que guarda
   el backend (Semana.lunesDePedido) y para la que se arma el pedido en la Pantalla 3. */
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
  'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS_SEMANA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

// "2026-11-16" -> "16/nov"
function fechaCorta(iso) {
  const fecha = Utils.desdeISO(iso);
  return `${fecha.getDate()}/${MESES_CORTOS[fecha.getMonth()]}`;
}

function mostrarSemana() {
  const semana = Utils.semanaDePedido();
  const inicio = Utils.desdeISO(semana.lunes);
  const fin = Utils.desdeISO(semana.sabado);
  const hoy = new Date();

  const rango = inicio.getMonth() === fin.getMonth()
    ? `${inicio.getDate()} al ${fin.getDate()} de ${MESES[fin.getMonth()]}`
    : `${inicio.getDate()} de ${MESES[inicio.getMonth()]} al ${fin.getDate()} de ${MESES[fin.getMonth()]}`;

  document.querySelector('#semana-titulo').textContent = `Semana del ${rango} de ${fin.getFullYear()}`;
  document.querySelector('#semana-detalle').textContent =
    `Es la próxima semana, para la que se hacen los pedidos. Hoy es ${DIAS_SEMANA[hoy.getDay()]} ${fechaCorta(Utils.fechaISO(hoy))}.`;

  document.querySelectorAll('[data-fecha-de]').forEach(span => {
    const iso = semana[span.dataset.fechaDe];
    if (iso) span.textContent = fechaCorta(iso);
  });

  bloquearDiasPasados(semana);
}

// Un día que ya pasó queda en rojo, no se puede elegir y al pasar el mouse explica por qué.
// (Hoy todavía se puede elegir.)
function bloquearDiasPasados(semana) {
  const hoyISO = Utils.fechaISO();
  checkboxesDias.forEach(checkbox => {
    const iso = semana[checkbox.id];
    const label = document.querySelector(`label[for="${checkbox.id}"]`);
    if (!iso || !label || iso >= hoyISO) return;

    checkbox.checked = false;
    checkbox.disabled = true;
    label.classList.add('day-label--pasado');
    label.dataset.tooltip = `No se puede elegir: el ${fechaCorta(iso)} ya pasó`;
    label.setAttribute('aria-disabled', 'true');
  });
}

// Un día feriado también queda en rojo, con la etiqueta "Feriado", y no se puede elegir.
// Los feriados los carga el administrador (Pantalla 8); si la consulta falla, la
// pantalla sigue funcionando igual (el backend vuelve a validar en la Pantalla 3).
async function bloquearFeriados() {
  let lista;
  try {
    lista = await Api.Feriados.listar(); // GET /api/feriados -> [{ fecha, motivo }]
  } catch (error) {
    console.warn('No se pudieron cargar los feriados:', error);
    return;
  }

  const feriados = new Map(lista.map(f => [String(f.fecha), f.motivo]));
  const semana = Utils.semanaDePedido();
  let huboCambios = false;

  checkboxesDias.forEach(checkbox => {
    const iso = semana[checkbox.id];
    const label = document.querySelector(`label[for="${checkbox.id}"]`);
    if (!iso || !label || !feriados.has(iso) || checkbox.disabled) return;

    if (checkbox.checked) huboCambios = true;
    checkbox.checked = false;
    checkbox.disabled = true;
    label.classList.add('day-label--feriado');

    const etiqueta = document.createElement('span');
    etiqueta.className = 'day-feriado';
    etiqueta.textContent = 'Feriado';
    label.appendChild(etiqueta);

    const motivo = feriados.get(iso);
    label.dataset.tooltip = `No se puede elegir: el ${fechaCorta(iso)} es feriado` +
      (motivo ? ` (${motivo})` : '');
    label.setAttribute('aria-disabled', 'true');
  });

  // Si el borrador tenía marcado un día que resultó feriado, se actualiza.
  if (huboCambios) guardarBorrador();
}

mostrarSemana();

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

/* ── Selección en curso (borrador local) ──
   La pantalla arranca con todos los días en gris. Lo que el usuario va tocando
   se guarda al instante en localStorage (es sincrónico: ni un F5 inmediato lo
   pierde, y funciona sin conexión). Es por usuario y por semana de pedido, así
   no se mezcla con otra persona en la misma PC ni con una semana vieja.
   Se borra al confirmar (ya quedó guardado en el servidor) o al cancelar. */
const PREFIJO_BORRADOR = 'aromas_asistencia_borrador_';

function claveBorrador() {
  const usuario = Sesion.usuario();
  return PREFIJO_BORRADOR + (usuario && usuario.id != null ? usuario.id : 'anonimo');
}

function semanaActual() {
  return Utils.semanaDePedido().lunes;
}

function guardarBorrador() {
  try {
    localStorage.setItem(claveBorrador(), JSON.stringify({
      semana: semanaActual(),
      dias: obtenerDiasSeleccionados(),
      guardado: Date.now()
    }));
  } catch (error) {
    console.warn('No se pudo guardar la selección de días:', error);
  }
}

function borrarBorrador() {
  try {
    localStorage.removeItem(claveBorrador());
  } catch (error) { /* nada que hacer */ }
}

function restaurarBorrador() {
  let borrador = null;
  try {
    borrador = JSON.parse(localStorage.getItem(claveBorrador()));
  } catch (error) { /* borrador ilegible: se ignora */ }

  if (!borrador || borrador.semana !== semanaActual() || !Array.isArray(borrador.dias)) {
    borrarBorrador();
    return;
  }
  checkboxesDias.forEach(checkbox => {
    // Un día que ya pasó no se recupera aunque estuviera en el borrador
    checkbox.checked = !checkbox.disabled && borrador.dias.includes(checkbox.id);
  });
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
    borrarBorrador();                   // ya quedó en el servidor
    window.location.href = construirUrlPedido(dias);
  } catch (error) {
    mostrarError(error.message);
    btnConfirmar.classList.remove('esta-cargando');
  }
});

// Cancelar: deselecciona todos los días (vuelven a gris) sin recargar la página.
// No guarda nada: lo guardado solo cambia al apretar "Confirmar".
btnCancelar.addEventListener('click', (evento) => {
  evento.preventDefault();
  checkboxesDias.forEach(checkbox => {
    checkbox.checked = false;
  });
  borrarBorrador();
  ocultarError();
});

// Cada día que se toca se guarda al instante y desaparece el mensaje de error.
checkboxesDias.forEach(checkbox => {
  checkbox.addEventListener('change', () => {
    guardarBorrador();
    ocultarError();
  });
});

// Arranca todo en gris; si había una selección en curso, se recupera.
checkboxesDias.forEach(checkbox => {
  checkbox.checked = false;
});
if (Sesion.autorizado) {
  restaurarBorrador();
  bloquearFeriados(); // después del borrador: si un día guardado es feriado, se desmarca
}
