package com.hospital.servicedesk.administrativo.conocimiento.aplicacion;

import com.hospital.servicedesk.administrativo.conocimiento.aplicacion.impl.GuiaSolucionServiceImpl;
import com.hospital.servicedesk.administrativo.conocimiento.dto.GuiaDTOs.GuiaFormulario;
import com.hospital.servicedesk.administrativo.conocimiento.dto.GuiaDTOs.GuiaRespuesta;
import com.hospital.servicedesk.administrativo.conocimiento.dto.GuiaDTOs.PasoFormulario;
import com.hospital.servicedesk.administrativo.conocimiento.infraestructura.AlmacenamientoAdjuntosService;
import com.hospital.servicedesk.compartido.auditoria.ContextoActor;
import com.hospital.servicedesk.entities.*;
import com.hospital.servicedesk.exceptions.NoAutorizadoException;
import com.hospital.servicedesk.exceptions.RecursoNoEncontradoException;
import com.hospital.servicedesk.repositories.ErrorConocidoRepository;
import com.hospital.servicedesk.repositories.GuiaAdjuntoRepository;
import com.hospital.servicedesk.repositories.UsuarioRepository;
import com.hospital.servicedesk.repositories.VotoGuiaRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class GuiaSolucionServiceTest {

    @Mock
    private ErrorConocidoRepository repository;
    @Mock
    private VotoGuiaRepository votoRepository;
    @Mock
    private UsuarioRepository usuarioRepository;
    @Mock
    private GuiaAdjuntoRepository adjuntoRepository;
    @Mock
    private AlmacenamientoAdjuntosService almacenamientoAdjuntos;

    private GuiaSolucionServiceImpl service;

    private Usuario admin;
    private Usuario practicante;
    private ContextoActor ctxAdmin;
    private ContextoActor ctxPracticante;

    @BeforeEach
    void setUp() {
        Clock clock = Clock.fixed(Instant.parse("2026-12-01T10:00:00Z"), ZoneId.of("America/Lima"));
        service = new GuiaSolucionServiceImpl(
                repository, votoRepository, usuarioRepository, adjuntoRepository, almacenamientoAdjuntos, clock);

        admin = Usuario.builder()
                .idUsuario(1)
                .nombres("Carlos")
                .apellidos("Jefe TI")
                .correo("admin@hsmsi.gob.pe")
                .rol("ADMINISTRADOR")
                .build();

        practicante = Usuario.builder()
                .idUsuario(2)
                .nombres("Lucia")
                .apellidos("Soporte")
                .correo("practicante@hsmsi.gob.pe")
                .rol("PRACTICANTE")
                .build();

        ctxAdmin = new ContextoActor("admin@hsmsi.gob.pe", "ADMINISTRADOR", "127.0.0.1");
        ctxPracticante = new ContextoActor("practicante@hsmsi.gob.pe", "PRACTICANTE", "127.0.0.1");
    }

    private GuiaFormulario formularioBase(AmbitoGuia ambito) {
        return new GuiaFormulario(
                "Manual de prueba actualizado",
                "Resumen breve del problema",
                "Síntoma visible en pantalla",
                "Causa técnica identificada",
                "<ol><li>Paso de solución</li></ol>",
                1,
                ambito,
                NivelDificultad.BASICO,
                5,
                false,
                List.of("galenhos"),
                List.of("PC Admisión"),
                List.of("No apague el equipo bruscamente"),
                List.of(new PasoFormulario("Reinicie la aplicación clínica", null)),
                "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
        );
    }

    private ErrorConocido guiaExistente(Integer id, Usuario autor, AmbitoGuia ambito) {
        return ErrorConocido.builder()
                .idError(id)
                .titulo("Manual original")
                .descripcionProblema("Descripción original")
                .solucionTrabajo("<p>Solución original</p>")
                .publicado(true)
                .categoria(CategoriaGuia.SISTEMA_CLINICO)
                .ambito(ambito)
                .nivelDificultad(NivelDificultad.BASICO)
                .minutosEstimados(5)
                .autor(autor)
                .palabrasClave(new ArrayList<>())
                .equiposCompatibles(new ArrayList<>())
                .precauciones(new ArrayList<>())
                .pasos(new ArrayList<>())
                .fechaCreacion(LocalDateTime.of(2026, 11, 1, 8, 0))
                .fechaActualizacion(LocalDateTime.of(2026, 11, 1, 8, 0))
                .textoBusqueda("manual original")
                .build();
    }

    @Test
    @DisplayName("Practicante puede editar y archivar una guía creada por él mismo")
    void practicanteEditaYArchivaPropiaGuia() {
        ErrorConocido guiaPropia = guiaExistente(10, practicante, AmbitoGuia.PUBLICO_ASISTENCIAL);
        when(repository.findById(10)).thenReturn(Optional.of(guiaPropia));
        when(usuarioRepository.findByCorreo(ctxPracticante.correo())).thenReturn(Optional.of(practicante));
        when(votoRepository.findByGuia_IdErrorAndUsuario_IdUsuario(10, 2)).thenReturn(Optional.empty());
        when(repository.save(any(ErrorConocido.class))).thenAnswer(inv -> inv.getArgument(0));

        GuiaRespuesta respuesta = service.actualizar(10, formularioBase(AmbitoGuia.PUBLICO_ASISTENCIAL), ctxPracticante);

        assertThat(respuesta.titulo()).isEqualTo("Manual de prueba actualizado");
        assertThat(respuesta.puedeEditar()).isTrue();
        assertThat(respuesta.autorId()).isEqualTo(2);

        service.archivar(10, ctxPracticante);
        assertThat(guiaPropia.getPublicado()).isFalse();
        verify(repository, org.mockito.Mockito.times(2)).save(guiaPropia);
    }

    @Test
    @DisplayName("Practicante recibe 403 al intentar editar o archivar una guía creada por el administrador")
    void practicanteNoPuedeEditarNiArchivarGuiaDeAdmin() {
        ErrorConocido guiaAdmin = guiaExistente(20, admin, AmbitoGuia.INTERNO_TECNICO);
        when(repository.findById(20)).thenReturn(Optional.of(guiaAdmin));
        when(usuarioRepository.findByCorreo(ctxPracticante.correo())).thenReturn(Optional.of(practicante));

        assertThatThrownBy(() -> service.actualizar(20, formularioBase(AmbitoGuia.INTERNO_TECNICO), ctxPracticante))
                .isInstanceOf(NoAutorizadoException.class)
                .hasMessageContaining("autor");

        assertThatThrownBy(() -> service.archivar(20, ctxPracticante))
                .isInstanceOf(NoAutorizadoException.class);

        assertThatThrownBy(() -> service.cambiarEstadoPublicado(20, false, ctxPracticante))
                .isInstanceOf(NoAutorizadoException.class);
    }

    @Test
    @DisplayName("Practicante puede visualizar guía interna de administrador pero con puedeEditar = false")
    void practicanteVeGuiaInternaDeAdminEnSoloLectura() {
        ErrorConocido guiaAdmin = guiaExistente(21, admin, AmbitoGuia.INTERNO_TECNICO);
        when(repository.findById(21)).thenReturn(Optional.of(guiaAdmin));
        when(usuarioRepository.findByCorreo(ctxPracticante.correo())).thenReturn(Optional.of(practicante));
        when(votoRepository.findByGuia_IdErrorAndUsuario_IdUsuario(21, 2)).thenReturn(Optional.empty());

        GuiaRespuesta respuesta = service.obtener(21, ctxPracticante);

        assertThat(respuesta.ambito()).isEqualTo(AmbitoGuia.INTERNO_TECNICO);
        assertThat(respuesta.puedeEditar()).isFalse();
        assertThat(respuesta.autorId()).isEqualTo(1);
    }

    @Test
    @DisplayName("Administrador puede editar y archivar guías creadas por cualquier usuario")
    void administradorEditaCualquierGuia() {
        ErrorConocido guiaDePracticante = guiaExistente(30, practicante, AmbitoGuia.PUBLICO_ASISTENCIAL);
        when(repository.findById(30)).thenReturn(Optional.of(guiaDePracticante));
        when(usuarioRepository.findByCorreo(ctxAdmin.correo())).thenReturn(Optional.of(admin));
        when(votoRepository.findByGuia_IdErrorAndUsuario_IdUsuario(30, 1)).thenReturn(Optional.empty());
        when(repository.save(any(ErrorConocido.class))).thenAnswer(inv -> inv.getArgument(0));

        GuiaRespuesta respuesta = service.actualizar(30, formularioBase(AmbitoGuia.INTERNO_TECNICO), ctxAdmin);

        assertThat(respuesta.ambito()).isEqualTo(AmbitoGuia.INTERNO_TECNICO);
        assertThat(respuesta.puedeEditar()).isTrue();
    }

    @Test
    @DisplayName("Consulta pública sin sesión rechaza guías internas con 404 y expone las públicas en solo lectura")
    void consultaPublicaBloqueaInternasYExponePublicas() {
        ErrorConocido guiaInterna = guiaExistente(40, admin, AmbitoGuia.INTERNO_TECNICO);
        ErrorConocido guiaPublica = guiaExistente(41, admin, AmbitoGuia.PUBLICO_ASISTENCIAL);
        when(repository.findById(40)).thenReturn(Optional.of(guiaInterna));
        when(repository.findById(41)).thenReturn(Optional.of(guiaPublica));

        assertThatThrownBy(() -> service.obtener(40, null))
                .isInstanceOf(RecursoNoEncontradoException.class);

        GuiaRespuesta publica = service.obtener(41, null);
        assertThat(publica.id()).isEqualTo(41);
        assertThat(publica.esPublico()).isTrue();
        assertThat(publica.puedeEditar()).isFalse();
    }

    @Test
    @DisplayName("Descarga pública rechaza adjuntos de guías internas y practicante no puede adjuntar en guía ajena")
    void seguridadDeAdjuntosPorVisibilidadYAutor() {
        ErrorConocido guiaInterna = guiaExistente(50, admin, AmbitoGuia.INTERNO_TECNICO);
        GuiaAdjunto adjuntoInterno = GuiaAdjunto.builder()
                .idAdjunto(99)
                .guia(guiaInterna)
                .nombreOriginal("manual_galenhos.pdf")
                .nombreArchivo("uuid.pdf")
                .tipoMime("application/pdf")
                .tamanoBytes(1200)
                .fechaSubida(LocalDateTime.of(2026, 12, 1, 9, 0))
                .build();

        when(adjuntoRepository.findById(99)).thenReturn(Optional.of(adjuntoInterno));
        assertThatThrownBy(() -> service.descargarAdjunto(99, null))
                .isInstanceOf(RecursoNoEncontradoException.class);

        when(repository.findById(50)).thenReturn(Optional.of(guiaInterna));
        when(usuarioRepository.findByCorreo(ctxPracticante.correo())).thenReturn(Optional.of(practicante));
        MockMultipartFile pdf = new MockMultipartFile("archivo", "test.pdf", "application/pdf", "%PDF-1.4".getBytes());

        assertThatThrownBy(() -> service.subirAdjunto(50, pdf, ctxPracticante))
                .isInstanceOf(NoAutorizadoException.class);
    }
}
