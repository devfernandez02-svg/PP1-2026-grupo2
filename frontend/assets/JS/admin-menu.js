/* ══════════════════════════════════════════════
   ADMINISTRAR MENÚ (Pantalla 7 · Administrador)
   GET /api/menu?semana=                    -> menú de la semana (incluye borradores)
   GET /api/menu/platos-con-pedidos?semana= -> para avisar antes de borrar
   PUT /api/menu/publicar?semana=           -> guarda y publica todo el menú de la semana
   GET /api/feriados                        -> días bloqueados en el calendario

   Los cambios (agregar/editar/quitar platos, agregar o borrar días)
   se hacen en memoria y recién se envían con "Publicar menús".
   Mientras tanto se guardan solos como BORRADOR en el navegador
   (IndexedDB, con respaldo en localStorage): un F5, un corte de
   conexión o que se venza la sesión no hacen perder lo cargado,
   incluido un plato que se estaba escribiendo en el popup.
   ══════════════════════════════════════════════ */

const esc = Utils.escaparHTML;
const DIAS = Utils.DIAS;
const NOMBRES_DIA = Utils.NOMBRES_DIA;

const IMAGEN_POR_DEFECTO = 'assets/img/foto_comida.png';
const MAX_IMAGEN_BYTES = 1.5 * 1024 * 1024;
const SEMANAS_HACIA_ADELANTE = 12;   // hasta dónde se puede planificar
const VERSION_BORRADOR = 1;

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
  'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS_CORTOS = { lunes: 'Lun', martes: 'Mar', miercoles: 'Mié', jueves: 'Jue', viernes: 'Vie', sabado: 'Sáb' };

const ICONO_X = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
  </svg>`;
const ICONO_MAS = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
    <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
  </svg>`;
const ICONO_EDITAR = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/>
  </svg>`;
const ICONO_ALERTA = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
  </svg>`;

/* ══════════════════════════════════════════════
   FECHAS
   ══════════════════════════════════════════════ */
function sumarDias(iso, cantidad) {
  const fecha = Utils.desdeISO(iso);
  fecha.setDate(fecha.getDate() + cantidad);
  return Utils.fechaISO(fecha);
}

function lunesDe(iso) {
  const fecha = Utils.desdeISO(iso);
  fecha.setDate(fecha.getDate() - ((fecha.getDay() + 6) % 7));
  return Utils.fechaISO(fecha);
}

function esISOValida(texto) {
  return /^\d{4}-\d{2}-\d{2}$/.test(texto || '') && Utils.fechaISO(Utils.desdeISO(texto)) === texto;
}

function partes(iso) {
  const fecha = Utils.desdeISO(iso);
  return { dia: fecha.getDate(), mes: MESES[fecha.getMonth()], anio: fecha.getFullYear() };
}

// "2026-11-16" -> "16 de noviembre de 2026"
function fechaLarga(iso) {
  const { dia, mes, anio } = partes(iso);
  return `${dia} de ${mes} de ${anio}`;
}

// lunes 16/11 -> "Semana del 16 al 21 de noviembre"
function tituloSemana(lunes) {
  const ini = partes(lunes);
  const fin = partes(sumarDias(lunes, 5));
  if (ini.anio !== fin.anio) return `Semana del ${ini.dia} de ${ini.mes} de ${ini.anio} al ${fin.dia} de ${fin.mes} de ${fin.anio}`;
  if (ini.mes !== fin.mes) return `Semana del ${ini.dia} de ${ini.mes} al ${fin.dia} de ${fin.mes}`;
  return `Semana del ${ini.dia} al ${fin.dia} de ${fin.mes}`;
}

function horaCorta(timestamp) {
  const fecha = new Date(timestamp);
  return `${String(fecha.getHours()).padStart(2, '0')}:${String(fecha.getMinutes()).padStart(2, '0')}`;
}

const LUNES_MINIMO = Utils.semanaDePedido().lunes;            // la semana que hoy piden los empleados
const LUNES_MAXIMO = sumarDias(LUNES_MINIMO, 7 * SEMANAS_HACIA_ADELANTE);

/* ══════════════════════════════════════════════
   BORRADOR LOCAL (IndexedDB, respaldo en localStorage)
   IndexedDB aguanta varias fotos en base64; localStorage (~5 MB) no siempre.
   ══════════════════════════════════════════════ */
