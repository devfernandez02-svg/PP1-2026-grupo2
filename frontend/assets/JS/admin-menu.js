/* ══════════════════════════════════════════════
   ADMINISTRAR MENÚ (Pantalla 7 · Administrador)
   GET /api/menu                    -> menú completo (incluye borradores)
   GET /api/menu/platos-con-pedidos -> para avisar antes de borrar
   PUT /api/menu/publicar           -> guarda y publica todo el menú

   Los cambios (agregar/editar/quitar platos, cambiar o borrar días)
   se hacen en memoria y recién se envían con "Publicar menús".
   ══════════════════════════════════════════════ */

const esc = Utils.escaparHTML;
const DIAS = Utils.DIAS;
const NOMBRES_DIA = Utils.NOMBRES_DIA;

const IMAGEN_POR_DEFECTO = 'assets/img/foto_comida.png';
const MAX_IMAGEN_BYTES = 1.5 * 1024 * 1024;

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
const ICONO_FLECHA = `
  <svg class="day-select-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
    <polyline points="6 9 12 15 18 9"/>
  </svg>`;

/* ══════════════════════════════════════════════
   ESTADO
   ══════════════════════════════════════════════ */
let platos = [];                     // menú completo en edición
let diasEnPantalla = [];             // secciones visibles (incluye días sin platos)
let platosComprometidos = new Set(); // ids con pedidos confirmados
let hayCambiosSinPublicar = false;

// Popup de plato
let diaEnEdicion = null;
let platoEnEdicion = null;
let imagenElegida = null;

const contenedor = document.querySelector('#dias-admin');
const modalPlato = document.querySelector('#modal-plato');
const formPlato = document.querySelector('#form-plato');
const inputNombre = document.querySelector('#plato-nombre');
const inputDescripcion = document.querySelector('#plato-descripcion');
const inputStock = document.querySelector('#plato-stock');
const inputImagen = document.querySelector('#plato-imagen');
const previewImagen = document.querySelector('#plato-preview');
const errorPlato = document.querySelector('#plato-error');

/* ══════════════════════════════════════════════
   RENDER (misma estructura que el diseño original)
   ══════════════════════════════════════════════ */
function textoStock(plato) {
  const stock = typeof plato.stock === 'number' ? plato.stock : 0;
  const disponibilidad = stock <= 0 ? 'Agotado' : `Stock: ${stock}`;
  return plato.publicado === false ? `${disponibilidad} · Sin publicar` : disponibilidad;
}

function crearTarjeta(plato) {
  return `
    <article class="dish-card" data-id="${esc(plato.id)}">
      <h3 class="card-title">${esc(plato.titulo)}</h3>
      <div class="card-img-wrap">
        <span class="card-badge">${esc(textoStock(plato))}</span>
        <img src="${esc(Utils.urlImagen(plato.imagen))}" alt="${esc(plato.alt || plato.titulo)}" class="card-img" />
      </div>
      <p class="card-desc">${esc(plato.descripcion)}</p>
      <div class="card-acciones">
        <button type="button" class="icon-circle-btn card-btn-edit" aria-label="Editar ${esc(plato.titulo)}">${ICONO_EDITAR}</button>
        <button type="button" class="icon-circle-btn card-btn-remove" aria-label="Quitar ${esc(plato.titulo)}">${ICONO_X}</button>
      </div>
    </article>`;
}

function crearSeccion(dia, indice) {
  const platosDelDia = platos.filter(p => p.dia === dia);
  const opciones = DIAS.map(opcion => `
    <li>
      <input type="radio" name="dia-${indice}" value="${opcion}" id="d${indice}-${opcion}" class="day-radio" ${opcion === dia ? 'checked' : ''}>
      <label for="d${indice}-${opcion}">${NOMBRES_DIA[opcion]}</label>
    </li>`).join('');

  const tarjetas = platosDelDia.length > 0
    ? platosDelDia.map(crearTarjeta).join('')
    : '<p class="mensaje-dia-vacio">Este día todavía no tiene platos. Agregá uno con el botón +</p>';

  return `
    <section class="day-section" data-dia="${dia}">
      <div class="day-header">
        <details class="day-select">
          <summary class="day-select-summary">
            <span class="day-select-text">
              <span class="day-placeholder">Seleccionar día</span>
              ${DIAS.map(d => `<span class="day-chosen" data-day="${d}">${NOMBRES_DIA[d]}</span>`).join('')}
            </span>
            ${ICONO_FLECHA}
          </summary>
          <ul class="day-options">${opciones}</ul>
        </details>

        <button type="button" class="btn-cancel btn-borrar-dia">Borrar día</button>
      </div>

      <div class="day-body">
        <div class="cards-grid">${tarjetas}</div>
        <button type="button" class="icon-circle-btn btn-add-dish" aria-label="Agregar plato al ${NOMBRES_DIA[dia].toLowerCase()}">${ICONO_MAS}</button>
      </div>
    </section>`;
}

