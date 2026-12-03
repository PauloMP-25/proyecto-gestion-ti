package com.hospital.servicedesk.repositories;

import com.hospital.servicedesk.entities.PrestamoEquipo;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Set;

@Repository
public interface PrestamoEquipoRepository extends JpaRepository<PrestamoEquipo, Integer> {

    @Query("SELECT p FROM PrestamoEquipo p LEFT JOIN FETCH p.elementoConfiguracion LEFT JOIN FETCH p.areaDestino LEFT JOIN FETCH p.ticket LEFT JOIN FETCH p.usuarioTecnico ORDER BY p.fechaPrestamo DESC")
    List<PrestamoEquipo> findAllConRelaciones();

    @Query("""
            SELECT p FROM PrestamoEquipo p
            LEFT JOIN FETCH p.elementoConfiguracion
            LEFT JOIN FETCH p.areaDestino
            LEFT JOIN FETCH p.usuarioReceptor
            WHERE p.fechaDevolucion IS NULL
              AND p.fechaAvisoRecojo IS NOT NULL
              AND ((:idArea IS NOT NULL AND p.areaDestino.idArea = :idArea)
                   OR (:idUsuario IS NOT NULL AND p.usuarioReceptor.idUsuario = :idUsuario))
            ORDER BY p.fechaAvisoRecojo DESC
            """)
    List<PrestamoEquipo> findAvisosRecojoParaUsuario(@Param("idArea") Integer idArea, @Param("idUsuario") Integer idUsuario);

    boolean existsByElementoConfiguracion_IdCiAndFechaDevolucionIsNull(Integer idCi);

    List<PrestamoEquipo> findByFechaDevolucionIsNull();

    @Query("SELECT DISTINCT p.elementoConfiguracion.idCi FROM PrestamoEquipo p WHERE p.fechaDevolucion IS NULL")
    Set<Integer> findIdsCiEnPrestamoActivo();
}
