package com.aromaslight.sgp.servicio;

import com.aromaslight.sgp.excepcion.ApiException;

import java.util.Map;
import java.util.Optional;

/**
 * Teléfonos de Argentina: valida y normaliza a formato internacional de celular (E.164),
 * por ejemplo "0341 15 123-4567" o "+54 9 341 1234567" -> "+5493411234567".
 *
 * Plan de numeración argentino: código de área (2 a 4 cifras, sin el 0) + número local
 * = siempre 10 cifras. Desde el exterior se marca +54 y, para celulares, un 9 antes del área.
 *
 * Solo se aceptan códigos de área de Santa Fe y provincias vecinas (Entre Ríos, Córdoba,
 * Buenos Aires, Chaco, Corrientes y Santiago del Estero). La misma lista está en
 * Utils.Telefono (frontend/assets/JS/api.js): si se cambia una, cambiar la otra.
 */
public final class TelefonoArgentino {

    public static final String PREFIJO = "+549";
    private static final int CIFRAS_NACIONALES = 10;

    /** Código de área -> localidad (provincia). */
    static final Map<String, String> AREAS = Map.ofEntries(
            // Santa Fe
            Map.entry("341", "Rosario (Santa Fe)"),
            Map.entry("342", "Santa Fe (Santa Fe)"),
            Map.entry("3382", "Rufino (Santa Fe)"),
            Map.entry("3400", "Villa Constitución (Santa Fe)"),
            Map.entry("3401", "El Trébol (Santa Fe)"),
            Map.entry("3402", "Arroyo Seco (Santa Fe)"),
            Map.entry("3404", "San Carlos Centro (Santa Fe)"),
            Map.entry("3405", "San Javier (Santa Fe)"),
            Map.entry("3406", "San Jorge (Santa Fe)"),
            Map.entry("3408", "San Cristóbal (Santa Fe)"),
            Map.entry("3409", "Moisés Ville (Santa Fe)"),
            Map.entry("3460", "Santa Teresa (Santa Fe)"),
            Map.entry("3462", "Venado Tuerto (Santa Fe)"),
            Map.entry("3464", "Casilda (Santa Fe)"),
            Map.entry("3465", "Firmat (Santa Fe)"),
            Map.entry("3466", "Barrancas (Santa Fe)"),
            Map.entry("3467", "San José de la Esquina (Santa Fe)"),
            Map.entry("3469", "Acebal (Santa Fe)"),
            Map.entry("3471", "Cañada de Gómez (Santa Fe)"),
            Map.entry("3476", "San Lorenzo (Santa Fe)"),
            Map.entry("3482", "Reconquista (Santa Fe)"),
            Map.entry("3483", "Vera (Santa Fe)"),
            Map.entry("3491", "Ceres (Santa Fe)"),
            Map.entry("3492", "Rafaela (Santa Fe)"),
            Map.entry("3493", "Sunchales (Santa Fe)"),
            Map.entry("3496", "Esperanza (Santa Fe)"),
            Map.entry("3497", "Llambi Campbell (Santa Fe)"),
            Map.entry("3498", "San Justo (Santa Fe)"),
            // Entre Ríos
            Map.entry("343", "Paraná (Entre Ríos)"),
            Map.entry("345", "Concordia (Entre Ríos)"),
            Map.entry("3435", "Nogoyá (Entre Ríos)"),
            Map.entry("3436", "Victoria (Entre Ríos)"),
            Map.entry("3437", "La Paz (Entre Ríos)"),
            Map.entry("3438", "Bovril (Entre Ríos)"),
            Map.entry("3442", "Concepción del Uruguay (Entre Ríos)"),
            Map.entry("3444", "Gualeguay (Entre Ríos)"),
            Map.entry("3445", "Rosario del Tala (Entre Ríos)"),
            Map.entry("3446", "Gualeguaychú (Entre Ríos)"),
            Map.entry("3447", "Colón (Entre Ríos)"),
            Map.entry("3454", "Federal (Entre Ríos)"),
            Map.entry("3455", "Villaguay (Entre Ríos)"),
            Map.entry("3456", "Chajarí (Entre Ríos)"),
            Map.entry("3458", "San José de Feliciano (Entre Ríos)"),
            // Córdoba
            Map.entry("351", "Córdoba (Córdoba)"),
            Map.entry("353", "Villa María (Córdoba)"),
            Map.entry("358", "Río Cuarto (Córdoba)"),
            Map.entry("3385", "Laboulaye (Córdoba)"),
            Map.entry("3463", "Canals (Córdoba)"),
            Map.entry("3468", "Corral de Bustos (Córdoba)"),
            Map.entry("3472", "Marcos Juárez (Córdoba)"),
            Map.entry("3521", "Deán Funes (Córdoba)"),
            Map.entry("3525", "Jesús María (Córdoba)"),
            Map.entry("3532", "Oliva (Córdoba)"),
            Map.entry("3533", "Las Varillas (Córdoba)"),
            Map.entry("3537", "Bell Ville (Córdoba)"),
            Map.entry("3541", "Villa Carlos Paz (Córdoba)"),
            Map.entry("3544", "Villa Dolores (Córdoba)"),
            Map.entry("3546", "Santa Rosa de Calamuchita (Córdoba)"),
            Map.entry("3547", "Alta Gracia (Córdoba)"),
            Map.entry("3548", "La Falda (Córdoba)"),
            Map.entry("3549", "Cruz del Eje (Córdoba)"),
            Map.entry("3562", "Morteros (Córdoba)"),
            Map.entry("3564", "San Francisco (Córdoba)"),
            Map.entry("3571", "Río Tercero (Córdoba)"),
            Map.entry("3572", "Río Segundo (Córdoba)"),
            Map.entry("3573", "Villa del Rosario (Córdoba)"),
            Map.entry("3576", "Arroyito (Córdoba)"),
            Map.entry("3584", "La Carlota (Córdoba)"),
            // Buenos Aires (AMBA y norte de la provincia, lindero con Santa Fe)
            Map.entry("11", "CABA y Gran Buenos Aires"),
            Map.entry("236", "Junín (Buenos Aires)"),
            Map.entry("2473", "Colón (Buenos Aires)"),
            Map.entry("2474", "Salto (Buenos Aires)"),
            Map.entry("2477", "Pergamino (Buenos Aires)"),
            Map.entry("2478", "Arrecifes (Buenos Aires)"),
            Map.entry("3329", "San Pedro (Buenos Aires)"),
            Map.entry("336", "San Nicolás (Buenos Aires)"),
            Map.entry("3388", "General Villegas (Buenos Aires)"),
            Map.entry("3487", "Zárate (Buenos Aires)"),
            Map.entry("3489", "Campana (Buenos Aires)"),
            // Chaco
            Map.entry("362", "Resistencia (Chaco)"),
            Map.entry("364", "Presidencia Roque Sáenz Peña (Chaco)"),
            Map.entry("3731", "Charata (Chaco)"),
            Map.entry("3735", "Villa Ángela (Chaco)"),
            // Corrientes
            Map.entry("379", "Corrientes (Corrientes)"),
            Map.entry("3756", "Santo Tomé (Corrientes)"),
            Map.entry("3772", "Paso de los Libres (Corrientes)"),
            Map.entry("3773", "Mercedes (Corrientes)"),
            Map.entry("3774", "Curuzú Cuatiá (Corrientes)"),
            Map.entry("3775", "Monte Caseros (Corrientes)"),
            Map.entry("3777", "Goya (Corrientes)"),
            Map.entry("3786", "Ituzaingó (Corrientes)"),
            // Santiago del Estero
            Map.entry("385", "Santiago del Estero (Santiago del Estero)"),
            Map.entry("3844", "Añatuya (Santiago del Estero)"),
            Map.entry("3854", "Frías (Santiago del Estero)"),
            Map.entry("3858", "Termas de Río Hondo (Santiago del Estero)")
    );