const Borrador = (() => {
  const BASE = 'aromas-borradores';
  const TABLA = 'menu';
  const PREFIJO_LS = 'aromas_borrador_menu_';
  let conexion = null;

  function abrir() {
    if (!conexion) {
      conexion = new Promise((resolver, rechazar) => {
        if (!window.indexedDB) return rechazar(new Error('IndexedDB no disponible'));
        const pedido = indexedDB.open(BASE, 1);
        pedido.onupgradeneeded = () => pedido.result.createObjectStore(TABLA);
        pedido.onsuccess = () => resolver(pedido.result);
        pedido.onerror = () => rechazar(pedido.error);
      });
    }
    return conexion;
  }

  async function operar(modo, accion) {
    const base = await abrir();
    return new Promise((resolver, rechazar) => {
      const transaccion = base.transaction(TABLA, modo);
      const pedido = accion(transaccion.objectStore(TABLA));
      transaccion.oncomplete = () => resolver(pedido.result);
      transaccion.onerror = () => rechazar(transaccion.error);
      transaccion.onabort = () => rechazar(transaccion.error);
    });
  }

  return {
    async leer(clave) {
      try {
        const valor = await operar('readonly', tabla => tabla.get(clave));
        if (valor) return valor;
      } catch (error) { /* se prueba el respaldo */ }
      try {
        const texto = localStorage.getItem(PREFIJO_LS + clave);
        return texto ? JSON.parse(texto) : null;
      } catch (error) {
        return null;
      }
    },

    async guardar(clave, valor) {
      try {
        await operar('readwrite', tabla => tabla.put(valor, clave));
        return true;
      } catch (error) {
        try {
          localStorage.setItem(PREFIJO_LS + clave, JSON.stringify(valor));
          return true;
        } catch (errorRespaldo) {
          console.warn('No se pudo guardar el borrador del menú:', errorRespaldo);
          return false;
        }
      }
    },

    async borrar(clave) {
      try { await operar('readwrite', tabla => tabla.delete(clave)); } catch (error) { /* nada */ }
      try { localStorage.removeItem(PREFIJO_LS + clave); } catch (error) { /* nada */ }
    },

    // Los borradores de semanas que ya pasaron no sirven más.
    async limpiarAnteriores(prefijo, lunesMinimo) {
      try {
        const claves = await operar('readonly', tabla => tabla.getAllKeys());
        const viejas = claves.filter(c => String(c).startsWith(prefijo) && String(c).slice(prefijo.length) < lunesMinimo);
        if (viejas.length > 0) await operar('readwrite', tabla => { viejas.forEach(c => tabla.delete(c)); return tabla.count(); });
      } catch (error) { /* nada */ }
    }
  };
})();

/* ══════════════════════════════════════════════
   ESTADO
   ══════════════════════════════════════════════ */
let semanaLunes = null;              // 'AAAA-MM-DD' del lunes que se está editando
let platos = [];                     // menú de la semana en edición
let diasEnPantalla = [];             // secciones visibles (incluye días sin platos)
let platosComprometidos = new Set(); // ids con pedidos confirmados
let feriados = new Map();            // 'AAAA-MM-DD' -> motivo
let hayCambiosSinPublicar = false;
let firmaServidor = '';              // cómo estaba el menú publicado al empezar a editar
let borradorGuardadoEn = null;       // timestamp del último guardado local
let ultimoGuardadoOk = true;
let cargando = false;
let numeroCarga = 0;                 // descarta respuestas de una semana que ya no se mira
let diaActivo = null;

// Popup de plato
let diaEnEdicion = null;
let platoEnEdicion = null;
let imagenElegida = null;

const contenedor = document.querySelector('#dias-admin');
const listaDias = document.querySelector('#semana-dias');
const modalPlato = document.querySelector('#modal-plato');
const formPlato = document.querySelector('#form-plato');
const inputNombre = document.querySelector('#plato-nombre');
const inputDescripcion = document.querySelector('#plato-descripcion');
const inputStock = document.querySelector('#plato-stock');
const inputImagen = document.querySelector('#plato-imagen');
const previewImagen = document.querySelector('#plato-preview');
const errorPlato = document.querySelector('#plato-error');

function claveBorrador(lunes = semanaLunes) {
  return `${prefijoBorrador()}${lunes}`;
}

function prefijoBorrador() {
  const usuario = Sesion.usuario && Sesion.usuario();
  return `${usuario && usuario.id != null ? usuario.id : 'admin'}|`;
}

function fechaDe(dia) {
  return sumarDias(semanaLunes, DIAS.indexOf(dia));
}

function motivoFeriado(dia) {
  return feriados.get(fechaDe(dia)) || null;
}

// Huella del menú del servidor: si cambia, el borrador quedó desactualizado.
function firmaDe(lista) {
  return JSON.stringify(lista
    .map(p => [String(p.id), p.dia, p.nombre, p.descripcion, p.stock, p.imagen, p.publicado])
    .sort((a, b) => a[0].localeCompare(b[0])));
}

