package ar.edu.pp1.pedidos.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDateTime;
import java.time.LocalTime;

public final class VentanaDTOs {

    private VentanaDTOs() { }

    /** Lo que guarda el administrador: un día y hora de apertura y otro de cierre, que se repiten cada semana. */
    public record VentanaRequest(
            @NotBlank(message = "Elegí el día de apertura.") String diaApertura,
            @NotNull(message = "Elegí la hora de apertura.") LocalTime horaApertura,
            @NotBlank(message = "Elegí el día de cierre.") String diaCierre,
            @NotNull(message = "Elegí la hora de cierre.") LocalTime horaCierre) { }

    /**
     * Estado de la ventana. Si está abierta, apertura/cierre son los de esta semana;
     * si está cerrada, son los de la próxima apertura. Sin ventana configurada: configurada = false
     * y abierta = true (no hay restricción).
     */
    public record VentanaDTO(boolean configurada, String diaApertura, LocalTime horaApertura,
                             String diaCierre, LocalTime horaCierre, boolean abierta,
                             LocalDateTime apertura, LocalDateTime cierre) { }
}
