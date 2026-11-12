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

  /* ══════════════════════════════════════════════
     TELÉFONOS DE ARGENTINA (Santa Fe y provincias vecinas)
     Código de área (sin 0) + número local = siempre 10 cifras.
     Se guarda como celular en formato internacional: +549 + 10 cifras.
     MISMA LISTA que TelefonoArgentino.java en el backend:
     si se cambia una, cambiar la otra.
     ══════════════════════════════════════════════ */
  const AREAS_TELEFONO = {
    // Santa Fe
    '341': 'Rosario, Santa Fe', '342': 'Santa Fe, Santa Fe', '3382': 'Rufino, Santa Fe',
    '3400': 'Villa Constitución, Santa Fe', '3401': 'El Trébol, Santa Fe', '3402': 'Arroyo Seco, Santa Fe',
    '3404': 'San Carlos Centro, Santa Fe', '3405': 'San Javier, Santa Fe', '3406': 'San Jorge, Santa Fe',
    '3408': 'San Cristóbal, Santa Fe', '3409': 'Moisés Ville, Santa Fe', '3460': 'Santa Teresa, Santa Fe',
    '3462': 'Venado Tuerto, Santa Fe', '3464': 'Casilda, Santa Fe', '3465': 'Firmat, Santa Fe',
    '3466': 'Barrancas, Santa Fe', '3467': 'San José de la Esquina, Santa Fe', '3469': 'Acebal, Santa Fe',
    '3471': 'Cañada de Gómez, Santa Fe', '3476': 'San Lorenzo, Santa Fe', '3482': 'Reconquista, Santa Fe',
    '3483': 'Vera, Santa Fe', '3491': 'Ceres, Santa Fe', '3492': 'Rafaela, Santa Fe',
    '3493': 'Sunchales, Santa Fe', '3496': 'Esperanza, Santa Fe', '3497': 'Llambi Campbell, Santa Fe',
    '3498': 'San Justo, Santa Fe',
    // Entre Ríos
    '343': 'Paraná, Entre Ríos', '345': 'Concordia, Entre Ríos', '3435': 'Nogoyá, Entre Ríos',
    '3436': 'Victoria, Entre Ríos', '3437': 'La Paz, Entre Ríos', '3438': 'Bovril, Entre Ríos',
    '3442': 'Concepción del Uruguay, Entre Ríos', '3444': 'Gualeguay, Entre Ríos',
    '3445': 'Rosario del Tala, Entre Ríos', '3446': 'Gualeguaychú, Entre Ríos', '3447': 'Colón, Entre Ríos',
    '3454': 'Federal, Entre Ríos', '3455': 'Villaguay, Entre Ríos', '3456': 'Chajarí, Entre Ríos',
    '3458': 'San José de Feliciano, Entre Ríos',
    // Córdoba
    '351': 'Córdoba, Córdoba', '353': 'Villa María, Córdoba', '358': 'Río Cuarto, Córdoba',
    '3385': 'Laboulaye, Córdoba', '3463': 'Canals, Córdoba', '3468': 'Corral de Bustos, Córdoba',
    '3472': 'Marcos Juárez, Córdoba', '3521': 'Deán Funes, Córdoba', '3525': 'Jesús María, Córdoba',
    '3532': 'Oliva, Córdoba', '3533': 'Las Varillas, Córdoba', '3537': 'Bell Ville, Córdoba',
    '3541': 'Villa Carlos Paz, Córdoba', '3544': 'Villa Dolores, Córdoba',
    '3546': 'Santa Rosa de Calamuchita, Córdoba', '3547': 'Alta Gracia, Córdoba', '3548': 'La Falda, Córdoba',
    '3549': 'Cruz del Eje, Córdoba', '3562': 'Morteros, Córdoba', '3564': 'San Francisco, Córdoba',
    '3571': 'Río Tercero, Córdoba', '3572': 'Río Segundo, Córdoba', '3573': 'Villa del Rosario, Córdoba',
    '3576': 'Arroyito, Córdoba', '3584': 'La Carlota, Córdoba',
    // Buenos Aires (AMBA y norte de la provincia, lindero con Santa Fe)
    '11': 'CABA y Gran Buenos Aires', '236': 'Junín, Buenos Aires', '2473': 'Colón, Buenos Aires',
    '2474': 'Salto, Buenos Aires', '2477': 'Pergamino, Buenos Aires', '2478': 'Arrecifes, Buenos Aires',
    '3329': 'San Pedro, Buenos Aires', '336': 'San Nicolás, Buenos Aires',
    '3388': 'General Villegas, Buenos Aires', '3487': 'Zárate, Buenos Aires', '3489': 'Campana, Buenos Aires',
    // Chaco
    '362': 'Resistencia, Chaco', '364': 'Presidencia Roque Sáenz Peña, Chaco', '3731': 'Charata, Chaco',
    '3735': 'Villa Ángela, Chaco',
    // Corrientes
    '379': 'Corrientes, Corrientes', '3756': 'Santo Tomé, Corrientes', '3772': 'Paso de los Libres, Corrientes',
    '3773': 'Mercedes, Corrientes', '3774': 'Curuzú Cuatiá, Corrientes', '3775': 'Monte Caseros, Corrientes',
    '3777': 'Goya, Corrientes', '3786': 'Ituzaingó, Corrientes',
    // Santiago del Estero
    '385': 'Santiago del Estero, Santiago del Estero', '3844': 'Añatuya, Santiago del Estero',
    '3854': 'Frías, Santiago del Estero', '3858': 'Termas de Río Hondo, Santiago del Estero'
  };

  const Telefono = {
    PREFIJO: '+549',

    // Acepta lo que la gente escribe (con o sin +54, 9, 0, 15, espacios o guiones).
    // Devuelve { ok, numero: '+5493415551234', area, localidad } o { ok: false, mensaje }.
    analizar(texto) {
      let cifras = String(texto || '').replace(/\D/g, '');
      if (!cifras) return { ok: false, vacio: true, mensaje: 'Ingresá tu número de teléfono.' };

      if (cifras.startsWith('54') && cifras.length > 10) cifras = cifras.slice(2);
      if (cifras.startsWith('9') && cifras.length > 10) cifras = cifras.slice(1);
      if (cifras.startsWith('0')) cifras = cifras.slice(1);

      const area = [4, 3, 2].map(largo => cifras.slice(0, largo)).find(codigo => AREAS_TELEFONO[codigo]);
      if (!area) {
        return {
          ok: false,
          mensaje: cifras.length < 2
            ? 'Empezá por el código de área. Ej.: 341 (Rosario) o 342 (Santa Fe).'
            : 'El código de área no corresponde a Santa Fe ni a una provincia vecina. Ej.: 341 (Rosario) o 342 (Santa Fe).'
        };
      }

      let local = cifras.slice(area.length);
      // Formato viejo de celular: 0341 15 5551234 -> el 15 se saca
      if (local.startsWith('15') && area.length + local.length === 12) local = local.slice(2);

      const localidad = AREAS_TELEFONO[area];
      const esperado = 10 - area.length;
      if (local.length !== esperado) {
        return { ok: false, area, localidad, mensaje: `Después del código de área ${area} van ${esperado} números (sin el 15).` };
      }
      if (/^[01]/.test(local)) {
        return { ok: false, area, localidad, mensaje: 'El número local no puede empezar con 0 ni con 1.' };
      }
      return { ok: true, numero: Telefono.PREFIJO + area + local, area, localidad };
    },

    // '+5493415551234' -> '+54 9 341 555-1234' (para mostrar)
    formatear(numero) {
      const analisis = Telefono.analizar(numero);
      if (!analisis.ok) return numero || '';
      const local = analisis.numero.slice(Telefono.PREFIJO.length + analisis.area.length);
      const corte = local.length - 4;
      return `+54 9 ${analisis.area} ${local.slice(0, corte)}-${local.slice(corte)}`;
    }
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

    Telefono: Telefono,

    // Tiene que tener @ y un dominio .com (también .com.ar, .com.uy, etc.).
    // Misma regla que EMAIL_REGEX en el backend (AuthDTOs).
    esEmailValido(email) {
      return /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.com(\.[A-Za-z]{2})?$/i.test(String(email).trim());
    },

    MENSAJE_EMAIL: 'El email debe tener @ y terminar en .com (ej.: nombre@gmail.com o nombre@empresa.com.ar).',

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
  function parametroSemana(semana, separador) {
    return semana ? `${separador}semana=${encodeURIComponent(semana)}` : '';
  }

  const Menu = {
    // GET /api/menu?publicado=true -> plato[]  (lo que ve el empleado)
    listarPublicado: () => http('GET', '/menu?publicado=true'),

    // "semana" (opcional, 'AAAA-MM-DD' de cualquier día de esa semana): sin ella
    // el backend usa la semana de pedido (el próximo lunes).

    // GET /api/menu[?semana=] -> plato[]  (ADMIN: incluye borradores)
    listarTodos: (semana) => http('GET', '/menu' + parametroSemana(semana, '?')),

    // PUT /api/menu/publicar[?semana=]  plato[] -> plato[]  (ADMIN: reemplaza y publica el menú de esa semana)
    publicar: (platos, semana) => http('PUT', '/menu/publicar' + parametroSemana(semana, '?'), platos),

    // GET /api/menu/platos-con-pedidos[?semana=] -> ['12', ...]  (ADMIN: opciones con pedidos confirmados)
    platosConPedidos: (semana) => http('GET', '/menu/platos-con-pedidos' + parametroSemana(semana, '?'))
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

    // GET /api/feriados/{fecha}/impacto
    //   -> { fecha, hayMenu, menuPublicado, platos, pedidosConfirmados, pedidosBorrador, empleados }   (ADMIN)
    impacto: (fecha) => http('GET', `/feriados/${fecha}/impacto`),

    // PUT /api/feriados/{fecha}[?anular=true]  { motivo } -> { fecha, motivo }   (ADMIN)
    // Si ese día tiene menú o pedidos el backend responde 409, salvo con anular=true
    // (borra el menú y los pedidos de ese día y avisa a los empleados).
    guardar: (fecha, motivo, anular = false) =>
      http('PUT', `/feriados/${fecha}${anular ? '?anular=true' : ''}`, { motivo }),

    // DELETE /api/feriados/{fecha} -> 204   (ADMIN: vuelve a ser día hábil)
    eliminar: (fecha) => http('DELETE', `/feriados/${fecha}`)
  };

  /* ── Notificaciones (campana del encabezado, ver sesion.js) ── */
  const Notificaciones = {
    // GET /api/notificaciones -> { noLeidas, notificaciones: [{ id, asunto, mensaje, fechaEnvio, leida }] }
    bandeja: () => http('GET', '/notificaciones'),

    // PATCH /api/notificaciones/{id}/leida -> 204
    marcarLeida: (id) => http('PATCH', `/notificaciones/${encodeURIComponent(id)}/leida`),

    // PATCH /api/notificaciones/leidas -> 204   (todas las del usuario)
    marcarTodasLeidas: () => http('PATCH', '/notificaciones/leidas')
  };

  /* ── Ventana de pedidos (se repite cada semana) ── */
  const Ventana = {
    // GET /api/ventana -> { configurada, diaApertura, horaApertura, diaCierre, horaCierre,
    //                       abierta, apertura, cierre }
    // Sin ventana: configurada=false y abierta=true (no hay restricción).
    obtener: () => http('GET', '/ventana'),

    // PUT /api/ventana  { diaApertura, horaApertura: 'HH:mm', diaCierre, horaCierre: 'HH:mm' }   (ADMIN)
    guardar: (ventana) => http('PUT', '/ventana', ventana)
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
    Feriados,
    Notificaciones,
    Ventana
  };
})();
