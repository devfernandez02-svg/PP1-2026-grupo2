/* ══════════════════════════════════════════════
   CONSOLIDADO DIARIO (Pantalla 5 · Administrador)
   GET  /api/consolidado?fecha=AAAA-MM-DD  -> tabla + totales
   La descarga se arma en el navegador como CSV (abre en Excel).
   ══════════════════════════════════════════════ */

const esc = Utils.escaparHTML;
const REFRESCO_MS = 30000; // RNF-09: la vista se actualiza sola, sin recargar

const DIAS_SEMANA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
  'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const inputFecha = document.querySelector('#fecha');
const botonGenerar = document.querySelector('.btn-generar');
const botonDescargar = document.querySelector('.btn-descargar');
const textoActualizacion = document.querySelector('#estado-actualizacion span:last-child');

// Último consolidado mostrado (lo usa Descargar)
let consolidadoActual = null;
let temporizadorRefresco = null;

/* ══════════════════════════════════════════════
   RENDER
   ══════════════════════════════════════════════ */
// "2026-11-16" -> "lunes 16 de noviembre de 2026"
function fechaLarga(iso) {
  const fecha = Utils.desdeISO(iso);
  return `${DIAS_SEMANA[fecha.getDay()]} ${fecha.getDate()} de ${MESES[fecha.getMonth()]} de ${fecha.getFullYear()}`;
}

// "Martín Sosa" -> "MS"
function iniciales(nombre) {
  return String(nombre || '?').trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase();
}

function mostrarPedidos(filas) {
  const cuerpoTabla = document.querySelector('#cuerpo-consolidado');
  document.querySelector('#badge-pedidos').textContent = filas.length;

  if (filas.length === 0) {
    cuerpoTabla.innerHTML = `
      <tr class="tabla__vacia">
        <td colspan="3">No hay pedidos confirmados para el ${esc(fechaLarga(inputFecha.value))}.</td>
      </tr>`;
    return;
  }

  // data-label: en celular la tabla se muestra como tarjetas y usa estos rótulos
  cuerpoTabla.innerHTML = filas.map(fila => `
    <tr>
      <td data-label="Empleado">
        <span class="celda-empleado">
          <span class="avatar" aria-hidden="true">${esc(iniciales(fila.empleado))}</span>
          ${esc(fila.empleado)}
        </span>
      </td>
      <td data-label="Opción de menú"><span class="etiqueta-menu">${esc(fila.menu)}</span></td>
      <td data-label="Comentarios">${fila.comentario ? esc(fila.comentario) : '<span class="sin-comentario">Sin comentarios</span>'}</td>
    </tr>
  `).join('');
}

function mostrarTotales(consolidado) {
  const listaTotales = document.querySelector('#lista-totales');
  const totalEmpleados = document.querySelector('#total-empleados');
  const totales = Object.entries(consolidado.totales).sort((a, b) => b[1] - a[1]);
  const maximo = totales.length > 0 ? totales[0][1] : 0;

  listaTotales.innerHTML = totales.length > 0
    ? totales.map(([menu, cantidad]) => `
        <li class="total">
          <div class="total__fila">
            <span class="total__nombre">${esc(menu)}</span>
            <span class="total__cantidad">× ${cantidad}</span>
          </div>
          <div class="total__barra" aria-hidden="true">
            <span class="total__relleno" style="width:${maximo ? Math.round((cantidad / maximo) * 100) : 0}%"></span>
          </div>
        </li>`).join('')
    : '<li class="totales__vacio">Todavía no hay opciones pedidas.</li>';

  totalEmpleados.innerHTML = `Total de empleados del día: <strong>${Number(consolidado.totalEmpleados) || 0}</strong>`;

  document.querySelector('#stat-viandas').textContent = Number(consolidado.totalEmpleados) || 0;
  document.querySelector('#stat-opciones').textContent = totales.length;

  // El texto de ayuda suma el plato más pedido cuando hay datos
  document.querySelector('#ayuda-opciones').textContent = totales.length > 0
    ? `Platos distintos del menú que eligieron los empleados. El más pedido: ${totales[0][0]} (${totales[0][1]}).`
    : 'Platos distintos del menú que eligieron los empleados ese día.';
}

