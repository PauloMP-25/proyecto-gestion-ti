-- ============================================================================
-- Migración V1.15: Persistir el anexo de contacto propio de cada ticket
-- ============================================================================
IF COL_LENGTH('dbo.ticket', 'anexo_contacto') IS NULL
BEGIN
    ALTER TABLE dbo.ticket ADD anexo_contacto VARCHAR(50) NULL;
END;