function ordenarDias() {
  diasEnPantalla.sort((a, b) => DIAS.indexOf(a) - DIAS.indexOf(b));
}

function render() {
  ordenarDias();
  contenedor.innerHTML = diasEnPantalla.length > 0
    ? diasEnPantalla.map(crearSeccion).join('')
    : '<p class="mensaje-dia-vacio">No hay días cargados. Usá "Añadir día" para empezar a armar el menú.</p>';
}

function marcarCambios() {
  hayCambiosSinPublicar = true;
}

/* ══════════════════════════════════════════════
   CARGA
   ══════════════════════════════════════════════ */
async function cargarMenu() {
  try {
    const [menu, comprometidos] = await Promise.all([
      Api.Menu.listarTodos(),
      Api.Menu.platosConPedidos()
    ]);
    platos = menu.map(p => ({ ...p }));
    platosComprometidos = new Set(comprometidos);
    diasEnPantalla = DIAS.filter(dia => platos.some(p => p.dia === dia));
    render();
  } catch (error) {
    console.error('Error al cargar el menú:', error);
    contenedor.innerHTML = '<p class="mensaje-dia-vacio">No se pudo cargar el menú. Intente nuevamente más tarde.</p>';
  }
}

/* ══════════════════════════════════════════════
   DÍAS: cambiar, borrar, añadir
   ══════════════════════════════════════════════ */
function cambiarDia(seccion, radio) {
  const diaAnterior = seccion.dataset.dia;
  const diaNuevo = radio.value;
  seccion.querySelector('.day-select').open = false;

  if (diaNuevo === diaAnterior) return;

  if (diasEnPantalla.includes(diaNuevo)) {
    UI.aviso(`El ${NOMBRES_DIA[diaNuevo].toLowerCase()} ya tiene su propia sección.`, 'error');
    seccion.querySelector(`.day-radio[value="${diaAnterior}"]`).checked = true;
    return;
  }

  platos.forEach(plato => {
    if (plato.dia === diaAnterior) {
      plato.dia = diaNuevo;
      plato.publicado = false;
    }
  });
  diasEnPantalla[diasEnPantalla.indexOf(diaAnterior)] = diaNuevo;
  marcarCambios();
  render();
}

async function borrarDia(dia) {
  const nombre = NOMBRES_DIA[dia].toLowerCase();
  const platosDelDia = platos.filter(p => p.dia === dia);
  const conPedidos = platosDelDia.filter(p => platosComprometidos.has(p.id));

  // CU Eliminar menú: se avisa si hay pedidos confirmados
  const mensaje = conPedidos.length > 0
    ? `El ${nombre} tiene platos con pedidos confirmados (${conPedidos.map(p => p.titulo).join(', ')}). ¿Borrar el día igual?`
    : `¿Borrar el ${nombre} y sus ${platosDelDia.length} plato(s) del menú?`;

  const acepta = await UI.confirmar(mensaje, { aceptar: 'Borrar día', peligro: true });
  if (!acepta) return;

  platos = platos.filter(p => p.dia !== dia);
  diasEnPantalla = diasEnPantalla.filter(d => d !== dia);
  marcarCambios();
  render();
}

function anadirDia() {
  const libre = DIAS.find(dia => !diasEnPantalla.includes(dia));
  if (!libre) {
    UI.aviso('Ya están cargados todos los días de la semana.', 'error');
    return;
  }
  diasEnPantalla.push(libre);
  marcarCambios();
  render();

  const seccion = contenedor.querySelector(`.day-section[data-dia="${libre}"]`);
  seccion.scrollIntoView({ behavior: 'smooth', block: 'center' });
  UI.aviso(`Se agregó el ${NOMBRES_DIA[libre].toLowerCase()}. Podés cambiarlo con el selector de día.`, 'info');
}

