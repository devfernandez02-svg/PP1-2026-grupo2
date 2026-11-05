package com.aromaslight.sgp.controlador;

import com.aromaslight.sgp.dto.ConsolidadoDTOs.ConsolidadoDTO;
import com.aromaslight.sgp.dto.ConsolidadoDTOs.EnvioDTO;
import com.aromaslight.sgp.dto.ConsolidadoDTOs.EnvioRequest;
import com.aromaslight.sgp.seguridad.AuthInterceptor;
import com.aromaslight.sgp.seguridad.SesionUsuario;
import com.aromaslight.sgp.seguridad.SoloAdmin;
import com.aromaslight.sgp.servicio.ConsolidadoService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@SoloAdmin // en la clase: todo el consolidado es exclusivo del administrador
@RestController
@RequestMapping("/api/consolidado")
public class ConsolidadoController {

    private final ConsolidadoService consolidado;

    public ConsolidadoController(ConsolidadoService consolidado) {
        this.consolidado = consolidado;
    }

    @GetMapping
    public ConsolidadoDTO obtener(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fecha) {
        return consolidado.obtener(fecha);
    }

    @PostMapping("/enviar")
    public EnvioDTO enviar(@RequestAttribute(AuthInterceptor.SESION) SesionUsuario sesion,
                           @Valid @RequestBody EnvioRequest req) {
        return consolidado.enviar(sesion, req.fecha());
    }
}
