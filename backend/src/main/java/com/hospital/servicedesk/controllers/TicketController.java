
package com.hospital.servicedesk.controllers;

import com.hospital.servicedesk.dtos.TicketDTOs.*;
import com.hospital.servicedesk.security.red.ResolutorIpCliente;
import com.hospital.servicedesk.services.TicketService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/tickets")
@RequiredArgsConstructor
public class TicketController {

    private final TicketService ticketService;
    private final ResolutorIpCliente resolutorIpCliente;
    private final com.hospital.servicedesk.asistencial.atencion.aplicacion.ReportarProblemaService reportarProblemaService;

    @PostMapping
    @PreAuthorize("hasAnyRole('PRACTICANTE', 'ADMINISTRADOR')")
    public ResponseEntity<TicketResponse> createTicket(
            @Valid @RequestBody CreateTicketRequest request,
            HttpServletRequest httpRequest,
            Authentication authentication) {
        String clientIp = resolutorIpCliente.resolverIp(httpRequest);
        String correo = authentication != null ? authentication.getName() : null;
        return new ResponseEntity<>(ticketService.createTicket(request, clientIp, correo), HttpStatus.CREATED);
    }

    @PostMapping("/reportar")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<TicketResponse> reportarProblema(
            @Valid @RequestBody com.hospital.servicedesk.asistencial.atencion.dto.ReportarProblemaSolicitud request,
            HttpServletRequest httpRequest,
            Authentication authentication) {
        String clientIp = resolutorIpCliente.resolverIp(httpRequest);
        String correo = authentication != null ? authentication.getName() : null;
        com.hospital.servicedesk.entities.Ticket ticket = reportarProblemaService.reportar(request, correo, clientIp);
        return new ResponseEntity<>(ticketService.getTicketById(ticket.getIdTicket(), correo), HttpStatus.CREATED);
    }

    @GetMapping
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<com.hospital.servicedesk.dtos.PaginaRespuesta<TicketResponse>> getAllTickets(
            @RequestParam(defaultValue = "0") int pagina,
            @RequestParam(defaultValue = "10") int tamano,
            @RequestParam(required = false) String estado,
            @RequestParam(required = false) String prioridad,
            @RequestParam(required = false) Integer idArea,
            @RequestParam(required = false) String texto,
            @RequestParam(required = false) String asignadoA,
            @RequestParam(required = false) String estados,
            @RequestParam(required = false) String prioridades,
            @RequestParam(required = false) Boolean misSolicitudes,
            Authentication authentication) {
        String userEmail = authentication != null ? authentication.getName() : null;
        return ResponseEntity.ok(ticketService.getTicketsPaginados(pagina, tamano, estado, prioridad, idArea, texto, asignadoA, estados, prioridades, userEmail, misSolicitudes));
    }

    @GetMapping("/panel-control")
    @PreAuthorize("hasAnyRole('PRACTICANTE', 'ADMINISTRADOR')")
    public ResponseEntity<List<TicketResponse>> getTicketsPanelControl() {
        return ResponseEntity.ok(ticketService.getTicketsPanelControl());
    }

    @GetMapping("/mis-tickets")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<com.hospital.servicedesk.dtos.PaginaRespuesta<TicketResponse>> getMisTickets(
            @RequestParam(defaultValue = "0") int pagina,
            @RequestParam(defaultValue = "10") int tamano,
            Authentication authentication) {
        String userEmail = authentication != null ? authentication.getName() : null;
        return ResponseEntity.ok(ticketService.getMisTicketsPaginados(userEmail, pagina, tamano));
    }

    @GetMapping("/turno/resumen")
    @PreAuthorize("hasAnyRole('PRACTICANTE', 'ADMINISTRADOR')")
    public ResponseEntity<Map<String, Object>> getResumenTurno(Authentication authentication) {
        String userEmail = authentication != null ? authentication.getName() : null;
        return ResponseEntity.ok(ticketService.getResumenTurno(userEmail));
    }

    @GetMapping("/mis-solicitudes/por-confirmar/conteo")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<Long> contarPorConfirmar(Authentication authentication) {
        String userEmail = authentication != null ? authentication.getName() : null;
        return ResponseEntity.ok(ticketService.contarPorConfirmar(userEmail));
    }

    @GetMapping("/{id}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<TicketResponse> getTicketById(@PathVariable Integer id, Authentication authentication) {
        String userEmail = authentication != null ? authentication.getName() : null;
        return ResponseEntity.ok(ticketService.getTicketById(id, userEmail));
    }

    @GetMapping("/{id}/historial")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<List<HistorialTicketResponse>> getHistorialTicket(
            @PathVariable Integer id,
            Authentication authentication) {
        String userEmail = authentication != null ? authentication.getName() : null;
        return ResponseEntity.ok(ticketService.getHistorialTicket(id, userEmail));
    }

