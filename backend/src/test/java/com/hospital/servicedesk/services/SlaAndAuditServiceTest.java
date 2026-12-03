package com.hospital.servicedesk.services;

import com.hospital.servicedesk.dtos.TicketDTOs.*;
import com.hospital.servicedesk.entities.*;
import com.hospital.servicedesk.exceptions.ConflictoNegocioException;
import com.hospital.servicedesk.exceptions.RecursoNoEncontradoException;
import com.hospital.servicedesk.exceptions.ReglaNegocioException;
import com.hospital.servicedesk.repositories.*;
import com.hospital.servicedesk.services.impl.TicketServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import com.hospital.servicedesk.operaciones.compromisos.dominio.PoliticaCompromisoAtencion;
import com.hospital.servicedesk.compartido.auditoria.AuditoriaTicketService;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.access.AccessDeniedException;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.Map;
import org.mockito.MockitoAnnotations;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class SlaAndAuditServiceTest {

    @Mock
    private TicketRepository ticketRepository;

    @Mock
    private AreaRepository areaRepository;

    @Mock
    private HistorialAsignacionIpRepository ipRepo;

    @Mock
    private HistorialTicketRepository auditRepo;

    @Mock
    private UsuarioRepository usuarioRepository;

    @Mock
    private PoliticaCompromisoAtencion politicaCompromiso;

    @Mock
    private Clock clock;

    @Mock
    private AuditoriaTicketService auditoriaTicketService;

    @Mock
    private ApplicationEventPublisher eventos;


    @InjectMocks
    private TicketServiceImpl ticketService;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
        when(clock.instant()).thenReturn(java.time.Instant.now());
        when(clock.getZone()).thenReturn(java.time.ZoneId.systemDefault());
        when(politicaCompromiso.calcularLimite(any(), any(), any(), any())).thenReturn(LocalDateTime.now().plusHours(2));

    }

    @Test
    void testSlaPriorityCalculationCritical() {
        CreateTicketRequest request = CreateTicketRequest.builder()
                .tipo(TipoTicket.INCIDENTE)
                .asunto("Caída del Servidor Principal")
                .descripcion("El sistema HIS no responde")
                .impacto(Impacto.ALTO)
                .urgencia(Urgencia.ALTA)
                .build();

        when(ipRepo.findActiveAssignmentByIp(anyString())).thenReturn(Optional.empty());
        when(areaRepository.findAll()).thenReturn(List.of(Area.builder().idArea(1).nombre("TI").build()));
        when(ticketRepository.save(any(Ticket.class))).thenAnswer(inv -> {
            Ticket t = inv.getArgument(0);
            t.setIdTicket(10);
            return t;
        });

        TicketResponse response = ticketService.createTicket(request, "192.168.1.10");

        assertNotNull(response);
        assertEquals("CRITICA", response.getPrioridad());
        assertNotNull(response.getFechaLimiteResolucion());
    }

    @Test
    void testAuditRecordOnAssignment() {
        Ticket existingTicket = Ticket.builder()
                .idTicket(5)
                .asunto("Falla de impresora")
                .estado(EstadoTicket.ABIERTO)
                .build();

        Usuario tecnico = Usuario.builder()
                .idUsuario(2)
                .nombres("Carlos")
                .apellidos("Pérez")
                .correo("carlos@hospital.com")
                .rol("PRACTICANTE")
                .activo(true)
                .build();

        when(ticketRepository.findById(5)).thenReturn(Optional.of(existingTicket));
        when(usuarioRepository.findById(2)).thenReturn(Optional.of(tecnico));
        when(usuarioRepository.findByCorreoIgnoreCase("admin@hospital.com")).thenReturn(Optional.of(
                Usuario.builder().idUsuario(1).nombres("Admin").apellidos("Root").correo("admin@hospital.com").rol("ADMINISTRADOR").build()
        ));
        when(ticketRepository.save(any(Ticket.class))).thenReturn(existingTicket);

        AssignRequest assignReq = AssignRequest.builder().tecnicoId(2).build();
        TicketResponse response = ticketService.assignTicket(5, assignReq, "admin@hospital.com");

        assertNotNull(response);
        assertEquals("EN_PROGRESO", response.getEstado());
        verify(auditoriaTicketService, times(1)).registrar(any());
    }

    @Test
    void testDobleTomaLanzaConflicto409() {
        Usuario tec1 = Usuario.builder().idUsuario(2).nombres("Carlos").apellidos("H").correo("c@h.pe").rol("PRACTICANTE").build();
        Usuario tec2 = Usuario.builder().idUsuario(3).nombres("Luis").apellidos("A").correo("l@h.pe").rol("PRACTICANTE").build();
        Ticket ticket = Ticket.builder().idTicket(10).estado(EstadoTicket.EN_PROGRESO).tecnicoAsignado(tec1).build();

        when(ticketRepository.findById(10)).thenReturn(Optional.of(ticket));
        when(usuarioRepository.findByCorreoIgnoreCase("l@h.pe")).thenReturn(Optional.of(tec2));

        assertThrows(ConflictoNegocioException.class, () -> ticketService.tomarTicket(10, "l@h.pe"));
    }

    @Test
    void testEscalamientoSinMotivoMinimo20CaracteresRechazado() {
        Ticket ticket = Ticket.builder().idTicket(11).estado(EstadoTicket.EN_PROGRESO).build();
        when(ticketRepository.findById(11)).thenReturn(Optional.of(ticket));

        assertThrows(ReglaNegocioException.class,
                () -> ticketService.escalarTicket(11, Map.of("motivo", "Muy corto"), "c@h.pe"));
    }

    @Test
    void testCerrarTicketAjenoComoUsuarioFinalRechazado403() {
        Usuario dueno = Usuario.builder().idUsuario(10).correo("dueno@h.pe").rol("USUARIO_FINAL").build();
        Usuario otro = Usuario.builder().idUsuario(11).correo("otro@h.pe").rol("USUARIO_FINAL").build();
        Ticket ticket = Ticket.builder().idTicket(12).estado(EstadoTicket.RESUELTO).usuarioReporta(dueno).build();

        when(ticketRepository.findById(12)).thenReturn(Optional.of(ticket));
        when(usuarioRepository.findByCorreoIgnoreCase("otro@h.pe")).thenReturn(Optional.of(otro));

        assertThrows(AccessDeniedException.class, () -> ticketService.cerrarTicket(12, "otro@h.pe"));
    }

    @Test
    void testResolverTicketCerradoLanzaConflicto409() {
        Ticket ticket = Ticket.builder().idTicket(13).estado(EstadoTicket.CERRADO).build();
        when(ticketRepository.findById(13)).thenReturn(Optional.of(ticket));

        assertThrows(ConflictoNegocioException.class,
                () -> ticketService.resolverTicket(13, Map.of("solucion", "Intento tardío"), "c@h.pe"));
    }

    @Test
    void testTicketNotFoundThrowsException() {
        when(ticketRepository.findById(999)).thenReturn(Optional.empty());

        assertThrows(RecursoNoEncontradoException.class, () -> {
            ticketService.getTicketById(999);
        });
    }

    private static class List {
        static <T> java.util.List<T> of(T... items) {
            return java.util.List.of(items);
        }
    }
}
