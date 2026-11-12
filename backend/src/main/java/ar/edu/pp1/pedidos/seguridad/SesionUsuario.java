package ar.edu.pp1.pedidos.seguridad;

import ar.edu.pp1.pedidos.entidad.Rol;

/** Quién hace la petición. Lo deja el AuthInterceptor y lo reciben los controladores. */
public record SesionUsuario(Long id, Rol rol) {

    public boolean esAdmin() {
        return rol == Rol.ADMINISTRADOR;
    }
}
