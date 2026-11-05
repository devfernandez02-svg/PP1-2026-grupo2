package com.aromaslight.sgp.servicio;

import com.aromaslight.sgp.excepcion.ApiException;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.List;

/**
 * Puente entre los dos modelos: el front habla de "lunes, martes..." y la base de fechas.
 * Misma regla que Utils.semanaDePedido() de api.js: se pide para la semana siguiente (lunes a sábado).
 */
public final class Semana {

    public static final List<String> DIAS = List.of("lunes", "martes", "miercoles", "jueves", "viernes", "sabado");

    private Semana() { }

    /** Lunes de la semana para la que se hacen pedidos (siempre el próximo lunes). */
    public static LocalDate lunesDePedido() {
        return LocalDate.now().with(TemporalAdjusters.next(DayOfWeek.MONDAY));
    }

    public static LocalDate lunesDe(LocalDate fecha) {
        return fecha.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    }

    public static LocalDate sabadoDe(LocalDate lunes) {
        return lunes.plusDays(5);
    }

    /** "miercoles" + lunes 26/10 → 28/10. */
    public static LocalDate fechaDe(LocalDate lunes, String dia) {
        int indice = DIAS.indexOf(dia);
        if (indice < 0) throw ApiException.invalido("Día inválido: " + dia);
        return lunes.plusDays(indice);
    }

    /** 28/10/2026 → "miercoles" (sin tildes, como lo usa el front). */
    public static String nombreDia(LocalDate fecha) {
        int indice = fecha.getDayOfWeek().getValue() - 1; // lunes = 0
        return indice < DIAS.size() ? DIAS.get(indice) : "domingo";
    }
}
