const ICONO_CHECK = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
       stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
    <polyline points="20 6 9 17 4 12"/>
  </svg>
`;

// Atajo para escapar texto antes de meterlo en un innerHTML
const esc = Utils.escaparHTML;

/* ══════════════════════════════════════════════
   DÍAS RECIBIDOS
   La pantalla recibe los días a mostrar. Acá se leen
   desde la query string (?dias=lunes,miercoles,jueves).
   Si no viene nada, NO se muestra el menú: se avisa al usuario
   y se le ofrece volver a la pantalla de configuración.
   ══════════════════════════════════════════════ */
// Días permitidos, en el orden en que se muestran en pantalla.
// Sirve como "lista blanca": cualquier otro valor de la URL se descarta.
const DIAS_VALIDOS = Utils.DIAS;

// "  Miércoles " -> "miercoles" (sin tildes, sin espacios, en minúsculas)
function normalizarDia(texto) {
  return texto
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

const PARAMETROS = new URLSearchParams(window.location.search);

function obtenerDiasRecibidos() {
  const diasParam = PARAMETROS.get('dias');

  // Si no llegó el parámetro NO se inventan días: se devuelve vacío
  // y cargarPlatos() muestra un aviso en lugar de todo el menú.
  if (!diasParam) return [];

  const recibidos = new Set(diasParam.split(',').map(normalizarDia));

  // Se filtra contra DIAS_VALIDOS: descarta días inexistentes,
  // elimina repetidos y ordena de lunes a sábado.
  return DIAS_VALIDOS.filter(dia => recibidos.has(dia));
}

// Días que se van a mostrar. Nunca se reasigna.
const DIAS_RECIBIDOS = obtenerDiasRecibidos();

// Si viene ?pedido=ID se está modificando un pedido existente.
const ID_PEDIDO = PARAMETROS.get('pedido');

// Fecha real de cada día de la semana para la que se pide (lunes a sábado próximos).
// Si se modifica un pedido existente, se reemplaza por la semana de ese pedido.
let FECHAS_SEMANA = Utils.semanaDePedido();

// El domingo anterior al lunes "semana" hace que semanaDePedido() devuelva esa semana.
function semanaDesdeLunes(lunesISO) {
  const domingo = Utils.desdeISO(lunesISO);
  domingo.setDate(domingo.getDate() - 1);
  return Utils.semanaDePedido(domingo);
}

const NOMBRES_DIA = {
  lunes: 'LUNES',
  martes: 'MARTES',
  miercoles: 'MIÉRCOLES',
  jueves: 'JUEVES',
  viernes: 'VIERNES',
  sabado: 'SÁBADO'
};

// Días que efectivamente tienen al menos un plato cargado (y no son feriado).
// Solo a estos se les va a exigir una selección al guardar el pedido.
let diasConPlatosDisponibles = [];

/* ══════════════════════════════════════════════
   ESTADO DEL PEDIDO
   ══════════════════════════════════════════════ */
// El pedido que el usuario armó con las tarjetas, mostrado en
// el popup, pero que todavía NO se confirmó ni se guardó.
let pedidoPendiente = null;

const dialogResumen = document.querySelector('#modal-resumen');
const formPedido = document.querySelector('#form-pedido');
const listaResumen = document.querySelector('#resumen-lista');
const dialogError = document.querySelector('#modal-error');
const mensajeErrorTexto = document.querySelector('#mensaje-error-texto');

/* ══════════════════════════════════════════════
   RENDER
   ══════════════════════════════════════════════ */
function crearSeccionDia(dia) {
  const nombre = NOMBRES_DIA[dia] || dia.toUpperCase();
  return `
    <section class="day-section" data-dia="${dia}">
      <div class="day-header">
        <div class="day-line"></div>
        <h2 class="day-title">${nombre} ${Utils.formatearCorta(FECHAS_SEMANA[dia])}</h2>
        <div class="day-line"></div>
      </div>
      <div class="cards-grid" id="grid-${dia}"></div>
    </section>
  `;
}

function crearContenedoresDias() {
  const contenedor = document.querySelector('#dias-container');
  contenedor.innerHTML = DIAS_RECIBIDOS.map(crearSeccionDia).join('');
}

// Etiqueta de disponibilidad (HU-15): agotado o pocas unidades.
function crearBadgeStock(plato) {
  if (typeof plato.stock !== 'number') return '';
  if (plato.stock <= 0) return '<span class="card-badge">Agotado</span>';
  if (plato.stock <= 5) return `<span class="card-badge">Quedan ${plato.stock}</span>`;
  return '';
}

function crearTarjeta(plato) {
  const agotado = typeof plato.stock === 'number' && plato.stock <= 0;
  return `
  <article class="dish-card${agotado ? ' dish-card--agotada' : ''}" data-dia="${esc(plato.dia)}" data-id="${esc(plato.id)}" data-nombre="${esc(plato.nombre)}">
    <h3 class="card-title">${esc(plato.nombre)}</h3>
    <div class="card-img-wrap">
      ${crearBadgeStock(plato)}
      <img src="${esc(Utils.urlImagen(plato.imagen))}" alt="${esc(plato.alt || plato.nombre)}" class="card-img" />
    </div>
    <p class="card-desc">${esc(plato.descripcion)}</p>
    <button class="card-btn" type="button" aria-label="Seleccionar ${esc(plato.nombre)}" ${agotado ? 'disabled' : ''}>
      ${ICONO_CHECK}
      <span class="card-btn-label">${agotado ? 'Sin stock' : 'Seleccionar'}</span>
    </button>
  </article>
  `;
}

function renderPlato(lista, selector) {
  const contenedor = document.querySelector(selector);
  if (!contenedor) {
    console.warn('No existe el contenedor', selector);
    return;
  }
  contenedor.innerHTML = lista.map(crearTarjeta).join('');
}

function mostrarMensajeDia(dia, texto) {
  const contenedor = document.querySelector(`#grid-${dia}`);
  if (!contenedor) return;
  contenedor.innerHTML = `<p class="mensaje-vacio">${esc(texto)}</p>`;
}

