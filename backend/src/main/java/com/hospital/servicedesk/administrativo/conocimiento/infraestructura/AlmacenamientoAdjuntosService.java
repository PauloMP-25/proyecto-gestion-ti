package com.hospital.servicedesk.administrativo.conocimiento.infraestructura;

import com.hospital.servicedesk.exceptions.RecursoNoEncontradoException;
import com.hospital.servicedesk.exceptions.ReglaNegocioException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.net.MalformedURLException;
import java.nio.file.*;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Slf4j
@Service
public class AlmacenamientoAdjuntosService {

    public static final long TAMANO_MAXIMO_BYTES = 15L * 1024L * 1024L;

    private static final Map<String, String> EXTENSION_A_MIME = Map.of(
            ".pdf", "application/pdf",
            ".doc", "application/msword",
            ".docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    );

    private static final Set<String> MIMES_ACEPTADOS = Set.of(
            "application/pdf",
            "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/octet-stream"
    );

    private final Path directorioBase;

    public AlmacenamientoAdjuntosService(
            @Value("${servicedesk.adjuntos.directorio:./uploads/guias}") String directorio) {
        this.directorioBase = Paths.get(directorio).toAbsolutePath().normalize();
    }

    public ArchivoGuardado guardar(MultipartFile archivo) {
        if (archivo == null || archivo.isEmpty()) {
            throw new ReglaNegocioException("archivo", "Seleccione un archivo PDF o Word para adjuntar.");
        }
        if (archivo.getSize() > TAMANO_MAXIMO_BYTES) {
            throw new ReglaNegocioException("archivo", "El archivo supera el límite máximo permitido de 15 MB.");
        }

        String nombreOriginal = sanitizarNombreOriginal(archivo.getOriginalFilename());
        String extension = extraerExtension(nombreOriginal);
        if (!EXTENSION_A_MIME.containsKey(extension)) {
            throw new ReglaNegocioException("archivo", "Solo se permiten documentos PDF (.pdf) o Word (.doc, .docx).");
        }

        String mimeReportado = archivo.getContentType() != null
                ? archivo.getContentType().toLowerCase(Locale.ROOT)
                : "";
        if (!mimeReportado.isBlank() && !MIMES_ACEPTADOS.contains(mimeReportado)) {
            throw new ReglaNegocioException("archivo", "El tipo de archivo no corresponde a un documento PDF o Word.");
        }

        validarFirmaBinaria(archivo, extension);

        String nombreArchivo = UUID.randomUUID() + extension;
        Path destino = resolverRutaSegura(nombreArchivo);
        try {
            Files.createDirectories(directorioBase);
            try (InputStream in = archivo.getInputStream()) {
                Files.copy(in, destino, StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException ex) {
            log.error("No se pudo guardar el adjunto {} en {}", nombreOriginal, destino, ex);
            throw new IllegalStateException("No fue posible almacenar el archivo adjunto.");
        }

        String mimeCanonico = EXTENSION_A_MIME.get(extension);
        return new ArchivoGuardado(nombreOriginal, nombreArchivo, mimeCanonico, archivo.getSize());
    }

    public Resource cargar(String nombreArchivo) {
        Path ruta = resolverRutaSegura(nombreArchivo);
        if (!Files.exists(ruta) || !Files.isRegularFile(ruta)) {
            throw new RecursoNoEncontradoException("El archivo adjunto no se encuentra disponible.");
        }
        try {
            return new UrlResource(ruta.toUri());
        } catch (MalformedURLException ex) {
            throw new RecursoNoEncontradoException("El archivo adjunto no es accesible.");
        }
    }

    public void eliminar(String nombreArchivo) {
        try {
            Path ruta = resolverRutaSegura(nombreArchivo);
            Files.deleteIfExists(ruta);
        } catch (IOException ex) {
            log.warn("No se pudo eliminar el archivo físico {}: {}", nombreArchivo, ex.getMessage());
        }
    }

    private Path resolverRutaSegura(String nombreArchivo) {
        if (nombreArchivo == null || nombreArchivo.isBlank()
                || nombreArchivo.contains("/") || nombreArchivo.contains("\\") || nombreArchivo.contains("..")) {
            throw new ReglaNegocioException("archivo", "Nombre de archivo inválido.");
        }
        Path resuelta = directorioBase.resolve(nombreArchivo).normalize();
        if (!resuelta.startsWith(directorioBase)) {
            throw new ReglaNegocioException("archivo", "Ruta de archivo no permitida.");
        }
        return resuelta;
    }

    private String sanitizarNombreOriginal(String original) {
        if (original == null || original.isBlank()) {
            return "documento.pdf";
        }
        String soloNombre = Paths.get(original.replace('\\', '/')).getFileName().toString().trim();
        soloNombre = soloNombre.replaceAll("[\\r\\n\\t]", "");
        if (soloNombre.length() > 255) {
            soloNombre = soloNombre.substring(soloNombre.length() - 255);
        }
        return soloNombre;
    }

    private String extraerExtension(String nombre) {
        int idx = nombre.lastIndexOf('.');
        if (idx < 0) {
            return "";
        }
        return nombre.substring(idx).toLowerCase(Locale.ROOT);
    }

    private void validarFirmaBinaria(MultipartFile archivo, String extension) {
        byte[] cabecera = new byte[4];
        int leidos;
        try (InputStream in = archivo.getInputStream()) {
            leidos = in.read(cabecera);
        } catch (IOException ex) {
            throw new ReglaNegocioException("archivo", "No se pudo leer el contenido del archivo.");
        }
        if (leidos < 4) {
            throw new ReglaNegocioException("archivo", "El archivo está corrupto o incompleto.");
        }

        boolean valido = switch (extension) {
            case ".pdf" -> cabecera[0] == '%' && cabecera[1] == 'P' && cabecera[2] == 'D' && cabecera[3] == 'F';
            case ".docx" -> cabecera[0] == 'P' && cabecera[1] == 'K';
            case ".doc" -> (cabecera[0] & 0xFF) == 0xD0 && (cabecera[1] & 0xFF) == 0xCF
                    && (cabecera[2] & 0xFF) == 0x11 && (cabecera[3] & 0xFF) == 0xE0;
            default -> false;
        };

        if (!valido) {
            throw new ReglaNegocioException("archivo",
                    "El contenido del archivo no coincide con un documento PDF o Word válido.");
        }
    }

    public record ArchivoGuardado(
            String nombreOriginal,
            String nombreArchivo,
            String tipoMime,
            long tamanoBytes) {}
}
