/* ══════════════════════════════════════════════
   API.JS — Capa de acceso a datos (lista para Spring Boot)

   Todas las pantallas piden y guardan datos SOLO a través de
   los servicios de este archivo (Api.Auth, Api.Menu, Api.Pedidos...).
   Así, para conectar el backend no hay que tocar ninguna pantalla:

     1. Poner CONFIG.USAR_MOCK en false.
     2. Ajustar CONFIG.BASE_URL a la URL de Spring Boot.
     3. Implementar en Spring los endpoints indicados en cada método
        (ver también INTEGRACION-SPRINGBOOT.md).

   Mientras USAR_MOCK sea true, los datos salen de /data/*.json y los
   cambios se guardan en el localStorage del navegador ("modo demo").
   Para volver a los datos originales: Api.reiniciarDatosDemo() en la consola.
   ══════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ══════════════════════════════════════════════
     CONFIGURACIÓN
     ══════════════════════════════════════════════ */
  const CONFIG = {
    USAR_MOCK: true,                          // false = usar el backend real
    BASE_URL: 'http://localhost:8080/api',    // URL base de la API de Spring Boot
    TIEMPO_ESPERA_MS: 10000,                  // corta la petición si el server no responde
    DEMORA_MOCK_MS: 150                       // simula la latencia de la red en modo demo
  };

  const CLAVE_SESION = 'aromas_sesion';
  const PREFIJO_DB = 'aromas_db_';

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
    }
  };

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
     CLIENTE HTTP (backend real)
     Agrega el token JWT, serializa JSON, maneja tiempos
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
        // Spring Boot suele devolver { message } o un DTO propio { mensaje }
        mensaje = datos.mensaje || datos.message || mensaje;
      } catch (error) { /* la respuesta no era JSON */ }
      throw new ApiError(mensaje, respuesta.status);
    }

    if (respuesta.status === 204) return null;
    const tipo = respuesta.headers.get('Content-Type') || '';
    return tipo.includes('application/json') ? respuesta.json() : respuesta.text();
  }

  /* ══════════════════════════════════════════════
     MODO DEMO (mock)
     Cada "tabla" se siembra desde /data/*.json la primera vez
     y después vive en localStorage.
     ══════════════════════════════════════════════ */
  const SEMILLAS = {
    usuarios: 'data/usuarios.json',
    platos: 'data/platos.json',
    feriados: 'data/feriados.json',
    historico: 'data/pedidos.json',   // pedidos de ejemplo del consolidado
    pedidos: null,
    asistencias: null,
    envios: null
  };

  async function tabla(nombre) {
    const guardada = leer(PREFIJO_DB + nombre);
    if (Array.isArray(guardada)) return guardada;

    let datos = [];
    const ruta = SEMILLAS[nombre];
    if (ruta) {
      const respuesta = await fetch(ruta);
      if (!respuesta.ok) {
        throw new ApiError('No se pudieron cargar los datos (' + nombre + ').', respuesta.status);
      }
      datos = await respuesta.json();
    }
    escribir(PREFIJO_DB + nombre, datos);
    return datos;
  }

  function guardarTabla(nombre, datos) {
    if (!escribir(PREFIJO_DB + nombre, datos)) {
      throw new ApiError('No hay espacio suficiente en el navegador para guardar los cambios.', 507);
    }
  }

  const esperar = () => new Promise(resolver => setTimeout(resolver, CONFIG.DEMORA_MOCK_MS));

  // Elige la implementación según CONFIG.USAR_MOCK.
  function elegir(mock, real) {
    return CONFIG.USAR_MOCK ? esperar().then(mock) : real();
  }

  function siguienteId(lista) {
    return lista.reduce((maximo, item) => Math.max(maximo, Number(item.id) || 0), 0) + 1;
  }

  function usuarioActual() {
    const datosSesion = sesion.obtener();
    if (!datosSesion || !datosSesion.usuario) {
      avisarNoAutorizado();
      throw new ApiError('Tu sesión no está iniciada.', 401);
    }
    return datosSesion.usuario;
  }

  function sinPassword(usuario) {
    const { password, ...publico } = usuario;
    return publico;
  }

  // Suma (delta = +1) o resta (delta = -1) stock a los platos de un pedido.
  async function ajustarStock(items, delta) {
    const platos = await tabla('platos');
    items.forEach(item => {
      const plato = platos.find(p => p.id === item.platoId);
      if (plato && typeof plato.stock === 'number') {
        plato.stock = Math.max(0, plato.stock + delta);
      }
    });
    guardarTabla('platos', platos);
  }

  /* ══════════════════════════════════════════════
     SERVICIOS
     Cada método indica el endpoint REST esperado en Spring Boot.
     ══════════════════════════════════════════════ */

  /* ── Autenticación ── */
  const Auth = {
    // POST /api/auth/login  { email, password } -> { token, usuario }
    login: (email, password) => elegir(async () => {
      const usuarios = await tabla('usuarios');
      const usuario = usuarios.find(u => u.email.toLowerCase() === email.trim().toLowerCase());
      if (!usuario || usuario.password !== password) {
        throw new ApiError('Email o contraseña incorrectos.', 401);
      }
      if (!usuario.activo) {
        throw new ApiError('Tu cuenta está desactivada. Contactá al administrador.', 403);
      }
      return { token: 'demo-' + usuario.id + '-' + Date.now(), usuario: sinPassword(usuario) };
    }, () => http('POST', '/auth/login', { email: email.trim(), password })),

    // POST /api/auth/registro  { nombre, fechaNacimiento, email, telefono, usuario, password } -> usuario
    registrar: (datos) => elegir(async () => {
      const usuarios = await tabla('usuarios');
      if (usuarios.some(u => u.email.toLowerCase() === datos.email.toLowerCase())) {
        throw new ApiError('Ya existe una cuenta con ese email.', 409);
      }
      if (usuarios.some(u => u.usuario.toLowerCase() === datos.usuario.toLowerCase())) {
        throw new ApiError('Ese nombre de usuario ya está en uso.', 409);
      }
      const nuevo = {
        id: siguienteId(usuarios),
        rol: 'EMPLEADO',
        activo: true,
        dni: '',
        comentarios: '',
        foto: null,
        ...datos
      };
      usuarios.push(nuevo);
      guardarTabla('usuarios', usuarios);
      return sinPassword(nuevo);
    }, () => http('POST', '/auth/registro', datos)),

    // POST /api/auth/recuperar  { email } -> 204
    // Por seguridad la respuesta es la misma exista o no el email.
    recuperar: (email) => elegir(async () => null,
      () => http('POST', '/auth/recuperar', { email: email.trim() })),

    // POST /api/auth/logout -> 204 (invalida el token en el server)
    logout: () => elegir(async () => null, () => http('POST', '/auth/logout'))
  };

  /* ── Usuarios ── */
  const CAMPOS_PERFIL = ['nombre', 'fechaNacimiento', 'email', 'dni', 'telefono', 'comentarios', 'foto'];

  const Usuarios = {
    // GET /api/usuarios/me -> usuario
    obtenerPerfil: () => elegir(async () => {
      const { id } = usuarioActual();
      const usuario = (await tabla('usuarios')).find(u => u.id === id);
      if (!usuario) throw new ApiError('No se encontró el usuario.', 404);
      return sinPassword(usuario);
    }, () => http('GET', '/usuarios/me')),

    // PUT /api/usuarios/me  { nombre, fechaNacimiento, email, dni, telefono, comentarios, foto } -> usuario
    actualizarPerfil: (datos) => elegir(async () => {
      const { id } = usuarioActual();
      const usuarios = await tabla('usuarios');
      const usuario = usuarios.find(u => u.id === id);
      if (!usuario) throw new ApiError('No se encontró el usuario.', 404);
      if (usuarios.some(u => u.id !== id && u.email.toLowerCase() === datos.email.toLowerCase())) {
        throw new ApiError('Ese email ya pertenece a otra cuenta.', 409);
      }
      CAMPOS_PERFIL.forEach(campo => {
        if (campo in datos) usuario[campo] = datos[campo];
      });
      guardarTabla('usuarios', usuarios);
      return sinPassword(usuario);
    }, () => http('PUT', '/usuarios/me', datos)),

    // GET /api/usuarios (ADMIN) -> usuario[]
    listar: () => elegir(async () => (await tabla('usuarios')).map(sinPassword),
      () => http('GET', '/usuarios')),

    // PATCH /api/usuarios/{id}/rol  { rol } -> usuario   (ADMIN)
    cambiarRol: (id, rol) => elegir(async () => {
      const usuarios = await tabla('usuarios');
      const usuario = usuarios.find(u => u.id === id);
      if (!usuario) throw new ApiError('No se encontró el usuario.', 404);
      usuario.rol = rol;
      guardarTabla('usuarios', usuarios);
      return sinPassword(usuario);
    }, () => http('PATCH', `/usuarios/${id}/rol`, { rol })),

    // PATCH /api/usuarios/{id}/estado  { activo } -> usuario   (ADMIN)
    cambiarEstado: (id, activo) => elegir(async () => {
      if (id === usuarioActual().id && !activo) {
        throw new ApiError('No podés desactivar tu propia cuenta.', 400);
      }
      const usuarios = await tabla('usuarios');
      const usuario = usuarios.find(u => u.id === id);
      if (!usuario) throw new ApiError('No se encontró el usuario.', 404);
      usuario.activo = activo;
      guardarTabla('usuarios', usuarios);
      return sinPassword(usuario);
    }, () => http('PATCH', `/usuarios/${id}/estado`, { activo }))
  };

  /* ── Asistencia ── */
  const Asistencia = {
    // GET /api/asistencia -> { dias: ['lunes', ...] }  (404 / dias vacío si nunca configuró)
    obtener: () => elegir(async () => {
      const { id } = usuarioActual();
      const registro = (await tabla('asistencias')).find(a => a.usuarioId === id);
      return registro ? registro.dias : null;
    }, async () => {
      const respuesta = await http('GET', '/asistencia');
      return respuesta ? respuesta.dias : null;
    }),

    // PUT /api/asistencia  { dias } -> { dias }
    guardar: (dias) => elegir(async () => {
      const { id } = usuarioActual();
      const asistencias = await tabla('asistencias');
      const registro = asistencias.find(a => a.usuarioId === id);
      if (registro) registro.dias = dias;
      else asistencias.push({ usuarioId: id, dias });
      guardarTabla('asistencias', asistencias);
      return dias;
    }, async () => (await http('PUT', '/asistencia', { dias })).dias)
  };

  /* ── Menú semanal ── */
  const Menu = {
    // GET /api/menu?publicado=true -> plato[]  (lo que ve el empleado)
    listarPublicado: () => elegir(async () => (await tabla('platos')).filter(p => p.publicado !== false),
      () => http('GET', '/menu?publicado=true')),

    // GET /api/menu -> plato[]  (ADMIN: incluye borradores)
    listarTodos: () => elegir(() => tabla('platos'), () => http('GET', '/menu')),

    // PUT /api/menu/publicar  plato[] -> plato[]  (ADMIN: reemplaza y publica el menú completo)
    publicar: (platos) => elegir(async () => {
      const publicados = platos.map(p => ({ ...p, publicado: true }));
      guardarTabla('platos', publicados);
      return publicados;
    }, () => http('PUT', '/menu/publicar', platos)),

    // GET /api/menu/platos-con-pedidos -> ['lun-01', ...]  (platos con pedidos confirmados)
    platosConPedidos: () => elegir(async () => {
      const ids = new Set();
      (await tabla('pedidos'))
        .filter(p => p.estado === 'CONFIRMADO')
        .forEach(p => p.items.forEach(item => ids.add(item.platoId)));
      return [...ids];
    }, () => http('GET', '/menu/platos-con-pedidos'))
  };

  /* ── Pedidos ── */
  const Pedidos = {
    // GET /api/pedidos/mios -> pedido[]
    listarMios: () => elegir(async () => {
      const { id } = usuarioActual();
      return (await tabla('pedidos'))
        .filter(p => p.usuarioId === id)
        .sort((a, b) => b.semana.localeCompare(a.semana));
    }, () => http('GET', '/pedidos/mios')),

    // GET /api/pedidos/{id} -> pedido
    obtener: (idPedido) => elegir(async () => {
      const { id } = usuarioActual();
      const pedido = (await tabla('pedidos')).find(p => p.id === Number(idPedido));
      if (!pedido || pedido.usuarioId !== id) throw new ApiError('No se encontró el pedido.', 404);
      return pedido;
    }, () => http('GET', `/pedidos/${idPedido}`)),

    // POST /api/pedidos         { semana, items: [{ dia, fecha, platoId }] } -> pedido (BORRADOR)
    // PUT  /api/pedidos/{id}    mismo cuerpo -> pedido (vuelve a BORRADOR)
    guardarBorrador: ({ id: idPedido, semana, items }) => elegir(async () => {
      const usuario = usuarioActual();
      const pedidos = await tabla('pedidos');
      let pedido = idPedido ? pedidos.find(p => p.id === Number(idPedido) && p.usuarioId === usuario.id) : null;

      // Si se modifica un pedido ya confirmado, su stock reservado se devuelve.
      // Primero se valida contando ese stock y recién después se aplica,
      // así un error de validación no deja el stock desfasado.
      const eraConfirmado = Boolean(pedido && pedido.estado === 'CONFIRMADO');
      const stockDevuelto = {};
      if (eraConfirmado) {
        pedido.items.forEach(item => { stockDevuelto[item.platoId] = (stockDevuelto[item.platoId] || 0) + 1; });
      }

      const platos = await tabla('platos');
      const comentariosPrevios = {};
      if (pedido) pedido.items.forEach(item => { comentariosPrevios[item.dia] = item.comentario; });

      const itemsCompletos = items.map(item => {
        const plato = platos.find(p => p.id === item.platoId);
        if (!plato) throw new ApiError('Uno de los platos elegidos ya no está disponible.', 409);
        const disponible = plato.stock + (stockDevuelto[plato.id] || 0);
        if (typeof plato.stock === 'number' && disponible <= 0) {
          throw new ApiError(`"${plato.titulo}" está agotado. Elegí otra opción.`, 409);
        }
        return { ...item, titulo: plato.titulo, comentario: comentariosPrevios[item.dia] || '' };
      });

      if (eraConfirmado) await ajustarStock(pedido.items, +1);

      const ahora = new Date().toISOString();
      if (pedido) {
        Object.assign(pedido, { semana, items: itemsCompletos, estado: 'BORRADOR', actualizado: ahora });
      } else {
        pedido = {
          id: siguienteId(pedidos),
          usuarioId: usuario.id,
          empleado: usuario.nombre,
          estado: 'BORRADOR',
          semana,
          items: itemsCompletos,
          creado: ahora,
          actualizado: ahora
        };
        pedidos.push(pedido);
      }
      guardarTabla('pedidos', pedidos);
      return pedido;
    }, () => (idPedido
      ? http('PUT', `/pedidos/${idPedido}`, { semana, items })
      : http('POST', '/pedidos', { semana, items }))),

    // POST /api/pedidos/{id}/confirmar  { comentarios: { lunes: '...', ... } } -> pedido (CONFIRMADO)
    confirmar: (idPedido, comentarios) => elegir(async () => {
      const { id } = usuarioActual();
      const pedidos = await tabla('pedidos');
      const pedido = pedidos.find(p => p.id === Number(idPedido) && p.usuarioId === id);
      if (!pedido) throw new ApiError('No se encontró el pedido.', 404);

      if (pedido.estado !== 'CONFIRMADO') {
        const platos = await tabla('platos');
        pedido.items.forEach(item => {
          const plato = platos.find(p => p.id === item.platoId);
          if (plato && typeof plato.stock === 'number' && plato.stock <= 0) {
            throw new ApiError(`"${plato.titulo}" se agotó. Modificá ese día antes de confirmar.`, 409);
          }
        });
        await ajustarStock(pedido.items, -1);
      }

      pedido.items.forEach(item => { item.comentario = (comentarios[item.dia] || '').trim(); });
      pedido.estado = 'CONFIRMADO';
      pedido.confirmado = new Date().toISOString();
      guardarTabla('pedidos', pedidos);
      return pedido;
    }, () => http('POST', `/pedidos/${idPedido}/confirmar`, { comentarios })),

    // DELETE /api/pedidos/{id} -> 204
    eliminar: (idPedido) => elegir(async () => {
      const { id } = usuarioActual();
      const pedidos = await tabla('pedidos');
      const indice = pedidos.findIndex(p => p.id === Number(idPedido) && p.usuarioId === id);
      if (indice === -1) throw new ApiError('No se encontró el pedido.', 404);
      if (pedidos[indice].estado === 'CONFIRMADO') {
        await ajustarStock(pedidos[indice].items, +1);
      }
      pedidos.splice(indice, 1);
      guardarTabla('pedidos', pedidos);
      return null;
    }, () => http('DELETE', `/pedidos/${idPedido}`))
  };

  /* ── Consolidado diario ── */
  const Consolidado = {
    // GET /api/consolidado?fecha=2026-10-26
    //   -> { fecha, filas: [{ empleado, menu, comentario }], totales: { menu: cantidad }, totalEmpleados }
    obtener: (fecha) => elegir(async () => {
      const filas = (await tabla('historico'))
        .filter(h => h.fecha === fecha)
        .map(h => ({ empleado: h.empleado, menu: h.menu, comentario: h.comentario || 'Sin comentarios' }));

      (await tabla('pedidos'))
        .filter(p => p.estado === 'CONFIRMADO')
        .forEach(p => p.items
          .filter(item => item.fecha === fecha)
          .forEach(item => filas.push({
            empleado: p.empleado,
            menu: item.titulo,
            comentario: item.comentario || 'Sin comentarios'
          })));

      const totales = {};
      filas.forEach(fila => { totales[fila.menu] = (totales[fila.menu] || 0) + 1; });
      return { fecha, filas, totales, totalEmpleados: filas.length };
    }, () => http('GET', `/consolidado?fecha=${encodeURIComponent(fecha)}`)),

    // POST /api/consolidado/enviar  { fecha } -> { fecha, enviadoEn }
    enviar: (fecha) => elegir(async () => {
      const envios = await tabla('envios');
      const envio = { fecha, enviadoEn: new Date().toISOString() };
      envios.push(envio);
      guardarTabla('envios', envios);
      return envio;
    }, () => http('POST', '/consolidado/enviar', { fecha }))
  };

  /* ── Feriados ── */
  const Feriados = {
    // GET /api/feriados -> [{ fecha, motivo }]
    listar: () => elegir(() => tabla('feriados'), () => http('GET', '/feriados')),

    // PUT /api/feriados/{fecha}  { motivo } -> { fecha, motivo }   (ADMIN)
    guardar: (fecha, motivo) => elegir(async () => {
      const feriados = await tabla('feriados');
      const existente = feriados.find(f => f.fecha === fecha);
      if (existente) existente.motivo = motivo;
      else feriados.push({ fecha, motivo });
      feriados.sort((a, b) => a.fecha.localeCompare(b.fecha));
      guardarTabla('feriados', feriados);
      return { fecha, motivo };
    }, () => http('PUT', `/feriados/${fecha}`, { motivo })),

    // DELETE /api/feriados/{fecha} -> 204   (ADMIN: vuelve a ser día hábil)
    eliminar: (fecha) => elegir(async () => {
      guardarTabla('feriados', (await tabla('feriados')).filter(f => f.fecha !== fecha));
      return null;
    }, () => http('DELETE', `/feriados/${fecha}`))
  };

  /* ══════════════════════════════════════════════
     EXPORTACIÓN
     ══════════════════════════════════════════════ */
  function reiniciarDatosDemo() {
    Object.keys(SEMILLAS).forEach(nombre => borrar(PREFIJO_DB + nombre));
    console.info('Datos de demo reiniciados. Recargá la página.');
  }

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
    reiniciarDatosDemo
  };
})();
