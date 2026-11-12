package ar.edu.pp1.pedidos.controlador;

import ar.edu.pp1.pedidos.dto.VentanaDTOs.VentanaDTO;
import ar.edu.pp1.pedidos.dto.VentanaDTOs.VentanaRequest;
import ar.edu.pp1.pedidos.seguridad.SoloAdmin;
import ar.edu.pp1.pedidos.servicio.VentanaService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/ventana")
public class VentanaController {

    private final VentanaService ventana;

    public VentanaController(VentanaService ventana) {
        this.ventana = ventana;
    }

    // Lo usan todos: la Pantalla 3 muestra si se puede pedir y hasta cuándo.
    @GetMapping
    public VentanaDTO estado() {
        return ventana.estado();
    }

    @SoloAdmin
    @PutMapping
    public VentanaDTO guardar(@Valid @RequestBody VentanaRequest req) {
        return ventana.guardar(req);
    }
}
