package ar.edu.pp1.pedidos.controlador;

import ar.edu.pp1.pedidos.dto.ConsolidadoDTOs.ConsolidadoDTO;
import ar.edu.pp1.pedidos.dto.ConsolidadoDTOs.EnvioDTO;
import ar.edu.pp1.pedidos.dto.ConsolidadoDTOs.EnvioRequest;
import ar.edu.pp1.pedidos.seguridad.AuthInterceptor;
import ar.edu.pp1.pedidos.seguridad.SesionUsuario;
import ar.edu.pp1.pedidos.seguridad.SoloAdmin;
import ar.edu.pp1.pedidos.servicio.ConsolidadoService;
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