/* ══════════════════════════════════════════════
   PLATOS: quitar, agregar, editar (popup)
   ══════════════════════════════════════════════ */
async function quitarPlato(id) {
  const plato = platos.find(p => p.id === id);
  if (!plato) return;

  const mensaje = platosComprometidos.has(id)
    ? `"${plato.titulo}" tiene pedidos confirmados. ¿Quitarlo del menú igual?`
    : `¿Quitar "${plato.titulo}" del menú?`;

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

function abrirModalPlato(dia, plato = null) {
  diaEnEdicion = dia;
  platoEnEdicion = plato;
  imagenElegida = plato ? plato.imagen : null;

  document.querySelector('#modal-plato-titulo').textContent =
    `${plato ? 'Editar plato' : 'Agregar plato'} · ${NOMBRES_DIA[dia]}`;
  document.querySelector('#btn-guardar-plato').textContent = plato ? 'Guardar cambios' : 'Agregar plato';

  inputNombre.value = plato ? plato.titulo : '';
  inputDescripcion.value = plato ? plato.descripcion : '';
  inputStock.value = plato && typeof plato.stock === 'number' ? plato.stock : 20;
  inputImagen.value = '';
  delete previewImagen.dataset.respaldo;
  previewImagen.src = Utils.urlImagen(imagenElegida);
  mostrarErrorPlato('');

  modalPlato.showModal();
  inputNombre.focus();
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
    p.titulo.toLowerCase() === titulo.toLowerCase());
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
    titulo: inputNombre.value.trim(),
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

  modalPlato.close();
  marcarCambios();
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

  // Data URL: con Spring Boot puede viajar en el JSON (base64)
  // o reemplazarse por un upload multipart a /api/menu/imagenes.
  const lector = new FileReader();
  lector.addEventListener('load', () => {
    imagenElegida = lector.result;
    previewImagen.src = imagenElegida;
    mostrarErrorPlato('');
  });
  lector.readAsDataURL(archivo);
});

formPlato.addEventListener('submit', guardarPlato);
document.querySelector('#btn-cancelar-plato').addEventListener('click', () => modalPlato.close());

/* ══════════════════════════════════════════════
   PUBLICAR (HU-11: confirmar menú)
   ══════════════════════════════════════════════ */
async function publicarMenu() {
  if (platos.length === 0) {
    UI.aviso('Cargá al menos un plato antes de publicar.', 'error');
    return;
  }

  const diasVacios = diasEnPantalla.filter(dia => !platos.some(p => p.dia === dia));
  const mensaje = diasVacios.length > 0
    ? `Los días ${diasVacios.map(d => NOMBRES_DIA[d]).join(', ')} no tienen platos y no se mostrarán. ¿Publicar igual?`
    : '¿Publicar el menú? Los empleados lo verán al hacer su pedido.';

  const acepta = await UI.confirmar(mensaje, { aceptar: 'Publicar' });
  if (!acepta) return;

  const boton = document.querySelector('#btn-publicar');
  boton.disabled = true;
  try {
    platos = (await Api.Menu.publicar(platos)).map(p => ({ ...p }));
    hayCambiosSinPublicar = false;
    render();
    UI.aviso('Menú publicado correctamente', 'exito');
  } catch (error) {
    UI.aviso(error.message, 'error', 5000);
  } finally {
    boton.disabled = false;
  }
}

/* ══════════════════════════════════════════════
   EVENTOS
   ══════════════════════════════════════════════ */
contenedor.addEventListener('change', (evento) => {
  const radio = evento.target.closest('.day-radio');
  if (radio) cambiarDia(radio.closest('.day-section'), radio);
});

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

// Un clic fuera del selector de día lo cierra
document.addEventListener('click', (evento) => {
  contenedor.querySelectorAll('.day-select[open]').forEach(selector => {
    if (!selector.contains(evento.target)) selector.open = false;
  });
});

document.querySelector('#btn-anadir-dia').addEventListener('click', anadirDia);
document.querySelector('#btn-publicar').addEventListener('click', publicarMenu);

// Aviso del navegador si se intenta salir con cambios sin publicar
window.addEventListener('beforeunload', (evento) => {
  if (!hayCambiosSinPublicar) return;
  evento.preventDefault();
  evento.returnValue = '';
});

if (Sesion.autorizado) cargarMenu();
