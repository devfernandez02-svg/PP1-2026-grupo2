/* ══════════════════════════════════════════════
   MIS PEDIDOS (Pantalla 13)
   GET    /api/pedidos/mios   -> pedidos del empleado
   DELETE /api/pedidos/{id}   -> eliminar pedido (HU-03)
   "Modificar" vuelve a la Pantalla 3 con el pedido precargado (HU-04)
   y "Continuar" lleva a la Pantalla 4 para confirmar un borrador.
   ══════════════════════════════════════════════ */

const esc = Utils.escaparHTML;
const NOMBRES_DIA = Utils.NOMBRES_DIA;

const PANTALLA_REGISTRAR = 'Pantalla_3-registrar-pedido.html';
const PANTALLA_RESUMEN = 'Pantalla_4-resumen-pedido.html';

const listaPedidos = document.querySelector('#lista-pedidos');
let pedidos = [];

/* ── Render ── */
function rangoSemana(semana) {
  const sabado = Utils.desdeISO(semana);
  sabado.setDate(sabado.getDate() + 5);
  return `Semana del ${Utils.formatearCorta(semana)} al ${Utils.formatearCorta(Utils.fechaISO(sabado))}`;
}

// Un pedido cuya última fecha ya pasó se considera entregado (solo lectura)
function estaFinalizado(pedido) {
  const ultimaFecha = pedido.items.reduce((max, item) => (item.fecha > max ? item.fecha : max), '');
  return ultimaFecha !== '' && ultimaFecha < Utils.fechaISO();
}

function crearEstado(pedido) {
  if (estaFinalizado(pedido)) return '<span class="estado-pedido estado-pedido--finalizado">Finalizado</span>';
  if (pedido.estado === 'CONFIRMADO') return '<span class="estado-pedido estado-pedido--confirmado">Confirmado</span>';
  return '<span class="estado-pedido estado-pedido--borrador">Borrador · sin confirmar</span>';
}

function crearAcciones(pedido) {
  if (estaFinalizado(pedido)) return '';
  const principal = pedido.estado === 'CONFIRMADO'
    ? '<button type="button" class="btn-verde btn-chico" data-pedido-accion="modificar">Modificar</button>'
    : '<button type="button" class="btn-verde btn-chico" data-pedido-accion="continuar">Continuar y confirmar</button>';
  return `
    <div class="pedido-semana__acciones">
      ${principal}
      <button type="button" class="btn-rojo btn-chico" data-pedido-accion="eliminar">Eliminar</button>
    </div>`;
}

function crearDia(item, plato) {
  const imagen = plato ? `<img src="${esc(plato.imagen)}" alt="${esc(plato.alt || plato.titulo)}">` : '';
  const comentario = item.comentario ? `Comentario: ${esc(item.comentario)}` : 'Sin comentarios';
  return `
    <article class="Dia">
      <h3>${NOMBRES_DIA[item.dia]} ${Utils.formatearCorta(item.fecha)}</h3>
      <div class="pedido">
        <h4>${esc(item.titulo)}</h4>
        ${imagen}
        <p>${comentario}</p>
      </div>
    </article>`;
}

function crearPedido(pedido, platos) {
  return `
    <article class="pedido-semana" data-id="${pedido.id}">
      <div class="pedido-semana__cabecera">
        <div class="pedido-semana__info">
          <h3 class="pedido-semana__titulo">${rangoSemana(pedido.semana)}</h3>
          ${crearEstado(pedido)}
        </div>
        ${crearAcciones(pedido)}
      </div>
      <div class="contenedor">
        ${pedido.items.map(item => crearDia(item, platos.find(p => p.id === item.platoId))).join('')}
      </div>
    </article>`;
}

async function cargarPedidos() {
  try {
    const [misPedidos, platos] = await Promise.all([Api.Pedidos.listarMios(), Api.Menu.listarTodos()]);
    pedidos = misPedidos;

    if (pedidos.length === 0) {
      listaPedidos.innerHTML = `
        <p class="mensaje">
          Todavía no hiciste ningún pedido.
          <a href="Pantalla_2-config-asistencia.html">Hacer mi primer pedido</a>
        </p>`;
      return;
    }
    listaPedidos.innerHTML = pedidos.map(p => crearPedido(p, platos)).join('');
  } catch (error) {
    listaPedidos.innerHTML = `<p class="mensaje">${esc(error.message)}</p>`;
  }
}

/* ── Acciones ── */
async function eliminarPedido(pedido) {
  const acepta = await UI.confirmar(
    `¿Eliminar el pedido de la ${rangoSemana(pedido.semana).toLowerCase()}?` +
      (pedido.estado === 'CONFIRMADO' ? ' Se quitará del consolidado diario.' : ''),
    { aceptar: 'Eliminar', peligro: true }
  );
  if (!acepta) return;

  try {
    await Api.Pedidos.eliminar(pedido.id);
    UI.aviso('Pedido eliminado', 'exito');
    cargarPedidos();
  } catch (error) {
    UI.aviso(error.message, 'error');
  }
}

listaPedidos.addEventListener('click', (evento) => {
  const boton = evento.target.closest('[data-pedido-accion]');
  if (!boton) return;

  const id = Number(boton.closest('.pedido-semana').dataset.id);
  const pedido = pedidos.find(p => p.id === id);
  if (!pedido) return;

  const accion = boton.dataset.pedidoAccion;
  if (accion === 'eliminar') {
    eliminarPedido(pedido);
  } else if (accion === 'continuar') {
    window.location.href = `${PANTALLA_RESUMEN}?pedido=${id}`;
  } else if (accion === 'modificar') {
    const dias = pedido.items.map(item => item.dia).join(',');
    window.location.href = `${PANTALLA_REGISTRAR}?dias=${encodeURIComponent(dias)}&pedido=${id}`;
  }
});

if (Sesion.autorizado) cargarPedidos();
