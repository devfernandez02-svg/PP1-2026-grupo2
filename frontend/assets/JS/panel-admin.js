/* ══════════════════════════════════════════════
   PANEL DEL ADMINISTRADOR (Pantalla 11)
   Pantalla de inicio del rol ADMIN: saludo, resumen
   rápido del día y accesos a cada gestión.
   ══════════════════════════════════════════════ */

const administrador = Sesion.usuario();
if (administrador) {
  document.querySelector('#nombre-admin').textContent = administrador.nombre.split(' ')[0];
}

function mostrarDato(id, valor) {
  document.querySelector(id).textContent = valor;
}

// Cada dato se carga por separado: si uno falla, los demás se muestran igual.
async function cargarResumen() {
  const hoy = Utils.fechaISO();

  Api.Consolidado.obtener(hoy)
    .then(consolidado => mostrarDato('#dato-pedidos', consolidado.totalEmpleados))
    .catch(() => mostrarDato('#dato-pedidos', '–'));

  Api.Menu.listarTodos()
    .then(platos => mostrarDato('#dato-platos', platos.length))
    .catch(() => mostrarDato('#dato-platos', '–'));

  Api.Usuarios.listar()
    .then(usuarios => mostrarDato('#dato-usuarios', usuarios.filter(u => u.activo).length))
    .catch(() => mostrarDato('#dato-usuarios', '–'));

  Api.Feriados.listar()
    .then(feriados => {
      const proximo = feriados
        .filter(f => f.fecha >= hoy)
        .sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
      mostrarDato('#dato-feriado', proximo ? Utils.formatearFecha(proximo.fecha) : 'Sin cargar');
      if (proximo) mostrarDato('#dato-feriado-motivo', proximo.motivo);
    })
    .catch(() => mostrarDato('#dato-feriado', '–'));
}

if (Sesion.autorizado) cargarResumen();
