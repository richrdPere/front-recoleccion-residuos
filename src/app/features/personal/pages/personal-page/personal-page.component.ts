import { CommonModule, DatePipe, } from '@angular/common';
import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import Swal from 'sweetalert2';

// Directives
import { UppercaseDirective } from 'src/app/shared/directives/uppercase.directive';

// Service
import { PersonalService } from '../../services/personal.service';
import { UsuarioService } from 'src/app/features/usuarios/services/usuario.service';

// Interfaces
import { EstadoLaboralPersonal, PersonalOperativoData, PersonalPaginadoFilters, TipoContratoPersonal, TurnoPreferentePersonal } from '../../models/personal_operativo';
import { UsuarioSelectorItem } from 'src/app/features/usuarios/interfaces';

// Componentes
import { PersonalFormComponent } from '../components/personal-form/personal-form.component';
import { PersonalViewComponent } from '../components/personal-view/personal-view.component';
import { PersonalConductorPerfilComponent } from '../components/personal-conductor-perfil/personal-conductor-perfil.component';

@Component({
  selector: 'app-personal-page',
  imports: [
    DatePipe,
    FormsModule,
    CommonModule,
    UppercaseDirective,
    PersonalFormComponent,
    PersonalViewComponent,
    PersonalConductorPerfilComponent
  ],
  templateUrl: './personal-page.component.html',
  styles: ``,
})
export class PersonalPageComponent implements OnInit {

  // Personal
  personal: PersonalOperativoData[] = [];
  personal_id: number | null = null;
  isLoading = true;

  mostrarModal = false;
  mostrarModalView = false;
  modoEdicion = false;
  personalSeleccionado: any = null;

  searchTimeout: any;

  mostrarModalConductor = false;
  personalConductorId: number | string | null = null;

  // Search
  searchBusqueda: string = '';
  estadoLaboralBusqueda: EstadoLaboralPersonal | '' = '';
  tipoContratoBusqueda: TipoContratoPersonal | '' = '';

  // ============================================================
  // SELECTORES
  // ============================================================
  readonly tiposContrato: {
    value: TipoContratoPersonal;
    label: string;
  }[] = [
      {
        value: 'NOMBRADO',
        label: 'NOMBRADO',
      },
      {
        value: 'CONTRATADO',
        label: 'CONTRATADO',
      },
      {
        value: 'CAS',
        label: 'CAS',
      },
      {
        value: 'LOCADOR',
        label: 'LOCADOR',
      },
      {
        value: 'TERCERO',
        label: 'TERCERO',
      },
      {
        value: 'OTRO',
        label: 'OTRO',
      },
    ];

  readonly turnosPreferentes: {
    value: TurnoPreferentePersonal;
    label: string;
  }[] = [
      {
        value: 'MANANA',
        label: 'MAÑANA',
      },
      {
        value: 'TARDE',
        label: 'TARDE',
      },
      {
        value: 'NOCHE',
        label: 'NOCHE',
      },
      {
        value: 'ROTATIVO',
        label: 'ROTATIVO',
      },
    ];

  readonly estadosLaborales: {
    value: EstadoLaboralPersonal;
    label: string;
  }[] = [
      {
        value: 'ACTIVO',
        label: 'ACTIVO',
      },
      {
        value: 'VACACIONES',
        label: 'VACACIONES',
      },
      {
        value: 'DESCANSO_MEDICO',
        label: 'DESCANSO MEDICO',
      },
      {
        value: 'SUSPENDIDO',
        label: 'SUSPENDIDO',
      },
      {
        value: 'CESADO',
        label: 'CESADO',
      },
    ];

  // Paginado
  page = 1;
  limit = 5;
  totalItems = 0;
  totalPages = 0;
  currentPage = 1;

  pageSizeOptions = [5, 10, 20, 50];

  // Estado switch

  // Selectores
  usuariosDisponibles: UsuarioSelectorItem[] = [];

  constructor(
    private personalService: PersonalService,
    private usuarioService: UsuarioService,
    private cdr: ChangeDetectorRef,
  ) { }

  ngOnInit(): void {
    this.getPersonalPaginated();
    this.initUsuariosSinPersonal();
  }