function mostrarErrorGeneral(html) {
  const contenedor = document.querySelector('#dias-container');
  contenedor.innerHTML = `<p class="mensaje-error">${html}</p>`;
}

/* ══════════════════════════════════════════════
   CARGA DE PLATOS (GET /api/menu?publicado=true + GET /api/feriados)
   ══════════════════════════════════════════════ */
function mostrarCargando() {
  const contenedor = document.querySelector('#dias-container');
  contenedor.innerHTML = '<p class="mensaje-vacio">Cargando platos...</p>';
}

/* ══════════════════════════════════════════════
   VENTANA DE PEDIDOS (GET /api/ventana)
   Abierta: avisa hasta cuándo se puede pedir.
   Cerrada: avisa cuándo vuelve a abrir y desactiva "Guardar pedido"
   (el backend igual rechaza cualquier cambio con la ventana cerrada).
   ══════════════════════════════════════════════ */
// "2026-11-19T18:00:00" -> "jueves 19/11 a las 18:00"
function momentoVentana(iso) {
  const [fecha, hora] = iso.split('T');
  const [anio, mes, dia] = fecha.split('-').map(Number);
  const nombre = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][new Date(anio, mes - 1, dia).getDay()];
  return `${nombre} ${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')} a las ${hora.slice(0, 5)}`;
}

function mostrarVentana(ventana) {
  const aviso = document.querySelector('#aviso-ventana');
  const botonGuardar = document.querySelector('#btn-guardar');
  if (!ventana || !ventana.configurada) {
    aviso.hidden = true;
    return;
  }
  aviso.hidden = false;
  aviso.classList.toggle('aviso-ventana--abierta', ventana.abierta);
  aviso.classList.toggle('aviso-ventana--cerrada', !ventana.abierta);
  aviso.textContent = ventana.abierta
    ? `Podés hacer o cambiar tu pedido hasta el ${momentoVentana(ventana.cierre)}.`
    : `La ventana de pedidos está cerrada. Vuelve a abrir el ${momentoVentana(ventana.apertura)}.`;
  botonGuardar.disabled = !ventana.abierta;
}

