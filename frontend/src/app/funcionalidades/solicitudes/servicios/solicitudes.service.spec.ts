import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { SolicitudesService } from './solicitudes.service';
import { TicketsService } from '../../../compartido/servicios/tickets/tickets.service';

describe('SolicitudesService', () => {
  let service: SolicitudesService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: TicketsService,
          useValue: {
            listarPanelControl: () => of([]),
            listar: () => of({ contenido: [], totalElementos: 0 }),
          },
        },
      ],
    });
    service = TestBed.inject(SolicitudesService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
