import { RolUsuario } from '../../modelos/rol.enum';
import { SeccionMenu } from './menu.model';

export const MENU_POR_ROL: Record<RolUsuario, readonly SeccionMenu[]> = {
  [RolUsuario.USUARIO_FINAL]: [
    {
      encabezado: 'Atención Asistencial',
      items: [
        { titulo: 'Inicio', ruta: '/portal', icono: 'home', exacto: true },
        { titulo: 'Nueva solicitud', ruta: '/solicitudes/nuevo', icono: 'add_circle' },
        { titulo: 'Mis solicitudes', ruta: '/portal/mis-solicitudes', icono: 'receipt_long' },
        { titulo: 'Ayuda rápida', ruta: '/portal/ayuda', icono: 'live_help' },
      ],
    },
  ],

  [RolUsuario.PRACTICANTE]: [
    {
      encabezado: 'Mesa de Ayuda (Mi Turno)',
      items: [
        { titulo: 'Mi turno', ruta: '/mi-turno', icono: 'schedule' },
        { titulo: 'Consulta rápida', ruta: '/mi-turno/consulta', icono: 'search' },
        { titulo: 'Nueva solicitud', ruta: '/solicitudes/nuevo', icono: 'add_circle' },
        { titulo: 'Bandeja', ruta: '/incidentes/bandeja', icono: 'inbox' },
        {
          titulo: 'Críticos P1',
          ruta: '/incidentes/criticos',
          icono: 'warning',
          badge: 'STAT',
          badgeTipo: 'peligro',
        },
        { titulo: 'Metas y Tiempos', ruta: '/sla/metricas', icono: 'timer' },
        { titulo: 'Préstamos', ruta: '/prestamos', icono: 'swap_horiz' },
        { titulo: 'Guías y Soluciones', ruta: '/administracion/conocimiento', icono: 'menu_book' },
        { titulo: 'Panel de control', ruta: '/panel-control', icono: 'dashboard', exacto: true },
      ],
    },
  ],

  [RolUsuario.ADMINISTRADOR]: [
    {
      encabezado: 'Operaciones',
      items: [
        { titulo: 'Panel de control', ruta: '/panel-control', icono: 'dashboard', exacto: true },
        { titulo: 'Bandeja de tickets', ruta: '/incidentes/bandeja', icono: 'inbox' },
        {
          titulo: 'Críticos P1',
          ruta: '/incidentes/criticos',
          icono: 'warning',
          badge: 'STAT',
          badgeTipo: 'peligro',
        },
      ],
    },
    {
      encabezado: 'Administración Hospitalaria',
      items: [
        { titulo: 'Áreas', ruta: '/administracion/areas', icono: 'apartment' },
        { titulo: 'Personal', ruta: '/administracion/personal', icono: 'group' },
        { titulo: 'Equipos y Red', ruta: '/administracion/equipos', icono: 'devices' },
        { titulo: 'Préstamos', ruta: '/prestamos', icono: 'swap_horiz' },
      ],
    },
    {
      encabezado: 'Gestión Institucional',
      items: [
        { titulo: 'Cambios', ruta: '/administracion/cambios', icono: 'change_circle' },
        { titulo: 'Guías y Soluciones', ruta: '/administracion/conocimiento', icono: 'menu_book' },
        { titulo: 'Metas y Tiempos', ruta: '/sla/metricas', icono: 'timer' },
        { titulo: 'Configuración', ruta: '/sla/configuracion', icono: 'settings' },
      ],
    },
  ],
};
