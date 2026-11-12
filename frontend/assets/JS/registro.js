/* ══════════════════════════════════════════════
   REGISTRO DE USUARIO (Pantalla 9)
   Valida cada campo, muestra el error debajo del input
   y crea la cuenta (POST /api/auth/registro).
   Las cuentas nuevas se crean con rol EMPLEADO; el
   administrador puede cambiarlo desde la Pantalla 12.
   ══════════════════════════════════════════════ */

const PANTALLA_LOGIN = 'Pantalla_1-login.html';
const EDAD_MINIMA = 16;
const EDAD_MAXIMA = 110; // más que esto es casi seguro un error de tipeo en el año

const formRegistro = document.querySelector('.register-form');
const botonCrear = formRegistro.querySelector('.btn-primary');

const CAMPOS = {
  nombre: document.querySelector('#nombre'),
  fecha: document.querySelector('#fecha'),
  email: document.querySelector('#email'),
  telefono: document.querySelector('#telefono'),
  usuario: document.querySelector('#usuario'),
  contrasena: document.querySelector('#contrasena')
};

/* ── Reglas de validación: devuelven el mensaje de error o null ── */
function edadDesde(iso) {
  const nacimiento = Utils.desdeISO(iso);
  const hoy = new Date();
  let edad = hoy.getFullYear() - nacimiento.getFullYear();
  const cumplioEsteAnio = hoy.getMonth() > nacimiento.getMonth()
    || (hoy.getMonth() === nacimiento.getMonth() && hoy.getDate() >= nacimiento.getDate());
  if (!cumplioEsteAnio) edad--;
  return edad;
}