/* ══════════════════════════════════════════════
   CALENDARIO SEMANAL
   ══════════════════════════════════════════════ */
function estadoDelDia(dia) {
  const platosDelDia = platos.filter(p => p.dia === dia);
  if (motivoFeriado(dia)) return platosDelDia.length > 0 ? 'conflicto' : 'feriado';
  if (platosDelDia.length > 0) return platosDelDia.every(p => p.publicado !== false) ? 'publicado' : 'pendiente';
  return diasEnPantalla.includes(dia) ? 'vacio' : 'libre';
}

const TEXTO_ESTADO = {
  publicado: 'Publicado',
  pendiente: 'Sin publicar',
  vacio: 'Sin platos',
  libre: 'Agregar',
  feriado: 'Feriado',
  conflicto: 'Feriado'
};

function crearTile(dia) {
  const iso = fechaDe(dia);
  const { dia: numero, mes } = partes(iso);
  const estado = estadoDelDia(dia);
  const cantidad = platos.filter(p => p.dia === dia).length;
  const motivo = motivoFeriado(dia);
  const esHoy = iso === Utils.fechaISO();

  const detalle = cantidad > 0 ? `${cantidad} plato${cantidad === 1 ? '' : 's'}` : TEXTO_ESTADO[estado];
  const etiqueta = `${NOMBRES_DIA[dia]} ${fechaLarga(iso)}: ${motivo ? `feriado (${motivo})` : detalle}`;

  return `
    <li>
      <button type="button"
              class="dia-tile dia-tile--${estado}${dia === diaActivo ? ' dia-tile--activo' : ''}"
              data-dia="${dia}"
              aria-label="${esc(etiqueta)}"
              ${dia === diaActivo ? 'aria-current="date"' : ''}
              title="${esc(motivo ? `Feriado: ${motivo}` : etiqueta)}">
        <span class="dia-tile__nombre">${DIAS_CORTOS[dia]}</span>
        <span class="dia-tile__numero">${numero}</span>
        <span class="dia-tile__mes">${mes.slice(0, 3)}</span>
        <span class="dia-tile__estado">
          <span class="dia-tile__punto" aria-hidden="true"></span>
          ${esc(motivo ? 'Feriado' : detalle)}
        </span>
        ${esHoy ? '<span class="dia-tile__hoy">Hoy</span>' : ''}
      </button>
    </li>`;
}

function estadoGeneral() {
  if (cargando) return { clase: 'cargando', texto: 'Cargando…' };
  if (platos.length === 0 && diasEnPantalla.length === 0) return { clase: 'vacio', texto: 'Sin menú cargado' };
  if (hayCambiosSinPublicar) return { clase: 'pendiente', texto: 'Cambios sin publicar' };
  if (platos.length > 0 && platos.every(p => p.publicado !== false)) return { clase: 'publicado', texto: 'Publicado' };
  return { clase: 'pendiente', texto: 'Sin publicar' };
}

function textoVisibilidad() {
  if (semanaLunes === LUNES_MINIMO) return 'Semana de pedido actual · los empleados ya pueden pedir para esta semana';
  const apertura = sumarDias(semanaLunes, -7);
  const { dia, mes } = partes(apertura);
  return `Los empleados podrán pedir para esta semana desde el lunes ${dia} de ${mes}`;
}

function renderCalendario() {
  const fin = sumarDias(semanaLunes, 5);
  document.querySelector('#semana-titulo').textContent = tituloSemana(semanaLunes);
  document.querySelector('#semana-rango').textContent =
    `${Utils.formatearFecha(semanaLunes)} – ${Utils.formatearFecha(fin)}`;
  document.querySelector('#semana-visibilidad').textContent = textoVisibilidad();

  document.querySelector('#semana-anterior').disabled = cargando || semanaLunes <= LUNES_MINIMO;
  document.querySelector('#semana-siguiente').disabled = cargando || semanaLunes >= LUNES_MAXIMO;
  document.querySelector('#semana-hoy').hidden = semanaLunes === LUNES_MINIMO;

  const estado = estadoGeneral();
  const pill = document.querySelector('#semana-estado');
  pill.className = `estado-pill estado-pill--${estado.clase}`;
  pill.querySelector('.estado-pill__texto').textContent = estado.texto;

  const infoBorrador = document.querySelector('#borrador-info');
  if (hayCambiosSinPublicar && borradorGuardadoEn) {
    infoBorrador.hidden = false;
    infoBorrador.classList.toggle('borrador-info--error', !ultimoGuardadoOk);
    infoBorrador.querySelector('.borrador-info__texto').textContent = ultimoGuardadoOk
      ? `Borrador guardado automáticamente · ${horaCorta(borradorGuardadoEn)}`
      : 'No se pudo guardar el borrador en este navegador';
  } else {
    infoBorrador.hidden = true;
  }
  document.querySelector('#btn-descartar').hidden = !hayCambiosSinPublicar;

  listaDias.innerHTML = cargando
    ? DIAS.map(() => '<li><span class="dia-tile dia-tile--esqueleto" aria-hidden="true"></span></li>').join('')
    : DIAS.map(crearTile).join('');
}

