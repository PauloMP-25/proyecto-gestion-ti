# Orden de Ejecución de Scripts SQL — SQL Server 2022 (`db_servicedesk`)

> **Nota arquitectónica:** El proyecto genera el esquema base mediante Hibernate (`spring.jpa.hibernate.ddl-auto=update`) y aplica los scripts SQL versionados de forma manual y ordenada en `backend/src/main/resources/db/migraciones/`.

## Requisitos previos
1. Contenedor Docker `bd_sqlserver` en ejecución en el puerto `1433` y base de datos `db_servicedesk` creada.
2. Arrancar el backend Spring Boot al menos una vez para que Hibernate cree las tablas JPA base.

## Orden estricto de ejecución (`sqlcmd`)

| Orden | Script | Propósito |
| :---: | :--- | :--- |
| 1 | `V1_1__gestion_areas_personal_equipos.sql` | Columnas de gestión de áreas, grados profesionales y equipos. |
| 2 | `V1_2__poblar_areas_reales_hsmsi.sql` | Catálogo real de áreas y pisos del Hospital Santa María del Socorro. |
| 3 | `V1_3__poblar_sla_y_categorias_reales_hsmsi.sql` | Matriz oficial de compromisos de atención y categorías hospitalarias. |
| 4 | `V1_4__poblar_usuarios_reales_hsmsi.sql` | Personal de prueba con hashes BCrypt por perfil. |
| 5 | `V1_5__poblar_equipos_catalogo_reales_hsmsi.sql` | Equipos asistenciales, impresoras y activos de red del hospital. |
| 6 | `V1_6__solicitudes_cambio.sql` | Tablas de solicitudes de cambio técnico y correlativos. |
| 7 | `V1_7__centro_soluciones_guias.sql` | Ampliación de `error_conocido`, pasos, precauciones y votos. |
| 8 | `V1_8__auditoria_y_compromisos.sql` | Columnas de auditoría de tickets y compromisos de atención. |
| 9 | `V1_9__semillas_equipos_red_y_guias.sql` | Guías semilla públicas e internas para el Centro de Soluciones. |
| 10 | `V1_10__poblar_ips_red_hospitalaria.sql` | Direcciones IP hospitalarias y mapeo inicial de desarrollo. |
| 11 | `V1_11__indices_optimizacion_rendimiento.sql` | Índices de rendimiento y unicidad de préstamos activos (transaccional e idempotente). |
| 12 | `V1_12__concurrencia_categoria_y_adjuntos.sql` | Concurrencia optimista (`version`), `id_categoria`, `fecha_limite_respuesta`, `ip_origen(45)`, `nivel_soporte` y adjuntos/videos en guías. |

## Comando de referencia (`sqlcmd` en Docker)

```bash
docker cp backend/src/main/resources/db/migraciones/V1_11__indices_optimizacion_rendimiento.sql bd_sqlserver:/tmp/
docker exec bd_sqlserver /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$DB_PASSWORD" -d db_servicedesk -C -i /tmp/V1_11__indices_optimizacion_rendimiento.sql
```
