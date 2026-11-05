package com.aromaslight.sgp.servicio;

import com.aromaslight.sgp.excepcion.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Base64;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * El front manda las imágenes nuevas como data URL (base64) dentro del JSON.
 * Se guardan como archivo y en la base queda solo la ruta: un base64 no entra en
 * VARCHAR(255) y además inflaría cada consulta del menú.
 */
@Service
public class ImagenService {

    private static final Pattern CABECERA = Pattern.compile("^data:image/(png|jpeg|webp|gif);base64$");
    private static final int MAX_BYTES = 1_500_000; // mismo límite que admin-menu.js (1,5 MB)
    private static final String RUTA_PUBLICA = "uploads/platos/";

    private final Path carpeta;

    public ImagenService(@Value("${app.uploads-dir}") String uploadsDir) {
        this.carpeta = Path.of(uploadsDir).toAbsolutePath().normalize().resolve("platos");
    }

    /** Si es una data URL la guarda y devuelve su ruta; si ya es una ruta, la deja como está. */
    public String guardarSiEsNueva(String imagen) {
        if (imagen == null || imagen.isBlank()) return null;
        if (!imagen.startsWith("data:")) {
            if (imagen.length() > 255) throw ApiException.invalido("La ruta de la imagen es demasiado larga.");
            return imagen;
        }

        int coma = imagen.indexOf(',');
        Matcher cabecera = CABECERA.matcher(coma > 0 ? imagen.substring(0, coma) : "");
        if (!cabecera.matches()) throw ApiException.invalido("Formato de imagen no soportado. Usá PNG, JPG, WEBP o GIF.");

        byte[] bytes;
        try {
            bytes = Base64.getDecoder().decode(imagen.substring(coma + 1));
        } catch (IllegalArgumentException e) {
            throw ApiException.invalido("La imagen está dañada.");
        }
        if (bytes.length > MAX_BYTES) throw ApiException.invalido("La imagen es muy pesada (máximo 1,5 MB).");

        // Nombre aleatorio: evita choques y que alguien pise o adivine archivos por su nombre.
        String extension = cabecera.group(1).equals("jpeg") ? "jpg" : cabecera.group(1);
        String nombre = UUID.randomUUID() + "." + extension;
        try {
            Files.createDirectories(carpeta);
            Files.write(carpeta.resolve(nombre), bytes);
        } catch (IOException e) {
            throw new UncheckedIOException("No se pudo guardar la imagen", e);
        }
        return RUTA_PUBLICA + nombre;
    }
}
