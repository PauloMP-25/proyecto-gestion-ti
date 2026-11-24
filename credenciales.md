# Cuentas y Credenciales de Prueba — Mesa de Ayuda HSMSI
**Hospital Santa María del Socorro - Ica (HSMSI)**

Este documento contiene la lista oficial de cuentas activas en la base de datos SQL Server (`db_servicedesk`). Puedes iniciar sesión usando el **Correo Electrónico** o el **Nombre de Usuario**.

---

## 🔑 Resumen de Contraseñas por Perfil

| Perfil / Rol | Contraseña Única | Ámbito de Acción |
| :--- | :---: | :--- |
| **Administrador / Ingeniero TI** | `admin123` | Control total, asignación, escalamiento, SLA y métricas de gestión |
| **Practicante de Soporte TI** | `practicante123` | Atención operativa de tickets, préstamos y diagnóstico técnico |
| **Personal Asistencial / Administrativo** | `hospital123` | Portal asistencial, reporte rápido de tickets y seguimiento de solicitudes |

---

## 🧪 Guía Rápida de Prueba Cruzada (2 Navegadores)

1. **Navegador A (Ventana Normal - Personal Asistencial):**
   * URL de Login: `http://localhost:4200/auth/login`
   * Correo: `mquispe@hsmsi.gob.pe` (o usuario: `dr.emergencia`)
   * Contraseña: `hospital123`
   * Dirígete a **Nueva Solicitud** (`/solicitudes/nuevo`) y reporta una falla (ej: *"Impresora térmica trabada"*).

2. **Navegador B (Ventana Incógnito - Administrador TI):**
   * URL de Login: `http://localhost:4200/auth/login`
   * Correo: `pmendoza@hsmsi.gob.pe` (o usuario: `admin`)
   * Contraseña: `admin123`
   * Abre el **Panel de Control** (`/panel-control`) y **Gestión de Solicitudes** (`/incidentes`) para ver el ticket reflejado en tiempo real.

---

## 📋 Directorio Maestro de Cuentas y Correos

### 1. Equipo de Informática y Soporte Técnico (Piso 2)

| Correo Electrónico (Login) | Usuario | Contraseña | Rol en Sistema | Nombre Completo | Cargo / Función |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `pmendoza@hsmsi.gob.pe` | `admin` | `admin123` | `ADMINISTRADOR` | Paulo Mendoza Pérez | Coordinador de TI |
| `framos@hsmsi.gob.pe` | `ing.fabrizio` | `admin123` | `ADMINISTRADOR` | Fabrizio Ramos Silva | Ingeniero de Sistemas |
| `chuaman@hsmsi.gob.pe` | `practicante` | `practicante123` | `PRACTICANTE` | Carlos Huamán Soto | Practicante Soporte (Mañana) |
| `lalva@hsmsi.gob.pe` | `practicante2` | `practicante123` | `PRACTICANTE` | Luis Alva Vega | Practicante Soporte (Tarde) |

---

### 2. Personal Asistencial — Piso 1 (Emergencia, Admisión y Servicios Centrales)

