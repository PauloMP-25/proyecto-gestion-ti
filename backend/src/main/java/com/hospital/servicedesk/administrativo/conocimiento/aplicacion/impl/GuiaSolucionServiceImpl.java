package com.hospital.servicedesk.administrativo.conocimiento.aplicacion.impl;

import com.hospital.servicedesk.administrativo.conocimiento.aplicacion.GuiaSolucionService;
import com.hospital.servicedesk.administrativo.conocimiento.dominio.PuntuadorGuias;
import com.hospital.servicedesk.administrativo.conocimiento.dominio.ValidadorUrlVideo;
import com.hospital.servicedesk.administrativo.conocimiento.dto.GuiaDTOs.*;
import com.hospital.servicedesk.administrativo.conocimiento.infraestructura.AlmacenamientoAdjuntosService;
import com.hospital.servicedesk.administrativo.conocimiento.infraestructura.EspecificacionesGuia;
import com.hospital.servicedesk.compartido.auditoria.ContextoActor;
import com.hospital.servicedesk.compartido.util.NormalizadorBusqueda;
import com.hospital.servicedesk.dtos.PaginaRespuesta;
import com.hospital.servicedesk.entities.*;
import com.hospital.servicedesk.exceptions.NoAutorizadoException;
import com.hospital.servicedesk.exceptions.RecursoNoEncontradoException;
import com.hospital.servicedesk.repositories.ErrorConocidoRepository;
import com.hospital.servicedesk.repositories.GuiaAdjuntoRepository;
import com.hospital.servicedesk.repositories.UsuarioRepository;
import com.hospital.servicedesk.repositories.VotoGuiaRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class GuiaSolucionServiceImpl implements GuiaSolucionService {

    private final ErrorConocidoRepository repository;
    private final VotoGuiaRepository votoRepository;
    private final UsuarioRepository usuarioRepository;
    private final GuiaAdjuntoRepository adjuntoRepository;
    private final AlmacenamientoAdjuntosService almacenamientoAdjuntos;
    private final Clock clock;

    @Override
    @Transactional(readOnly = true)
    public PaginaRespuesta<GuiaRespuesta> buscar(String texto, Integer categoriaId, AmbitoGuia ambito,
                                                 boolean soloPublicas, int pagina, int tamano, ContextoActor ctx) {
        boolean publicaOnly = soloPublicas || (ctx == null || !ctx.esPersonalTecnico());
        Specification<ErrorConocido> spec = Specification.where(
                EspecificacionesGuia.publicasOAccesoTotal(publicaOnly, ctx != null && ctx.esPersonalTecnico() ? AmbitoGuia.INTERNO_TECNICO : AmbitoGuia.PUBLICO_ASISTENCIAL)
        ).and(EspecificacionesGuia.porCategoria(categoriaId))
         .and(EspecificacionesGuia.porAmbito(ambito));

        List<String> tokens = texto != null && !texto.isBlank() ? NormalizadorBusqueda.tokens(texto) : List.of();
        if (!tokens.isEmpty()) {
            spec = spec.and(EspecificacionesGuia.porTokens(tokens));
        }

        List<ErrorConocido> todas = repository.findAll(spec);
        List<ErrorConocido> ordenadas = PuntuadorGuias.ordenar(todas, tokens);

        int start = Math.min(pagina * tamano, ordenadas.size());
        int end = Math.min(start + tamano, ordenadas.size());
        List<ErrorConocido> paginaList = ordenadas.subList(start, end);

        List<GuiaRespuesta> contenido = paginaList.stream().map(g -> mapearResumen(g, ctx)).toList();
        return PaginaRespuesta.of(contenido, pagina, tamano);
    }

    @Override
    @Transactional(readOnly = true)
    public List<GuiaRespuesta> destacadas(int limite, ContextoActor ctx) {
        boolean publicaOnly = ctx == null || !ctx.esPersonalTecnico();
        Specification<ErrorConocido> spec = EspecificacionesGuia.publicasOAccesoTotal(publicaOnly, AmbitoGuia.INTERNO_TECNICO);
        List<ErrorConocido> todas = repository.findAll(spec, Sort.by(Sort.Direction.DESC, "conteoUtil"));
        return todas.stream().limit(limite).map(g -> mapearResumen(g, ctx)).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public GuiaRespuesta obtener(Integer id, ContextoActor ctx) {
        ErrorConocido g = repository.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Guía no encontrada: " + id));
        if (!g.esPublica() && (ctx == null || !ctx.esPersonalTecnico())) {
            throw new RecursoNoEncontradoException("Guía no encontrada: " + id);
        }
        return mapearResumen(g, ctx);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ConteoCategoriaRespuesta> contarPorCategoria(ContextoActor ctx) {
        boolean publicaOnly = ctx == null || !ctx.esPersonalTecnico();
        List<Object[]> resultados = repository.contarPorCategoria(publicaOnly, AmbitoGuia.PUBLICO_ASISTENCIAL);
        Map<CategoriaGuia, Long> mapa = new EnumMap<>(CategoriaGuia.class);
        for (Object[] r : resultados) {
            mapa.put((CategoriaGuia) r[0], (Long) r[1]);
        }
        return Arrays.stream(CategoriaGuia.values())
                .map(cat -> new ConteoCategoriaRespuesta(cat.getId(), cat.name(), cat.getEtiqueta(), mapa.getOrDefault(cat, 0L)))
                .toList();
    }

    @Override
    @Transactional
    public GuiaRespuesta crear(GuiaFormulario f, ContextoActor ctx) {
        LocalDateTime ahora = LocalDateTime.now(clock);
        Usuario autor = usuarioRepository.findByCorreo(ctx.correo()).orElse(null);

        ErrorConocido g = ErrorConocido.builder()
                .titulo(f.titulo().trim())
                .descripcionProblema(f.resumen().trim())
                .solucionTrabajo(f.contenidoHtml().trim())
                .publicado(true)
                .fechaCreacion(ahora)
                .categoria(CategoriaGuia.desdeId(f.categoriaId()))
                .ambito(f.ambito())
                .sintoma(f.sintoma())
                .causaRaiz(f.causaRaiz())
                .nivelDificultad(f.nivelDificultad())
                .minutosEstimados(f.minutosEstimados())
                .requiereTecnico(f.requiereTecnico())
                .palabrasClave(f.palabrasClave() != null ? new ArrayList<>(f.palabrasClave()) : new ArrayList<>())
                .equiposCompatibles(f.equiposCompatibles() != null ? new ArrayList<>(f.equiposCompatibles()) : new ArrayList<>())
                .precauciones(f.precauciones() != null ? new ArrayList<>(f.precauciones()) : new ArrayList<>())
                .pasos(f.pasos() != null ? new ArrayList<>(f.pasos().stream().map(p -> new PasoSolucion(p.descripcion(), p.advertencia())).toList()) : new ArrayList<>())
                .autor(autor)
                .fechaActualizacion(ahora)
                .urlVideo(ValidadorUrlVideo.validarYNormalizar(f.urlVideo()))
                .build();

        g.recalcularTextoBusqueda();
        repository.save(g);
        log.info("Guía {} creada por {}", g.getIdError(), ctx.correo());
        return mapearResumen(g, ctx);
    }

    @Override
    @Transactional
    public GuiaRespuesta actualizar(Integer id, GuiaFormulario f, ContextoActor ctx) {
        ErrorConocido g = repository.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Guía no encontrada: " + id));
        validarPermisoEdicion(g, ctx);
        LocalDateTime ahora = LocalDateTime.now(clock);

        g.setTitulo(f.titulo().trim());
        g.setDescripcionProblema(f.resumen().trim());
        g.setSolucionTrabajo(f.contenidoHtml().trim());
        g.setCategoria(CategoriaGuia.desdeId(f.categoriaId()));
        g.setAmbito(f.ambito());
        g.setSintoma(f.sintoma());
        g.setCausaRaiz(f.causaRaiz());
        g.setNivelDificultad(f.nivelDificultad());
        g.setMinutosEstimados(f.minutosEstimados());
        g.setRequiereTecnico(f.requiereTecnico());
        g.setPalabrasClave(f.palabrasClave() != null ? new ArrayList<>(f.palabrasClave()) : new ArrayList<>());
        g.setEquiposCompatibles(f.equiposCompatibles() != null ? new ArrayList<>(f.equiposCompatibles()) : new ArrayList<>());
        g.setPrecauciones(f.precauciones() != null ? new ArrayList<>(f.precauciones()) : new ArrayList<>());
        g.setPasos(f.pasos() != null ? new ArrayList<>(f.pasos().stream().map(p -> new PasoSolucion(p.descripcion(), p.advertencia())).toList()) : new ArrayList<>());
        g.setUrlVideo(ValidadorUrlVideo.validarYNormalizar(f.urlVideo()));
        g.setFechaActualizacion(ahora);
        g.recalcularTextoBusqueda();

        repository.save(g);
        log.info("Guía {} actualizada por {}", id, ctx.correo());
        return mapearResumen(g, ctx);
    }

    @Override
    @Transactional
    public void archivar(Integer id, ContextoActor ctx) {
        ErrorConocido g = repository.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Guía no encontrada: " + id));
        validarPermisoEdicion(g, ctx);
        g.setPublicado(false);
        g.setFechaActualizacion(LocalDateTime.now(clock));
        repository.save(g);
        log.info("Guía {} archivada por {}", id, ctx.correo());
    }

    @Override
    @Transactional
    public GuiaRespuesta votar(Integer id, boolean esUtil, ContextoActor ctx) {
        ErrorConocido g = repository.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Guía no encontrada: " + id));
        Usuario usuario = usuarioRepository.findByCorreo(ctx.correo())
                .orElseThrow(() -> new RecursoNoEncontradoException("Usuario no encontrado"));

        Optional<VotoGuia> votoExistente = votoRepository.findByGuia_IdErrorAndUsuario_IdUsuario(id, usuario.getIdUsuario());
        LocalDateTime ahora = LocalDateTime.now(clock);

        if (votoExistente.isPresent()) {
            VotoGuia v = votoExistente.get();
            if (v.isEsUtil() != esUtil) {
                if (v.isEsUtil()) { g.setConteoUtil(Math.max(0, g.getConteoUtil() - 1)); g.setConteoNoUtil(g.getConteoNoUtil() + 1); }
                else { g.setConteoNoUtil(Math.max(0, g.getConteoNoUtil() - 1)); g.setConteoUtil(g.getConteoUtil() + 1); }
                v.setEsUtil(esUtil);
                v.setFecha(ahora);
                votoRepository.save(v);
            }
        } else {
            VotoGuia v = VotoGuia.builder().guia(g).usuario(usuario).esUtil(esUtil).fecha(ahora).build();
            votoRepository.save(v);
            if (esUtil) g.setConteoUtil(g.getConteoUtil() + 1);
            else g.setConteoNoUtil(g.getConteoNoUtil() + 1);
        }
        repository.save(g);
        return mapearResumen(g, ctx);
    }

    @Override
    @Transactional
    public void registrarVisita(Integer id, ContextoActor ctx) {
        repository.incrementarVisitas(id);
    }

    private GuiaRespuesta mapearResumen(ErrorConocido g, ContextoActor ctx) {
        boolean esUtilMi = false;
        Usuario actor = null;
        if (ctx != null && ctx.correo() != null) {
            actor = usuarioRepository.findByCorreo(ctx.correo()).orElse(null);
            if (actor != null) {
                esUtilMi = votoRepository.findByGuia_IdErrorAndUsuario_IdUsuario(g.getIdError(), actor.getIdUsuario())
                        .map(VotoGuia::isEsUtil).orElse(false);
            }
        }
        Integer autorId = g.getAutor() != null ? g.getAutor().getIdUsuario() : null;
        boolean puedeEditar = puedeEditarGuia(g, ctx, actor);
        List<PasoRespuesta> pasosResp = new ArrayList<>();
        if (g.getPasos() != null) {
            for (int i = 0; i < g.getPasos().size(); i++) {
                PasoSolucion p = g.getPasos().get(i);
                if (p != null) {
                    pasosResp.add(new PasoRespuesta(i + 1, p.getDescripcion(), p.getAdvertencia()));
                }
            }
        }
        CategoriaGuia cat = g.getCategoria() != null ? g.getCategoria() : CategoriaGuia.SOFTWARE_ASISTENCIAL;
        List<AdjuntoRespuesta> adjuntosResp = g.getIdError() == null
                ? List.of()
                : adjuntoRepository.findByGuia_IdErrorOrderByFechaSubidaAsc(g.getIdError()).stream()
                        .map(this::mapearAdjunto)
                        .toList();
        return new GuiaRespuesta(
                g.getIdError(),
                g.getTitulo(),
                g.getDescripcionProblema(),
                g.getSintoma() != null ? g.getSintoma() : g.getDescripcionProblema(),
                g.getCausaRaiz(),
                g.getSolucionTrabajo(),
                cat,
                cat.getId(),
                cat.getEtiqueta(),
                g.getAmbito(),
                g.getNivelDificultad(),
                g.getMinutosEstimados() != null ? g.getMinutosEstimados() : 5,
                g.isRequiereTecnico(),
                g.getPalabrasClave() != null ? List.copyOf(g.getPalabrasClave()) : List.of(),
                g.getEquiposCompatibles() != null ? List.copyOf(g.getEquiposCompatibles()) : List.of(),
                g.getPrecauciones() != null ? List.copyOf(g.getPrecauciones()) : List.of(),
                pasosResp,
                g.getConteoUtil(),
                g.getConteoVisitas(),
                esUtilMi,
                g.getFechaActualizacion(),
                g.isRequiereTecnico(),
                g.getAutor() != null ? g.getAutor().getNombreVisible() : "Sistema",
                autorId,
                puedeEditar,
                g.getIdError(),
                g.getDescripcionProblema(),
                g.getSolucionTrabajo(),
                Boolean.TRUE.equals(g.getPublicado()),
                g.esPublica(),
                g.getFechaCreacion(),
                g.getUrlVideo(),
                adjuntosResp
        );
    }

    private AdjuntoRespuesta mapearAdjunto(GuiaAdjunto a) {
        return new AdjuntoRespuesta(
                a.getIdAdjunto(),
                a.getNombreOriginal(),
                a.getTipoMime(),
                a.getTamanoBytes(),
                a.getFechaSubida()
        );
    }

    @Override
    @Transactional
    public AdjuntoRespuesta subirAdjunto(Integer idGuia, MultipartFile archivo, ContextoActor ctx) {
        ErrorConocido g = repository.findById(idGuia)
                .orElseThrow(() -> new RecursoNoEncontradoException("Guía no encontrada: " + idGuia));
        validarPermisoEdicion(g, ctx);

        AlmacenamientoAdjuntosService.ArchivoGuardado guardado = almacenamientoAdjuntos.guardar(archivo);
        GuiaAdjunto entidad = GuiaAdjunto.builder()
                .guia(g)
                .nombreOriginal(guardado.nombreOriginal())
                .nombreArchivo(guardado.nombreArchivo())
                .tipoMime(guardado.tipoMime())
                .tamanoBytes(guardado.tamanoBytes())
                .fechaSubida(LocalDateTime.now(clock))
                .build();
        GuiaAdjunto persistido = adjuntoRepository.save(entidad);
        log.info("Adjunto '{}' agregado a guía {} por {}", guardado.nombreOriginal(), idGuia, ctx.correo());
        return mapearAdjunto(persistido);
    }

    @Override
    @Transactional
    public void eliminarAdjunto(Integer idGuia, Integer idAdjunto, ContextoActor ctx) {
        ErrorConocido g = repository.findById(idGuia)
                .orElseThrow(() -> new RecursoNoEncontradoException("Guía no encontrada: " + idGuia));
        validarPermisoEdicion(g, ctx);

        GuiaAdjunto adjunto = adjuntoRepository.findById(idAdjunto)
                .filter(a -> Objects.equals(a.getGuia().getIdError(), idGuia))
                .orElseThrow(() -> new RecursoNoEncontradoException("Adjunto no encontrado: " + idAdjunto));
        adjuntoRepository.delete(adjunto);
        almacenamientoAdjuntos.eliminar(adjunto.getNombreArchivo());
        log.info("Adjunto {} eliminado de guía {} por {}", idAdjunto, idGuia, ctx.correo());
    }

    @Override
    @Transactional(readOnly = true)
    public DescargaAdjunto descargarAdjunto(Integer idAdjunto, ContextoActor ctx) {
        GuiaAdjunto adjunto = adjuntoRepository.findById(idAdjunto)
                .orElseThrow(() -> new RecursoNoEncontradoException("Adjunto no encontrado: " + idAdjunto));
        ErrorConocido guia = adjunto.getGuia();
        if (!guia.esPublica() && (ctx == null || !ctx.esPersonalTecnico())) {
            throw new RecursoNoEncontradoException("Adjunto no encontrado: " + idAdjunto);
        }
        Resource recurso = almacenamientoAdjuntos.cargar(adjunto.getNombreArchivo());
        return new DescargaAdjunto(recurso, adjunto.getNombreOriginal(), adjunto.getTipoMime(), adjunto.getTamanoBytes());
    }

    @Override
    @Transactional
    public void cambiarEstadoPublicado(Integer id, boolean publicado, ContextoActor ctx) {
        ErrorConocido g = repository.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Guía no encontrada: " + id));
        validarPermisoEdicion(g, ctx);
        g.setPublicado(publicado);
        g.setFechaActualizacion(LocalDateTime.now(clock));
        repository.save(g);
        log.info("Guía {} estado publicado cambiado a {} por {}", id, publicado, ctx.correo());
    }

    private void validarPermisoEdicion(ErrorConocido guia, ContextoActor ctx) {
        if (ctx == null || ctx.correo() == null) {
            throw new NoAutorizadoException("Debe iniciar sesión para modificar guías.");
        }
        Usuario actor = usuarioRepository.findByCorreo(ctx.correo()).orElse(null);
        if (!puedeEditarGuia(guia, ctx, actor)) {
            throw new NoAutorizadoException(
                    "Solo el administrador o el autor de esta guía pueden modificarla o archivarla.");
        }
    }

    private boolean puedeEditarGuia(ErrorConocido guia, ContextoActor ctx, Usuario actor) {
        if (ctx == null) {
            return false;
        }
        if (ctx.esAdministrador()) {
            return true;
        }
        if (!ctx.esPersonalTecnico() || actor == null || guia.getAutor() == null) {
            return false;
        }
        return Objects.equals(guia.getAutor().getIdUsuario(), actor.getIdUsuario());
    }

}
