SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;

-- ============================================================================
-- Migración V1.16: Columna indicacion_recojo y alineación de área del préstamo #1
-- con Emergencia Admisión (id_area = 1011) donde reside su usuario receptor.
-- ============================================================================
IF COL_LENGTH('dbo.prestamo_equipo', 'indicacion_recojo') IS NULL
BEGIN
    ALTER TABLE dbo.prestamo_equipo ADD indicacion_recojo NVARCHAR(300) NULL;
END;

IF EXISTS (SELECT 1 FROM dbo.area WHERE id_area = 1011)
   AND EXISTS (SELECT 1 FROM dbo.prestamo_equipo WHERE id_prestamo = 1 AND id_area_destino = 3)
BEGIN
    UPDATE dbo.prestamo_equipo
    SET id_area_destino = 1011
    WHERE id_prestamo = 1 AND id_area_destino = 3;
END;
