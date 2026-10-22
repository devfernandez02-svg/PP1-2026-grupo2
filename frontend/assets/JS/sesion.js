/* ══════════════════════════════════════════════
   SESION.JS — Sesión, navegación y avisos comunes
   Se incluye en TODAS las pantallas, después de api.js.

   · Protege la pantalla según el rol:  <body data-roles="ADMIN">
     (sin data-roles la pantalla es pública: login, registro, recuperar).
   · Cierra la sesión tras 1 hora de inactividad (RNF-08).
   · Da vida a los botones comunes con data-accion:
       data-accion="volver"          -> pantalla anterior
                                        (data-destino = a dónde ir si no hay historial)
       data-accion="cerrar-sesion"   -> cierra sesión y vuelve al login
       data-accion="inicio"          -> pantalla de inicio según el rol
   · Expone UI.aviso() y UI.confirmar() para todas las pantallas.
   ══════════════════════════════════════════════ */
(function () {
  'use strict';

  const PANTALLA_LOGIN = 'Pantalla_1-login.html';

  const INICIO_POR_ROL = {
    EMPLEADO: 'Pantalla_2-config-asistencia.html',
    ADMIN: 'Pantalla_11-panel-admin.html'
  };

  const INACTIVIDAD_MAXIMA_MS = 60 * 60 * 1000; // 1 hora
  const INTERVALO_CONTROL_MS = 60 * 1000;

  /* ══════════════════════════════════════════════
     SESIÓN
     ══════════════════════════════════════════════ */
  function usuario() {
    const datos = Api.sesion.obtener();
    return datos ? datos.usuario : null;
  }

  function iniciar({ token, usuario: datosUsuario }) {
    Api.sesion.guardar({ token, usuario: datosUsuario, ultimoAcceso: Date.now() });
  }

  // Actualiza los datos del usuario guardados (ej: cambió su nombre en el perfil).
  function actualizarUsuario(cambios) {
    const datos = Api.sesion.obtener();
    if (!datos) return;
    datos.usuario = { ...datos.usuario, ...cambios };
    Api.sesion.guardar(datos);
  }

  function rutaInicio() {
    const actual = usuario();
    return (actual && INICIO_POR_ROL[actual.rol]) || PANTALLA_LOGIN;
  }

  function irAlLogin(motivo) {
    const destino = PANTALLA_LOGIN + (motivo ? '?motivo=' + encodeURIComponent(motivo) : '');
    window.location.replace(destino);
  }

  async function cerrar(motivo) {
    if (Api.sesion.obtener()) {
      try {
        await Api.Auth.logout();
      } catch (error) {
        // Si el server no responde igual se cierra la sesión local.
        console.warn('No se pudo avisar el cierre de sesión al servidor:', error);
      }
    }
    Api.sesion.borrar();
    irAlLogin(motivo);
  }

  function estaVencida(datos) {
    return !datos.ultimoAcceso || Date.now() - datos.ultimoAcceso > INACTIVIDAD_MAXIMA_MS;
  }

  // Devuelve true si el usuario puede ver la pantalla.
  function proteger(rolesPermitidos) {
    const datos = Api.sesion.obtener();

    if (!datos || !datos.usuario) {
      irAlLogin('sin-sesion');
      return false;
    }
    if (estaVencida(datos)) {
      Api.sesion.borrar();
      irAlLogin('expirada');
      return false;
    }
    if (rolesPermitidos.length > 0 && !rolesPermitidos.includes(datos.usuario.rol)) {
      window.location.replace(rutaInicio());
      return false;
    }
    return true;
  }

  // Cada interacción renueva la sesión (como mucho una escritura por minuto).
  function registrarActividad() {
    const datos = Api.sesion.obtener();
    if (!datos || Date.now() - datos.ultimoAcceso < INTERVALO_CONTROL_MS) return;
    datos.ultimoAcceso = Date.now();
    Api.sesion.guardar(datos);
  }

  function vigilarInactividad() {
    ['click', 'keydown', 'scroll', 'touchstart'].forEach(evento => {
      window.addEventListener(evento, registrarActividad, { passive: true });
    });
    setInterval(() => {
      const datos = Api.sesion.obtener();
      if (!datos || estaVencida(datos)) cerrar('expirada');
    }, INTERVALO_CONTROL_MS);
  }

  /* ══════════════════════════════════════════════
     NAVEGACIÓN: VOLVER
     Si se llegó desde otra pantalla del sistema se usa el historial
     (conserva filtros y parámetros). Si no, se va al destino por defecto.
     Volver al login siempre cierra la sesión.
     ══════════════════════════════════════════════ */
  function volver(destinoPorDefecto) {
    let anterior = null;
    try {
      anterior = document.referrer ? new URL(document.referrer) : null;
    } catch (error) {
      anterior = null;
    }

    const vieneDelSistema = anterior
      && anterior.origin === window.location.origin
      && anterior.pathname !== window.location.pathname
      && !anterior.pathname.endsWith(PANTALLA_LOGIN);

    if (vieneDelSistema && window.history.length > 1) {
      window.history.back();
      return;
    }

    const destino = destinoPorDefecto || rutaInicio();
    if (destino.endsWith(PANTALLA_LOGIN)) {
      cerrar();
      return;
    }
    window.location.href = destino;
  }

  function activarBotonesComunes() {
    document.addEventListener('click', (evento) => {
      const boton = evento.target.closest('[data-accion]');
      if (!boton) return;

      const accion = boton.dataset.accion;
      if (accion === 'volver') {
        evento.preventDefault();
        volver(boton.dataset.destino);
      } else if (accion === 'cerrar-sesion') {
        evento.preventDefault();
        cerrar();
      } else if (accion === 'inicio') {
        evento.preventDefault();
        window.location.href = rutaInicio();
      }
    });
  }

  /* ══════════════════════════════════════════════
     UI: AVISOS (toast) Y CONFIRMACIONES
     Estilos en assets/css/comun.css
     ══════════════════════════════════════════════ */
  const ICONOS_AVISO = {
    exito: '<polyline points="20 6 9 17 4 12"/>',
    error: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
    info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>'
  };

  let avisoActual = null;

  function aviso(texto, tipo = 'exito', duracionMs = 3200) {
    if (avisoActual) avisoActual.remove();

    const caja = document.createElement('div');
    caja.className = `aviso-comun aviso-comun--${tipo}`;
    caja.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
    caja.setAttribute('aria-live', 'polite');
    caja.innerHTML = `
      <svg viewBox="0 0 24 24" aria-hidden="true">${ICONOS_AVISO[tipo] || ICONOS_AVISO.info}</svg>
      <span class="aviso-comun__texto"></span>
    `;
    // textContent: el mensaje nunca se interpreta como HTML
    caja.querySelector('.aviso-comun__texto').textContent = texto;
    document.body.appendChild(caja);
    avisoActual = caja;

    requestAnimationFrame(() => caja.classList.add('aviso-comun--visible'));
    setTimeout(() => {
      caja.classList.remove('aviso-comun--visible');
      setTimeout(() => caja.remove(), 300);
      if (avisoActual === caja) avisoActual = null;
    }, duracionMs);
  }

  // Devuelve una Promise<boolean>: true si el usuario aceptó.
  function confirmar(texto, { aceptar = 'Aceptar', cancelar = 'Cancelar', peligro = false } = {}) {
    return new Promise(resolver => {
      const dialogo = document.createElement('dialog');
      dialogo.className = 'dialogo-comun';
      dialogo.innerHTML = `
        <p class="dialogo-comun__texto"></p>
        <div class="dialogo-comun__acciones">
          <button type="button" class="dialogo-comun__btn dialogo-comun__btn--cancelar" value="no"></button>
          <button type="button" class="dialogo-comun__btn ${peligro ? 'dialogo-comun__btn--peligro' : 'dialogo-comun__btn--aceptar'}" value="si"></button>
        </div>
      `;
      dialogo.querySelector('.dialogo-comun__texto').textContent = texto;
      dialogo.querySelector('[value="no"]').textContent = cancelar;
      dialogo.querySelector('[value="si"]').textContent = aceptar;

      let respuesta = false;
      dialogo.addEventListener('click', (evento) => {
        const boton = evento.target.closest('button');
        if (!boton) return;
        respuesta = boton.value === 'si';
        dialogo.close();
      });
      dialogo.addEventListener('close', () => {
        dialogo.remove();
        resolver(respuesta);
      });

      document.body.appendChild(dialogo);
      dialogo.showModal();
      dialogo.querySelector('[value="no"]').focus();
    });
  }

  /* ══════════════════════════════════════════════
     ARRANQUE
     ══════════════════════════════════════════════ */
  const atributoRoles = document.body.dataset.roles;
  const esPantallaProtegida = atributoRoles !== undefined;
  const rolesPermitidos = (atributoRoles || '')
    .split(',')
    .map(rol => rol.trim())
    .filter(Boolean);

  let autorizado = true;
  if (esPantallaProtegida) {
    autorizado = proteger(rolesPermitidos);
    if (autorizado) vigilarInactividad();
  }

  // Si el backend responde 401 (token vencido), se vuelve al login.
  window.addEventListener('aromas:no-autorizado', () => {
    if (esPantallaProtegida) {
      Api.sesion.borrar();
      irAlLogin('expirada');
    }
  });

  activarBotonesComunes();

  window.Sesion = {
    autorizado,
    usuario,
    iniciar,
    actualizarUsuario,
    cerrar,
    volver,
    rutaInicio,
    PANTALLA_LOGIN
  };
  window.UI = { aviso, confirmar };
})();
