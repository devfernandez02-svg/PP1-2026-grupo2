/* ══════════════════════════════════════════════
   VENTANA DE PEDIDOS (Pantalla 14, solo ADMIN)
   GET /api/ventana  -> estado actual
   PUT /api/ventana  -> guarda día y hora de apertura y de cierre
   ══════════════════════════════════════════════ */

const DIAS_SEMANA = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];
const NOMBRES_DIA_SEMANA = {
  lunes: 'Lunes', martes: 'Martes', miercoles: 'Miércoles', jueves: 'Jueves',
  viernes: 'Viernes', sabado: 'Sábado', domingo: 'Domingo'
};

const form = document.querySelector('#form-ventana');
const selectApertura = document.querySelector('#dia-apertura');
const horaApertura = document.querySelector('#hora-apertura');
const selectCierre = document.querySelector('#dia-cierre');
const horaCierre = document.querySelector('#hora-cierre');
const errorForm = document.querySelector('#form-error');
const botonGuardar = document.querySelector('#btn-guardar');
const chip = document.querySelector('#estado-chip');
const textoEstado = document.querySelector('#estado-texto');

function cargarDias(select) {
  select.innerHTML = DIAS_SEMANA
    .map(dia => `<option value="${dia}">${NOMBRES_DIA_SEMANA[dia]}</option>`)
    .join('');
}

// "2026-11-19T18:00:00" -> "jueves 19/11 a las 18:00" (sin pasar por Date: no hay corrimiento de zona horaria)
function momento(iso) {
  const [fecha, hora] = iso.split('T');
  const [anio, mes, dia] = fecha.split('-').map(Number);
  const indice = (new Date(anio, mes - 1, dia).getDay() + 6) % 7; // lunes = 0
  return `${NOMBRES_DIA_SEMANA[DIAS_SEMANA[indice]].toLowerCase()} ${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')} a las ${hora.slice(0, 5)}`;
}

function pintarEstado(ventana) {
  chip.className = 'estado-ventana__chip';
  if (!ventana.configurada) {
    chip.textContent = 'Sin ventana';
    chip.classList.add('estado-ventana__chip--sin');
    textoEstado.textContent = 'Todavía no hay una ventana configurada: los empleados pueden pedir en cualquier momento.';
    return;
  }
  if (ventana.abierta) {
    chip.textContent = 'Abierta';
    chip.classList.add('estado-ventana__chip--abierta');
    textoEstado.textContent = `Los empleados pueden pedir hasta el ${momento(ventana.cierre)}.`;
  } else {
    chip.textContent = 'Cerrada';
    chip.classList.add('estado-ventana__chip--cerrada');
    textoEstado.textContent = `Vuelve a abrir el ${momento(ventana.apertura)} y cierra el ${momento(ventana.cierre)}.`;
  }
}

function llenarFormulario(ventana) {
  if (!ventana.configurada) return;
  selectApertura.value = ventana.diaApertura;
  horaApertura.value = ventana.horaApertura.slice(0, 5);
  selectCierre.value = ventana.diaCierre;
  horaCierre.value = ventana.horaCierre.slice(0, 5);
}

function mostrarError(texto) {
  errorForm.textContent = texto;
  errorForm.hidden = !texto;
}

// Misma regla que el backend: la apertura antes del cierre, dentro de la misma semana.
function validar() {
  if (!horaApertura.value || !horaCierre.value) return 'Completá la hora de apertura y la de cierre.';
  const minutos = (dia, hora) => {
    const [h, m] = hora.split(':').map(Number);
    return DIAS_SEMANA.indexOf(dia) * 24 * 60 + h * 60 + m;
  };
  if (minutos(selectApertura.value, horaApertura.value) >= minutos(selectCierre.value, horaCierre.value)) {
    return 'La apertura tiene que ser antes del cierre, dentro de la misma semana (de lunes a domingo).';
  }
  return '';
}

async function cargar() {
  try {
    const ventana = await Api.Ventana.obtener();
    llenarFormulario(ventana);
    pintarEstado(ventana);
  } catch (error) {
    chip.textContent = 'Error';
    chip.className = 'estado-ventana__chip estado-ventana__chip--cerrada';
    textoEstado.textContent = 'No se pudo cargar la ventana de pedidos. Intente nuevamente más tarde.';
    console.error('Error al cargar la ventana:', error);
  }
}

form.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const problema = validar();
  mostrarError(problema);
  if (problema) return;

  botonGuardar.disabled = true;
  try {
    const ventana = await Api.Ventana.guardar({
      diaApertura: selectApertura.value,
      horaApertura: horaApertura.value,
      diaCierre: selectCierre.value,
      horaCierre: horaCierre.value
    });
    pintarEstado(ventana);
    UI.aviso('Ventana de pedidos guardada');
  } catch (error) {
    mostrarError(error.message);
  } finally {
    botonGuardar.disabled = false;
  }
});

cargarDias(selectApertura);
cargarDias(selectCierre);
if (Sesion.autorizado) cargar();