| Correo Electrónico (Login) | Usuario | Contraseña | Nombre Completo | Área Hospitalaria | Piso | Criticidad |
| :--- | :--- | :---: | :--- | :--- | :---: | :---: |
| `mquispe@hsmsi.gob.pe` | `dr.emergencia` | `hospital123` | Dr. Marcos Quispe Gutiérrez | Emergencia Admisión | Piso 1 | **P1 (Crítica)** |
| `medico@hospital.gob.pe` | `medico` | `hospital123` | Dra. Rosa Mendoza Quispe | Emergencia Admisión | Piso 1 | **P1 (Crítica)** |
| `ctorres@hsmsi.gob.pe` | `lic.triaje.emg` | `hospital123` | Lic. Carmen Torres Morales | Triaje Emergencia | Piso 1 | **P1 (Crítica)** |
| `jdiaz@hsmsi.gob.pe` | `farm.emergencia` | `hospital123` | Q.F. José Díaz Peña | Farmacia Emergencia | Piso 1 | **P1 (Crítica)** |
| `eramos@hsmsi.gob.pe` | `sis.emergencia` | `hospital123` | Srta. Elena Ramos Benavides | SIS Emergencia | Piso 1 | **P1 (Crítica)** |
| `aflores@hsmsi.gob.pe` | `dra.pediatria` | `hospital123` | Dra. Ana Flores Córdova | Pediatría | Piso 1 | P2 (Alta) |
| `jperez@hsmsi.gob.pe` | `obst.materno` | `hospital123` | Obst. Juana Pérez Rojas | Materno 1 | Piso 1 | **P1 (Crítica)** |
| `rsanchez@hsmsi.gob.pe` | `dr.medicina1` | `hospital123` | Dr. Roberto Sánchez Luján | Medicina 1 | Piso 1 | P2 (Alta) |
| `wcueva@hsmsi.gob.pe` | `dr.traumato` | `hospital123` | Dr. Walter Cueva Meza | Traumatología | Piso 1 | P2 (Alta) |
| `pgomez@hsmsi.gob.pe` | `lic.admision` | `hospital123` | Sra. Patricia Gómez Castro | Admisión Central y Triaje | Piso 1 | P2 (Alta) |
| `mcastro@hsmsi.gob.pe` | `qf.farmacia.cen` | `hospital123` | Q.F. Manuel Castro Vilca | Farmacia Central | Piso 1 | P2 (Alta) |
| `jortiz@hsmsi.gob.pe` | `lic.laboratorio` | `hospital123` | Lic. Javier Ortiz Palomino | Laboratorio Clínico y Banco de Sangre | Piso 1 | P2 (Alta) |
| `mvega@hsmsi.gob.pe` | `cajera.central` | `hospital123` | Srta. Mónica Vega Ríos | Caja | Piso 1 | P3 (Media) |

---

### 3. Personal Asistencial — Piso 2 (Consultorios Externos y Especialidades)

| Correo Electrónico (Login) | Usuario | Contraseña | Nombre Completo | Área Hospitalaria | Piso | Criticidad |
| :--- | :--- | :---: | :--- | :--- | :---: | :---: |
| `gsolis@hsmsi.gob.pe` | `lic.triaje.p2` | `hospital123` | Lic. Gloria Solís Napa | Triaje Principal | Piso 2 | **P1 (Crítica)** |
| `azevallos@hsmsi.gob.pe` | `dr.cardiologia` | `hospital123` | Dr. Alberto Zevallos Ramos | Cardiología | Piso 2 | **P1 (Crítica)** |
| `rpalacios@hsmsi.gob.pe` | `cd.dental` | `hospital123` | C.D. Raúl Palacios Barrientos | Dental Adultos | Piso 2 | P3 (Media) |
| `gmorales@hsmsi.gob.pe` | `dr.quirofano` | `hospital123` | Dr. Gabriel Morales Chauca | Centro Quirúrgico | Piso 2 | **P1 (Crítica)** |
| `rhuaccachi@hsmsi.gob.pe` | `mesa.partes` | `hospital123` | Sra. Rocío Huaccachi Gómez | Mesa de Partes | Piso 2 | P3 (Media) |

---

### 4. Personal Administrativo y Jefaturas — Piso 4

| Correo Electrónico (Login) | Usuario | Contraseña | Nombre Completo | Área Hospitalaria | Piso | Criticidad |
| :--- | :--- | :---: | :--- | :--- | :---: | :---: |
| `jhuaman@hsmsi.gob.pe` | `dir.ejecutiva` | `hospital123` | Dr. Jorge Huamán Guillén | Dirección Ejecutiva | Piso 4 | P4 (Baja) |
| `cvillanueva@hsmsi.gob.pe` | `adm.hospital` | `hospital123` | Lic. Claudia Villanueva Paz | Oficina de Administración | Piso 4 | P4 (Baja) |
| `dcastillo@hsmsi.gob.pe` | `jefe.logistica` | `hospital123` | Lic. Daniel Castillo Prado | Logística y Abastecimiento | Piso 4 | P4 (Baja) |

---

*Nota:* Para iniciar sesión en la pantalla de acceso puedes ingresar tanto el **Correo Electrónico** como el **Nombre de Usuario**.
