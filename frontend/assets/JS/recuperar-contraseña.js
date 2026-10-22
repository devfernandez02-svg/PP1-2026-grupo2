
const form = document.querySelector(".formulario");
const botonEnviar = form.querySelector(`button[type="submit"]`);
const cajaErrorEmail = document.querySelector(`#errorEmail`);
const cajaExito = document.querySelector(`#mensajeExito`);

const PANTALLA_LOGIN = `Pantalla_1-login.html`;
const ESPERA_REDIRECCION_MS = 4000;

form.addEventListener(`submit`, async function (evento) {
  evento.preventDefault(); // quita el parpadeo o el refresh de la pagina

  const email = document.querySelector(`#email`).value.trim();

  let esValido = true;

  // --- Validación de email ---
  if (email === ``) {
    cajaErrorEmail.textContent = `Campo Obligatorio`;
    cajaErrorEmail.classList.add(`visible`);
    esValido = false;
  } else if (!Utils.esEmailValido(email)) {
    cajaErrorEmail.textContent = `Esto no es un correo`;
    cajaErrorEmail.classList.add(`visible`);
    esValido = false;
  } else {
    cajaErrorEmail.textContent = ``;
    cajaErrorEmail.classList.remove(`visible`);
  }

  if (!esValido) return;

  // --- Envío (Api.Auth.recuperar -> POST /api/auth/recuperar) ---
  botonEnviar.disabled = true;
  botonEnviar.classList.add(`esta-cargando`);

  try {
    await Api.Auth.recuperar(email);
    // Mismo mensaje exista o no la cuenta: así no se revela qué emails están registrados.
    cajaExito.textContent = `Si el email está registrado, te enviamos un correo con los pasos para restablecer la contraseña.`;
    cajaExito.classList.add(`visible`);
    setTimeout(() => { window.location.href = PANTALLA_LOGIN; }, ESPERA_REDIRECCION_MS);
  } catch (error) {
    cajaErrorEmail.textContent = error.message;
    cajaErrorEmail.classList.add(`visible`);
    botonEnviar.disabled = false;
    botonEnviar.classList.remove(`esta-cargando`);
  }
});
