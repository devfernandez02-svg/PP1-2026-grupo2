package com.aromaslight.sgp.controlador;

import com.aromaslight.sgp.dto.AsistenciaDTO;
import com.aromaslight.sgp.seguridad.AuthInterceptor;
import com.aromaslight.sgp.seguridad.SesionUsuario;
import com.aromaslight.sgp.servicio.AsistenciaService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/asistencia")
public class AsistenciaController {

    private final AsistenciaService asistencia;

    public AsistenciaController(AsistenciaService asistencia) {
        this.asistencia = asistencia;
    }

    @GetMapping
    public AsistenciaDTO obtener(@RequestAttribute(AuthInterceptor.SESION) SesionUsuario sesion) {
        return asistencia.obtener(sesion.id());
    }

    // PUT: es idempotente, guardar dos veces los mismos días deja el mismo resultado.
    @PutMapping
    public AsistenciaDTO guardar(@RequestAttribute(AuthInterceptor.SESION) SesionUsuario sesion,
                                 @RequestBody AsistenciaDTO req) {
        return asistencia.guardar(sesion.id(), req.dias());
    }
}