/* ══════════════════════════════════════════════
   SECCIONES DE CADA DÍA
   ══════════════════════════════════════════════ */
function textoStock(plato) {
  const stock = typeof plato.stock === 'number' ? plato.stock : 0;
  const disponibilidad = stock <= 0 ? 'Agotado' : `Stock: ${stock}`;
  return plato.publicado === false ? `${disponibilidad} · Sin publicar` : disponibilidad;
}

function crearTarjeta(plato) {
  return `
    <article class="dish-card" data-id="${esc(plato.id)}">
      <h3 class="card-title">${esc(plato.nombre)}</h3>
      <div class="card-img-wrap">
        <span class="card-badge">${esc(textoStock(plato))}</span>
        <img src="${esc(Utils.urlImagen(plato.imagen))}" alt="${esc(plato.alt || plato.nombre)}" class="card-img" />
      </div>
      <p class="card-desc">${esc(plato.descripcion)}</p>
      <div class="card-acciones">
        <button type="button" class="icon-circle-btn card-btn-edit" aria-label="Editar ${esc(plato.nombre)}">${ICONO_EDITAR}</button>
        <button type="button" class="icon-circle-btn card-btn-remove" aria-label="Quitar ${esc(plato.nombre)}">${ICONO_X}</button>
      </div>
    </article>`;
}

function crearSeccion(dia) {
  const iso = fechaDe(dia);
  const { dia: numero, mes } = partes(iso);
  const platosDelDia = platos.filter(p => p.dia === dia);
  const motivo = motivoFeriado(dia);
  const cantidad = platosDelDia.length;

  const tarjetas = cantidad > 0
    ? platosDelDia.map(crearTarjeta).join('')
    : '<p class="mensaje-dia-vacio">Este día todavía no tiene platos. Agregá uno con el botón +</p>';

  const alerta = motivo ? `
      <p class="day-alerta" role="alert">
        ${ICONO_ALERTA}
        <span>El ${NOMBRES_DIA[dia].toLowerCase()} ${Utils.formatearCorta(iso)} es feriado (${esc(motivo)}). Quitá este día antes de publicar.</span>
      </p>` : '';

  return `
    <section class="day-section${dia === diaActivo ? ' day-section--activa' : ''}" data-dia="${dia}" id="dia-${dia}" aria-labelledby="titulo-${dia}">
      <div class="day-header">
        <div class="day-titulo">
          <span class="day-titulo__chip" aria-hidden="true">
            <span class="day-titulo__num">${numero}</span>
            <span class="day-titulo__mes">${mes.slice(0, 3)}</span>
          </span>
          <div>
            <h2 class="day-titulo__nombre" id="titulo-${dia}">${NOMBRES_DIA[dia]}</h2>
            <p class="day-titulo__fecha">${fechaLarga(iso)} · ${cantidad} plato${cantidad === 1 ? '' : 's'}</p>
          </div>
        </div>

        <button type="button" class="btn-cancel btn-borrar-dia">Borrar día</button>
      </div>
      ${alerta}

      <div class="day-body">
        <div class="cards-grid">${tarjetas}</div>
        <button type="button" class="icon-circle-btn btn-add-dish" aria-label="Agregar plato al ${NOMBRES_DIA[dia].toLowerCase()}">${ICONO_MAS}</button>
      </div>
    </section>`;
}

let observador = null;

// El día que se está viendo queda resaltado en el calendario.
function observarSecciones() {
  if (observador) observador.disconnect();
  if (!('IntersectionObserver' in window)) return;
  observador = new IntersectionObserver((entradas) => {
    const visible = entradas.find(e => e.isIntersecting);
    if (visible) marcarDiaActivo(visible.target.dataset.dia);
  }, { rootMargin: '-35% 0px -60% 0px' });
  contenedor.querySelectorAll('.day-section').forEach(s => observador.observe(s));
}

function marcarDiaActivo(dia) {
  diaActivo = dia;
  listaDias.querySelectorAll('.dia-tile').forEach(tile => {
    const activo = tile.dataset.dia === dia;
    tile.classList.toggle('dia-tile--activo', activo);
    if (activo) tile.setAttribute('aria-current', 'date');
    else tile.removeAttribute('aria-current');
  });
  contenedor.querySelectorAll('.day-section').forEach(s =>
    s.classList.toggle('day-section--activa', s.dataset.dia === dia));
}