async function cargarPlatos() {
  // Sin días recibidos no hay nada que mostrar: se avisa y se corta.
  if (DIAS_RECIBIDOS.length === 0) {
    mostrarErrorGeneral(
      'No se recibieron días de asistencia. ' +
      '<a href="Pantalla_2-config-asistencia.html">Volver a configurar los días</a>'
    );
    document.querySelector('.actions-bar').style.display = 'none';
    return;
  }

  mostrarCargando();

  try {
    const [platos, feriados, pedidoExistente, ventana] = await Promise.all([
      Api.Menu.listarPublicado(),
      Api.Feriados.listar(),
      ID_PEDIDO ? Api.Pedidos.obtener(ID_PEDIDO).catch(() => null) : null,
      Api.Ventana.obtener().catch(() => null) // si falla, el backend igual valida al guardar
    ]);

    if (pedidoExistente) FECHAS_SEMANA = semanaDesdeLunes(pedidoExistente.semana);
    mostrarVentana(ventana);

    // Sin menú publicado: mensaje informativo (CU Consultar menú, excepción del paso 3)
    if (platos.length === 0) {
      mostrarErrorGeneral('Todavía no hay menús publicados para esta semana. Volvé a intentar más tarde.');
      document.querySelector('.actions-bar').style.display = 'none';
      return;
    }

    const feriadoPorFecha = new Map(feriados.map(f => [f.fecha, f.motivo]));

    crearContenedoresDias();
    diasConPlatosDisponibles = [];

    DIAS_RECIBIDOS.forEach(dia => {
      const fecha = FECHAS_SEMANA[dia];
      const nombre = NOMBRES_DIA[dia].toLowerCase();

      // Los feriados aparecen bloqueados (no se reciben pedidos)
      if (feriadoPorFecha.has(fecha)) {
        mostrarMensajeDia(dia, `Feriado: ${feriadoPorFecha.get(fecha)}. Ese día no se reciben pedidos.`);
        return;
      }

      const platosDelDia = platos.filter(p => p.dia === dia);
      if (platosDelDia.length === 0) {
        mostrarMensajeDia(dia, `No hay platos asignados para el ${nombre}.`);
        return;
      }

      renderPlato(platosDelDia, `#grid-${dia}`);
      diasConPlatosDisponibles.push(dia);
    });

    activarSeleccionDePlatos();
    if (pedidoExistente) precargarPedido(pedidoExistente);
  } catch (error) {
    console.error('Error al cargar los platos:', error);
    mostrarErrorGeneral('Error al cargar los platos. Intente nuevamente más tarde.');
  }
}

/* ══════════════════════════════════════════════
   SELECCIÓN (un plato por día)
   ══════════════════════════════════════════════ */
function actualizarTextoBoton(boton, seleccionado) {
  const label = boton.querySelector('.card-btn-label');
  label.textContent = seleccionado ? 'Seleccionado' : 'Seleccionar';
}

function seleccionarTarjeta(tarjeta) {
  const seccion = tarjeta.closest('.day-section');

  // Como máximo un plato seleccionado por día: se limpia
  // cualquier otra tarjeta seleccionada dentro de la misma sección.
  seccion.querySelectorAll('.dish-card--seleccionada').forEach(otra => {
    otra.classList.remove('dish-card--seleccionada');
    actualizarTextoBoton(otra.querySelector('.card-btn'), false);
  });

  tarjeta.classList.add('dish-card--seleccionada');
  actualizarTextoBoton(tarjeta.querySelector('.card-btn'), true);
}

function activarSeleccionDePlatos() {
  const contenedor = document.querySelector('#dias-container');

  contenedor.addEventListener('click', (evento) => {
    const boton = evento.target.closest('.card-btn');
    if (!boton || boton.disabled) return;

    const tarjeta = boton.closest('.dish-card');
    if (!tarjeta) return;

    // Tocar un plato ya seleccionado lo desmarca
    if (tarjeta.classList.contains('dish-card--seleccionada')) {
      tarjeta.classList.remove('dish-card--seleccionada');
      actualizarTextoBoton(boton, false);
      return;
    }
    seleccionarTarjeta(tarjeta);
  });
}

// Modo "Modificar": marca los platos que ya tenía el pedido.
function precargarPedido(pedido) {
  pedido.items.forEach(item => {
    const tarjeta = document.querySelector(`.dish-card[data-dia="${item.dia}"][data-id="${CSS.escape(item.platoId)}"]`);
    if (tarjeta) seleccionarTarjeta(tarjeta);
  });
  document.querySelector('#btn-guardar').textContent = 'Guardar cambios';
}

/* ══════════════════════════════════════════════
   PASO 1: ARMAR EL PEDIDO A PARTIR DE LAS TARJETAS
   ══════════════════════════════════════════════ */
function obtenerPedidoSeleccionado() {
  const pedido = {};
  const faltantes = [];

  diasConPlatosDisponibles.forEach(dia => {
    const seccion = document.querySelector(`.day-section[data-dia="${dia}"]`);
    const tarjetaSeleccionada = seccion
      ? seccion.querySelector('.dish-card--seleccionada')
      : null;

    if (tarjetaSeleccionada) {
      pedido[dia] = {
        platoId: tarjetaSeleccionada.dataset.id,
        nombre: tarjetaSeleccionada.dataset.nombre
      };
    } else {
      faltantes.push(NOMBRES_DIA[dia].toLowerCase());
    }
  });

  return { pedido, faltantes };
}

/* ══════════════════════════════════════════════
   PASO 2: MOSTRAR EL POPUP CON EL RESUMEN
   ══════════════════════════════════════════════ */

function abrirResumen(pedido) {
  pedidoPendiente = pedido;

  listaResumen.innerHTML = Object.entries(pedido)
    .map(([dia, plato]) => {
      const nombreDia = NOMBRES_DIA[dia] || dia.toUpperCase();
      return `<li><strong>${nombreDia}:</strong> ${esc(plato.nombre)}</li>`;
    })
    .join('');

  dialogResumen.showModal();
}

