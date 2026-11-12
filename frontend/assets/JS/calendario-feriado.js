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

  // El domingo no es día hábil: no se puede elegir. (Si uno viejo quedó cargado
  // como feriado, se deja elegir solo para poder quitarlo.)
  if (esDomingo(iso) && !feriados.has(iso)) {
    boton.classList.add('no-habil');
    boton.disabled = true;
    boton.title = 'Domingo: no es día hábil';
    boton.setAttribute('aria-label', `${Utils.formatearFecha(iso)}, domingo, no es día hábil`);
    return boton;
  }

  boton.setAttribute('aria-label', `${Utils.formatearFecha(iso)}${feriados.has(iso) ? ', feriado: ' + feriados.get(iso) : ''}`);
  return boton;
}

function esDomingo(iso) {
  return Utils.desdeISO(iso).getDay() === 0;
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
  if (esDomingo(iso) && !feriados.has(iso)) {
    UI.aviso('Los domingos no son días hábiles: no se pueden marcar como feriado.', 'error');
    return;
  }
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

function hayAlgoParaAnular(impacto) {
  return impacto.hayMenu || impacto.pedidosConfirmados > 0 || impacto.pedidosBorrador > 0;
}

function plural(cantidad, singular, pluralTexto) {
  return `${cantidad} ${cantidad === 1 ? singular : pluralTexto}`;
}

function mensajeAnulacion(impacto) {
  const partes = [];
  if (impacto.hayMenu) {
    partes.push(`el menú ${impacto.menuPublicado ? 'publicado' : 'sin publicar'} (${plural(impacto.platos, 'plato', 'platos')})`);
  }
  if (impacto.pedidosConfirmados > 0) {
    partes.push(plural(impacto.pedidosConfirmados, 'pedido confirmado', 'pedidos confirmados'));
  }
  if (impacto.pedidosBorrador > 0) {
    partes.push(plural(impacto.pedidosBorrador, 'pedido en borrador', 'pedidos en borrador'));
  }
  const avisados = impacto.empleados > 0
    ? ` Se le dejará un aviso a ${plural(impacto.empleados, 'empleado', 'empleados')}.`
    : '';
  return `El ${Utils.formatearFecha(impacto.fecha)} tiene ${partes.join(', ')}. `
    + `Al marcarlo como feriado se anula todo eso y no se puede deshacer.${avisados} ¿Continuar?`;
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

  if (esFeriado && esDomingo(fechaSeleccionada)) {
    UI.aviso('Los domingos no son días hábiles: no se pueden marcar como feriado.', 'error');
    return;
  }

  const fecha = fechaSeleccionada;
  botonGuardar.disabled = true;
  try {
    if (esFeriado) {
      // Si ese día ya tiene menú o pedidos, se muestra qué se anula y se pide confirmación.
      // (También al cambiar el motivo de un feriado viejo: antes el menú solo se despublicaba.)
      const impacto = await Api.Feriados.impacto(fecha);
      const anular = hayAlgoParaAnular(impacto);
      if (anular) {
        const acepta = await UI.confirmar(mensajeAnulacion(impacto),
          { aceptar: 'Anular y marcar feriado', peligro: true });
        if (!acepta) return;
      }

      await Api.Feriados.guardar(fecha, motivo, anular);
      feriados.set(fecha, motivo);
      UI.aviso(anular
        ? `El ${Utils.formatearFecha(fecha)} quedó como feriado. Se anuló el menú y los pedidos de ese día.`
        : `El ${Utils.formatearFecha(fecha)} quedó marcado como feriado.`, 'exito', anular ? 5000 : 3200);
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
