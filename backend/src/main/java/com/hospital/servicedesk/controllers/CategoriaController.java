
package com.hospital.servicedesk.controllers;

import com.hospital.servicedesk.entities.Categoria;
import com.hospital.servicedesk.services.CategoriaService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/categorias")
@RequiredArgsConstructor
public class CategoriaController {

    private final CategoriaService categoriaService;

    public record CategoriaRequest(
            @NotBlank(message = "El nombre de la categoría es obligatorio") String nombre,
            Integer idPadre
    ) {}

    @GetMapping
    public ResponseEntity<List<Categoria>> getAllCategorias(@RequestParam(required = false) Boolean soloActivas) {
        return ResponseEntity.ok(categoriaService.getAllCategorias());
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    public ResponseEntity<Categoria> createCategoria(@Valid @RequestBody CategoriaRequest request) {
        Categoria categoria = categoriaService.createCategoria(request.nombre().trim(), request.idPadre());
        return new ResponseEntity<>(categoria, HttpStatus.CREATED);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    public ResponseEntity<Categoria> updateCategoria(@PathVariable Integer id, @Valid @RequestBody CategoriaRequest request) {
        Categoria categoria = categoriaService.updateCategoria(id, request.nombre().trim(), request.idPadre());
        return ResponseEntity.ok(categoria);
    }
}

