package com.hospital.servicedesk.services.impl;

import com.hospital.servicedesk.compartido.auditoria.AuditoriaTicketService;
import com.hospital.servicedesk.compartido.auditoria.AuditoriaTicketService.RegistroAuditoriaTicket;
import com.hospital.servicedesk.operaciones.compromisos.dominio.PoliticaCompromisoAtencion;
import java.time.Clock;


import com.hospital.servicedesk.dtos.TicketDTOs.*;
import com.hospital.servicedesk.entities.*;
import com.hospital.servicedesk.exceptions.ConflictoNegocioException;
import com.hospital.servicedesk.exceptions.RecursoNoEncontradoException;
import com.hospital.servicedesk.exceptions.ReglaNegocioException;
import com.hospital.servicedesk.repositories.*;
import com.hospital.servicedesk.services.TicketService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.HashMap;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class TicketServiceImpl implements TicketService {

    private final TicketRepository tRepo;
    private final AreaRepository areaRepo;
    private final HistorialAsignacionIpRepository ipRepo;
    private final HistorialTicketRepository auditRepo;
    private final UsuarioRepository userRepo;
    private final ElementoConfiguracionRepository ciRepo;
    private final PoliticaCompromisoAtencion politicaCompromiso;
    private final Clock clock;
    private final AuditoriaTicketService auditoriaTicketService;
    private final CategoriaRepository categoriaRepo;
    private final EscalamientoRepository escalamientoRepo;
    private final SolucionTicketRepository solucionRepo;

    @Override
    @Transactional
    public TicketResponse createTicket(CreateTicketRequest req, String clientIp) {
        return createTicket(req, clientIp, null);
    }

    @Override
    @Transactional
    public TicketResponse createTicket(CreateTicketRequest req, String clientIp, String userEmail) {
        Usuario reportante = buscarUsuarioPorIdentificador(userEmail).orElse(null);
        Area area = null;
        ElementoConfiguracion ci = null;
        if (req.getIdArea() != null) {
            area = areaRepo.findById(req.getIdArea()).orElse(null);
        }
        if (area == null && reportante != null && reportante.getArea() != null) {
            area = reportante.getArea();
        }
        if (clientIp != null && !clientIp.isBlank()) {
            if ("0:0:0:0:0:0:0:1".equals(clientIp) || "::1".equals(clientIp)) clientIp = "127.0.0.1";
            Optional<HistorialAsignacionIP> assignment = ipRepo.findActiveAssignmentByIp(clientIp);
            if (assignment.isPresent()) {
                ci = assignment.get().getElementoConfiguracion();
                if (area == null && ci != null) area = ci.getArea();
            }
        }
        if (area == null) {
            area = areaRepo.findAll().stream().findFirst()
                    .orElseThrow(() -> new ReglaNegocioException("No hay áreas configuradas en el sistema hospitalario"));
        }

        Categoria categoria = (req.getIdCategoria() != null && categoriaRepo != null)
                ? categoriaRepo.findById(req.getIdCategoria()).orElse(null)
                : null;

        LocalDateTime ahora = LocalDateTime.now(clock);
        Prioridad pri = politicaCompromiso != null
                ? politicaCompromiso.calcularPrioridad(req.getImpacto(), req.getUrgencia())
                : null;
        if (pri == null) {
            pri = calcPriRespaldo(req.getImpacto(), req.getUrgencia());
        }
        LocalDateTime limiteRespuesta = politicaCompromiso != null
                ? politicaCompromiso.calcularLimiteRespuesta(ahora, req.getImpacto(), req.getUrgencia(), pri)
                : ahora.plusHours(1);
        LocalDateTime limiteResolucion = politicaCompromiso != null
                ? politicaCompromiso.calcularLimite(ahora, req.getImpacto(), req.getUrgencia(), pri)
                : ahora.plusHours(4);

        Ticket ticket = Ticket.builder()
                .tipo(req.getTipo())
                .asunto(req.getAsunto())
                .descripcion(req.getDescripcion())
                .impacto(req.getImpacto())
                .urgencia(req.getUrgencia())
                .prioridad(pri)
                .estado(EstadoTicket.ABIERTO)
                .nivelSoporte("N1")
                .categoria(categoria)
                .area(area)
                .elementoConfiguracion(ci)
                .usuarioReporta(reportante)
                .ipOrigen(clientIp)
                .fechaCreacion(ahora)
                .fechaLimiteRespuesta(limiteRespuesta)
                .fechaLimiteResolucion(limiteResolucion)
                .estadoSla(EstadoSLA.DENTRO_TIEMPO)
                .build();

        ticket = tRepo.save(ticket);

        registrarAuditoria(ticket, reportante, "CREACION", null, EstadoTicket.ABIERTO.name(), null,
                "Ticket creado desde IP: " + clientIp, clientIp);

        return map(ticket);
    }

    @Override
    public List<TicketResponse> getAllTickets() {
        return tRepo.findAll().stream().map(this::map).collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<TicketResponse> getTicketsPanelControl() {
        LocalDate hoy = LocalDate.now();
        List<Ticket> todos = tRepo.findAll();

        return todos.stream()
                .filter(t -> {
                    // Solo tickets registrados el día de hoy
                    if (t.getFechaCreacion() == null || !t.getFechaCreacion().toLocalDate().isEqual(hoy)) {
                        return false;
                    }
                    // Solo tickets pendientes / activos (no resueltos ni cerrados)
                    if (t.getEstado() == EstadoTicket.RESUELTO || t.getEstado() == EstadoTicket.CERRADO) {
                        return false;
                    }
                    return true;
                })
                .sorted((a, b) -> {
                    // 1) Prioridad crítica primero (CRITICA > ALTA > MEDIA > BAJA)
                    int pesoA = pesoPrioridad(a.getPrioridad());
                    int pesoB = pesoPrioridad(b.getPrioridad());
                    if (pesoA != pesoB) {
                        return Integer.compare(pesoA, pesoB);
                    }
                    // 2) SLA de resolución más urgente
                    LocalDateTime limA = a.getFechaLimiteResolucion() != null ? a.getFechaLimiteResolucion() : LocalDateTime.MAX;
                    LocalDateTime limB = b.getFechaLimiteResolucion() != null ? b.getFechaLimiteResolucion() : LocalDateTime.MAX;
                    if (!limA.isEqual(limB)) {
                        return limA.compareTo(limB);
                    }
                    // 3) Más reciente primero
                    LocalDateTime fA = a.getFechaCreacion() != null ? a.getFechaCreacion() : LocalDateTime.MIN;
                    LocalDateTime fB = b.getFechaCreacion() != null ? b.getFechaCreacion() : LocalDateTime.MIN;
                    return fB.compareTo(fA);
                })
                .map(this::map)
                .toList();
    }

    private int pesoPrioridad(Prioridad p) {
        if (p == null) return 5;
        return switch (p) {
            case CRITICA -> 1;
            case ALTA -> 2;
            case MEDIA -> 3;
            case BAJA -> 4;
        };
    }

    @Override
    @Transactional(readOnly = true)
    public com.hospital.servicedesk.dtos.PaginaRespuesta<TicketResponse> getTicketsPaginados(
            int pagina,
            int tamano,
            String estado,
            String prioridad,
            Integer idArea,
            String texto) {
        return getTicketsPaginados(pagina, tamano, estado, prioridad, idArea, texto, null, null, null, null);
    }

    @Override
    @Transactional(readOnly = true)
    public com.hospital.servicedesk.dtos.PaginaRespuesta<TicketResponse> getTicketsPaginados(
            int pagina,
            int tamano,
            String estado,
            String prioridad,
            Integer idArea,
            String texto,
            String asignadoA,
            String estados,
            String prioridades,
            String userEmail) {
        return getTicketsPaginados(pagina, tamano, estado, prioridad, idArea, texto, asignadoA, estados, prioridades, userEmail, null);
    }

    @Override
    @Transactional(readOnly = true)
    public com.hospital.servicedesk.dtos.PaginaRespuesta<TicketResponse> getTicketsPaginados(
            int pagina,
            int tamano,
            String estado,
            String prioridad,
            Integer idArea,
            String texto,
            String asignadoA,
            String estados,
            String prioridades,
            String userEmail,
            Boolean misSolicitudes) {
        boolean esUsuarioFinal = false;
        if (userEmail != null && !userEmail.isBlank()) {
            Usuario u = userRepo.findByCorreoIgnoreCase(userEmail)
                    .or(() -> userRepo.findByNombreUsuario(userEmail))
                    .orElse(null);
            if (u != null && "USUARIO_FINAL".equalsIgnoreCase(u.getRol())) {
                esUsuarioFinal = true;
            }
        }

        List<Ticket> todos = tRepo.findAll();

        boolean soloMios = esUsuarioFinal || Boolean.TRUE.equals(misSolicitudes);

        List<TicketResponse> filtrados = todos.stream()
                .filter(t -> {
                    // RLS: usuario final o misSolicitudes solo accede a sus propios tickets
                    if (soloMios) {
                        if (t.getUsuarioReporta() == null || userEmail == null
                                || !userEmail.equalsIgnoreCase(t.getUsuarioReporta().getCorreo())) {
                            return false;
                        }
                    }

                    // Filtro de asignadoA: 'sinAsignar' o 'me'
                    if (asignadoA != null && !asignadoA.isBlank()) {
                        if ("sinAsignar".equalsIgnoreCase(asignadoA)) {
                            if (t.getTecnicoAsignado() != null) return false;
                        } else if ("me".equalsIgnoreCase(asignadoA)) {
                            if (userEmail == null || t.getTecnicoAsignado() == null || !userEmail.equalsIgnoreCase(t.getTecnicoAsignado().getCorreo())) {
                                return false;
                            }
                        }
                    }

                    // Filtro de múltiples estados (ej: "ASIGNADO,EN_PROCESO,REABIERTO")
                    if (estados != null && !estados.isBlank()) {
                        List<String> listEstados = java.util.Arrays.stream(estados.split(","))
                                .map(String::trim)
                                .map(String::toUpperCase)
                                .toList();
                        String estadoActual = t.getEstado() != null ? t.getEstado().name() : "";
                        boolean coincide = listEstados.contains(estadoActual)
                                || (listEstados.contains("NUEVO") && t.getEstado() == EstadoTicket.ABIERTO)
                                || (listEstados.contains("ASIGNADO") && t.getEstado() == EstadoTicket.EN_PROGRESO)
                                || (listEstados.contains("EN_PROCESO") && t.getEstado() == EstadoTicket.EN_PROGRESO)
                                || (listEstados.contains("REABIERTO") && t.getEstado() == EstadoTicket.ABIERTO);
                        if (!coincide) return false;
                    } else if (estado != null && !estado.isBlank() && !estado.equalsIgnoreCase("TODAS")) {
                        if (t.getEstado() == null || !t.getEstado().name().equalsIgnoreCase(estado)) {
                            boolean matchAlias = ("NUEVO".equalsIgnoreCase(estado) && t.getEstado() == EstadoTicket.ABIERTO)
                                    || ("EN_PROCESO".equalsIgnoreCase(estado) && t.getEstado() == EstadoTicket.EN_PROGRESO);
                            if (!matchAlias) return false;
                        }
                    }

                    // Filtro de múltiples prioridades o prioridad individual
                    if (prioridades != null && !prioridades.isBlank()) {
                        List<String> listP = java.util.Arrays.stream(prioridades.split(","))
                                .map(String::trim)
                                .map(String::toUpperCase)
                                .toList();
                        String pActual = t.getPrioridad() != null ? t.getPrioridad().name() : "";
                        boolean match = listP.contains(pActual)
                                || (listP.contains("P1_CRITICA") && "CRITICA".equalsIgnoreCase(pActual))
                                || (listP.contains("P2_ALTA") && "ALTA".equalsIgnoreCase(pActual))
                                || (listP.contains("P3_MEDIA") && "MEDIA".equalsIgnoreCase(pActual))
                                || (listP.contains("P4_BAJA") && "BAJA".equalsIgnoreCase(pActual));
                        if (!match) return false;
                    } else if (prioridad != null && !prioridad.isBlank()) {
                        if (t.getPrioridad() == null) return false;
                        String priName = t.getPrioridad().name();
                        boolean match = priName.equalsIgnoreCase(prioridad)
                                || ("P1".equalsIgnoreCase(prioridad) && "CRITICA".equalsIgnoreCase(priName))
                                || ("P2".equalsIgnoreCase(prioridad) && "ALTA".equalsIgnoreCase(priName))
                                || ("P3".equalsIgnoreCase(prioridad) && "MEDIA".equalsIgnoreCase(priName))
                                || ("P4".equalsIgnoreCase(prioridad) && "BAJA".equalsIgnoreCase(priName));
                        if (!match) return false;
                    }

                    if (idArea != null && idArea > 0) {
                        if (t.getArea() == null || !idArea.equals(t.getArea().getIdArea())) return false;
                    }
                    if (texto != null && !texto.isBlank()) {
                        String txtLower = texto.toLowerCase().trim();
                        String codigoFormateado = String.format("tck-%05d", t.getIdTicket()).toLowerCase();
                        boolean coincideCodigo = codigoFormateado.contains(txtLower)
                                || String.valueOf(t.getIdTicket()).contains(txtLower);

                        String soloDigitos = txtLower.replaceAll("[^0-9]", "");
                        if (!soloDigitos.isBlank() && String.valueOf(t.getIdTicket()).equals(soloDigitos.replaceFirst("^0+", ""))) {
                            coincideCodigo = true;
                        }

                        boolean coincideAsunto = t.getAsunto() != null && t.getAsunto().toLowerCase().contains(txtLower);
                        boolean coincideDesc = t.getDescripcion() != null && t.getDescripcion().toLowerCase().contains(txtLower);
                        boolean coincideArea = t.getArea() != null && t.getArea().getNombre() != null
                                && t.getArea().getNombre().toLowerCase().contains(txtLower);
                        boolean coincideSolicitante = t.getUsuarioReporta() != null
                                && ((t.getUsuarioReporta().getNombreVisible() != null && t.getUsuarioReporta().getNombreVisible().toLowerCase().contains(txtLower))
                                || (t.getUsuarioReporta().getCorreo() != null && t.getUsuarioReporta().getCorreo().toLowerCase().contains(txtLower)));
                        boolean coincideTecnico = t.getTecnicoAsignado() != null
                                && ((t.getTecnicoAsignado().getNombreVisible() != null && t.getTecnicoAsignado().getNombreVisible().toLowerCase().contains(txtLower))
                                || (t.getTecnicoAsignado().getCorreo() != null && t.getTecnicoAsignado().getCorreo().toLowerCase().contains(txtLower)));

                        if (!coincideCodigo && !coincideAsunto && !coincideDesc && !coincideArea && !coincideSolicitante && !coincideTecnico) {
                            return false;
                        }
                    }
                    return true;
                })
                .sorted((a, b) -> {
                    LocalDateTime fA = a.getFechaCreacion() != null ? a.getFechaCreacion() : LocalDateTime.MIN;
                    LocalDateTime fB = b.getFechaCreacion() != null ? b.getFechaCreacion() : LocalDateTime.MIN;
                    return fB.compareTo(fA);
                })
                .map(this::map)
                .toList();

        return com.hospital.servicedesk.dtos.PaginaRespuesta.of(filtrados, pagina, tamano);
    }

    @Override
    @Transactional(readOnly = true)
    public Map<String, Object> getResumenTurno(String userEmail) {
        List<Ticket> todos = tRepo.findAll();
        long asignados = todos.stream()
                .filter(t -> userEmail != null && t.getTecnicoAsignado() != null && userEmail.equalsIgnoreCase(t.getTecnicoAsignado().getCorreo()))
                .filter(t -> t.getEstado() == EstadoTicket.EN_PROGRESO || t.getEstado() == EstadoTicket.ABIERTO)
                .count();

        long porVencer = todos.stream()
                .filter(t -> t.getEstadoSla() == EstadoSLA.POR_VENCER)
                .count();

        long vencidos = todos.stream()
                .filter(t -> t.getEstadoSla() == EstadoSLA.VENCIDO)
                .count();

        LocalDate hoy = LocalDate.now(clock);
        long resueltosHoy = todos.stream()
                .filter(t -> t.getEstado() == EstadoTicket.RESUELTO || t.getEstado() == EstadoTicket.CERRADO)
                .filter(t -> {
                    LocalDateTime ref = t.getFechaResolucionReal() != null ? t.getFechaResolucionReal() : t.getFechaCreacion();
                    return ref != null && ref.toLocalDate().isEqual(hoy);
                })
                .count();

        boolean hayP1SinTomar = todos.stream()
                .anyMatch(t -> t.getPrioridad() == Prioridad.CRITICA && t.getTecnicoAsignado() == null && t.getEstado() == EstadoTicket.ABIERTO);

        Map<String, Object> res = new HashMap<>();
        res.put("asignados", asignados);
        res.put("porVencer", porVencer);
        res.put("vencidos", vencidos);
        res.put("resueltosHoy", resueltosHoy);
        res.put("hayP1SinTomar", hayP1SinTomar);
        res.put("ahoraServidorIso", LocalDateTime.now().toString());
        return res;
    }

    @Override
    @Transactional(readOnly = true)
    public long contarPorConfirmar(String userEmail) {
        return tRepo.findAll().stream()
                .filter(t -> t.getEstado() == EstadoTicket.RESUELTO)
                .filter(t -> {
                    if (userEmail == null || userEmail.isBlank()) return true;
                    return t.getUsuarioReporta() != null && userEmail.equalsIgnoreCase(t.getUsuarioReporta().getCorreo());
                })
                .count();
    }

    @Override
    public List<TicketResponse> getMisTickets(String userEmail) {
        return tRepo.findAll().stream().map(this::map).collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public com.hospital.servicedesk.dtos.PaginaRespuesta<TicketResponse> getMisTicketsPaginados(String userEmail, int pagina, int tamano) {
        List<Ticket> todos = tRepo.findAll();
        List<TicketResponse> mis = todos.stream()
                .filter(t -> {
                    if (userEmail == null || userEmail.isBlank()) return true;
                    return t.getTecnicoAsignado() != null && userEmail.equalsIgnoreCase(t.getTecnicoAsignado().getCorreo());
                })
                .sorted((a, b) -> {
                    LocalDateTime fA = a.getFechaCreacion() != null ? a.getFechaCreacion() : LocalDateTime.MIN;
                    LocalDateTime fB = b.getFechaCreacion() != null ? b.getFechaCreacion() : LocalDateTime.MIN;
                    return fB.compareTo(fA);
                })
                .map(this::map)
                .toList();

        return com.hospital.servicedesk.dtos.PaginaRespuesta.of(mis, pagina, tamano);
    }

    @Override
    public TicketResponse getTicketById(Integer id) {
        return getTicketById(id, null);
    }

    @Override
    public TicketResponse getTicketById(Integer id, String userEmail) {
        Ticket t = tRepo.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Ticket", id));
        if (userEmail != null && !userEmail.isBlank()) {
            Usuario u = userRepo.findByCorreoIgnoreCase(userEmail)
                    .or(() -> userRepo.findByNombreUsuario(userEmail))
                    .orElse(null);
            if (u != null && "USUARIO_FINAL".equalsIgnoreCase(u.getRol())) {
                if (t.getUsuarioReporta() == null || !userEmail.equalsIgnoreCase(t.getUsuarioReporta().getCorreo())) {
                    throw new org.springframework.security.access.AccessDeniedException("No tiene permisos para acceder a esta solicitud");
                }
            }
        }
        return mapConHistorial(t);
    }

    @Override
    @Transactional(readOnly = true)
    public List<HistorialTicketResponse> getHistorialTicket(Integer id) {
        return getHistorialTicket(id, null);
    }

    @Override
    @Transactional(readOnly = true)
    public List<HistorialTicketResponse> getHistorialTicket(Integer id, String userEmail) {
        Ticket t = tRepo.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Ticket", id));
        validarAccesoLectura(t, userEmail);
        return auditRepo.findByTicketIdTicket(id).stream()
                .map(h -> HistorialTicketResponse.builder()
                        .idHistorial(h.getIdHistorial())
                        .usuarioNombre(h.getUsuario() != null ? h.getUsuario().getNombreVisible() : "Sistema HSMSI")
                        .accion(h.getAccion())
                        .estadoAnterior(h.getEstadoAnterior())
                        .estadoNuevo(h.getEstadoNuevo())
                        .ipOrigen(h.getIpOrigen())
                        .detalle(h.getDetalle())
                        .fechaAccion(h.getFechaAccion())
                        .build())
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public TicketResponse assignTicket(Integer id, AssignRequest req, String userEmail) {
        Ticket t = tRepo.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Ticket", id));
        if (t.getEstado() == EstadoTicket.CERRADO) {
            throw new ConflictoNegocioException("estado", "No se puede asignar un ticket que ya se encuentra cerrado.");
        }
        Usuario tech = userRepo.findById(req.getTecnicoId())
                .orElseThrow(() -> new RecursoNoEncontradoException("Técnico", req.getTecnicoId()));
        if (Boolean.FALSE.equals(tech.getActivo())) {
            throw new ReglaNegocioException("tecnicoId", "El técnico seleccionado se encuentra inactivo.");
        }
        String rolTech = tech.getRol() != null ? tech.getRol().toUpperCase() : "";
        if (!"PRACTICANTE".equals(rolTech) && !"ADMINISTRADOR".equals(rolTech) && !"TECNICO".equals(rolTech)) {
            throw new ReglaNegocioException("tecnicoId", "El usuario seleccionado no pertenece al equipo de soporte técnico.");
        }

        Usuario actor = buscarUsuarioPorIdentificador(userEmail).orElse(null);
        String estadoAnt = t.getEstado() != null ? t.getEstado().name() : null;
        t.setTecnicoAsignado(tech);
        t.setNivelSoporte("ADMINISTRADOR".equals(rolTech) ? "N2" : "N1");
        t.setEstado(EstadoTicket.EN_PROGRESO);
        if (t.getFechaRespuestaReal() == null) {
            t.setFechaRespuestaReal(LocalDateTime.now(clock));
        }
        t = tRepo.save(t);

        String obs = (req.getComentario() != null && !req.getComentario().isBlank())
                ? " | Observación: " + req.getComentario().trim() : "";
        registrarAuditoria(t, actor, "ASIGNACION", estadoAnt, EstadoTicket.EN_PROGRESO.name(), req.getComentario(),
                "Ticket asignado al técnico: " + tech.getNombreVisible() + " (" + tech.getCorreo() + ")" + obs, null);

        return mapConHistorial(t);
    }

    @Override
    @Transactional
    public TicketResponse tomarTicket(Integer id, String userEmail) {
        Ticket t = tRepo.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Ticket", id));
        if (t.getEstado() == EstadoTicket.RESUELTO || t.getEstado() == EstadoTicket.CERRADO) {
            throw new ConflictoNegocioException("estado", "No se puede tomar un ticket que ya está resuelto o cerrado.");
        }
        Usuario actor = buscarUsuarioPorIdentificador(userEmail).orElse(null);
        boolean esAdminAsumiendoEscalado = t.getEstado() == EstadoTicket.ESCALADO
                && actor != null
                && "ADMINISTRADOR".equalsIgnoreCase(actor.getRol());
        boolean esReabierto = t.getEstado() == EstadoTicket.ABIERTO && t.getTecnicoAsignado() != null;

        if (t.getTecnicoAsignado() != null && !esAdminAsumiendoEscalado && !esReabierto) {
            boolean esMismo = actor != null && actor.getIdUsuario().equals(t.getTecnicoAsignado().getIdUsuario());
            if (!esMismo) {
                throw new ConflictoNegocioException("tecnicoAsignado",
                        "Otro técnico (" + t.getTecnicoAsignado().getNombreVisible() + ") ya tomó este ticket.");
            }
            return mapConHistorial(t);
        }

        String estadoAnt = t.getEstado() != null ? t.getEstado().name() : null;
        if (actor != null) {
            t.setTecnicoAsignado(actor);
            if ("ADMINISTRADOR".equalsIgnoreCase(actor.getRol())) {
                t.setNivelSoporte("N2");
            }
        }
        t.setEstado(EstadoTicket.EN_PROGRESO);
        if (t.getFechaRespuestaReal() == null) {
            t.setFechaRespuestaReal(LocalDateTime.now(clock));
        }
        t = tRepo.save(t);

        String accionAuditoria = (esAdminAsumiendoEscalado || esReabierto) ? "ASIGNACION" : "TOMAR_TICKET";
        String detalleAuditoria;
        if (esAdminAsumiendoEscalado) {
            detalleAuditoria = "Asignado al Administrador " + actor.getNombreVisible() + " (atención asumida tras escalamiento)";
        } else if (esReabierto) {
            detalleAuditoria = "Ticket retomado tras reapertura por " + (actor != null ? actor.getNombreVisible() : "soporte técnico");
        } else {
            detalleAuditoria = "Ticket tomado por " + (actor != null ? actor.getNombreVisible() : "soporte técnico");
        }
        registrarAuditoria(t, actor, accionAuditoria, estadoAnt, EstadoTicket.EN_PROGRESO.name(), null,
                detalleAuditoria, null);
        return mapConHistorial(t);
    }

    @Override
    @Transactional
    public TicketResponse iniciarTicket(Integer id) {
        return iniciarTicket(id, null);
    }

    @Override
    @Transactional
    public TicketResponse iniciarTicket(Integer id, String userEmail) {
        Ticket t = tRepo.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Ticket", id));
        if (t.getEstado() == EstadoTicket.RESUELTO || t.getEstado() == EstadoTicket.CERRADO) {
            throw new ConflictoNegocioException("estado", "No se puede iniciar atención en un ticket resuelto o cerrado.");
        }
        Usuario actor = buscarUsuarioPorIdentificador(userEmail).orElse(null);
        String estadoAnt = t.getEstado() != null ? t.getEstado().name() : null;
        t.setEstado(EstadoTicket.EN_PROGRESO);
        if (t.getFechaRespuestaReal() == null) {
            t.setFechaRespuestaReal(LocalDateTime.now(clock));
        }
        if (t.getTecnicoAsignado() == null && actor != null) {
            t.setTecnicoAsignado(actor);
        }
        t = tRepo.save(t);

        registrarAuditoria(t, actor, "INICIO_ATENCION", estadoAnt, EstadoTicket.EN_PROGRESO.name(), null,
                "Atención técnica iniciada.", null);
        return mapConHistorial(t);
    }

    @Override
    @Transactional
    public TicketResponse escalarTicket(Integer id, Map<String, Object> req) {
        return escalarTicket(id, req, null);
    }

    @Override
    @Transactional
    public TicketResponse escalarTicket(Integer id, Map<String, Object> req, String userEmail) {
        Ticket t = tRepo.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Ticket", id));
        if (t.getEstado() == EstadoTicket.RESUELTO || t.getEstado() == EstadoTicket.CERRADO) {
            throw new ConflictoNegocioException("estado", "No se puede escalar un ticket resuelto o cerrado.");
        }
        String motivo = req != null && req.get("motivo") != null ? req.get("motivo").toString().trim() : "";
        if (motivo.length() < 20) {
            throw new ReglaNegocioException("motivo", "Debe indicar un motivo técnico de al menos 20 caracteres para escalar el ticket.");
        }

        Usuario actor = buscarUsuarioPorIdentificador(userEmail).orElse(t.getTecnicoAsignado());
        String nivelOrigen = t.getNivelSoporte() != null ? t.getNivelSoporte() : "N1";
        String estadoAnt = t.getEstado() != null ? t.getEstado().name() : null;

        // Buscar un administrador activo disponible para N2
        Usuario destinoN2 = userRepo.findAll().stream()
                .filter(u -> "ADMINISTRADOR".equalsIgnoreCase(u.getRol()) && !Boolean.FALSE.equals(u.getActivo()))
                .filter(u -> actor == null || !u.getIdUsuario().equals(actor.getIdUsuario()))
                .findFirst()
                .orElse(null);

        t.setEstado(EstadoTicket.ESCALADO);
        t.setNivelSoporte("N2");
        t.setTecnicoAsignado(destinoN2);
        t = tRepo.save(t);

        if (escalamientoRepo != null && actor != null) {
            Escalamiento esc = Escalamiento.builder()
                    .ticket(t)
                    .nivelOrigen(nivelOrigen)
                    .nivelDestino("N2")
                    .usuarioOrigen(actor)
                    .usuarioDestino(destinoN2)
                    .motivo(motivo.length() > 300 ? motivo.substring(0, 300) : motivo)
                    .fechaEscalamiento(LocalDateTime.now(clock))
                    .build();
            escalamientoRepo.save(esc);
        }

        String detalles = req.get("detallesTecnicos") != null ? req.get("detallesTecnicos").toString().trim() : null;
        String detalleAudit = "Ticket derivado a Soporte Nivel 2. Motivo: " + motivo;
        if (detalles != null && !detalles.isBlank()) {
            detalleAudit += " | Pruebas realizadas: " + detalles;
        }

        registrarAuditoria(t, actor, "ESCALAMIENTO", estadoAnt, EstadoTicket.ESCALADO.name(), motivo, detalleAudit, null);
        return mapConHistorial(t);
    }

    @Override
    @Transactional
    public TicketResponse resolverTicket(Integer id, Map<String, Object> req) {
        return resolverTicket(id, req, null);
    }

    @Override
    @Transactional
    public TicketResponse resolverTicket(Integer id, Map<String, Object> req, String userEmail) {
        Ticket t = tRepo.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Ticket", id));
        if (t.getEstado() == EstadoTicket.CERRADO) {
            throw new ConflictoNegocioException("estado", "No se puede resolver un ticket que ya fue cerrado.");
        }

        String accionRealizada = extraerTexto(req, "accionRealizada", "solucion", "solucionAplicada");
        String diagnostico = extraerTexto(req, "diagnostico");
        String causaRaiz = extraerTexto(req, "causaRaiz");
        String solucionTexto = !accionRealizada.isBlank() ? accionRealizada : diagnostico;
        if (solucionTexto.isBlank()) {
            throw new ReglaNegocioException("solucion", "Debe ingresar el diagnóstico o detalle de la solución aplicada.");
        }

        Usuario actor = buscarUsuarioPorIdentificador(userEmail).orElse(t.getTecnicoAsignado());
        String estadoAnt = t.getEstado() != null ? t.getEstado().name() : null;
        LocalDateTime ahora = LocalDateTime.now(clock);

        t.setEstado(EstadoTicket.RESUELTO);
        if (t.getFechaRespuestaReal() == null) {
            t.setFechaRespuestaReal(ahora);
        }
        t.setFechaResolucionReal(ahora);
        t = tRepo.save(t);

        StringBuilder descSol = new StringBuilder();
        if (!diagnostico.isBlank()) descSol.append("Diagnóstico: ").append(diagnostico).append(". ");
        if (!accionRealizada.isBlank()) descSol.append("Acción realizada: ").append(accionRealizada);
        String descripcionFinal = descSol.toString().trim();
        if (descripcionFinal.isBlank()) descripcionFinal = solucionTexto;

        if (solucionRepo != null && actor != null) {
            SolucionTicket sol = SolucionTicket.builder()
                    .ticket(t)
                    .usuario(actor)
                    .descripcion(descripcionFinal.length() > 2000 ? descripcionFinal.substring(0, 2000) : descripcionFinal)
                    .causaRaiz(!causaRaiz.isBlank() ? (causaRaiz.length() > 1000 ? causaRaiz.substring(0, 1000) : causaRaiz) : null)
                    .fechaSolucion(ahora)
                    .esSolucionFinal(true)
                    .build();
            solucionRepo.save(sol);
        }

        registrarAuditoria(t, actor, "RESOLUCION", estadoAnt, EstadoTicket.RESUELTO.name(), null,
                "Ticket resuelto. Detalle técnico: " + descripcionFinal, null);

        return mapConHistorial(t);
    }

    @Override
    @Transactional
    public TicketResponse cerrarTicket(Integer id) {
        return cerrarTicket(id, null);
    }

    @Override
    @Transactional
    public TicketResponse cerrarTicket(Integer id, String userEmail) {
        Ticket t = tRepo.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Ticket", id));
        Usuario actor = validarPropietarioOAdmin(t, userEmail);
        if (t.getEstado() == EstadoTicket.CERRADO) {
            throw new ConflictoNegocioException("estado", "El ticket ya se encuentra cerrado.");
        }
        if (t.getEstado() != EstadoTicket.RESUELTO && (actor == null || !"ADMINISTRADOR".equalsIgnoreCase(actor.getRol()))) {
            throw new ConflictoNegocioException("estado", "Solo se pueden cerrar tickets que hayan sido marcados como resueltos.");
        }

        String estadoAnt = t.getEstado() != null ? t.getEstado().name() : null;
        t.setEstado(EstadoTicket.CERRADO);
        t.setFechaCierre(LocalDateTime.now(clock));
        t = tRepo.save(t);

        registrarAuditoria(t, actor, "CIERRE", estadoAnt, EstadoTicket.CERRADO.name(), null,
                "Ticket cerrado formalmente en el sistema.", null);

        return mapConHistorial(t);
    }

    @Override
    @Transactional
    public TicketResponse reabrirTicket(Integer id, Map<String, Object> req) {
        return reabrirTicket(id, req, null);
    }

    @Override
    @Transactional
    public TicketResponse reabrirTicket(Integer id, Map<String, Object> req, String userEmail) {
        Ticket t = tRepo.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Ticket", id));
        Usuario actor = validarPropietarioOAdmin(t, userEmail);
        if (t.getEstado() != EstadoTicket.RESUELTO && t.getEstado() != EstadoTicket.CERRADO) {
            throw new ConflictoNegocioException("estado", "Solo se pueden reabrir tickets en estado Resuelto o Cerrado.");
        }

        String estadoAnt = t.getEstado().name();
        t.setEstado(EstadoTicket.ABIERTO);
        t.setTecnicoAsignado(null);
        t.setFechaResolucionReal(null);
        t.setFechaCierre(null);
        t = tRepo.save(t);

        String motivo = req != null && req.get("motivo") != null && !req.get("motivo").toString().isBlank()
                ? req.get("motivo").toString().trim()
                : "Reapertura de ticket por disconformidad";
        registrarAuditoria(t, actor, "REAPERTURA", estadoAnt, EstadoTicket.ABIERTO.name(), motivo,
                "Ticket reabierto. Motivo indicado: " + motivo, null);

        return mapConHistorial(t);
    }

    @Override
    @Transactional
    public TicketResponse registrarConformidad(Integer id, Map<String, Object> req) {
        return cerrarTicket(id, null);
    }

    @Override
    @Transactional
    public TicketResponse registrarConformidad(Integer id, Map<String, Object> req, String userEmail) {
        return cerrarTicket(id, userEmail);
    }

    @Override
    @Transactional
    public TicketResponse registrarEncuesta(Integer id, Map<String, Object> req) {
        return registrarEncuesta(id, req, null);
    }

    @Override
    @Transactional
    public TicketResponse registrarEncuesta(Integer id, Map<String, Object> req, String userEmail) {
        Ticket t = tRepo.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Ticket", id));
        Usuario actor = validarPropietarioOAdmin(t, userEmail);
        if (t.getEstado() != EstadoTicket.RESUELTO && t.getEstado() != EstadoTicket.CERRADO) {
            throw new ConflictoNegocioException("estado", "Solo se puede calificar una atención que haya sido resuelta.");
        }

        String estadoAnt = t.getEstado().name();
        t.setEstado(EstadoTicket.CERRADO);
        if (t.getFechaCierre() == null) {
            t.setFechaCierre(LocalDateTime.now(clock));
        }
        t = tRepo.save(t);

        int calificacion = 5;
        Object valorCalif = req != null
                ? (req.get("calificacion") != null ? req.get("calificacion") : req.get("puntuacion"))
                : null;
        if (valorCalif != null) {
            try {
                calificacion = ((Number) valorCalif).intValue();
            } catch (Exception ignored) {
                try {
                    calificacion = Integer.parseInt(String.valueOf(valorCalif));
                } catch (Exception ignored2) {}
            }
        }
        String comentario = (req != null && req.get("comentario") != null && !req.get("comentario").toString().isBlank())
                ? req.get("comentario").toString().trim()
                : "Atención calificada por el personal asistencial";

        String velocidad = (req != null && req.get("velocidadRespuesta") != null)
                ? " | Oportunidad: " + req.get("velocidadRespuesta").toString()
                : "";

        registrarAuditoria(t, actor, "CALIFICACION", estadoAnt, EstadoTicket.CERRADO.name(), null,
                String.format("Encuesta CSAT: %d/5 estrellas%s. Observaciones: %s", calificacion, velocidad, comentario), null);

        return getTicketById(id, userEmail);
    }

    @Override
    @Transactional
    public TicketResponse vincularEquipo(Integer id, Map<String, Object> req) {
        Ticket t = tRepo.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Ticket", id));
        if (req.get("idCi") != null) {
            Integer idCi = (Integer) req.get("idCi");
            ciRepo.findById(idCi).ifPresent(t::setElementoConfiguracion);
            t = tRepo.save(t);
        }
        return map(t);
    }

    @Override
    public Map<String, Object> getContextoCliente(String clientIp) {
        if ("0:0:0:0:0:0:0:1".equals(clientIp) || "::1".equals(clientIp)) clientIp = "127.0.0.1";
        Map<String, Object> ctx = new HashMap<>();
        ctx.put("ipOrigen", clientIp);
        Optional<HistorialAsignacionIP> assignment = ipRepo.findActiveAssignmentByIp(clientIp);
        if (assignment.isPresent() && assignment.get().getElementoConfiguracion() != null) {
            ElementoConfiguracion ci = assignment.get().getElementoConfiguracion();
            ctx.put("idCi", ci.getIdCi());
            ctx.put("nombreEquipo", ci.getNombre());
            ctx.put("tipoCi", ci.getTipoCi() != null ? ci.getTipoCi().name() : null);
            if (ci.getArea() != null) {
                ctx.put("idArea", ci.getArea().getIdArea());
                ctx.put("areaNombre", ci.getArea().getNombre());
            }
        } else {
            ctx.put("nombreEquipo", "Equipo Genérico");
            Area defaultArea = areaRepo.findAll().stream().findFirst().orElse(null);
            if (defaultArea != null) {
                ctx.put("idArea", defaultArea.getIdArea());
                ctx.put("areaNombre", defaultArea.getNombre());
            }
        }
        return ctx;
    }

    private Optional<Usuario> buscarUsuarioPorIdentificador(String identificador) {
        if (identificador == null || identificador.isBlank()) return Optional.empty();
        return userRepo.findByCorreoIgnoreCase(identificador.trim())
                .or(() -> userRepo.findByNombreUsuario(identificador.trim()));
    }

    private void validarAccesoLectura(Ticket t, String userEmail) {
        if (userEmail == null || userEmail.isBlank()) return;
        Usuario u = buscarUsuarioPorIdentificador(userEmail).orElse(null);
        if (u != null && "USUARIO_FINAL".equalsIgnoreCase(u.getRol())) {
            if (t.getUsuarioReporta() == null || !userEmail.equalsIgnoreCase(t.getUsuarioReporta().getCorreo())) {
                throw new AccessDeniedException("No tiene permisos para acceder a esta solicitud");
            }
        }
    }

    private Usuario validarPropietarioOAdmin(Ticket t, String userEmail) {
        if (userEmail == null || userEmail.isBlank()) return null;
        Usuario actor = buscarUsuarioPorIdentificador(userEmail).orElse(null);
        if (actor == null) return null;
        if ("ADMINISTRADOR".equalsIgnoreCase(actor.getRol())) {
            return actor;
        }
        boolean esDueno = t.getUsuarioReporta() != null
                && t.getUsuarioReporta().getIdUsuario().equals(actor.getIdUsuario());
        if (!esDueno) {
            throw new AccessDeniedException("Solo el solicitante o el Administrador TI pueden ejecutar esta acción.");
        }
        return actor;
    }

    private String extraerTexto(Map<String, Object> req, String... claves) {
        if (req == null) return "";
        for (String k : claves) {
            Object v = req.get(k);
            if (v != null && !v.toString().isBlank()) {
                return v.toString().trim();
            }
        }
        return "";
    }

    private void registrarAuditoria(Ticket ticket, Usuario actor, String accion, String estadoAnt, String estadoNuevo,
                                    String motivo, String detalle, String ipOrigen) {
        if (auditoriaTicketService != null) {
            auditoriaTicketService.registrar(RegistroAuditoriaTicket.builder()
                    .ticket(ticket)
                    .actor(actor)
                    .accion(accion)
                    .estadoAnterior(estadoAnt)
                    .estadoNuevo(estadoNuevo)
                    .motivo(motivo)
                    .detalle(detalle)
                    .ipOrigen(ipOrigen)
                    .build());
        } else {
            auditRepo.save(HistorialTicket.builder()
                    .ticket(ticket)
                    .usuario(actor)
                    .accion(accion)
                    .estadoAnterior(estadoAnt)
                    .estadoNuevo(estadoNuevo)
                    .motivo(motivo)
                    .detalle(detalle)
                    .ipOrigen(ipOrigen)
                    .fechaAccion(LocalDateTime.now(clock))
                    .build());
        }
    }

    private Prioridad calcPriRespaldo(Impacto imp, Urgencia urg) {
        if (imp == Impacto.ALTO && urg == Urgencia.ALTA) return Prioridad.CRITICA;
        if ((imp == Impacto.ALTO && urg == Urgencia.MEDIA) || (imp == Impacto.MEDIO && urg == Urgencia.ALTA)) return Prioridad.ALTA;
        if (imp == Impacto.BAJO && urg == Urgencia.BAJA) return Prioridad.BAJA;
        return Prioridad.MEDIA;
    }

    private String deducirCategoria(Ticket t) {
        if (t.getCategoria() != null && t.getCategoria().getNombre() != null && !t.getCategoria().getNombre().isBlank()) {
            return t.getCategoria().getNombre();
        }
        String texto = ((t.getAsunto() != null ? t.getAsunto() : "") + " " + (t.getDescripcion() != null ? t.getDescripcion() : "")).toLowerCase();
        if (texto.contains("internet") || texto.contains("red") || texto.contains("conexion") || texto.contains("conexión") || texto.contains("wifi")) {
            return "Conectividad a Internet";
        }
        if (texto.contains("galenhos") || texto.contains("galenos") || texto.contains("cita")) {
            return "Sistema Galenos";
        }
        if (texto.contains("his") || texto.contains("minsa")) {
            return "HIS-MINSA";
        }
        if (texto.contains("impresora") || texto.contains("imprimir") || texto.contains("toner") || texto.contains("tóner")) {
            return "Impresora Departamental (Grande)";
        }
        if (texto.contains("word") || texto.contains("excel") || texto.contains("office")) {
            return "Microsoft Office (Word / Excel)";
        }
        if (t.getElementoConfiguracion() != null && t.getElementoConfiguracion().getTipoCi() != null) {
            String tipoCi = t.getElementoConfiguracion().getTipoCi().name();
            if (tipoCi.contains("COMPUTADORA")) return "Computadora Asistencial (PC)";
            if (tipoCi.contains("IMPRESORA")) return "Impresora Departamental (Grande)";
        }
        return "Soporte Técnico General";
    }

    private TicketResponse mapConHistorial(Ticket t) {
        TicketResponse resp = map(t);
        if (auditRepo != null && t.getIdTicket() != null) {
            List<Map<String, Object>> histList = auditRepo.findByTicketIdTicket(t.getIdTicket()).stream()
                    .map(h -> {
                        Map<String, Object> m = new HashMap<>();
                        m.put("id", h.getIdHistorial());
                        m.put("accion", h.getAccion());
                        m.put("estadoAnterior", h.getEstadoAnterior());
                        m.put("estadoNuevo", h.getEstadoNuevo());
                        m.put("ipOrigen", h.getIpOrigen());
                        m.put("detalle", h.getDetalle());
                        m.put("fechaAccion", h.getFechaAccion() != null ? h.getFechaAccion().toString() : null);
                        m.put("usuario", h.getUsuario() != null ? h.getUsuario().getNombreVisible() : "Sistema HSMSI");
                        return m;
                    })
                    .collect(Collectors.toList());
            resp.setHistorial(histList);
            if (solucionRepo != null) {
                solucionRepo.findFirstByTicket_IdTicketOrderByFechaSolucionDesc(t.getIdTicket())
                        .map(SolucionTicket::getDescripcion)
                        .ifPresent(resp::setSolucionAplicada);
            }
            if (resp.getSolucionAplicada() == null) {
                histList.stream()
                        .filter(m -> "RESOLUCION".equalsIgnoreCase(String.valueOf(m.get("accion"))))
                        .reduce((primero, segundo) -> segundo)
                        .map(m -> m.get("detalle") != null ? String.valueOf(m.get("detalle")) : null)
                        .ifPresent(resp::setSolucionAplicada);
            }
        }
        return resp;
    }

    private TicketResponse map(Ticket t) {
        String categoria = deducirCategoria(t);
        Integer categoriaId = t.getCategoria() != null ? t.getCategoria().getIdCategoria() : null;
        String anexo = (t.getAnexoContacto() != null && !t.getAnexoContacto().isBlank())
                ? t.getAnexoContacto()
                : ((t.getArea() != null && t.getArea().getAnexo() != null) ? t.getArea().getAnexo() : null);
        LocalDateTime fechaLimiteRespuesta = t.getFechaLimiteRespuesta() != null
                ? t.getFechaLimiteRespuesta()
                : (t.getFechaCreacion() != null ? t.getFechaCreacion().plusHours(1) : null);

        return TicketResponse.builder()
                .idTicket(t.getIdTicket())
                .tipo(t.getTipo())
                .asunto(t.getAsunto())
                .descripcion(t.getDescripcion())
                .impacto(t.getImpacto() != null ? t.getImpacto().name() : null)
                .urgencia(t.getUrgencia() != null ? t.getUrgencia().name() : null)
                .prioridad(t.getPrioridad() != null ? t.getPrioridad().name() : null)
                .estado(t.getEstado() != null ? t.getEstado().name() : null)
                .nivelSoporte(t.getNivelSoporte() != null ? t.getNivelSoporte() : "N1")
                .areaNombre(t.getArea() != null ? t.getArea().getNombre() : null)
                .ciNombre(t.getElementoConfiguracion() != null ? t.getElementoConfiguracion().getNombre() : null)
                .ipOrigen(t.getIpOrigen())
                .fechaCreacion(t.getFechaCreacion())
                .fechaLimiteResolucion(t.getFechaLimiteResolucion())
                .fechaLimiteRespuesta(fechaLimiteRespuesta)
                .fechaRespuestaReal(t.getFechaRespuestaReal())
                .fechaResolucionReal(t.getFechaResolucionReal())
                .fechaCierre(t.getFechaCierre())
                .estadoSla(t.getEstadoSla() != null ? t.getEstadoSla().name() : null)
                .tecnicoId(t.getTecnicoAsignado() != null ? t.getTecnicoAsignado().getIdUsuario() : null)
                .tecnicoNombre(t.getTecnicoAsignado() != null ? t.getTecnicoAsignado().getNombreVisible() : null)
                .solicitanteNombre(t.getUsuarioReporta() != null ? t.getUsuarioReporta().getNombreVisible() : "Personal Asistencial")
                .categoriaId(categoriaId)
                .categoriaNombre(categoria)
                .anexoContacto(anexo)
                .build();
    }
}
