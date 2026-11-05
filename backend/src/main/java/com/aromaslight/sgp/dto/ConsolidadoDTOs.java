package com.aromaslight.sgp.dto;

import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/** Salida de /api/consolidado: tabla por empleado + totales por plato. */
public final class ConsolidadoDTOs {

    private ConsolidadoDTOs() { }

    public record FilaDTO(String empleado, String menu, String comentario) { }

    public record ConsolidadoDTO(LocalDate fecha, List<FilaDTO> filas, Map<String, Long> totales, int totalEmpleados) { }

    public record EnvioRequest(@NotNull(message = "Falta la fecha.") LocalDate fecha) { }

    public record EnvioDTO(LocalDate fecha, LocalDateTime enviadoEn) { }
}
