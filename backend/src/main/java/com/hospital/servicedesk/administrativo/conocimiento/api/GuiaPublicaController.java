package com.hospital.servicedesk.administrativo.conocimiento.api;

import com.hospital.servicedesk.administrativo.conocimiento.aplicacion.GuiaSolucionService;
import com.hospital.servicedesk.administrativo.conocimiento.dto.GuiaDTOs.ConteoCategoriaRespuesta;
import com.hospital.servicedesk.administrativo.conocimiento.dto.GuiaDTOs.GuiaRespuesta;
import com.hospital.servicedesk.dtos.PaginaRespuesta;
import com.hospital.servicedesk.entities.AmbitoGuia;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Portal público de consulta rápida sin autenticación.
 * Expone exclusivamente guías publicadas con ámbito PUBLICO_ASISTENCIAL.
 */
@RestController
@RequestMapping("/api/publico/guias")
@RequiredArgsConstructor
public class GuiaPublicaController {

    private final GuiaSolucionService service;

    @GetMapping
    public PaginaRespuesta<GuiaRespuesta> buscar(
            @RequestParam(required = false) String texto,
            @RequestParam(required = false) Integer categoriaId,
            @RequestParam(defaultValue = "0") int pagina,
            @RequestParam(defaultValue = "20") int tamano) {
        return service.buscar(texto, categoriaId, AmbitoGuia.PUBLICO_ASISTENCIAL, true, pagina, tamano, null);
    }

    @GetMapping("/destacadas")
    public List<GuiaRespuesta> destacadas(@RequestParam(defaultValue = "6") int limite) {
        return service.destacadas(limite, null);
    }

    @GetMapping("/conteos-categoria")
    public List<ConteoCategoriaRespuesta> contarPorCategoria() {
        return service.contarPorCategoria(null);
    }

    @GetMapping("/{id}")
    public GuiaRespuesta obtener(@PathVariable Integer id) {
        return service.obtener(id, null);
    }
}
