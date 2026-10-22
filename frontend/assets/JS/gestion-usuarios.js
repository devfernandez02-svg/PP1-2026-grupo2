/* ══════════════════════════════════════════════
   GESTIÓN DE USUARIOS (Pantalla 12 · Administrador)
   GET   /api/usuarios               -> listado
   PATCH /api/usuarios/{id}/rol      -> { rol }
   PATCH /api/usuarios/{id}/estado   -> { activo }
   ══════════════════════════════════════════════ */

const esc = Utils.escaparHTML;

const ROLES = { EMPLEADO: 'Empleado', ADMIN: 'Administrador' };

const cuerpoTabla = document.querySelector('#cuerpo-usuarios');
const inputBuscar = document.querySelector('#buscar');
const filtroRol = document.querySelector('#filtro-rol');
const filtroEstado = document.querySelector('#filtro-estado');

let usuarios = [];
const idPropio = Sesion.usuario() ? Sesion.usuario().id : null;

/* ── Render ── */
function crearFila(usuario) {
  const esPropio = usuario.id === idPropio;
  const opciones = Object.entries(ROLES)
    .map(([valor, texto]) => `<option value="${valor}" ${usuario.rol === valor ? 'selected' : ''}>${texto}</option>`)
    .join('');

  const clases = [esPropio ? 'fila-propia' : '', usuario.activo ? '' : 'fila-inactiva'].join(' ').trim();

  return `
    <tr data-id="${usuario.id}" class="${clases}">
      <td>${esc(usuario.nombre)}</td>
      <td>${esc(usuario.email)}</td>
      <td>
        <select class="select-rol" aria-label="Rol de ${esc(usuario.nombre)}" ${esPropio ? 'disabled title="No podés cambiar tu propio rol"' : ''}>
          ${opciones}
        </select>
      </td>
      <td>
        <span class="estado ${usuario.activo ? 'estado--activo' : 'estado--inactivo'}">${usuario.activo ? 'Activo' : 'Inactivo'}</span>
      </td>
      <td>
        <button type="button" class="btn-estado ${usuario.activo ? 'btn-estado--desactivar' : 'btn-estado--activar'}" ${esPropio ? 'disabled title="No podés desactivar tu propia cuenta"' : ''}>
          ${usuario.activo ? 'Desactivar' : 'Activar'}
        </button>
      </td>
    </tr>`;
}

function usuariosFiltrados() {
  const texto = inputBuscar.value.trim().toLowerCase();
  return usuarios.filter(u =>
    (!texto || u.nombre.toLowerCase().includes(texto) || u.email.toLowerCase().includes(texto)) &&
    (!filtroRol.value || u.rol === filtroRol.value) &&
    (!filtroEstado.value || (filtroEstado.value === 'activo') === u.activo));
}

function render() {
  const lista = usuariosFiltrados();
  cuerpoTabla.innerHTML = lista.length > 0
    ? lista.map(crearFila).join('')
    : '<tr><td colspan="5">No hay usuarios que coincidan con la búsqueda.</td></tr>';

  const activos = usuarios.filter(u => u.activo).length;
  const admins = usuarios.filter(u => u.rol === 'ADMIN').length;
  document.querySelector('#resumen-usuarios').innerHTML = `
    <li>Usuarios registrados: ${usuarios.length}</li>
    <li>Activos: ${activos} · Inactivos: ${usuarios.length - activos}</li>
    <li>Administradores: ${admins} · Empleados: ${usuarios.length - admins}</li>`;
}

/* ── Acciones ── */
function reemplazarUsuario(actualizado) {
  usuarios = usuarios.map(u => (u.id === actualizado.id ? actualizado : u));
  render();
}

async function cambiarRol(select) {
  const id = Number(select.closest('tr').dataset.id);
  const usuario = usuarios.find(u => u.id === id);
  const rolNuevo = select.value;

  const acepta = await UI.confirmar(`¿Cambiar el rol de ${usuario.nombre} a ${ROLES[rolNuevo]}?`, { aceptar: 'Cambiar rol' });
  if (!acepta) {
    select.value = usuario.rol;
    return;
  }

  try {
    reemplazarUsuario(await Api.Usuarios.cambiarRol(id, rolNuevo));
    UI.aviso(`${usuario.nombre} ahora es ${ROLES[rolNuevo].toLowerCase()}.`, 'exito');
  } catch (error) {
    select.value = usuario.rol;
    UI.aviso(error.message, 'error');
  }
}

async function cambiarEstado(boton) {
  const id = Number(boton.closest('tr').dataset.id);
  const usuario = usuarios.find(u => u.id === id);
  const activar = !usuario.activo;

  const acepta = await UI.confirmar(
    activar
      ? `¿Activar la cuenta de ${usuario.nombre}? Podrá volver a iniciar sesión.`
      : `¿Desactivar la cuenta de ${usuario.nombre}? No podrá iniciar sesión ni hacer pedidos.`,
    { aceptar: activar ? 'Activar' : 'Desactivar', peligro: !activar }
  );
  if (!acepta) return;

  boton.disabled = true;
  try {
    reemplazarUsuario(await Api.Usuarios.cambiarEstado(id, activar));
    UI.aviso(`Cuenta de ${usuario.nombre} ${activar ? 'activada' : 'desactivada'}.`, 'exito');
  } catch (error) {
    boton.disabled = false;
    UI.aviso(error.message, 'error');
  }
}

/* ── Carga y eventos ── */
async function cargarUsuarios() {
  try {
    usuarios = await Api.Usuarios.listar();
    render();
  } catch (error) {
    cuerpoTabla.innerHTML = `<tr><td colspan="5">${esc(error.message)}</td></tr>`;
  }
}

cuerpoTabla.addEventListener('change', (evento) => {
  if (evento.target.matches('.select-rol')) cambiarRol(evento.target);
});

cuerpoTabla.addEventListener('click', (evento) => {
  const boton = evento.target.closest('.btn-estado');
  if (boton && !boton.disabled) cambiarEstado(boton);
});

[inputBuscar, filtroRol, filtroEstado].forEach(control => control.addEventListener('input', render));

if (Sesion.autorizado) cargarUsuarios();
