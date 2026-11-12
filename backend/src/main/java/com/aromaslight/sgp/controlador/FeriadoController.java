package com.aromaslight.sgp.controlador;

import com.aromaslight.sgp.dto.FeriadoDTOs.FeriadoDTO;
import com.aromaslight.sgp.dto.FeriadoDTOs.ImpactoDTO;
import com.aromaslight.sgp.dto.FeriadoDTOs.MotivoRequest;
import com.aromaslight.sgp.seguridad.SoloAdmin;
import com.aromaslight.sgp.servicio.FeriadoService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

/** La fecha es el identificador natural del feriado (UNIQUE en la base): por eso va en la URL. */
@RestController
@RequestMapping("/api/feriados")
public class FeriadoController {

    private final FeriadoService feriados;

    public FeriadoController(FeriadoService feriados) {
        this.feriados = feriados;
    }

    // Lo usan también los empleados: la pantalla 3 bloquea los días feriados.
    @GetMapping
    public List<FeriadoDTO> listar() {
        return feriados.listar();
    }

    // Qué se anularía (menú y pedidos) si esa fecha pasa a ser feriado.
    @SoloAdmin
    @GetMapping("/{fecha}/impacto")
    public ImpactoDTO impacto(@PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fecha) {
        return feriados.impacto(fecha);
    }

    // PUT idempotente: crea o actualiza el feriado de esa fecha.
    // Si ese día ya tiene menú o pedidos responde 409, salvo que venga ?anular=true.
    @SoloAdmin
    @PutMapping("/{fecha}")
    public FeriadoDTO guardar(@PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fecha,
                              @RequestParam(defaultValue = "false") boolean anular,
                              @Valid @RequestBody MotivoRequest req) {
        return feriados.guardar(fecha, req.motivo(), anular);
    }

    @SoloAdmin
    @DeleteMapping("/{fecha}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminar(@PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fecha) {
        feriados.eliminar(fecha);
    }
}
