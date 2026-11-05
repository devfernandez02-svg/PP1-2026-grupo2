package com.aromaslight.sgp.seguridad;

import com.aromaslight.sgp.entidad.Rol;

/** Quién hace la petición. Lo deja el AuthInterceptor y lo reciben los controladores. */
public record SesionUsuario(Long id, Rol rol) {

    public boolean esAdmin() {
        return rol == Rol.ADMINISTRADOR;
    }
}
