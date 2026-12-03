import { Routes } from '@angular/router';
import { AYUDA_PUBLICA_PROVIDERS } from './servicios/ayuda-publica.providers';

export const AYUDA_PUBLICA_ROUTES: Routes = [
  {
    path: '',
    providers: AYUDA_PUBLICA_PROVIDERS,
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./paginas/ayuda-publica-lista/ayuda-publica-lista.page').then(
            (m) => m.AyudaPublicaListaPage,
          ),
        title: 'Guías de ayuda rápida - Mesa de Ayuda HSMSI',
      },
      {
        path: ':articuloId',
        loadComponent: () =>
          import('./paginas/ayuda-publica-detalle/ayuda-publica-detalle.page').then(
            (m) => m.AyudaPublicaDetallePage,
          ),
        title: 'Guía de ayuda - Mesa de Ayuda HSMSI',
      },
    ],
  },
];
