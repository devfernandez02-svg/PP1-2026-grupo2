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
     CAMPANA DE NOTIFICACIONES
     Se agrega sola en las pantallas con sesión, al lado de "Cerrar sesión".
     Muestra el contador de no leídas y las últimas notificaciones
     (GET /api/notificaciones). Se actualiza cada minuto.
     Estilos en assets/css/comun.css
     ══════════════════════════════════════════════ */
  const REFRESCO_CAMPANA_MS = 60 * 1000;

  function escapar(texto) {
    const reemplazos = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(texto ?? '').replace(/[&<>"']/g, c => reemplazos[c]);
  }

  // "2026-11-16T09:05:00" -> "16/11 09:05"
  function fechaCorta(iso) {
    const [fecha, hora = ''] = String(iso).split('T');
    const [, mes, dia] = fecha.split('-');
    return `${dia}/${mes} ${hora.slice(0, 5)}`;
  }

  function iniciarCampana() {
    const salir = document.querySelector('.nav-sesion__btn--salir');
    if (!salir) return;

    // Contenedor a la derecha: campana + cerrar sesión
    const derecha = document.createElement('div');
    derecha.className = 'nav-sesion__derecha';
    salir.replaceWith(derecha);

    const campana = document.createElement('div');
    campana.className = 'campana';
    campana.innerHTML = `
      <button type="button" class="nav-sesion__btn campana__btn" aria-haspopup="true" aria-expanded="false"
              aria-label="Notificaciones">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
        <span class="campana__contador" hidden></span>
      </button>
      <div class="campana__panel" hidden>
        <div class="campana__cabecera">
          <strong>Notificaciones</strong>
          <button type="button" class="campana__todas">Marcar todas como leídas</button>
        </div>
        <ul class="campana__lista"></ul>
      </div>
    `;
    derecha.append(campana, salir);

    const boton = campana.querySelector('.campana__btn');
    const contador = campana.querySelector('.campana__contador');
    const panel = campana.querySelector('.campana__panel');
    const lista = campana.querySelector('.campana__lista');
    const botonTodas = campana.querySelector('.campana__todas');

    function pintar({ noLeidas, notificaciones }) {
      contador.hidden = noLeidas === 0;
      contador.textContent = noLeidas > 99 ? '99+' : String(noLeidas);
      boton.setAttribute('aria-label', `Notificaciones (${noLeidas} sin leer)`);
      botonTodas.hidden = noLeidas === 0;

      lista.innerHTML = notificaciones.length === 0
        ? '<li class="campana__vacia">No tenés notificaciones.</li>'
        : notificaciones.map(n => `
          <li class="campana__item${n.leida ? '' : ' campana__item--nueva'}" data-id="${escapar(n.id)}"
              tabindex="0" role="button" aria-label="${escapar(n.asunto)}${n.leida ? '' : ' (sin leer)'}">
            <span class="campana__asunto">${escapar(n.asunto)}</span>
            <span class="campana__mensaje">${escapar(n.mensaje)}</span>
            <span class="campana__fecha">${escapar(fechaCorta(n.fechaEnvio))}</span>
          </li>`).join('');
    }

    async function refrescar() {
      try {
        pintar(await Api.Notificaciones.bandeja());
      } catch (error) {
        console.warn('No se pudieron cargar las notificaciones:', error);
      }
    }

    function abrir(abierto) {
      panel.hidden = !abierto;
      boton.setAttribute('aria-expanded', String(abierto));
      if (abierto) refrescar();
    }

    async function marcar(item) {
      if (!item || !item.classList.contains('campana__item--nueva')) return;
      try {
        await Api.Notificaciones.marcarLeida(item.dataset.id);
        refrescar();
      } catch (error) {
        aviso(error.message, 'error');
      }
    }

    boton.addEventListener('click', (evento) => {
      evento.stopPropagation();
      abrir(panel.hidden);
    });
    lista.addEventListener('click', (evento) => marcar(evento.target.closest('.campana__item')));
    lista.addEventListener('keydown', (evento) => {
      if (evento.key === 'Enter' || evento.key === ' ') {
        evento.preventDefault();
        marcar(evento.target.closest('.campana__item'));
      }
    });
    botonTodas.addEventListener('click', async () => {
      try {
        await Api.Notificaciones.marcarTodasLeidas();
        refrescar();
      } catch (error) {
        aviso(error.message, 'error');
      }
    });
    // Clic afuera o Escape: se cierra el panel
    document.addEventListener('click', (evento) => {
      if (!panel.hidden && !campana.contains(evento.target)) abrir(false);
    });
    document.addEventListener('keydown', (evento) => {
      if (evento.key === 'Escape' && !panel.hidden) {
        abrir(false);
        boton.focus();
      }
    });

    refrescar();
    setInterval(refrescar, REFRESCO_CAMPANA_MS);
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
    if (autorizado) {
      vigilarInactividad();
      iniciarCampana();
    }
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