  // ================================
  // Methods
  // ================================
  getPersonalPaginated() {
    const params: PersonalPaginadoFilters = {
      page: this.page,
      limit: this.limit,
      search: this.searchBusqueda,
      estado_laboral: this.estadoLaboralBusqueda || undefined,
      tipo_contrato: this.tipoContratoBusqueda || undefined,
    };

    this.isLoading = true;

    this.personalService.getPersonalPaginated(params)
      .pipe(
        finalize(() => {
          this.isLoading = false;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: (res) => {

          const paginacion = res.data;

          this.personal = paginacion.items;
          this.totalItems = paginacion.total;
          this.currentPage = paginacion.page;

          this.page = paginacion.page;
          this.limit = paginacion.limit;
          this.totalPages = paginacion.total_pages;
        },
        error: (err) => {
          console.error(err);
          this.isLoading = false;

          this.personal = [];
          this.totalItems = 0;
          this.totalPages = 0;
        }
      });
  }

  initUsuariosSinPersonal(): void {
    this.usuarioService.getUsuariosSinPersonal().subscribe({
      next: (response) => {
        this.usuariosDisponibles = response.success
          ? response.data
          : [];

        this.cdr.markForCheck();
      },

      error: (error) => {
        this.usuariosDisponibles = [];
        this.cdr.markForCheck();

        void Swal.fire({
          icon: 'error',
          title: 'No se pudieron cargar los usuarios',
          text: error?.error?.message ??
            error?.message ??
            'Intenta nuevamente.',
        });
      },
    });
  }

  // - Eliminar personal
  eliminarPersonal(personal: PersonalOperativoData) {
    Swal.fire({
      title: '¿Eliminar unidad?',
      text: `Se eliminará el personal con codigo ${personal.codigo_empleado}`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6'
    }).then((result) => {

      if (result.isConfirmed) {

        this.personalService.deletePersonalOperativo(personal.id_personal)
          .subscribe({
            next: () => {

              Swal.fire({
                icon: 'success',
                title: 'Personal eliminado',
                text: 'El personal fue eliminado correctamente',
                timer: 2000,
                showConfirmButton: false
              });

              this.getPersonalPaginated();
            },
            error: (err) => {

              console.error(err);

              Swal.fire({
                icon: 'error',
                title: 'Error',
                text: 'No se pudo eliminar el personal'
              });

            }
          });
      }
    });
  }

  // Editar personal
  editarPersonal(personal: PersonalOperativoData) {
    this.modoEdicion = true;
    this.personalSeleccionado = { ...personal };
    this.mostrarModal = true;
  }

  // Ver personal
  verPersonal(personal: PersonalOperativoData) {
    this.personal_id = personal.id_personal;
    this.mostrarModalView = true;
  }

  // - Sabe conducir
  abrirPerfilConductor(idPersonal: number | string): void {
    this.personalConductorId = idPersonal;
    this.mostrarModalConductor = true;
  }

  cerrarPerfilConductor(): void {
    this.mostrarModalConductor = false;
    this.personalConductorId = null;
  }



  // - CAMBIAR ESTADO
  cambiarEstado(personal: PersonalOperativoData) {

    // TODO:
    // this.personalService.changeEstadoPersonalOperativo(personal.id_personal, 'ACTIVO')
    //   .subscribe({
    //     next: (res) => {

    //       personal.estado = res.data.estado;

    //       Swal.fire({
    //         icon: 'success',
    //         title: res.message,
    //         timer: 1500,
    //         showConfirmButton: false
    //       });
    //     },
    //     error: (err) => console.error(err)
    //   });

  }

  // ================================
  // Helpers methods
  // ================================
  get hayFiltros(): boolean {
    return !!(
      this.searchBusqueda.trim() || this.tipoContratoBusqueda || this.estadoLaboralBusqueda
    );
  }

  getIconoUnidad(
    tipo: string | null | undefined,
  ): string {
    const tipoNormalizado = tipo?.trim().toUpperCase() ?? '';

    if (
      tipoNormalizado.includes('MOTO')
    ) {
      return 'fa-motorcycle';
    }

    return 'fa-truck-field-un';
  }
  onSearchChange() {
    clearTimeout(this.searchTimeout);

    this.searchTimeout = setTimeout(() => {
      this.page = 1;
      this.getPersonalPaginated();
    }, 300);
  }

  onPageSizeChange() {
    this.currentPage = 1; // vuelve a la primera página
  }

  onFiltroChange() {
    this.page = 1;
    this.getPersonalPaginated();
  }

  cambiarPagina(nuevaPagina: number) {
    if (nuevaPagina < 1 || nuevaPagina > this.totalPages) return;
    this.page = nuevaPagina;
    this.getPersonalPaginated();
  }

  cambiarLimite() {
    this.limit = Number(this.limit);
    this.page = 1;
    this.getPersonalPaginated();
  }

  onPersonalGuardado(): void {
    clearTimeout(this.searchTimeout);

    if (!this.modoEdicion) {
      // Mostrar los registros recientes después de crear.
      this.page = 1;
      this.currentPage = 1;

      this.searchBusqueda = '';
      this.estadoLaboralBusqueda = '';
      this.tipoContratoBusqueda = '';
    }

    this.getPersonalPaginated();
    this.initUsuariosSinPersonal();
  }


  // getTipoIcon(
  //   tipo: TipoVehiculo,
  // ): string {
  //   const icons:
  //     Record<TipoVehiculo, string> = {
  //     CAMION_COMPACTADOR:
  //       'fa-truck',

  //     CAMION_BARANDA:
  //       'fa-truck-pickup',

  //     CAMION_VOLQUETE:
  //       'fa-truck-moving',

  //     MOTOFURGON:
  //       'fa-motorcycle',

  //     OTRO:
  //       'fa-car-side',
  //   };

  //   return icons[tipo] ??
  //     'fa-truck';
  // }


  getEstadoOperativoClass(estado: string): {
    label: string;
    class: string;
  } {
    const map: Record<string, {
      label: string;
      class: string;
    }> = {
      DISPONIBLE: {
        label: 'DISPONIBLE',
        class: 'badge-info'
      },
      ASIGNADO: {
        label: 'ASIGNADO',
        class: 'badge-primary'
      },
      EN_RUTA: {
        label: 'ASIGNADO',
        class: 'badge-success'
      },
      EN_MANTENIMIENTO: {
        label: 'MANTENIMIENTO',
        class: 'badge-accent'
      },
      FUERA_DE_SERVICIO: {
        label: 'FUERA_DE_SERVICIO',
        class: 'badge-error'
      }
    };

    return map[estado] || {
      label: estado,
      class: 'badge-neutral'
    };
  }

  obtenerClaseContrato(tipo: string | null | undefined): string {
    switch (tipo) {
      case 'NOMBRADO':
        return 'badge-primary';

      case 'CONTRATADO':
        return 'badge-info';

      case 'CAS':
        return 'badge-success';

      case 'LOCADOR':
        return 'badge-warning';

      case 'TERCERO':
        return 'badge-secondary';

      case 'OTRO':
        return 'badge-neutral';

      default:
        return 'badge-ghost';
    }
  }

  obtenerNombreContrato(tipo: string | null | undefined): string {
    switch (tipo) {
      case 'NOMBRADO':
        return 'Nombrado';

      case 'CONTRATADO':
        return 'Contratado';

      case 'CAS':
        return 'CAS';

      case 'LOCADOR':
        return 'Locador';

      case 'TERCERO':
        return 'Tercero';

      case 'OTRO':
        return 'Otro';

      default:
        return 'Sin especificar';
    }
  }

  limpiarFiltros(): void {
    this.searchBusqueda = '';
    this.estadoLaboralBusqueda = '';
    this.tipoContratoBusqueda = '';
    this.page = 1;

    this.getPersonalPaginated();
  }

  // ================================
  // Modales methods
  // ================================
  abrirModal() {
    this.modoEdicion = false;
    this.personalSeleccionado = null;

    this.initUsuariosSinPersonal();

    this.mostrarModal = true;
  }

  cerrarModal() {
    this.mostrarModal = false;
  }

  cerrarModalInfo() {
    this.mostrarModalView = false;
    this.personal_id = null;
  }
}