function render() {
  diasEnPantalla.sort((a, b) => DIAS.indexOf(a) - DIAS.indexOf(b));
  if (!diasEnPantalla.includes(diaActivo)) diaActivo = diasEnPantalla[0] || null;

  renderCalendario();
  if (cargando) {
    contenedor.innerHTML = '<p class="mensaje-dia-vacio">Cargando el menú de la semana…</p>';
    return;
  }

  contenedor.innerHTML = diasEnPantalla.length > 0
    ? diasEnPantalla.map(crearSeccion).join('')
    : `<div class="semana-vacia">
         <p class="semana-vacia__titulo">Todavía no hay menú para esta semana</p>
         <p class="semana-vacia__texto">Elegí un día en el calendario para empezar a cargar platos.</p>
       </div>`;
  observarSecciones();
}

/* ══════════════════════════════════════════════
   GUARDADO AUTOMÁTICO DEL BORRADOR
   ══════════════════════════════════════════════ */
let colaGuardado = Promise.resolve();
let esperaModal = null;

function estadoModal() {
  if (!modalPlato.open) return null;
  return {
    dia: diaEnEdicion,
    platoId: platoEnEdicion ? platoEnEdicion.id : null,
    nombre: inputNombre.value,
    descripcion: inputDescripcion.value,
    stock: inputStock.value,
    imagen: imagenElegida
  };
}

function guardarBorrador() {
  if (!semanaLunes || cargando) return;
  const clave = claveBorrador();
  const modal = estadoModal();

  // Sin cambios y sin un plato a medio cargar no hay nada que recordar.
  if (!hayCambiosSinPublicar && !modal) {
    borradorGuardadoEn = null;
    colaGuardado = colaGuardado.then(() => Borrador.borrar(clave));
    return;
  }

  const datos = {
    version: VERSION_BORRADOR,
    lunes: semanaLunes,
    guardado: Date.now(),
    firmaBase: firmaServidor,
    hayCambios: hayCambiosSinPublicar,
    platos: platos.map(p => ({ ...p })),
    dias: [...diasEnPantalla],
    modal
  };

  // En cola: un guardado viejo nunca pisa a uno más nuevo.
  colaGuardado = colaGuardado.then(async () => {
    const ok = await Borrador.guardar(clave, datos);
    if (clave !== claveBorrador()) return;
    if (ok) borradorGuardadoEn = datos.guardado;
    else if (ultimoGuardadoOk) UI.aviso('No se pudo guardar el borrador en este navegador (¿almacenamiento lleno?). Publicá para no perder los cambios.', 'error', 6000);
    ultimoGuardadoOk = ok;
    renderCalendario();
  });
}

function guardarModalEnDiferido() {
  clearTimeout(esperaModal);
  esperaModal = setTimeout(guardarBorrador, 350);
}

function marcarCambios() {
  hayCambiosSinPublicar = true;
  guardarBorrador();
}

/* ══════════════════════════════════════════════
   CARGA DE UNA SEMANA
   ══════════════════════════════════════════════ */
async function cargarFeriados() {
  try {
    const lista = await Api.Feriados.listar();
    feriados = new Map(lista.map(f => [String(f.fecha), f.motivo]));
  } catch (error) {
    console.warn('No se pudieron cargar los feriados:', error);
  }
}

async function cargarSemana(lunes) {
  // Lo pendiente de la semana anterior termina de guardarse antes de cambiar.
  clearTimeout(esperaModal);
  if (modalPlato.open) modalPlato.close();

  const carga = ++numeroCarga;
  semanaLunes = lunes;
  cargando = true;
  hayCambiosSinPublicar = false;
  borradorGuardadoEn = null;
  ultimoGuardadoOk = true;
  diaActivo = null;
  actualizarURL();
  render();

  try {
    const [menu, comprometidos, borrador] = await Promise.all([
      Api.Menu.listarTodos(lunes),
      Api.Menu.platosConPedidos(lunes),
      Borrador.leer(claveBorrador(lunes))
    ]);
    if (carga !== numeroCarga) return;

    firmaServidor = firmaDe(menu);
    platosComprometidos = new Set(comprometidos.map(String));
    cargando = false;

    if (borrador && borrador.version === VERSION_BORRADOR && borrador.lunes === lunes) {
      restaurarBorrador(borrador);
    } else {
      platos = menu.map(p => ({ ...p, id: String(p.id) }));
      diasEnPantalla = DIAS.filter(dia => platos.some(p => p.dia === dia));
      render();
    }
  } catch (error) {
    if (carga !== numeroCarga) return;
    console.error('Error al cargar el menú:', error);
    cargando = false;
    platos = [];
    diasEnPantalla = [];
    render();
    contenedor.innerHTML = '<p class="mensaje-dia-vacio">No se pudo cargar el menú. Intente nuevamente más tarde.</p>';
  }
}

