/* ══════════════════════════════════════════════
   API.JS — Capa de acceso a datos (backend Spring Boot)

   Todas las pantallas piden y guardan datos SOLO a través de
   los servicios de este archivo (Api.Auth, Api.Menu, Api.Pedidos...).
   Así, si cambia un endpoint se toca un solo archivo y no cada pantalla.
   Endpoints y formatos: ver INTEGRACION-SPRINGBOOT.md.
   ══════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ══════════════════════════════════════════════
     CONFIGURACIÓN
     ══════════════════════════════════════════════ */
  // Servido por Spring (puerto 8080) la API está en el mismo origen: ruta relativa.
  // Abierto desde otro lado (ej. Live Server) se apunta al backend local.
  const MISMO_ORIGEN = window.location.port === '8080';
  const ORIGEN_BACKEND = MISMO_ORIGEN ? '' : 'http://localhost:8080';
  const IMAGEN_POR_DEFECTO = 'assets/img/foto_comida.png';

  const CONFIG = {
    BASE_URL: ORIGEN_BACKEND + '/api',
    TIEMPO_ESPERA_MS: 10000                   // corta la petición si el server no responde
  };

  const CLAVE_SESION = 'aromas_sesion';

  /* ══════════════════════════════════════════════
     ERRORES
     ══════════════════════════════════════════════ */
  class ApiError extends Error {
    constructor(mensaje, estado) {
      super(mensaje);
      this.name = 'ApiError';
      this.estado = estado || 0;
    }
  }

  /* ══════════════════════════════════════════════
     LOCALSTORAGE SEGURO
     En modo privado o con el almacenamiento bloqueado,
     localStorage puede tirar error: nunca debe romper la página.
     ══════════════════════════════════════════════ */
  function leer(clave) {
    try {
      const texto = localStorage.getItem(clave);
      return texto ? JSON.parse(texto) : null;
    } catch (error) {
      return null;
    }
  }

  function escribir(clave, valor) {
    try {
      localStorage.setItem(clave, JSON.stringify(valor));
      return true;
    } catch (error) {
      console.warn('No se pudo guardar en localStorage:', error);
      return false;
    }
  }

  function borrar(clave) {
    try {
      localStorage.removeItem(clave);
    } catch (error) { /* nada que hacer */ }
  }

  /* ══════════════════════════════════════════════
     UTILIDADES COMPARTIDAS (fechas, días, escape de HTML)
     ══════════════════════════════════════════════ */
  const DIAS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];

  const NOMBRES_DIA = {
    lunes: 'Lunes',
    martes: 'Martes',
    miercoles: 'Miércoles',
    jueves: 'Jueves',
    viernes: 'Viernes',
    sabado: 'Sábado'
  };

  const Utils = {
    DIAS,
    NOMBRES_DIA,

    // Todo texto que venga del usuario o del servidor pasa por acá
    // antes de ir a un innerHTML (evita inyección de HTML/JS).
    escaparHTML(texto) {
      const reemplazos = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
      return String(texto ?? '').replace(/[&<>"']/g, c => reemplazos[c]);
    },

    // Date -> "2026-10-26" (en hora local, NO en UTC como toISOString)
    fechaISO(fecha = new Date()) {
      const anio = fecha.getFullYear();
      const mes = String(fecha.getMonth() + 1).padStart(2, '0');
      const dia = String(fecha.getDate()).padStart(2, '0');
      return `${anio}-${mes}-${dia}`;
    },

    // "2026-10-26" -> Date local
    desdeISO(iso) {
      const [anio, mes, dia] = iso.split('-').map(Number);
      return new Date(anio, mes - 1, dia);
    },

    // "2026-10-26" -> "26/10/2026"
    formatearFecha(iso) {
      if (!iso) return '';
      const [anio, mes, dia] = iso.split('-');
      return `${dia}/${mes}/${anio}`;
    },

    // "2026-10-26" -> "26/10"
    formatearCorta(iso) {
      if (!iso) return '';
      const [, mes, dia] = iso.split('-');
      return `${dia}/${mes}`;
    },

    // "26/10/2026" -> "2026-10-26" (o null si la fecha no existe)
    textoAISO(texto) {
      const partes = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(texto).trim());
      if (!partes) return null;
      const [, dia, mes, anio] = partes.map(Number);
      const fecha = new Date(anio, mes - 1, dia);
      const existe = fecha.getFullYear() === anio && fecha.getMonth() === mes - 1 && fecha.getDate() === dia;
      return existe ? Utils.fechaISO(fecha) : null;
    },

    // Los pedidos se hacen para la semana siguiente (lunes a sábado).
    // Devuelve { lunes: '2026-10-26', martes: '2026-10-27', ... }
    // Misma regla que Semana.lunesDePedido() en el backend.
    semanaDePedido(base = new Date()) {
      const hoy = new Date(base.getFullYear(), base.getMonth(), base.getDate());
      const diasHastaLunes = ((8 - hoy.getDay()) % 7) || 7;
      const lunes = new Date(hoy);
      lunes.setDate(hoy.getDate() + diasHastaLunes);

      const semana = {};
      DIAS.forEach((dia, indice) => {
        const fecha = new Date(lunes);
        fecha.setDate(lunes.getDate() + indice);
        semana[dia] = Utils.fechaISO(fecha);
      });
      return semana;
    },

    esEmailValido(email) {
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email).trim());
    },

    IMAGEN_POR_DEFECTO,

    // Las fotos que sube el admin las sirve Spring en /uploads/... Abierto desde
    // Live Server (otro puerto), una ruta relativa se buscaría en ese otro servidor
    // y no cargaría: hay que pedirla al backend. Usar SOLO para mostrar (src),
    // al guardar se manda la ruta tal cual vino.
    urlImagen(ruta) {
      if (!ruta) return IMAGEN_POR_DEFECTO;
      return ruta.startsWith('uploads/') ? `${ORIGEN_BACKEND}/${ruta}` : ruta;
    }
  };

  // Si la foto de un plato no existe (ej. el archivo nunca se copió a assets/img),
  // se muestra la imagen genérica en vez del ícono de imagen rota.
  // "error" no burbujea: se escucha en fase de captura.
  document.addEventListener('error', (evento) => {
    const img = evento.target;
    if (!(img instanceof HTMLImageElement) || img.dataset.respaldo) return;
    if (!img.matches('.card-img, .Dia img, #plato-preview')) return;
    img.dataset.respaldo = '1';
    img.src = IMAGEN_POR_DEFECTO;
  }, true);

  /* ══════════════════════════════════════════════
     SESIÓN (token + usuario logueado)
     ══════════════════════════════════════════════ */
  const sesion = {
    obtener: () => leer(CLAVE_SESION),
    guardar: (datos) => escribir(CLAVE_SESION, datos),
    borrar: () => borrar(CLAVE_SESION)
  };

  function avisarNoAutorizado() {
    window.dispatchEvent(new CustomEvent('aromas:no-autorizado'));
  }

  /* ══════════════════════════════════════════════
     CLIENTE HTTP
     Agrega el token de sesión, serializa JSON, maneja tiempos
     de espera y traduce los errores de Spring a ApiError.
     ══════════════════════════════════════════════ */
  async function http(metodo, ruta, cuerpo) {
    const headers = { Accept: 'application/json' };
    const datosSesion = sesion.obtener();
    if (datosSesion && datosSesion.token) {
      headers.Authorization = 'Bearer ' + datosSesion.token;
    }

    const opciones = { method: metodo, headers };
    if (cuerpo !== undefined) {
      headers['Content-Type'] = 'application/json';
      opciones.body = JSON.stringify(cuerpo);
    }

    const controlador = new AbortController();
    const temporizador = setTimeout(() => controlador.abort(), CONFIG.TIEMPO_ESPERA_MS);
    opciones.signal = controlador.signal;

    let respuesta;
    try {
      respuesta = await fetch(CONFIG.BASE_URL + ruta, opciones);
    } catch (error) {
      throw new ApiError('No se pudo conectar con el servidor. Intente nuevamente más tarde.', 0);
    } finally {
      clearTimeout(temporizador);
    }

    // Un 401 fuera de /auth significa token vencido o inválido.
    if (respuesta.status === 401 && !ruta.startsWith('/auth/')) {
      avisarNoAutorizado();
    }

    if (!respuesta.ok) {
      let mensaje = 'Ocurrió un error (' + respuesta.status + ').';
      try {
        const datos = await respuesta.json();
        // El backend responde { mensaje } (ver ManejadorErrores.java)
        mensaje = datos.mensaje || datos.message || mensaje;
      } catch (error) { /* la respuesta no era JSON */ }
      throw new ApiError(mensaje, respuesta.status);
    }

    if (respuesta.status === 204) return null;
    const tipo = respuesta.headers.get('Content-Type') || '';
    return tipo.includes('application/json') ? respuesta.json() : respuesta.text();
  }

  /* ══════════════════════════════════════════════
     SERVICIOS
     Cada método es un endpoint REST de Spring Boot.
     ══════════════════════════════════════════════ */

  /* ── Autenticación ── */
  const Auth = {
    // POST /api/auth/login  { email, password } -> { token, usuario }
    login: (email, password) => http('POST', '/auth/login', { email: email.trim(), password }),

    // POST /api/auth/registro  { nombre, fechaNacimiento, email, telefono, usuario, password } -> usuario
    registrar: (datos) => http('POST', '/auth/registro', datos),

    // POST /api/auth/recuperar  { email } -> 204
    // Por seguridad la respuesta es la misma exista o no el email.
    recuperar: (email) => http('POST', '/auth/recuperar', { email: email.trim() }),

    // POST /api/auth/logout -> 204 (invalida el token en el server)
    logout: () => http('POST', '/auth/logout')
  };

  /* ── Usuarios ── */
  const Usuarios = {
    // GET /api/usuarios/me -> usuario
    obtenerPerfil: () => http('GET', '/usuarios/me'),

    // PUT /api/usuarios/me  { nombre, email, telefono, ... } -> usuario
    actualizarPerfil: (datos) => http('PUT', '/usuarios/me', datos),

    // GET /api/usuarios (ADMIN) -> usuario[]
    listar: () => http('GET', '/usuarios'),

    // PATCH /api/usuarios/{id}/rol  { rol } -> usuario   (ADMIN)
    cambiarRol: (id, rol) => http('PATCH', `/usuarios/${id}/rol`, { rol }),

    // PATCH /api/usuarios/{id}/estado  { activo } -> usuario   (ADMIN)
    cambiarEstado: (id, activo) => http('PATCH', `/usuarios/${id}/estado`, { activo })
  };

  /* ── Asistencia ── */
  const Asistencia = {
    // GET /api/asistencia -> { dias: ['lunes', ...] }  (dias = null si nunca configuró)
    obtener: async () => {
      const respuesta = await http('GET', '/asistencia');
      return respuesta ? respuesta.dias : null;
    },

    // PUT /api/asistencia  { dias } -> { dias }
    guardar: async (dias) => (await http('PUT', '/asistencia', { dias })).dias
  };

  /* ── Menú semanal ── */
  const Menu = {
    // GET /api/menu?publicado=true -> plato[]  (lo que ve el empleado)
    listarPublicado: () => http('GET', '/menu?publicado=true'),

    // GET /api/menu -> plato[]  (ADMIN: incluye borradores)
    listarTodos: () => http('GET', '/menu'),

    // PUT /api/menu/publicar  plato[] -> plato[]  (ADMIN: reemplaza y publica el menú completo)
    publicar: (platos) => http('PUT', '/menu/publicar', platos),

    // GET /api/menu/platos-con-pedidos -> ['12', ...]  (ADMIN: opciones con pedidos confirmados)
    platosConPedidos: () => http('GET', '/menu/platos-con-pedidos')
  };

  /* ── Pedidos ── */
  const Pedidos = {
    // GET /api/pedidos/mios -> pedido[]
    listarMios: () => http('GET', '/pedidos/mios'),

    // GET /api/pedidos/{id} -> pedido
    obtener: (idPedido) => http('GET', `/pedidos/${encodeURIComponent(idPedido)}`),

    // POST /api/pedidos         { semana, items: [{ dia, fecha, platoId }] } -> pedido (BORRADOR)
    // PUT  /api/pedidos/{id}    mismo cuerpo -> pedido (vuelve a BORRADOR)
    guardarBorrador: ({ id: idPedido, semana, items }) => (idPedido
      ? http('PUT', `/pedidos/${encodeURIComponent(idPedido)}`, { semana, items })
      : http('POST', '/pedidos', { semana, items })),

    // POST /api/pedidos/{id}/confirmar  { comentarios: { lunes: '...', ... } } -> pedido (CONFIRMADO)
    confirmar: (idPedido, comentarios) =>
      http('POST', `/pedidos/${encodeURIComponent(idPedido)}/confirmar`, { comentarios }),

    // DELETE /api/pedidos/{id} -> 204
    eliminar: (idPedido) => http('DELETE', `/pedidos/${encodeURIComponent(idPedido)}`)
  };

  /* ── Consolidado diario (ADMIN) ── */
  const Consolidado = {
    // GET /api/consolidado?fecha=2026-10-26
    //   -> { fecha, filas: [{ empleado, menu, comentario }], totales: { menu: cantidad }, totalEmpleados }
    obtener: (fecha) => http('GET', `/consolidado?fecha=${encodeURIComponent(fecha)}`),

    // POST /api/consolidado/enviar  { fecha } -> { fecha, enviadoEn }
    enviar: (fecha) => http('POST', '/consolidado/enviar', { fecha })
  };

  /* ── Feriados ── */
  const Feriados = {
    // GET /api/feriados -> [{ fecha, motivo }]
    listar: () => http('GET', '/feriados'),

    // PUT /api/feriados/{fecha}  { motivo } -> { fecha, motivo }   (ADMIN)
    guardar: (fecha, motivo) => http('PUT', `/feriados/${fecha}`, { motivo }),

    // DELETE /api/feriados/{fecha} -> 204   (ADMIN: vuelve a ser día hábil)
    eliminar: (fecha) => http('DELETE', `/feriados/${fecha}`)
  };

  /* ══════════════════════════════════════════════
     EXPORTACIÓN
     ══════════════════════════════════════════════ */
  window.Utils = Utils;
  window.Api = {
    CONFIG,
    ApiError,
    sesion,
    Auth,
    Usuarios,
    Asistencia,
    Menu,
    Pedidos,
    Consolidado,
    Feriados
  };
})();
