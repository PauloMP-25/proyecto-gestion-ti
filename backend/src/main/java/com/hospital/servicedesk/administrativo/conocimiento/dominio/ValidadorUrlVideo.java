package com.hospital.servicedesk.administrativo.conocimiento.dominio;

import com.hospital.servicedesk.exceptions.ReglaNegocioException;

import java.net.URI;
import java.util.Locale;
import java.util.Set;

/**
 * Valida que los enlaces de video incrustables correspondan exclusivamente a
 * plataformas HTTPS autorizadas (YouTube, Vimeo o Google Drive).
 */
public final class ValidadorUrlVideo {

    private static final Set<String> HOSTS_PERMITIDOS = Set.of(
            "youtube.com",
            "www.youtube.com",
            "m.youtube.com",
            "youtu.be",
            "vimeo.com",
            "www.vimeo.com",
            "player.vimeo.com",
            "drive.google.com"
    );

    private ValidadorUrlVideo() {}

    public static String validarYNormalizar(String url) {
        if (url == null || url.isBlank()) {
            return null;
        }
        String limpia = url.trim();
        if (limpia.length() > 500) {
            throw new ReglaNegocioException("urlVideo", "El enlace de video no puede superar los 500 caracteres.");
        }
        URI uri;
        try {
            uri = URI.create(limpia);
        } catch (IllegalArgumentException ex) {
            throw new ReglaNegocioException("urlVideo", "El formato del enlace de video no es válido.");
        }
        String esquema = uri.getScheme() != null ? uri.getScheme().toLowerCase(Locale.ROOT) : "";
        String host = uri.getHost() != null ? uri.getHost().toLowerCase(Locale.ROOT) : "";
        if (!"https".equals(esquema) || !HOSTS_PERMITIDOS.contains(host)) {
            throw new ReglaNegocioException("urlVideo",
                    "Ingrese un enlace HTTPS válido de YouTube, Vimeo o Google Drive.");
        }
        return limpia;
    }
}