    private TelefonoArgentino() { }

    /**
     * Devuelve el número normalizado ("+5493411234567"), o null si viene vacío y no es obligatorio.
     * Acepta lo que la gente escribe: con o sin +54, con o sin 9, con 0 adelante, con 15, con espacios o guiones.
     */
    public static String normalizar(String texto, boolean obligatorio) {
        String cifras = texto == null ? "" : texto.replaceAll("\\D", "");
        if (cifras.isEmpty()) {
            if (obligatorio) throw ApiException.invalido("Ingresá tu número de teléfono.");
            return null;
        }

        if (cifras.startsWith("54") && cifras.length() > CIFRAS_NACIONALES) cifras = cifras.substring(2);
        if (cifras.startsWith("9") && cifras.length() > CIFRAS_NACIONALES) cifras = cifras.substring(1);
        if (cifras.startsWith("0")) cifras = cifras.substring(1);

        String area = buscarArea(cifras).orElseThrow(() -> ApiException.invalido(
                "El código de área no corresponde a Santa Fe ni a una provincia vecina. Ej.: 341 (Rosario) o 342 (Santa Fe)."));

        String local = cifras.substring(area.length());
        // Formato viejo de celular: 0341 15 1234567 -> el 15 se saca
        if (local.startsWith("15") && area.length() + local.length() == CIFRAS_NACIONALES + 2) local = local.substring(2);

        if (area.length() + local.length() != CIFRAS_NACIONALES) {
            int esperado = CIFRAS_NACIONALES - area.length();
            throw ApiException.invalido("Después del código de área " + area + " van " + esperado + " números.");
        }
        if (local.charAt(0) == '0' || local.charAt(0) == '1') {
            throw ApiException.invalido("El número local no puede empezar con 0 ni con 1.");
        }
        return PREFIJO + area + local;
    }

    // Los códigos argentinos no se pisan entre sí: el que coincide es único.
    private static Optional<String> buscarArea(String cifras) {
        for (int largo = 4; largo >= 2; largo--) {
            if (cifras.length() >= largo && AREAS.containsKey(cifras.substring(0, largo))) {
                return Optional.of(cifras.substring(0, largo));
            }
        }
        return Optional.empty();
    }
}