function mostrarDia() {
  document.querySelector('#stat-dia').textContent = inputFecha.value ? fechaLarga(inputFecha.value) : '–';
}

/* ══════════════════════════════════════════════
   CARGA
   ══════════════════════════════════════════════ */
async function cargarPedidos({ silencioso = false } = {}) {
  const fecha = inputFecha.value;
  if (!fecha) {
    UI.aviso('Elegí una fecha para generar el consolidado.', 'error');
    return;
  }
  mostrarDia();

  if (!silencioso) botonGenerar.classList.add('esta-cargando');
  try {
    const consolidado = await Api.Consolidado.obtener(fecha);
    if (fecha !== inputFecha.value) return; // ya se eligió otra fecha
    consolidadoActual = consolidado;
    mostrarPedidos(consolidado.filas);
    mostrarTotales(consolidado);
    const ahora = new Date();
    textoActualizacion.textContent = `Se actualiza solo cada 30 s · última actualización ${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;
  } catch (error) {
    console.error('Error al cargar los pedidos:', error);
    if (!silencioso) UI.aviso(error.message, 'error');
  } finally {
    botonGenerar.classList.remove('esta-cargando');
  }
}

function programarRefresco() {
  clearInterval(temporizadorRefresco);
  temporizadorRefresco = setInterval(() => cargarPedidos({ silencioso: true }), REFRESCO_MS);
}

// Botones ‹ Hoy ›
function saltarFecha(valor) {
  let fecha;
  if (valor === 'hoy' || !inputFecha.value) {
    fecha = new Date();
  } else {
    fecha = Utils.desdeISO(inputFecha.value);
    fecha.setDate(fecha.getDate() + Number(valor));
  }
  inputFecha.value = Utils.fechaISO(fecha);
  cargarPedidos();
}

/* ── Descargar: CSV con separador ";" (Excel en español lo abre directo) ── */
function celdaCSV(valor) {
  return '"' + String(valor ?? '').replace(/"/g, '""') + '"';
}

function descargarCSV() {
  if (!consolidadoActual || consolidadoActual.filas.length === 0) {
    UI.aviso('No hay pedidos para descargar en esta fecha.', 'error');
    return;
  }

  const lineas = [
    ['Empleado', 'Opción de menú', 'Comentarios'].map(celdaCSV).join(';'),
    ...consolidadoActual.filas.map(f => [f.empleado, f.menu, f.comentario].map(celdaCSV).join(';')),
    '',
    ['Totales por opción', 'Cantidad'].map(celdaCSV).join(';'),
    ...Object.entries(consolidadoActual.totales).map(([menu, cant]) => [menu, cant].map(celdaCSV).join(';')),
    [celdaCSV('Total de empleados'), celdaCSV(consolidadoActual.totalEmpleados)].join(';')
  ];

  // El BOM (﻿) hace que Excel respete las tildes
  const archivo = new Blob(['﻿' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(archivo);
  enlace.download = `consolidado-${consolidadoActual.fecha}.csv`;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  URL.revokeObjectURL(enlace.href);
}

/* ── Eventos ── */
botonGenerar.addEventListener('click', () => cargarPedidos());
botonDescargar.addEventListener('click', descargarCSV);
inputFecha.addEventListener('change', () => cargarPedidos());
document.querySelectorAll('[data-saltar]').forEach(boton =>
  boton.addEventListener('click', () => saltarFecha(boton.dataset.saltar)));

// Permite abrir la pantalla con una fecha puntual: ?fecha=2026-10-26. Si no, hoy.
const fechaURL = new URLSearchParams(window.location.search).get('fecha');
inputFecha.value = fechaURL && /^\d{4}-\d{2}-\d{2}$/.test(fechaURL) ? fechaURL : Utils.fechaISO();

// Al entrar se genera el consolidado de la fecha elegida y se mantiene actualizado.
if (Sesion.autorizado) {
  cargarPedidos();
  programarRefresco();
}
