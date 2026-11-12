/* ══════════════════════════════════════════════
   PERFIL DE USUARIO (Pantalla 6)
   GET /api/usuarios/me  -> carga los datos
   PUT /api/usuarios/me  -> guarda los cambios
   El "modo edición" sigue siendo el checkbox #modoEdicion
   (solo CSS); este script le suma carga, validación,
   guardado, foto de perfil y restauración al cancelar.
   ══════════════════════════════════════════════ */

const MAX_FOTO_BYTES = 1.5 * 1024 * 1024; // 1,5 MB

const checkboxEdicion = document.querySelector('#modoEdicion');
const formPerfil = document.querySelector('#formPerfil');
const avatar = document.querySelector('.perfil-avatar-placeholder');
const inputFoto = document.querySelector('#inputFoto');
const botonGuardar = formPerfil.querySelector('.btn-guardar');

const CAMPOS = {
  nombre: document.querySelector('#nombre'),
  fechaNacimiento: document.querySelector('#fechaNacimiento'),
  email: document.querySelector('#email'),
  dni: document.querySelector('#dni'),
  telefono: document.querySelector('#telefono'),
  comentarios: document.querySelector('#comentarios')
};

// Copia de los datos tal como están guardados (para "Cancelar")
let perfilGuardado = null;
let fotoActual = null;

/* ── Render ── */
function mostrarFoto(foto) {
  fotoActual = foto || null;
  avatar.innerHTML = '';
  if (fotoActual) {
    const imagen = document.createElement('img');
    imagen.src = fotoActual;
    imagen.alt = 'Foto de perfil';
    avatar.appendChild(imagen);
  } else {
    const texto = document.createElement('span');
    texto.textContent = 'Foto de perfil';
    avatar.appendChild(texto);
  }
}

function completarFormulario(perfil) {
  Object.entries(CAMPOS).forEach(([campo, input]) => {
    input.value = perfil[campo] || '';
  });
  // '+5493415551234' -> '+54 9 341 555-1234'
  CAMPOS.telefono.value = perfil.telefono ? Utils.Telefono.formatear(perfil.telefono) : '';
  mostrarFoto(perfil.foto);
  limpiarErrores();
}

/* ── Modo edición: habilita el teclado sobre los campos ── */
function actualizarModoEdicion() {
  const editando = checkboxEdicion.checked;
  Object.values(CAMPOS).forEach(input => { input.tabIndex = editando ? 0 : -1; });
  avatar.style.cursor = editando ? 'pointer' : 'default';

  // Al salir sin guardar (botón Cancelar o lápiz) se restauran los datos
  if (!editando && perfilGuardado) completarFormulario(perfilGuardado);
  if (editando) CAMPOS.nombre.focus();
}

/* ── Validación ── */
function marcarError(input, mensaje, errores) {
  input.classList.add('campo-input--error');
  errores.push(mensaje);
}

function limpiarErrores() {
  Object.values(CAMPOS).forEach(input => input.classList.remove('campo-input--error'));
}

function validar(datos) {
  const errores = [];
  limpiarErrores();

  if (datos.nombre.length < 3) {
    marcarError(CAMPOS.nombre, 'El nombre debe tener al menos 3 letras.', errores);
  }
  if (datos.fechaNacimiento && !Utils.textoAISO(datos.fechaNacimiento)) {
    marcarError(CAMPOS.fechaNacimiento, 'La fecha de nacimiento debe tener el formato dd/mm/aaaa.', errores);
  }
  if (!Utils.esEmailValido(datos.email)) {
    marcarError(CAMPOS.email, Utils.MENSAJE_EMAIL, errores);
  }
  if (datos.dni && !/^\d{7,8}$/.test(datos.dni)) {
    marcarError(CAMPOS.dni, 'El DNI debe tener 7 u 8 números, sin puntos.', errores);
  }
  // Opcional; si se completa, mismas reglas que en el registro (Utils.Telefono)
  if (datos.telefono) {
    const analisis = Utils.Telefono.analizar(datos.telefono);
    if (analisis.ok) datos.telefono = analisis.numero;
    else marcarError(CAMPOS.telefono, analisis.mensaje, errores);
  }
  return errores;
}

function leerFormulario() {
  const datos = {};
  Object.entries(CAMPOS).forEach(([campo, input]) => { datos[campo] = input.value.trim(); });
  datos.foto = fotoActual;
  return datos;
}

/* ── Carga inicial ── */
async function cargarPerfil() {
  try {
    perfilGuardado = await Api.Usuarios.obtenerPerfil();
    completarFormulario(perfilGuardado);
  } catch (error) {
    UI.aviso(error.message, 'error');
  }
}

/* ── Eventos ── */
checkboxEdicion.addEventListener('change', actualizarModoEdicion);

formPerfil.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  if (!checkboxEdicion.checked) return;

  const datos = leerFormulario();
  const errores = validar(datos);
  if (errores.length > 0) {
    UI.aviso(errores[0], 'error', 4500);
    return;
  }

  botonGuardar.disabled = true;
  try {
    perfilGuardado = await Api.Usuarios.actualizarPerfil(datos);
    Sesion.actualizarUsuario({ nombre: perfilGuardado.nombre, email: perfilGuardado.email });
    checkboxEdicion.checked = false;
    actualizarModoEdicion();
    UI.aviso('Perfil actualizado', 'exito');
  } catch (error) {
    UI.aviso(error.message, 'error', 4500);
  } finally {
    botonGuardar.disabled = false;
  }
});

// Foto: solo se puede cambiar en modo edición
avatar.addEventListener('click', () => {
  if (checkboxEdicion.checked) inputFoto.click();
});

inputFoto.addEventListener('change', () => {
  const archivo = inputFoto.files[0];
  inputFoto.value = '';
  if (!archivo) return;

  if (!archivo.type.startsWith('image/')) {
    UI.aviso('El archivo elegido no es una imagen.', 'error');
    return;
  }
  if (archivo.size > MAX_FOTO_BYTES) {
    UI.aviso('La imagen es muy pesada (máximo 1,5 MB).', 'error');
    return;
  }

  // Se guarda como data URL; con Spring Boot puede enviarse igual (base64)
  // o cambiarse por un upload multipart.
  const lector = new FileReader();
  lector.addEventListener('load', () => mostrarFoto(lector.result));
  lector.readAsDataURL(archivo);
});

// Escribir la fecha con barras automáticas: 06041996 -> 06/04/1996
CAMPOS.fechaNacimiento.addEventListener('input', () => {
  const numeros = CAMPOS.fechaNacimiento.value.replace(/\D/g, '').slice(0, 8);
  const partes = [numeros.slice(0, 2), numeros.slice(2, 4), numeros.slice(4)].filter(Boolean);
  CAMPOS.fechaNacimiento.value = partes.join('/');
});

// DNI: solo números
CAMPOS.dni.addEventListener('input', () => { CAMPOS.dni.value = CAMPOS.dni.value.replace(/\D/g, ''); });

// Teléfono: números, espacios, guiones, paréntesis y + (se muestra como +54 9 341 555-1234)
CAMPOS.telefono.addEventListener('input', () => {
  CAMPOS.telefono.value = CAMPOS.telefono.value.replace(/[^\d\s()+-]/g, '');
});

if (Sesion.autorizado) cargarPerfil();