function restaurarBorrador(borrador) {
  platos = borrador.platos;
  diasEnPantalla = borrador.dias.filter(d => DIAS.includes(d));
  hayCambiosSinPublicar = Boolean(borrador.hayCambios);
  borradorGuardadoEn = borrador.guardado;
  render();

  if (hayCambiosSinPublicar) {
    const desactualizado = borrador.firmaBase !== firmaServidor;
    UI.aviso(desactualizado
      ? 'Se recuperó tu borrador, pero el menú publicado cambió desde entonces. Revisalo antes de publicar o descartá el borrador.'
      : `Se recuperó tu borrador sin publicar (guardado a las ${horaCorta(borrador.guardado)}).`,
    desactualizado ? 'error' : 'info', 6000);
  }

  // Si había un plato a medio cargar, se vuelve a abrir tal cual estaba.
  const modal = borrador.modal;
  if (modal && DIAS.includes(modal.dia)) {
    if (!diasEnPantalla.includes(modal.dia)) {
      diasEnPantalla.push(modal.dia);
      render();
    }
    const plato = modal.platoId ? platos.find(p => p.id === modal.platoId) || null : null;
    abrirModalPlato(modal.dia, plato, modal);
  }
}

function actualizarURL() {
  try {
    const url = new URL(window.location.href);
    if (semanaLunes === LUNES_MINIMO) url.searchParams.delete('semana');
    else url.searchParams.set('semana', semanaLunes);
    history.replaceState(null, '', url);
  } catch (error) { /* file:// u otro caso raro: no es crítico */ }
}

function semanaInicial() {
  const pedida = new URLSearchParams(window.location.search).get('semana');
  if (!esISOValida(pedida)) return LUNES_MINIMO;
  const lunes = lunesDe(pedida);
  if (lunes < LUNES_MINIMO) return LUNES_MINIMO;
  if (lunes > LUNES_MAXIMO) return LUNES_MAXIMO;
  return lunes;
}

/* ══════════════════════════════════════════════
   DÍAS: elegir en el calendario, borrar
   ══════════════════════════════════════════════ */