const REGLAS = {
  nombre: (valor) => {
    if (!valor) return 'Ingresá tu nombre completo.';
    if (!/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' ]{3,60}$/.test(valor)) return 'Usá solo letras (mínimo 3).';
    return null;
  },
  fecha: (valor) => {
    if (!valor) return 'Ingresá tu fecha de nacimiento.';
    const iso = Utils.textoAISO(valor);
    if (!iso) return 'La fecha debe tener el formato dd/mm/aaaa.';
    // Cada caso con su propio mensaje (BUG-001: 01/01/1920 decía "al menos 16 años")
    if (iso > Utils.fechaISO()) return 'La fecha de nacimiento no puede ser posterior a hoy.';
    const edad = edadDesde(iso);
    if (edad < EDAD_MINIMA) return `Tenés que tener al menos ${EDAD_MINIMA} años.`;
    if (edad > EDAD_MAXIMA) return `Revisá la fecha: no puede indicar más de ${EDAD_MAXIMA} años.`;
    return null;
  },
  email: (valor) => {
    if (!valor) return 'Ingresá tu email.';
    return Utils.esEmailValido(valor) ? null : Utils.MENSAJE_EMAIL;
  },
  // Argentina: código de área de Santa Fe o provincia vecina + número (ver Utils.Telefono en api.js)
  telefono: (valor) => {
    const analisis = Utils.Telefono.analizar(valor);
    return analisis.ok ? null : analisis.mensaje;
  },
  usuario: (valor) => {
    if (!valor) return 'Elegí un nombre de usuario.';
    return /^[a-z0-9._]{4,20}$/.test(valor) ? null : 'Entre 4 y 20 caracteres: minúsculas, números, punto o guion bajo.';
  },
  contrasena: (valor) => {
    if (valor.length < 8) return 'La contraseña debe tener al menos 8 caracteres.';
    if (!/[A-Za-z]/.test(valor) || !/\d/.test(valor)) return 'Combiná letras y números.';
    return null;
  }
};

/* ── Mensajes de error debajo de cada campo ── */
function cajaError(input) {
  const grupo = input.closest('.form-group');
  let caja = grupo.querySelector('.error-campo');
  if (!caja) {
    caja = document.createElement('p');
    caja.className = 'error-campo';
    caja.setAttribute('role', 'alert');
    caja.id = `error-${input.id}`;
    grupo.appendChild(caja);
    // Se suma a lo que ya describa al campo (ej.: la ayuda del teléfono)
    const descripcion = [input.getAttribute('aria-describedby'), caja.id].filter(Boolean).join(' ');
    input.setAttribute('aria-describedby', descripcion);
  }
  return caja;
}

function mostrarErrorCampo(input, mensaje) {
  input.classList.toggle('input-error', Boolean(mensaje));
  input.setAttribute('aria-invalid', mensaje ? 'true' : 'false');
  cajaError(input).textContent = mensaje || '';
}

function valorDe(campo) {
  const valor = CAMPOS[campo].value;
  return campo === 'contrasena' ? valor : valor.trim();
}

function validarCampo(campo) {
  const error = REGLAS[campo](valorDe(campo));
  mostrarErrorCampo(CAMPOS[campo], error);
  return !error;
}

/* ── Envío ── */
formRegistro.addEventListener('submit', async (evento) => {
  evento.preventDefault();

  const resultados = Object.keys(CAMPOS).map(validarCampo);
  if (resultados.includes(false)) {
    formRegistro.querySelector('.input-error')?.focus();
    return;
  }

  const datos = {
    nombre: valorDe('nombre'),
    fechaNacimiento: valorDe('fecha'),
    email: valorDe('email').toLowerCase(),
    telefono: Utils.Telefono.analizar(valorDe('telefono')).numero, // '+5493415551234'
    usuario: valorDe('usuario'),
    password: valorDe('contrasena')
  };

  botonCrear.disabled = true;
  botonCrear.classList.add('esta-cargando');
  try {
    await Api.Auth.registrar(datos);
    UI.aviso('¡Cuenta creada! Ya podés iniciar sesión.', 'exito');
    setTimeout(() => { window.location.href = PANTALLA_LOGIN; }, 1800);
  } catch (error) {
    // Errores del server (ej: email repetido) se muestran en el campo que corresponde
    const campo = /usuario/i.test(error.message) ? 'usuario'
      : /email/i.test(error.message) ? 'email'
      : /tel[eé]fono|c[oó]digo de [aá]rea|n[uú]mero/i.test(error.message) ? 'telefono'
      : null;
    if (campo) mostrarErrorCampo(CAMPOS[campo], error.message);
    else UI.aviso(error.message, 'error');
    botonCrear.disabled = false;
    botonCrear.classList.remove('esta-cargando');
  }
});

/* ── Ayudas de escritura ── */
// Al salir de un campo se valida; al corregirlo, el error desaparece.
Object.keys(CAMPOS).forEach(campo => {
  CAMPOS[campo].addEventListener('blur', () => {
    if (valorDe(campo) !== '') validarCampo(campo);
  });
  CAMPOS[campo].addEventListener('input', () => {
    if (CAMPOS[campo].classList.contains('input-error')) validarCampo(campo);
  });
});

// Fecha con barras automáticas: 06041996 -> 06/04/1996
CAMPOS.fecha.addEventListener('input', () => {
  const numeros = CAMPOS.fecha.value.replace(/\D/g, '').slice(0, 8);
  CAMPOS.fecha.value = [numeros.slice(0, 2), numeros.slice(2, 4), numeros.slice(4)].filter(Boolean).join('/');
});

// Teléfono: se permiten números, espacios, guiones, paréntesis y +
// (así se puede pegar "+54 9 341 555-1234"). Debajo se muestra la localidad
// que corresponde al código de área a medida que se escribe.
const ayudaTelefono = document.querySelector('#tel-ayuda');
const AYUDA_TELEFONO = ayudaTelefono.textContent;

CAMPOS.telefono.addEventListener('input', () => {
  CAMPOS.telefono.value = CAMPOS.telefono.value.replace(/[^\d\s()+-]/g, '');

  const analisis = Utils.Telefono.analizar(CAMPOS.telefono.value);
  ayudaTelefono.classList.toggle('tel-ayuda--ok', analisis.ok);
  if (analisis.ok) ayudaTelefono.textContent = `✓ ${analisis.localidad} · ${Utils.Telefono.formatear(analisis.numero)}`;
  else if (analisis.localidad) ayudaTelefono.textContent = `${analisis.localidad} · ${analisis.mensaje}`;
  else ayudaTelefono.textContent = AYUDA_TELEFONO;
});

CAMPOS.usuario.addEventListener('input', () => {
  CAMPOS.usuario.value = CAMPOS.usuario.value.toLowerCase().replace(/\s/g, '');
});

// Ojo: mostrar / ocultar contraseña (clic o Enter/Espacio)
const ojo = document.querySelector('#ver-contrasena');
function alternarContrasena() {
  const oculta = CAMPOS.contrasena.type === 'password';
  CAMPOS.contrasena.type = oculta ? 'text' : 'password';
  ojo.setAttribute('aria-label', oculta ? 'Ocultar contraseña' : 'Mostrar contraseña');
  ojo.classList.toggle('icon--activo', oculta);
}
ojo.addEventListener('click', alternarContrasena);
ojo.addEventListener('keydown', (evento) => {
  if (evento.key === 'Enter' || evento.key === ' ') {
    evento.preventDefault();
    alternarContrasena();
  }
});
