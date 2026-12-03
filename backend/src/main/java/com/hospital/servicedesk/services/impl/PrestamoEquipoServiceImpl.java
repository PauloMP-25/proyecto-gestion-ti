package com.hospital.servicedesk.services.impl;

import com.hospital.servicedesk.dtos.PrestamoDTOs.AvisoRecojoUsuarioDTO;
import com.hospital.servicedesk.dtos.PrestamoDTOs.CrearPrestamoRequest;
import com.hospital.servicedesk.dtos.PrestamoDTOs.DevolverPrestamoRequest;
import com.hospital.servicedesk.dtos.PrestamoDTOs.EquipoDisponiblePrestamoDTO;
import com.hospital.servicedesk.dtos.PrestamoDTOs.PrestamoResumenDTO;
import com.hospital.servicedesk.dtos.PrestamoDTOs.ProgramarRecojoRequest;
import com.hospital.servicedesk.entities.*;
import com.hospital.servicedesk.exceptions.ConflictoNegocioException;
import com.hospital.servicedesk.exceptions.NoAutorizadoException;
import com.hospital.servicedesk.exceptions.RecursoNoEncontradoException;
import com.hospital.servicedesk.exceptions.ReglaNegocioException;
import com.hospital.servicedesk.repositories.*;
import com.hospital.servicedesk.services.PrestamoEquipoService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.List;
import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
public class PrestamoEquipoServiceImpl implements PrestamoEquipoService {

    private final PrestamoEquipoRepository prestamoRepo;
    private final ElementoConfiguracionRepository ciRepo;
    private final UsuarioRepository usuarioRepo;
    private final AreaRepository areaRepo;
    private final TicketRepository ticketRepo;

