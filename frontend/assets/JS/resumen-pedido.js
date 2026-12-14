/* ══════════════════════════════════════════════
   RESUMEN DEL PEDIDO (Pantalla 4)
   Recibe por URL el id del pedido guardado en la
   Pantalla 3 (?pedido=ID), lo muestra día por día con
   su plato y permite: agregar comentarios, modificar,
   confirmar (POST /api/pedidos/{id}/confirmar) o
   cancelarlo (DELETE /api/pedidos/{id}).
   ══════════════════════════════════════════════ */

const NOMBRES_DIA = Utils.NOMBRES_DIA;
const esc = Utils.escaparHTML;

const PANTALLA_REGISTRAR = 'Pantalla_3-registrar-pedido.html';
const PANTALLA_MIS_PEDIDOS = 'Pantalla_13-mis-pedidos.html';
const MAX_COMENTARIO = 200;

const ID_PEDIDO = new URLSearchParams(window.location.search).get('pedido');

const contenedor = document.querySelector('.contenedor');
const btnConfirmar = document.querySelector('#btn-confirmar');
const btnCancelar = document.querySelector('#btn-cancelar');

// Pedido cargado desde la API (se usa para "Modificar")
let pedidoActual = null;

// Arma la tarjeta de un día. El ítem ya trae imagen y descripción del plato (lo arma el backend).
function crearDia(item) {
  const nombre = NOMBRES_DIA[item.dia];
  const imagen = item.imagen
    ? `<img src="${esc(Utils.urlImagen(item.imagen))}" alt="${esc(item.alt || item.nombre)}">`
    : '';
  const descripcion = esc(item.descripcion);

  return `
      <article class="Dia" data-dia="${item.dia}">
        <h3>${nombre} ${Utils.formatearCorta(item.fecha)}</h3>
        <div class="pedido">
          <h4>${esc(item.nombre)}</h4>
          ${imagen}
          <p>${descripcion}</p>
          <button class="mod" type="button">Modificar</button>
        </div>
        <div class="caja-comentarios">
          <label for="comentario-${item.dia}">Comentarios para el ${nombre.toLowerCase()}</label>
          <textarea id="comentario-${item.dia}" name="comentario-${item.dia}" maxlength="${MAX_COMENTARIO}" placeholder="Ej: sin cebolla, entregar después de las 18 hs...">${esc(item.comentario)}</textarea>
        </div>
      </article>
  `;
}

function mostrarMensaje(html) {
  contenedor.innerHTML = `<p class="mensaje">${html}</p>`;
  document.querySelector('.seccion-inferior').style.display = 'none';
}

// Vuelve a la Pantalla 3 con los mismos días y el pedido precargado.
function irAModificar() {
  if (!pedidoActual) {
    window.location.href = PANTALLA_REGISTRAR;
    return;
  }
  const dias = pedidoActual.items.map(item => item.dia).join(',');
  window.location.href = `${PANTALLA_REGISTRAR}?dias=${encodeURIComponent(dias)}&pedido=${encodeURIComponent(pedidoActual.id)}`;
}

async function cargarResumen() {
  if (!ID_PEDIDO) {
    mostrarMensaje(`No hay platos seleccionados. <a href="Pantalla_2-config-asistencia.html">Volver a elegir</a>`);
    return;
  }

  try {
    const pedido = await Api.Pedidos.obtener(ID_PEDIDO);
    pedidoActual = pedido;

    if (pedido.items.length === 0) {
      mostrarMensaje(`El pedido no tiene platos. <a href="Pantalla_2-config-asistencia.html">Volver a elegir</a>`);
      return;
    }

    contenedor.innerHTML = pedido.items.map(crearDia).join('');

    // Un pedido ya confirmado se puede seguir editando (HU-04)
    if (pedido.estado === 'CONFIRMADO') {
      document.querySelector('#intro').textContent = 'Tu pedido está confirmado. Podés actualizar los comentarios.';
      btnConfirmar.textContent = 'Guardar cambios';
      btnCancelar.textContent = 'Eliminar pedido';
    }
  } catch (error) {
    console.error('Error al cargar el resumen:', error);
    mostrarMensaje(`${esc(error.message)} <a href="${PANTALLA_MIS_PEDIDOS}">Ver mis pedidos</a>`);
  }
}

function obtenerComentarios() {
  const comentarios = {};
  contenedor.querySelectorAll('.Dia').forEach(tarjeta => {
    comentarios[tarjeta.dataset.dia] = tarjeta.querySelector('textarea').value.trim();
  });
  return comentarios;
}

async function confirmarPedido() {
  if (!pedidoActual) return;

  btnConfirmar.disabled = true;
  btnConfirmar.classList.add('esta-cargando');
  try {
    const yaEstabaConfirmado = pedidoActual.estado === 'CONFIRMADO';
    await Api.Pedidos.confirmar(pedidoActual.id, obtenerComentarios());
    UI.aviso(yaEstabaConfirmado ? 'Cambios guardados' : '¡Pedido confirmado! Ya figura en el consolidado diario.', 'exito');
    setTimeout(() => { window.location.href = PANTALLA_MIS_PEDIDOS; }, 1600);
  } catch (error) {
    UI.aviso(error.message, 'error', 5000);
    btnConfirmar.disabled = false;
    btnConfirmar.classList.remove('esta-cargando');
  }
}

async function cancelarPedido() {
  if (!pedidoActual) return;

  const confirmado = pedidoActual.estado === 'CONFIRMADO';
  const acepta = await UI.confirmar(
    confirmado
      ? '¿Seguro que querés eliminar este pedido confirmado? Se quitará del consolidado.'
      : '¿Querés cancelar este pedido? Se descartará la selección.',
    { aceptar: 'Sí, cancelar', cancelar: 'No', peligro: true }
  );
  if (!acepta) return;

  // Si era un borrador, se vuelve a elegir platos con los mismos días (sin el id: se creará un borrador nuevo).
  const dias = [...new Set(pedidoActual.items.map(item => item.dia))];
  const destino = confirmado
    ? PANTALLA_MIS_PEDIDOS
    : (dias.length ? `${PANTALLA_REGISTRAR}?dias=${encodeURIComponent(dias.join(','))}` : PANTALLA_REGISTRAR);

  try {
    await Api.Pedidos.eliminar(pedidoActual.id);
    UI.aviso('Pedido cancelado', 'exito');
    setTimeout(() => { window.location.href = destino; }, 1200);
  } catch (error) {
    UI.aviso(error.message, 'error', 5000);
  }
}

// "Modificar" (dentro de cada tarjeta) vuelve a elegir platos.
contenedor.addEventListener('click', (e) => {
  if (e.target.closest('.mod')) irAModificar();
});
btnConfirmar.addEventListener('click', confirmarPedido);
btnCancelar.addEventListener('click', cancelarPedido);

if (Sesion.autorizado) cargarResumen();
