import { Provider } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { AyudaPublicaApi } from './ayuda-publica.api';
import { AyudaPublicaHttp } from './ayuda-publica.http';
import { AyudaPublicaMock } from './ayuda-publica.mock';

export const AYUDA_PUBLICA_PROVIDERS: Provider[] = [
  {
    provide: AyudaPublicaApi,
    useClass: environment.usarMocks ? AyudaPublicaMock : AyudaPublicaHttp,
  },
];
