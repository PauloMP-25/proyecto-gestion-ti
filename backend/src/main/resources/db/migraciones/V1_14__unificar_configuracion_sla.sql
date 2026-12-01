-- =============================================================================
-- V1_14: Unificar configuracion_sla como única fuente de verdad (ALTA-05)
-- Motivo: Eliminar filas duplicadas con prioridad_resultante 'P1'..'P4' que
-- entraban en conflicto con las 9 combinaciones canónicas (impacto, urgencia)
-- leídas por PoliticaCompromisoAtencion.
-- =============================================================================
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.configuracion_sla', 'U') IS NOT NULL
BEGIN
    -- Si existen filas duplicadas con P1..P4, trasladar sus tiempos a las filas canónicas antes de depurar
    UPDATE c
    SET c.minutos_respuesta = dup.minutos_respuesta,
        c.minutos_resolucion = dup.minutos_resolucion
    FROM dbo.configuracion_sla c
    INNER JOIN dbo.configuracion_sla dup
        ON (
            (c.prioridad_resultante = 'CRITICA' AND dup.prioridad_resultante = 'P1')
            OR (c.prioridad_resultante = 'ALTA' AND dup.prioridad_resultante = 'P2')
            OR (c.prioridad_resultante = 'MEDIA' AND dup.prioridad_resultante = 'P3')
            OR (c.prioridad_resultante = 'BAJA' AND dup.prioridad_resultante = 'P4')
        );

    DELETE FROM dbo.configuracion_sla
    WHERE prioridad_resultante IN ('P1', 'P2', 'P3', 'P4');
END
GO
