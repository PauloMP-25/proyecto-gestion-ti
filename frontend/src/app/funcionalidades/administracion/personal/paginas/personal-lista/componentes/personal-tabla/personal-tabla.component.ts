import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import { PersonalItem } from '../../../../modelos/personal.model';
import { ColumnaTabla, TablaAdministracionComponent } from '../../../../../../../compartido/ui/organismos/tabla-administracion/tabla-administracion.component';
import { GradoProfesional, GRADOS_PROFESIONALES } from '../../../../../../../compartido/catalogos/grado-profesional.enum';

@Component({
  selector: 'app-personal-tabla',
  standalone: true,
  imports: [TablaAdministracionComponent],
  templateUrl: './personal-tabla.component.html',
  styleUrl: './personal-tabla.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PersonalTablaComponent {
  readonly personal = input.required<readonly PersonalItem[] | PersonalItem[]>();
  readonly cargando = input<boolean>(false);
  readonly vacio = input<boolean>(false);

  // Paginación (15 datos máximo)
  readonly pagina = input<number>(0);
  readonly totalElementos = input<number>(0);
  readonly totalPaginas = input<number>(1);
  readonly alCambiarPagina = output<number>();

  readonly busqueda = model<string>('');

  readonly alEditar = output<PersonalItem>();
  readonly alRestablecer = output<PersonalItem>();
  readonly alToggleActivo = output<PersonalItem>();
  readonly alRegistrar = output<void>();

  readonly columnas: readonly ColumnaTabla[] = [
    { campo: 'nombreVisible', titulo: 'Colaborador(a)' },
    { campo: 'nombreArea', titulo: 'Área hospitalaria' },
    { campo: 'nombreUsuario', titulo: 'Usuario' },
    { campo: 'correo', titulo: 'Correo' },
    { campo: 'rol', titulo: 'Perfil' },
    { campo: 'estado', titulo: 'Estado de cuenta', ancho: '130px', alineacion: 'centro' },
  ];

  nombreConGrado(p: PersonalItem): string {
    const nombreBase = `${p.nombre || ''} ${p.apellidos || ''}`.trim() || p.nombreCompleto || p.nombreVisible || '';
    if (/^(Dr\.|Dra\.|Lic\.|Enf\.|Téc\.|Tec\.|Mg\.|Q\.F\.|Obst\.|Ing\.)\s+/i.test(nombreBase)) {
      return nombreBase;
    }
    if (p.nombreVisible && /^(Dr\.|Dra\.|Lic\.|Enf\.|Téc\.|Tec\.|Mg\.|Q\.F\.|Obst\.|Ing\.)\s+/i.test(p.nombreVisible)) {
      return p.nombreVisible;
    }
    const opcion = GRADOS_PROFESIONALES.find(g => g.codigo === p.grado);
    if (opcion?.prefijo) {
      if (/^(Dr\.|Dra\.|Lic\.|Enf\.|Téc\.|Tec\.|Mg\.|Q\.F\.|Obst\.|Ing\.)\s+/i.test(nombreBase)) {
        return nombreBase;
      }
      return `${opcion.prefijo} ${nombreBase}`;
    }
    return nombreBase;
  }
}