// Muestra un error en un popup aparte, chico, solo con "Aceptar".
function mostrarError(texto) {
  mensajeErrorTexto.textContent = texto;
  dialogError.showModal();
}

document.querySelector('#btn-aceptar-error').addEventListener('click', () => {
  dialogError.close();
});

document.querySelector('#btn-guardar').addEventListener('click', () => {
  if (diasConPlatosDisponibles.length === 0) {
    mostrarError('No hay platos disponibles para guardar un pedido.');
    return;
  }

  const { pedido, faltantes } = obtenerPedidoSeleccionado();

  if (faltantes.length > 0) {
    mostrarError('Falta elegir un plato para: ' + faltantes.join(', '));
    return;
  }

  abrirResumen(pedido);
});

// "Volver a seleccionar": cierra el popup sin guardar nada.
// Las tarjetas siguen tal cual estaban marcadas.
document.querySelector('#btn-volver-seleccionar').addEventListener('click', () => {
  dialogResumen.close();
});

/* ══════════════════════════════════════════════
   PASO 3: GUARDAR (POST /api/pedidos o PUT /api/pedidos/{id})
   El pedido queda en BORRADOR; se confirma en la Pantalla 4.
   ══════════════════════════════════════════════ */
const PANTALLA_RESUMEN = 'Pantalla_4-resumen-pedido.html';
const ESPERA_REDIRECCION_MS = 1500; // tiempo que se ve "Pedido guardado"

// Aviso centrado de éxito. Se crea desde JS, así no hace falta tocar el HTML.
function mostrarMensajeExito(texto) {
  const aviso = document.createElement('div');
  aviso.className = 'aviso-exito';
  aviso.setAttribute('role', 'status');      // los lectores de pantalla lo anuncian
  aviso.setAttribute('aria-live', 'polite');
  aviso.innerHTML = `
    <div class="aviso-exito__caja">
      <div class="aviso-exito__icono">${ICONO_CHECK}</div>
      <p class="aviso-exito__texto"></p>
    </div>
  `;
  // textContent y no innerHTML: el texto nunca se interpreta como HTML
  aviso.querySelector('.aviso-exito__texto').textContent = texto;
  document.body.appendChild(aviso);

  // Un instante después se agrega la clase para que corra la animación
  requestAnimationFrame(() => aviso.classList.add('aviso-exito--visible'));
}

// Si el usuario vuelve con el botón "atrás" y el navegador restaura
// la página desde memoria, se limpia el aviso y se rehabilita el botón.
window.addEventListener('pageshow', (evento) => {
  if (!evento.persisted) return;
  document.querySelector('.aviso-exito')?.remove();
  const botonConfirmar = formPedido.querySelector('button[type="submit"]');
  if (botonConfirmar) botonConfirmar.disabled = false;
});

formPedido.addEventListener('submit', async (e) => {
  e.preventDefault(); // evita que el form recargue la página

  // Si por algún motivo no hay pedido pendiente, no hay nada que guardar.
  if (!pedidoPendiente) {
    dialogResumen.close();
    return;
  }

  // Evita que un doble clic guarde el pedido dos veces
  const botonConfirmar = formPedido.querySelector('button[type="submit"]');
  botonConfirmar.disabled = true;

  const items = Object.entries(pedidoPendiente).map(([dia, plato]) => ({
    dia,
    fecha: FECHAS_SEMANA[dia],
    platoId: plato.platoId
  }));

  try {
    const guardado = await Api.Pedidos.guardarBorrador({
      id: ID_PEDIDO,
      semana: FECHAS_SEMANA.lunes,
      items
    });

    dialogResumen.close();
    pedidoPendiente = null;

    // Mensaje visible, y recién después de un momento pasamos a la Pantalla 4
    // llevando el id del pedido en la URL.
    mostrarMensajeExito('Pedido guardado');
    setTimeout(() => {
      window.location.href = `${PANTALLA_RESUMEN}?pedido=${encodeURIComponent(guardado.id)}`;
    }, ESPERA_REDIRECCION_MS);
  } catch (error) {
    dialogResumen.close();
    botonConfirmar.disabled = false;
    mostrarError(error.message);
  }
});

function cancelarPedido() {
  document.querySelectorAll('.dish-card--seleccionada').forEach(tarjeta => {
    tarjeta.classList.remove('dish-card--seleccionada');
    actualizarTextoBoton(tarjeta.querySelector('.card-btn'), false);
  });
}

document.querySelector('#btn-cancelar').addEventListener('click', cancelarPedido);

if (Sesion.autorizado) cargarPlatos();
