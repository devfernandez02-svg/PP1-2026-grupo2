/* ══════════════════════════════════════════════
   CALENDARIO DE FERIADOS (Pantalla 8 · Administrador)
   GET    /api/feriados          -> lista de feriados
   PUT    /api/feriados/{fecha}  -> marca/actualiza un feriado
   DELETE /api/feriados/{fecha}  -> vuelve a ser día hábil
   ══════════════════════════════════════════════ */

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
  'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const tablaCalendario = document.querySelector('#tabla-calendario');
const tituloMes = document.querySelector('#titulo-mes');
const formFeriado = document.querySelector('#form-feriado');
const inputFecha = document.querySelector('#fecha');
const inputMotivo = document.querySelector('#motivo');
const radiosEstado = document.querySelectorAll('input[name="estado"]');
const botonGuardar = formFeriado.querySelector('.btn-guardar');

// Estado de la pantalla
const hoy = new Date();
let anioVisible = hoy.getFullYear();
let mesVisible = hoy.getMonth();      // 0 = enero
let fechaSeleccionada = null;         // "2026-08-17"
let feriados = new Map();             // fecha -> motivo

/* ══════════════════════════════════════════════
   RENDER DEL MES
   ══════════════════════════════════════════════ */
function crearCeldaVacia() {
  const celda = document.createElement('div');
  celda.className = 'dia vacio';
  return celda;
}

function crearBotonDia(fecha, columna) {
  const iso = Utils.fechaISO(fecha);
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'dia';
  boton.dataset.fecha = iso;
  boton.textContent = fecha.getDate();

  if (columna >= 5) boton.classList.add('fin-semana');
  if (feriados.has(iso)) {
    boton.classList.add('feriado');
    boton.title = feriados.get(iso);
  }
  if (iso === fechaSeleccionada) boton.classList.add('seleccionado');

  boton.setAttribute('aria-label', `${Utils.formatearFecha(iso)}${feriados.has(iso) ? ', feriado: ' + feriados.get(iso) : ''}`);
  return boton;
}

function renderMes() {
  // Se borran solo los días: los 7 encabezados (.nombre-dia) quedan
  tablaCalendario.querySelectorAll('.dia').forEach(celda => celda.remove());

  tituloMes.textContent = `${MESES[mesVisible].toUpperCase()} ${anioVisible}`;

  const primerDia = new Date(anioVisible, mesVisible, 1);
  const diasDelMes = new Date(anioVisible, mesVisible + 1, 0).getDate();
  // getDay(): 0 = domingo. El calendario empieza en lunes.
  const espaciosIniciales = (primerDia.getDay() + 6) % 7;

  const fragmento = document.createDocumentFragment();
  for (let i = 0; i < espaciosIniciales; i++) fragmento.appendChild(crearCeldaVacia());

  for (let dia = 1; dia <= diasDelMes; dia++) {
    const columna = (espaciosIniciales + dia - 1) % 7;
    fragmento.appendChild(crearBotonDia(new Date(anioVisible, mesVisible, dia), columna));
  }

  const totalCeldas = espaciosIniciales + diasDelMes;
  const espaciosFinales = (7 - (totalCeldas % 7)) % 7;
  for (let i = 0; i < espaciosFinales; i++) fragmento.appendChild(crearCeldaVacia());

  tablaCalendario.appendChild(fragmento);
}

/* ══════════════════════════════════════════════
   DETALLE DEL DÍA
   ══════════════════════════════════════════════ */
function estadoElegido() {
  return Array.from(radiosEstado).find(radio => radio.checked).value;
}

function actualizarCampoMotivo() {
  const esFeriado = estadoElegido() === 'feriado';
  inputMotivo.disabled = !esFeriado;
  if (!esFeriado) inputMotivo.value = '';
}

function seleccionarDia(iso) {
  fechaSeleccionada = iso;
  inputFecha.value = Utils.formatearFecha(iso);

  const esFeriado = feriados.has(iso);
  radiosEstado.forEach(radio => {
    radio.checked = radio.value === (esFeriado ? 'feriado' : 'habil');
  });
  inputMotivo.value = esFeriado ? feriados.get(iso) : '';
  actualizarCampoMotivo();

  tablaCalendario.querySelectorAll('.dia.seleccionado').forEach(celda => celda.classList.remove('seleccionado'));
  tablaCalendario.querySelector(`.dia[data-fecha="${iso}"]`)?.classList.add('seleccionado');
}

async function guardarCambios(evento) {
  evento.preventDefault();

  if (!fechaSeleccionada) {
    UI.aviso('Seleccioná un día del calendario.', 'error');
    return;
  }

  const esFeriado = estadoElegido() === 'feriado';
  const motivo = inputMotivo.value.trim();

  if (esFeriado && motivo.length < 3) {
    UI.aviso('Ingresá el motivo del feriado.', 'error');
    inputMotivo.focus();
    return;
  }

  botonGuardar.disabled = true;
  try {
    if (esFeriado) {
      await Api.Feriados.guardar(fechaSeleccionada, motivo);
      feriados.set(fechaSeleccionada, motivo);
      UI.aviso(`El ${Utils.formatearFecha(fechaSeleccionada)} quedó marcado como feriado.`, 'exito');
    } else if (feriados.has(fechaSeleccionada)) {
      await Api.Feriados.eliminar(fechaSeleccionada);
      feriados.delete(fechaSeleccionada);
      UI.aviso(`El ${Utils.formatearFecha(fechaSeleccionada)} vuelve a ser día hábil.`, 'exito');
    } else {
      UI.aviso('Ese día ya es hábil: no hay cambios para guardar.', 'info');
    }
    renderMes();
  } catch (error) {
    UI.aviso(error.message, 'error');
  } finally {
    botonGuardar.disabled = false;
  }
}

/* ══════════════════════════════════════════════
   NAVEGACIÓN ENTRE MESES
   ══════════════════════════════════════════════ */
function moverMes(delta) {
  const nuevo = new Date(anioVisible, mesVisible + delta, 1);
  anioVisible = nuevo.getFullYear();
  mesVisible = nuevo.getMonth();
  renderMes();
}

/* ══════════════════════════════════════════════
   CARGA Y EVENTOS
   ══════════════════════════════════════════════ */
async function cargarFeriados() {
  try {
    const lista = await Api.Feriados.listar();
    feriados = new Map(lista.map(f => [f.fecha, f.motivo]));
  } catch (error) {
    UI.aviso('No se pudieron cargar los feriados.', 'error');
  }
  renderMes();
}

tablaCalendario.addEventListener('click', (evento) => {
  const celda = evento.target.closest('button.dia');
  if (celda) seleccionarDia(celda.dataset.fecha);
});

document.querySelector('#btn-mes-anterior').addEventListener('click', () => moverMes(-1));
document.querySelector('#btn-mes-siguiente').addEventListener('click', () => moverMes(1));
radiosEstado.forEach(radio => radio.addEventListener('change', actualizarCampoMotivo));
formFeriado.addEventListener('submit', guardarCambios);

actualizarCampoMotivo();
if (Sesion.autorizado) cargarFeriados();