    @RequestMapping(value = "/{id}/asignar", method = {RequestMethod.PUT, RequestMethod.POST})
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    public ResponseEntity<TicketResponse> assignTicket(
            @PathVariable Integer id,
            @Valid @RequestBody AssignRequest request,
            Authentication authentication) {
        String userEmail = authentication != null ? authentication.getName() : null;
        return ResponseEntity.ok(ticketService.assignTicket(id, request, userEmail));
    }

    @RequestMapping(value = "/{id}/tomar", method = {RequestMethod.PUT, RequestMethod.POST})
    @PreAuthorize("hasAnyRole('PRACTICANTE', 'ADMINISTRADOR')")
    public ResponseEntity<TicketResponse> tomarTicket(
            @PathVariable Integer id,
            Authentication authentication) {
        String userEmail = authentication != null ? authentication.getName() : null;
        return ResponseEntity.ok(ticketService.tomarTicket(id, userEmail));
    }

    @RequestMapping(value = {"/{id}/iniciar", "/{id}/iniciar-atencion"}, method = {RequestMethod.PUT, RequestMethod.POST})
    @PreAuthorize("hasAnyRole('PRACTICANTE', 'ADMINISTRADOR')")
    public ResponseEntity<TicketResponse> iniciarTicket(
            @PathVariable Integer id,
            Authentication authentication) {
        String userEmail = authentication != null ? authentication.getName() : null;
        return ResponseEntity.ok(ticketService.iniciarTicket(id, userEmail));
    }

    @RequestMapping(value = "/{id}/escalar", method = {RequestMethod.PUT, RequestMethod.POST})
    @PreAuthorize("hasAnyRole('PRACTICANTE', 'ADMINISTRADOR')")
    public ResponseEntity<TicketResponse> escalarTicket(
            @PathVariable Integer id,
            @RequestBody(required = false) Map<String, Object> request,
            Authentication authentication) {
        String userEmail = authentication != null ? authentication.getName() : null;
        return ResponseEntity.ok(ticketService.escalarTicket(id, request != null ? request : Map.of(), userEmail));
    }

    @RequestMapping(value = {"/{id}/resolver", "/{id}/solucion"}, method = {RequestMethod.PUT, RequestMethod.POST})
    @PreAuthorize("hasAnyRole('PRACTICANTE', 'ADMINISTRADOR')")
    public ResponseEntity<TicketResponse> resolverTicket(
            @PathVariable Integer id,
            @RequestBody(required = false) Map<String, Object> request,
            Authentication authentication) {
        String userEmail = authentication != null ? authentication.getName() : null;
        return ResponseEntity.ok(ticketService.resolverTicket(id, request != null ? request : Map.of(), userEmail));
    }

    @RequestMapping(value = "/{id}/cerrar", method = {RequestMethod.PUT, RequestMethod.POST})
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<TicketResponse> cerrarTicket(
            @PathVariable Integer id,
            Authentication authentication) {
        String userEmail = authentication != null ? authentication.getName() : null;
        return ResponseEntity.ok(ticketService.cerrarTicket(id, userEmail));
    }

    @RequestMapping(value = "/{id}/reabrir", method = {RequestMethod.PUT, RequestMethod.POST})
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<TicketResponse> reabrirTicket(
            @PathVariable Integer id,
            @RequestBody(required = false) Map<String, Object> request,
            Authentication authentication) {
        String userEmail = authentication != null ? authentication.getName() : null;
        return ResponseEntity.ok(ticketService.reabrirTicket(id, request != null ? request : Map.of(), userEmail));
    }

    @RequestMapping(value = {"/{id}/conformidad", "/{id}/confirmar"}, method = {RequestMethod.PUT, RequestMethod.POST})
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<TicketResponse> registrarConformidad(
            @PathVariable Integer id,
            @RequestBody(required = false) Map<String, Object> request,
            Authentication authentication) {
        String userEmail = authentication != null ? authentication.getName() : null;
        return ResponseEntity.ok(ticketService.registrarConformidad(id, request != null ? request : Map.of(), userEmail));
    }

    @RequestMapping(value = {"/{id}/encuesta", "/{id}/calificar"}, method = {RequestMethod.PUT, RequestMethod.POST})
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<TicketResponse> registrarEncuesta(
            @PathVariable Integer id,
            @RequestBody(required = false) Map<String, Object> request,
            Authentication authentication) {
        String userEmail = authentication != null ? authentication.getName() : null;
        return ResponseEntity.ok(ticketService.registrarEncuesta(id, request != null ? request : Map.of(), userEmail));
    }

    @PutMapping("/{id}/equipo")
    @PreAuthorize("hasAnyRole('PRACTICANTE', 'ADMINISTRADOR')")
    public ResponseEntity<TicketResponse> vincularEquipo(
            @PathVariable Integer id,
            @RequestBody(required = false) Map<String, Object> request) {
        return ResponseEntity.ok(ticketService.vincularEquipo(id, request != null ? request : Map.of()));
    }
}

