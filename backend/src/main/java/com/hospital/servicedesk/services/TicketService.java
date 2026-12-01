package com.hospital.servicedesk.services;

import com.hospital.servicedesk.dtos.PaginaRespuesta;
import com.hospital.servicedesk.dtos.TicketDTOs.*;
import java.util.List;
import java.util.Map;

/**
 * Contrato de servicio para el ciclo de vida y gestión de tickets hospitalarios.
 */
public interface TicketService {
    TicketResponse createTicket(CreateTicketRequest request, String clientIp);
    TicketResponse createTicket(CreateTicketRequest request, String clientIp, String userEmail);
    List<TicketResponse> getAllTickets();
    List<TicketResponse> getTicketsPanelControl();
    PaginaRespuesta<TicketResponse> getTicketsPaginados(int pagina, int tamano, String estado, String prioridad, Integer idArea, String texto);
    PaginaRespuesta<TicketResponse> getTicketsPaginados(int pagina, int tamano, String estado, String prioridad, Integer idArea, String texto, String asignadoA, String estados, String prioridades, String userEmail);
    PaginaRespuesta<TicketResponse> getTicketsPaginados(int pagina, int tamano, String estado, String prioridad, Integer idArea, String texto, String asignadoA, String estados, String prioridades, String userEmail, Boolean misSolicitudes);
    Map<String, Object> getResumenTurno(String userEmail);
    long contarPorConfirmar(String userEmail);
    List<TicketResponse> getMisTickets(String userEmail);
    PaginaRespuesta<TicketResponse> getMisTicketsPaginados(String userEmail, int pagina, int tamano);
    TicketResponse getTicketById(Integer id);
    TicketResponse getTicketById(Integer id, String userEmail);
    List<HistorialTicketResponse> getHistorialTicket(Integer id);
    List<HistorialTicketResponse> getHistorialTicket(Integer id, String userEmail);
    TicketResponse assignTicket(Integer id, AssignRequest request, String userEmail);
    TicketResponse tomarTicket(Integer id, String userEmail);
    TicketResponse iniciarTicket(Integer id);
    TicketResponse iniciarTicket(Integer id, String userEmail);
    TicketResponse escalarTicket(Integer id, Map<String, Object> request);
    TicketResponse escalarTicket(Integer id, Map<String, Object> request, String userEmail);
    TicketResponse resolverTicket(Integer id, Map<String, Object> request);
    TicketResponse resolverTicket(Integer id, Map<String, Object> request, String userEmail);
    TicketResponse cerrarTicket(Integer id);
    TicketResponse cerrarTicket(Integer id, String userEmail);
    TicketResponse reabrirTicket(Integer id, Map<String, Object> request);
    TicketResponse reabrirTicket(Integer id, Map<String, Object> request, String userEmail);
    TicketResponse registrarConformidad(Integer id, Map<String, Object> request);
    TicketResponse registrarConformidad(Integer id, Map<String, Object> request, String userEmail);
    TicketResponse registrarEncuesta(Integer id, Map<String, Object> request);
    TicketResponse registrarEncuesta(Integer id, Map<String, Object> request, String userEmail);
    TicketResponse vincularEquipo(Integer id, Map<String, Object> request);
    Map<String, Object> getContextoCliente(String clientIp);
}