function irADia(dia) {
  const seccion = contenedor.querySelector(`.day-section[data-dia="${dia}"]`);
  if (!seccion) return;
  marcarDiaActivo(dia);
  seccion.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function elegirDia(dia) {
  if (cargando) return;

  const motivo = motivoFeriado(dia);
  if (motivo && !diasEnPantalla.includes(dia)) {
    UI.aviso(`El ${NOMBRES_DIA[dia].toLowerCase()} ${Utils.formatearCorta(fechaDe(dia))} es feriado (${motivo}): no lleva menú.`, 'error');
    return;
  }

  if (!diasEnPantalla.includes(dia)) {
    diasEnPantalla.push(dia);
    diaActivo = dia;
    marcarCambios();
    render();
  }
  irADia(dia);
}

async function borrarDia(dia) {
  const nombre = NOMBRES_DIA[dia].toLowerCase();
  const platosDelDia = platos.filter(p => p.dia === dia);
  const conPedidos = platosDelDia.filter(p => platosComprometidos.has(p.id));

  // CU Eliminar menú: se avisa si hay pedidos confirmados
  const mensaje = conPedidos.length > 0
    ? `El ${nombre} tiene platos con pedidos confirmados (${conPedidos.map(p => p.nombre).join(', ')}). ¿Borrar el día igual?`
    : `¿Borrar el ${nombre} ${Utils.formatearCorta(fechaDe(dia))} y sus ${platosDelDia.length} plato(s) del menú?`;

  const acepta = await UI.confirmar(mensaje, { aceptar: 'Borrar día', peligro: true });
  if (!acepta) return;

  platos = platos.filter(p => p.dia !== dia);
  diasEnPantalla = diasEnPantalla.filter(d => d !== dia);
  marcarCambios();
  render();
}

/* ══════════════════════════════════════════════
   PLATOS: quitar, agregar, editar (popup)
   ══════════════════════════════════════════════ */
async function quitarPlato(id) {
  const plato = platos.find(p => p.id === id);
  if (!plato) return;

  const mensaje = platosComprometidos.has(id)
    ? `"${plato.nombre}" tiene pedidos confirmados. ¿Quitarlo del menú igual?`
    : `¿Quitar "${plato.nombre}" del menú?`;

  const acepta = await UI.confirmar(mensaje, { aceptar: 'Quitar', peligro: true });
  if (!acepta) return;

  platos = platos.filter(p => p.id !== id);
  marcarCambios();
  render();
}

function mostrarErrorPlato(texto) {
  errorPlato.textContent = texto;
  errorPlato.hidden = !texto;
}

// "valores" viene del borrador cuando se reabre un plato que quedó a medio cargar.
function abrirModalPlato(dia, plato = null, valores = null) {
  diaEnEdicion = dia;
  platoEnEdicion = plato;
  imagenElegida = valores ? valores.imagen : (plato ? plato.imagen : null);

  document.querySelector('#modal-plato-titulo').textContent =
    `${plato ? 'Editar plato' : 'Agregar plato'} · ${NOMBRES_DIA[dia]} ${Utils.formatearCorta(fechaDe(dia))}`;
  document.querySelector('#btn-guardar-plato').textContent = plato ? 'Guardar cambios' : 'Agregar plato';

  inputNombre.value = valores ? valores.nombre : (plato ? plato.nombre : '');
  inputDescripcion.value = valores ? valores.descripcion : (plato ? plato.descripcion : '');
  inputStock.value = valores ? valores.stock : (plato && typeof plato.stock === 'number' ? plato.stock : 20);
  inputImagen.value = '';
  delete previewImagen.dataset.respaldo;
  previewImagen.src = Utils.urlImagen(imagenElegida);
  mostrarErrorPlato('');

  modalPlato.showModal();
  inputNombre.focus();
  guardarBorrador();
}

function validarPlato() {
  const titulo = inputNombre.value.trim();
  const descripcion = inputDescripcion.value.trim();
  const stock = Number(inputStock.value);

  if (titulo.length < 3) return 'El nombre debe tener al menos 3 caracteres.';
  if (descripcion.length < 10) return 'La descripción debe tener al menos 10 caracteres.';
  if (!Number.isInteger(stock) || stock < 0 || stock > 999) return 'La cantidad disponible debe ser un número entero entre 0 y 999.';

  const repetido = platos.some(p =>
    p.dia === diaEnEdicion &&
    p !== platoEnEdicion &&
    p.nombre.toLowerCase() === titulo.toLowerCase());
  if (repetido) return `Ya hay un plato llamado "${titulo}" ese día.`;

  return null;
}

function guardarPlato(evento) {
  evento.preventDefault();

  const error = validarPlato();
  if (error) {
    mostrarErrorPlato(error);
    return;
  }

  const datos = {
    nombre: inputNombre.value.trim(),
    descripcion: inputDescripcion.value.trim(),
    alt: inputNombre.value.trim(),
    stock: Number(inputStock.value),
    imagen: imagenElegida || IMAGEN_POR_DEFECTO,
    publicado: false
  };

  if (platoEnEdicion) {
    Object.assign(platoEnEdicion, datos);
  } else {
    // El id definitivo lo asigna el backend; este es temporal
    platos.push({ id: `${diaEnEdicion.slice(0, 3)}-${Date.now().toString(36)}`, dia: diaEnEdicion, ...datos });
  }

  hayCambiosSinPublicar = true;
  modalPlato.close();   // el evento "close" guarda el borrador ya sin el popup
  render();
}

inputImagen.addEventListener('change', () => {
  const archivo = inputImagen.files[0];
  if (!archivo) return;

  if (!archivo.type.startsWith('image/')) {
    mostrarErrorPlato('El archivo elegido no es una imagen.');
    inputImagen.value = '';
    return;
  }
  if (archivo.size > MAX_IMAGEN_BYTES) {
    mostrarErrorPlato('La imagen es muy pesada (máximo 1,5 MB).');
    inputImagen.value = '';
    return;
  }

  // Data URL: viaja en el JSON (base64) y el backend la guarda en /uploads.
  const lector = new FileReader();
  lector.addEventListener('load', () => {
    imagenElegida = lector.result;
    previewImagen.src = imagenElegida;
    mostrarErrorPlato('');
    guardarBorrador();
  });
  lector.readAsDataURL(archivo);
});

formPlato.addEventListener('submit', guardarPlato);
formPlato.addEventListener('input', (evento) => {
  if (evento.target !== inputImagen) guardarModalEnDiferido();
});
document.querySelector('#btn-cancelar-plato').addEventListener('click', () => modalPlato.close());
modalPlato.addEventListener('close', () => {
  clearTimeout(esperaModal);
  guardarBorrador();
});

/* ══════════════════════════════════════════════
   PUBLICAR (HU-11: confirmar menú) / DESCARTAR BORRADOR
   ══════════════════════════════════════════════ */
async function publicarMenu() {
  if (cargando) return;
  if (platos.length === 0) {
    UI.aviso('Cargá al menos un plato antes de publicar.', 'error');
    return;
  }

  const enFeriado = diasEnPantalla.filter(dia => motivoFeriado(dia) && platos.some(p => p.dia === dia));
  if (enFeriado.length > 0) {
    UI.aviso(`${enFeriado.map(d => NOMBRES_DIA[d]).join(', ')}: es feriado. Quitá ese día antes de publicar.`, 'error', 5000);
    irADia(enFeriado[0]);
    return;
  }

  const semana = tituloSemana(semanaLunes).replace('Semana', 'la semana');
  const diasVacios = diasEnPantalla.filter(dia => !platos.some(p => p.dia === dia));
  const mensaje = diasVacios.length > 0
    ? `Los días ${diasVacios.map(d => NOMBRES_DIA[d]).join(', ')} no tienen platos y no se mostrarán. ¿Publicar igual el menú de ${semana}?`
    : `¿Publicar el menú de ${semana}? Los empleados lo verán al hacer su pedido.`;

  const acepta = await UI.confirmar(mensaje, { aceptar: 'Publicar' });
  if (!acepta) return;
  

  const boton = document.querySelector('#btn-publicar');
  const lunes = semanaLunes;
  boton.disabled = true;
  try {
    const publicados = await Api.Menu.publicar(platos, lunes);
    if (lunes !== semanaLunes) return;
    platos = publicados.map(p => ({ ...p, id: String(p.id) }));
    firmaServidor = firmaDe(publicados);
    diasEnPantalla = DIAS.filter(dia => platos.some(p => p.dia === dia));
    hayCambiosSinPublicar = false;
    guardarBorrador();   // sin cambios pendientes: borra el borrador
    render();
    UI.aviso('Menú publicado correctamente', 'exito');
  } catch (error) {
    // El borrador sigue guardado: no se pierde nada si falla la red o se venció la sesión.
    UI.aviso(error.message, 'error', 5000);
  } finally {
    boton.disabled = false;
  }
}

async function descartarBorrador() {
  const acepta = await UI.confirmar(
    'Se van a perder los cambios que no publicaste y se vuelve al menú guardado. ¿Descartar el borrador?',
    { aceptar: 'Descartar', peligro: true });
  if (!acepta) return;

  await colaGuardado;   // que ningún guardado pendiente lo vuelva a escribir
  await Borrador.borrar(claveBorrador());
  cargarSemana(semanaLunes);
}

/* ══════════════════════════════════════════════
   EVENTOS
   ══════════════════════════════════════════════ */
contenedor.addEventListener('click', (evento) => {
  const seccion = evento.target.closest('.day-section');
  if (!seccion) return;
  const dia = seccion.dataset.dia;

  if (evento.target.closest('.btn-borrar-dia')) {
    borrarDia(dia);
  } else if (evento.target.closest('.btn-add-dish')) {
    abrirModalPlato(dia);
  } else if (evento.target.closest('.card-btn-remove')) {
    quitarPlato(evento.target.closest('.dish-card').dataset.id);
  } else if (evento.target.closest('.card-btn-edit')) {
    const id = evento.target.closest('.dish-card').dataset.id;
    abrirModalPlato(dia, platos.find(p => p.id === id));
  }
});

listaDias.addEventListener('click', (evento) => {
  const tile = evento.target.closest('.dia-tile[data-dia]');
  if (tile) elegirDia(tile.dataset.dia);
});

document.querySelector('#semana-anterior').addEventListener('click', () => {
  if (semanaLunes > LUNES_MINIMO) cargarSemana(sumarDias(semanaLunes, -7));
});
document.querySelector('#semana-siguiente').addEventListener('click', () => {
  if (semanaLunes < LUNES_MAXIMO) cargarSemana(sumarDias(semanaLunes, 7));
});
document.querySelector('#semana-hoy').addEventListener('click', () => cargarSemana(LUNES_MINIMO));
document.querySelector('#btn-publicar').addEventListener('click', publicarMenu);
document.querySelector('#btn-descartar').addEventListener('click', descartarBorrador);

// Al ocultar la pestaña (cambio de app, cierre, F5) se fuerza el guardado pendiente.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && esperaModal) {
    clearTimeout(esperaModal);
    guardarBorrador();
  }
});

// Con el borrador guardado, recargar no pierde nada: solo se avisa si no se pudo guardar.
window.addEventListener('beforeunload', (evento) => {
  if (!hayCambiosSinPublicar || ultimoGuardadoOk) return;
  evento.preventDefault();
  evento.returnValue = '';
});

if (Sesion.autorizado) {
  Borrador.limpiarAnteriores(prefijoBorrador(), LUNES_MINIMO);
  cargarFeriados().then(() => {
    if (!cargando) render();
  });
  cargarSemana(semanaInicial());
}
