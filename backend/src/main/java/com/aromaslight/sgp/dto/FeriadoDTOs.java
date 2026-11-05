package com.aromaslight.sgp.dto;

import com.aromaslight.sgp.entidad.DiaNoLaborable;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

/** El front los llama "feriados"; en la base son dia_no_laborable. */
public final class FeriadoDTOs {

    private FeriadoDTOs() { }

    public record FeriadoDTO(LocalDate fecha, String motivo) {
        public static FeriadoDTO desde(DiaNoLaborable d) {
            return new FeriadoDTO(d.getFecha(), d.getMotivo());
        }
    }

    public record MotivoRequest(
            @NotBlank(message = "Ingresá el motivo del feriado.")
            @Size(min = 3, max = 120, message = "El motivo debe tener entre 3 y 120 caracteres.") String motivo) { }
}
