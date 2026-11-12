const form = document.querySelector(".formulario");
const botonIniciar = document.querySelector(`.btn-iniciar`);
const cajaErrorEmail = document.querySelector(`#errorEmail`);
const cajaErrorContraseña = document.querySelector(`#errorContraseña`);

const PANTALLA_REGISTRO = `Pantalla_9-Registro-usuario.html`;

// Mensajes que llegan por URL cuando sesion.js manda al usuario al login
const MENSAJES_MOTIVO = {
  "expirada": `Tu sesión expiró por inactividad. Volvé a iniciar sesión.`,
  "sin-sesion": `Iniciá sesión para continuar.`
};

function mostrarError(caja, texto) {
  caja.textContent = texto;
  caja.classList.add(`visible`);
}

function limpiarError(caja) {
  caja.textContent = ``;
  caja.classList.remove(`visible`);
}

form.addEventListener(`submit`, async function (evento) {
  evento.preventDefault(); // quita el parpadeo o el refresh de la pagina

  const email = document.querySelector(`#usuario-email`).value.trim();
  const contraseña = document.querySelector(`#usuario-password`).value;     //obtiene email/contraseña

  let esValido = true;

  // --- Validación de email ---
  if (email === ``) {
    mostrarError(cajaErrorEmail, `Campo Obligatorio`);
    esValido = false;
  } else if (!Utils.esEmailValido(email)) {
    mostrarError(cajaErrorEmail, Utils.MENSAJE_EMAIL);
    esValido = false;
  } else {
    limpiarError(cajaErrorEmail);
  }

  // --- Validación de contraseña ---
  if (contraseña.length < 8) {
    mostrarError(cajaErrorContraseña, `La contraseña debe tener al menos 8 caracteres`);
    esValido = false;
  } else {
    limpiarError(cajaErrorContraseña);
  }

  if (!esValido) return;

  // --- Autenticación (Api.Auth.login -> POST /api/auth/login) ---
  botonIniciar.disabled = true;
  botonIniciar.classList.add(`esta-cargando`);

  try {
    const respuesta = await Api.Auth.login(email, contraseña);
    Sesion.iniciar(respuesta);
    // Cada rol tiene su pantalla de inicio (empleado -> asistencia, admin -> panel)
    window.location.href = Sesion.rutaInicio();
  } catch (error) {
    mostrarError(cajaErrorContraseña, error.message);
    botonIniciar.disabled = false;
    botonIniciar.classList.remove(`esta-cargando`);
  }
});

document.querySelector(`.btn-registrar`).addEventListener(`click`, () => {
  window.location.href = PANTALLA_REGISTRO;
});

// Si llegó redirigido (sesión vencida o sin iniciar), se le avisa por qué.
const motivo = new URLSearchParams(window.location.search).get(`motivo`);
if (MENSAJES_MOTIVO[motivo]) {
  UI.aviso(MENSAJES_MOTIVO[motivo], `info`, 4500);
}

// Ojo: mostrar / ocultar la contraseña. Es un <button type="button">,
// así responde a clic, Enter y Espacio sin enviar el formulario.
const inputContraseña = document.querySelector(`#usuario-password`);
const botonVerContraseña = document.querySelector(`#ver-password`);

botonVerContraseña.addEventListener(`click`, () => {
  const mostrar = inputContraseña.type === `password`;
  inputContraseña.type = mostrar ? `text` : `password`;
  botonVerContraseña.setAttribute(`aria-pressed`, String(mostrar));
  botonVerContraseña.setAttribute(`aria-label`, mostrar ? `Ocultar contraseña` : `Mostrar contraseña`);
  inputContraseña.focus(); // se puede seguir escribiendo sin volver a hacer clic en el campo
});