    @Override
    @Transactional(readOnly = true)
    public List<PrestamoResumenDTO> listarPrestamos(String estado, Integer idArea, String buscar) {
        List<PrestamoEquipo> prestamos = prestamoRepo.findAllConRelaciones();

        LocalDateTime ahora = LocalDateTime.now();

        return prestamos.stream()
                .filter(p -> {
                    String estCalculado = calcularEstado(p, ahora);
                    if (estado != null && !estado.isBlank() && !estado.equalsIgnoreCase("TODOS")) {
                        if (!estCalculado.equalsIgnoreCase(estado)) return false;
                    }
                    if (idArea != null && p.getAreaDestino() != null) {
                        if (!p.getAreaDestino().getIdArea().equals(idArea)) return false;
                    }
                    if (buscar != null && !buscar.isBlank()) {
                        String b = buscar.toLowerCase().trim();
                        boolean matchEquipo = p.getElementoConfiguracion() != null
                                && (p.getElementoConfiguracion().getNombre().toLowerCase().contains(b)
                                || p.getElementoConfiguracion().getCodigoInventario().toLowerCase().contains(b));
                        boolean matchSolicitante = p.getSolicitante() != null
                                && p.getSolicitante().toLowerCase().contains(b);
                        boolean matchArea = p.getAreaDestino() != null
                                && p.getAreaDestino().getNombre().toLowerCase().contains(b);
                        return matchEquipo || matchSolicitante || matchArea;
                    }
                    return true;
                })
                .map(p -> mapearAResumen(p, ahora))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public PrestamoResumenDTO getPrestamoById(Integer id) {
        PrestamoEquipo p = prestamoRepo.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Préstamo de equipo no encontrado con id: " + id));
        return mapearAResumen(p, LocalDateTime.now());
    }

    @Override
    @Transactional
    public PrestamoResumenDTO crearPrestamo(CrearPrestamoRequest req, String usernameTecnico) {
        if (req.idCi() == null) {
            throw new ReglaNegocioException("idCi", "Debe seleccionar un equipo para el préstamo.");
        }

        ElementoConfiguracion ci = ciRepo.findById(req.idCi())
                .orElseThrow(() -> new RecursoNoEncontradoException("Equipo no encontrado con id: " + req.idCi()));

        if (ci.getEstado() != null && ci.getEstado() != EstadoCI.ACTIVO) {
            throw new ReglaNegocioException("idCi", "El equipo «" + ci.getCodigoInventario() + "» no está activo para préstamo.");
        }
        if (ci.getTipoCi() == TipoCI.SERVIDOR || ci.getTipoCi() == TipoCI.RED) {
            throw new ReglaNegocioException("idCi", "Los equipos de infraestructura fija (servidores y red) no pueden entregarse en préstamo.");
        }

        if (prestamoRepo.existsByElementoConfiguracion_IdCiAndFechaDevolucionIsNull(req.idCi())) {
            throw new ConflictoNegocioException("idCi", "El equipo «" + ci.getCodigoInventario() + "» ya cuenta con un préstamo activo vigente.");
        }

        Area areaDestino = null;
        if (req.idAreaDestino() != null) {
            areaDestino = areaRepo.findById(req.idAreaDestino())
                    .orElseThrow(() -> new RecursoNoEncontradoException("Área destino no encontrada con id: " + req.idAreaDestino()));
        }

        Ticket ticket = null;
        if (req.idTicket() != null) {
            ticket = ticketRepo.findById(req.idTicket()).orElse(null);
        }

        if (usernameTecnico == null || usernameTecnico.isBlank()) {
            throw new NoAutorizadoException("Debe iniciar sesión para registrar un préstamo de equipo.");
        }
        Usuario tecnico = usuarioRepo.findByCorreoIgnoreCase(usernameTecnico.trim())
                .or(() -> usuarioRepo.findByNombreUsuario(usernameTecnico.trim()))
                .orElseThrow(() -> new NoAutorizadoException("No se encontró la cuenta del técnico autenticado."));

        LocalDateTime ahora = LocalDateTime.now();
        LocalDateTime fechaPactada;
        if (req.fechaDevolucionPactada() != null && !req.fechaDevolucionPactada().isBlank()) {
            fechaPactada = parsearFechaLocal(req.fechaDevolucionPactada());
            if (!fechaPactada.isAfter(ahora)) {
                throw new ReglaNegocioException("fechaDevolucionPactada",
                        "La fecha y hora de devolución pactada debe ser posterior a la fecha y hora actual.");
            }
        } else {
            fechaPactada = ahora.plusDays(7);
        }

        Usuario receptor = (ticket != null && ticket.getUsuarioReporta() != null) ? ticket.getUsuarioReporta() : null;

        PrestamoEquipo nuevo = PrestamoEquipo.builder()
                .elementoConfiguracion(ci)
                .areaDestino(areaDestino)
                .ticket(ticket)
                .usuarioReceptor(receptor)
                .usuarioTecnico(tecnico)
                .solicitante(req.solicitante() != null && !req.solicitante().isBlank() ? req.solicitante().trim() : "Personal Asistencial")
                .fechaPrestamo(ahora)
                .fechaDevolucionPactada(fechaPactada)
                .observaciones(req.observaciones())
                .build();

        PrestamoEquipo guardado = prestamoRepo.save(nuevo);
        log.info("Préstamo registrado exitosamente [ID: {}] | Equipo: {} ({}) | Área destino: {} | Solicitante: {} | Técnico responsable: {}",
                guardado.getIdPrestamo(), ci.getCodigoInventario(), ci.getNombre(),
                areaDestino != null ? areaDestino.getNombre() : "NO ASIGNADA",
                guardado.getSolicitante(), tecnico != null ? tecnico.getNombreUsuario() : "SISTEMA");

        return mapearAResumen(guardado, LocalDateTime.now());
    }

    @Override
    @Transactional
    public PrestamoResumenDTO programarRecojo(Integer id, ProgramarRecojoRequest req, String usernameTecnico) {
        PrestamoEquipo p = prestamoRepo.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Préstamo no encontrado con id: " + id));

        if (p.getFechaDevolucion() != null) {
            throw new ReglaNegocioException("fechaDevolucion", "Este equipo ya fue recogido y cerrado con anterioridad.");
        }

        Usuario actor = null;
        if (usernameTecnico != null && !usernameTecnico.isBlank()) {
            actor = usuarioRepo.findByCorreoIgnoreCase(usernameTecnico.trim())
                    .or(() -> usuarioRepo.findByNombreUsuario(usernameTecnico.trim()))
                    .orElse(null);
        }

        String persona = (req != null && req.personaRecoge() != null && !req.personaRecoge().isBlank())
                ? req.personaRecoge().trim()
                : (actor != null ? actor.getNombreVisible() : "Personal de Mesa de Ayuda");

        p.setPersonaRecoge(persona.length() > 120 ? persona.substring(0, 120) : persona);
        p.setFechaAvisoRecojo(LocalDateTime.now());

        if (req != null && req.observaciones() != null && !req.observaciones().isBlank()) {
            String indicacionLimpia = req.observaciones().trim();
            p.setIndicacionRecojo(indicacionLimpia.length() > 300 ? indicacionLimpia.substring(0, 300) : indicacionLimpia);
            String notasPrevias = p.getObservaciones() != null ? p.getObservaciones() + " | " : "";
            String nuevaNota = notasPrevias + "Aviso de recojo (" + p.getPersonaRecoge() + "): " + indicacionLimpia;
            p.setObservaciones(nuevaNota.length() > 500 ? nuevaNota.substring(0, 500) : nuevaNota);
        } else {
            p.setIndicacionRecojo(null);
        }

        PrestamoEquipo actualizado = prestamoRepo.save(p);
        log.info("Aviso de recojo registrado [ID: {}] | Equipo: {} | Recogerá: {}",
                actualizado.getIdPrestamo(),
                p.getElementoConfiguracion() != null ? p.getElementoConfiguracion().getCodigoInventario() : "—",
                actualizado.getPersonaRecoge());

        return mapearAResumen(actualizado, LocalDateTime.now());
    }

    @Override
    @Transactional
    public PrestamoResumenDTO devolverPrestamo(Integer id, DevolverPrestamoRequest req) {
        PrestamoEquipo p = prestamoRepo.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Préstamo no encontrado con id: " + id));

        if (p.getFechaDevolucion() != null) {
            log.warn("Intento de doble devolución para préstamo con id: {}", id);
            throw new ReglaNegocioException("fechaDevolucion", "Este préstamo ya fue recogido con anterioridad.");
        }

        p.setFechaDevolucion(LocalDateTime.now());
        if (req != null) {
            p.setEstadoDevolucion(req.estadoDevolucion() != null ? req.estadoDevolucion() : "OPERATIVO");
            if (req.observaciones() != null && !req.observaciones().isBlank()) {
                String notasPrevias = p.getObservaciones() != null ? p.getObservaciones() + " | " : "";
                String nuevaNota = notasPrevias + "Recojo: " + req.observaciones().trim();
                p.setObservaciones(nuevaNota.length() > 500 ? nuevaNota.substring(0, 500) : nuevaNota);
            }
        } else {
            p.setEstadoDevolucion("OPERATIVO");
        }

        PrestamoEquipo actualizado = prestamoRepo.save(p);
        log.info("Recojo de equipo registrado [ID: {}] | Equipo: {} | Estado recibido: {}",
                actualizado.getIdPrestamo(),
                p.getElementoConfiguracion() != null ? p.getElementoConfiguracion().getCodigoInventario() : "—",
                actualizado.getEstadoDevolucion());

        return mapearAResumen(actualizado, LocalDateTime.now());
    }

    @Override
    @Transactional(readOnly = true)
    public List<AvisoRecojoUsuarioDTO> listarAvisosRecojoUsuario(String username) {
        if (username == null || username.isBlank()) {
            return List.of();
        }
        Usuario usuario = usuarioRepo.findByCorreoIgnoreCase(username.trim())
                .or(() -> usuarioRepo.findByNombreUsuario(username.trim()))
                .orElse(null);
        if (usuario == null) {
            return List.of();
        }
        Integer idArea = usuario.getArea() != null ? usuario.getArea().getIdArea() : null;
        Integer idUsuario = usuario.getIdUsuario();

        return prestamoRepo.findAvisosRecojoParaUsuario(idArea, idUsuario).stream()
                .map(p -> {
                    String indicacion = (p.getIndicacionRecojo() != null && !p.getIndicacionRecojo().isBlank())
                            ? p.getIndicacionRecojo()
                            : extraerIndicacionDeObservaciones(p.getObservaciones());
                    return new AvisoRecojoUsuarioDTO(
                            p.getIdPrestamo(),
                            p.getElementoConfiguracion() != null ? p.getElementoConfiguracion().getCodigoInventario() : "—",
                            p.getElementoConfiguracion() != null ? p.getElementoConfiguracion().getNombre() : "Equipo prestado",
                            p.getAreaDestino() != null ? p.getAreaDestino().getNombre() : "Su área",
                            p.getPersonaRecoge() != null ? p.getPersonaRecoge() : "Personal de Mesa de Ayuda",
                            p.getFechaAvisoRecojo(),
                            "POR_RECOGER",
                            indicacion,
                            p.getObservaciones()
                    );
                })
                .toList();
    }

    private String extraerIndicacionDeObservaciones(String observaciones) {
        if (observaciones == null || observaciones.isBlank()) {
            return null;
        }
        String marcador = "Aviso de recojo (";
        int idx = observaciones.lastIndexOf(marcador);
        if (idx >= 0) {
            int cierre = observaciones.indexOf("):", idx);
            if (cierre >= 0 && cierre + 2 < observaciones.length()) {
                String texto = observaciones.substring(cierre + 2).trim();
                return texto.isBlank() ? null : texto;
            }
        }
        return null;
    }

    @Override
    @Transactional(readOnly = true)
    public List<PrestamoResumenDTO> getPrestamosVencidos() {
        return listarPrestamos("VENCIDO", null, null);
    }

    @Override
    @Transactional(readOnly = true)
    public List<EquipoDisponiblePrestamoDTO> listarEquiposDisponibles() {
        Set<Integer> prestadosActivos = prestamoRepo.findIdsCiEnPrestamoActivo();
        return ciRepo.findAll().stream()
                .filter(ci -> ci.getEstado() == null || ci.getEstado() == EstadoCI.ACTIVO)
                .filter(ci -> ci.getTipoCi() != TipoCI.SERVIDOR && ci.getTipoCi() != TipoCI.RED)
                .filter(ci -> !prestadosActivos.contains(ci.getIdCi()))
                .sorted(Comparator.comparing(ci -> ci.getCodigoInventario() != null ? ci.getCodigoInventario() : ""))
                .map(ci -> new EquipoDisponiblePrestamoDTO(
                        ci.getIdCi(),
                        ci.getCodigoInventario(),
                        ci.getNombre(),
                        ci.getTipoCi() != null ? ci.getTipoCi().name() : "OTRO",
                        ci.getMarcaModelo(),
                        ci.getEstado() != null ? ci.getEstado().name() : EstadoCI.ACTIVO.name()
                ))
                .toList();
    }

    private LocalDateTime parsearFechaLocal(String valor) {
        String limpio = valor.trim();
        try {
            if (limpio.endsWith("Z") || limpio.matches(".*[+-]\\d{2}:\\d{2}$")) {
                return OffsetDateTime.parse(limpio)
                        .atZoneSameInstant(ZoneId.of("America/Lima"))
                        .toLocalDateTime();
            }
            return LocalDateTime.parse(limpio, DateTimeFormatter.ISO_LOCAL_DATE_TIME);
        } catch (Exception ex) {
            throw new ReglaNegocioException("fechaDevolucionPactada",
                    "El formato de fecha y hora de devolución pactada no es válido.");
        }
    }

    private String calcularEstado(PrestamoEquipo p, LocalDateTime ahora) {
        if (p.getFechaDevolucion() != null) {
            return "DEVUELTO";
        }
        if (p.getFechaAvisoRecojo() != null) {
            return "POR_RECOGER";
        }
        if (p.getFechaDevolucionPactada() != null && p.getFechaDevolucionPactada().isBefore(ahora)) {
            return "VENCIDO";
        }
        return "VIGENTE";
    }

    private PrestamoResumenDTO mapearAResumen(PrestamoEquipo p, LocalDateTime ahora) {
        ElementoConfiguracion ci = p.getElementoConfiguracion();
        Area area = p.getAreaDestino();
        Ticket ticket = p.getTicket();
        Usuario tec = p.getUsuarioTecnico();

        return new PrestamoResumenDTO(
                p.getIdPrestamo(),
                ci != null ? ci.getIdCi() : null,
                ci != null ? ci.getCodigoInventario() : "—",
                ci != null ? ci.getNombre() : "Equipo sin nombre",
                ci != null && ci.getTipoCi() != null ? ci.getTipoCi().name() : "EQUIPO",
                ci != null ? ci.getMarcaModelo() : null,
                area != null ? area.getIdArea() : null,
                area != null ? area.getNombre() : "Área no especificada",
                ticket != null ? ticket.getIdTicket() : null,
                ticket != null ? "TCK-" + String.format("%05d", ticket.getIdTicket()) : null,
                p.getSolicitante() != null ? p.getSolicitante() : "Personal Asistencial",
                tec != null ? tec.getNombreVisible() : "Mesa de Ayuda",
                p.getFechaPrestamo(),
                p.getFechaDevolucionPactada(),
                p.getFechaDevolucion(),
                calcularEstado(p, ahora),
                p.getEstadoDevolucion(),
                p.getObservaciones(),
                p.getPersonaRecoge(),
                p.getFechaAvisoRecojo()
        );
    }
}
