package com.hospital.servicedesk.administrativo.conocimiento.infraestructura;

import com.hospital.servicedesk.administrativo.conocimiento.dominio.ValidadorUrlVideo;
import com.hospital.servicedesk.exceptions.ReglaNegocioException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.io.Resource;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.file.Path;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AlmacenamientoAdjuntosServiceTest {

    @TempDir
    Path tempDir;

    @Test
    @DisplayName("Guarda, carga y elimina un archivo PDF válido")
    void guardaCargaYEliminaPdfValido() {
        AlmacenamientoAdjuntosService servicio = new AlmacenamientoAdjuntosService(tempDir.toString());
        byte[] contenidoPdf = "%PDF-1.4\n1 0 obj\n<<>>\nendobj\n".getBytes();
        MockMultipartFile pdf = new MockMultipartFile(
                "archivo", "manual_galenhos.pdf", "application/pdf", contenidoPdf);

        AlmacenamientoAdjuntosService.ArchivoGuardado guardado = servicio.guardar(pdf);

        assertThat(guardado.nombreOriginal()).isEqualTo("manual_galenhos.pdf");
        assertThat(guardado.nombreArchivo()).endsWith(".pdf");
        assertThat(guardado.tipoMime()).isEqualTo("application/pdf");
        assertThat(guardado.tamanoBytes()).isEqualTo(contenidoPdf.length);

        Resource recurso = servicio.cargar(guardado.nombreArchivo());
        assertThat(recurso.exists()).isTrue();

        servicio.eliminar(guardado.nombreArchivo());
        assertThat(tempDir.resolve(guardado.nombreArchivo())).doesNotExist();
    }

    @Test
    @DisplayName("Guarda un documento Word (.docx) con firma ZIP válida")
    void guardaDocxValido() {
        AlmacenamientoAdjuntosService servicio = new AlmacenamientoAdjuntosService(tempDir.toString());
        byte[] contenidoDocx = new byte[]{'P', 'K', 3, 4, 20, 0, 0, 0};
        MockMultipartFile docx = new MockMultipartFile(
                "archivo",
                "guia_ticket.docx",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                contenidoDocx);

        AlmacenamientoAdjuntosService.ArchivoGuardado guardado = servicio.guardar(docx);

        assertThat(guardado.nombreArchivo()).endsWith(".docx");
        assertThat(guardado.tipoMime())
                .isEqualTo("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    }

    @Test
    @DisplayName("Rechaza ejecutables, extensiones no permitidas y firmas binarias falsas")
    void rechazaArchivosNoPermitidosOFalsificados() {
        AlmacenamientoAdjuntosService servicio = new AlmacenamientoAdjuntosService(tempDir.toString());

        MockMultipartFile exe = new MockMultipartFile(
                "archivo", "instalador.exe", "application/octet-stream", "MZ0000".getBytes());
        assertThatThrownBy(() -> servicio.guardar(exe))
                .isInstanceOf(ReglaNegocioException.class)
                .hasMessageContaining("PDF");

        MockMultipartFile falsoPdf = new MockMultipartFile(
                "archivo", "falso.pdf", "application/pdf", "<script>alert(1)</script>".getBytes());
        assertThatThrownBy(() -> servicio.guardar(falsoPdf))
                .isInstanceOf(ReglaNegocioException.class)
                .hasMessageContaining("no coincide");

        MockMultipartFile vacio = new MockMultipartFile(
                "archivo", "vacio.pdf", "application/pdf", new byte[0]);
        assertThatThrownBy(() -> servicio.guardar(vacio))
                .isInstanceOf(ReglaNegocioException.class);
    }

    @Test
    @DisplayName("ValidadorUrlVideo acepta YouTube/Vimeo/Drive HTTPS y bloquea esquemas inseguros")
    void validaUrlsDeVideoSeguras() {
        assertThat(ValidadorUrlVideo.validarYNormalizar("https://www.youtube.com/watch?v=dQw4w9WgXcQ"))
                .isEqualTo("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
        assertThat(ValidadorUrlVideo.validarYNormalizar("https://youtu.be/dQw4w9WgXcQ"))
                .isEqualTo("https://youtu.be/dQw4w9WgXcQ");
        assertThat(ValidadorUrlVideo.validarYNormalizar("https://drive.google.com/file/d/abc123/view"))
                .isEqualTo("https://drive.google.com/file/d/abc123/view");
        assertThat(ValidadorUrlVideo.validarYNormalizar("   ")).isNull();

        assertThatThrownBy(() -> ValidadorUrlVideo.validarYNormalizar("javascript:alert(1)"))
                .isInstanceOf(ReglaNegocioException.class);
        assertThatThrownBy(() -> ValidadorUrlVideo.validarYNormalizar("http://youtube.com/watch?v=1"))
                .isInstanceOf(ReglaNegocioException.class);
        assertThatThrownBy(() -> ValidadorUrlVideo.validarYNormalizar("https://sitio-no-autorizado.com/video.mp4"))
                .isInstanceOf(ReglaNegocioException.class);
    }
}
