/* ══════════════════════════════════════════════
   CONSOLIDADO DIARIO (Pantalla 5 · Administrador)
   GET  /api/consolidado?fecha=AAAA-MM-DD  -> tabla + totales
   POST /api/consolidado/enviar            -> envío al proveedor
   La descarga se arma en el navegador como CSV (abre en Excel).
   ══════════════════════════════════════════════ */

const esc = Utils.escaparHTML;
const REFRESCO_MS = 30000; // RNF-09: la vista se actualiza sola, sin recargar

const inputFecha = document.querySelector('#fecha');
const botonGenerar = document.querySelector('.btn-generar');
const botonDescargar = document.querySelector('.btn-descargar');
const botonEnviar = document.querySelector('.btn-enviar');

// Último consolidado mostrado (lo usan Descargar y Enviar)
let consolidadoActual = null;
let temporizadorRefresco = null;

function mostrarPedidos(filas) {
  const cuerpoTabla = document.querySelector('#cuerpo-consolidado');

  if (filas.length === 0) {
    cuerpoTabla.innerHTML = `
      <tr>
        <td colspan="3">No hay pedidos confirmados para el ${Utils.formatearFecha(inputFecha.value)}.</td>
      </tr>`;
    return;
  }

  cuerpoTabla.innerHTML = filas.map(fila => `
    <tr>
      <td>${esc(fila.empleado)}</td>
      <td>${esc(fila.menu)}</td>
      <td>${esc(fila.comentario)}</td>
    </tr>
  `).join('');
}

function mostrarTotales(consolidado) {
  const listaTotales = document.querySelector('#lista-totales');
  const totalEmpleados = document.querySelector('#total-empleados');

  listaTotales.innerHTML = Object.entries(consolidado.totales)
    .sort((a, b) => b[1] - a[1])
    .map(([menu, cantidad]) => `<li>${esc(menu)} × ${cantidad}</li>`)
    .join('');

  totalEmpleados.textContent = 'Total de empleados del día: ' + consolidado.totalEmpleados;
}

async function cargarPedidos({ silencioso = false } = {}) {
  const fecha = inputFecha.value;
  if (!fecha) {
    UI.aviso('Elegí una fecha para generar el consolidado.', 'error');
    return;
  }

  if (!silencioso) botonGenerar.classList.add('esta-cargando');
  try {
    consolidadoActual = await Api.Consolidado.obtener(fecha);
    mostrarPedidos(consolidadoActual.filas);
    mostrarTotales(consolidadoActual);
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

/* ── Enviar al proveedor ── */
async function enviarAlProveedor() {
  if (!consolidadoActual || consolidadoActual.filas.length === 0) {
    UI.aviso('No hay pedidos para enviar en esta fecha.', 'error');
    return;
  }

  const acepta = await UI.confirmar(
    `¿Enviar el consolidado del ${Utils.formatearFecha(consolidadoActual.fecha)} (${consolidadoActual.totalEmpleados} viandas) al proveedor?`,
    { aceptar: 'Enviar' }
  );
  if (!acepta) return;

  botonEnviar.disabled = true;
  try {
    await Api.Consolidado.enviar(consolidadoActual.fecha);
    UI.aviso('Consolidado enviado al proveedor', 'exito');
  } catch (error) {
    UI.aviso(error.message, 'error');
  } finally {
    botonEnviar.disabled = false;
  }
}

/* ── Eventos ── */
botonGenerar.addEventListener('click', () => cargarPedidos());
botonDescargar.addEventListener('click', descargarCSV);
botonEnviar.addEventListener('click', enviarAlProveedor);
inputFecha.addEventListener('change', () => cargarPedidos());

// Permite abrir la pantalla con una fecha puntual: ?fecha=2026-10-26
const fechaURL = new URLSearchParams(window.location.search).get('fecha');
if (fechaURL && /^\d{4}-\d{2}-\d{2}$/.test(fechaURL)) inputFecha.value = fechaURL;

// Al entrar se genera el consolidado de la fecha elegida y se mantiene actualizado.
if (Sesion.autorizado) {
  cargarPedidos();
  programarRefresco();
}
