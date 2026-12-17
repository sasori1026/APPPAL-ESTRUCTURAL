import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { ModuleCantidades } from './components/module-cantidades';
import { ModuleRendimientos } from './components/module-rendimientos';
import { ModuleSectorizacion } from './components/module-sectorizacion';
import { ModuleSuministros } from './components/module-suministros';
import { ModuleTenores } from './components/module-tenores';
import { ResumenEjecutivo } from './components/resumen-ejecutivo';
import { SequenceGanttRisk } from './components/sequence-gantt-risk';
import { SyncModal } from './components/sync-modal';
import { ModuleId } from './models/structural.models';
import { StructuralStoreService } from './services/structural-store.service';

interface NavItem {
  id: ModuleId;
  code: string;
  label: string;
  icon: string;
}

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatIconModule,
    ResumenEjecutivo,
    SequenceGanttRisk,
    ModuleSectorizacion,
    ModuleCantidades,
    ModuleTenores,
    ModuleRendimientos,
    ModuleSuministros,
    SyncModal,
  ],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  readonly store = inject(StructuralStoreService);
  readonly mobileNavOpen = signal<boolean>(false);

  readonly navItems: NavItem[] = [
    { id: 'resumen', code: '00', label: 'Resumen Ejecutivo', icon: 'dashboard' },
    { id: 'secuencia', code: 'CPM', label: 'Gantt CPM y Riesgos', icon: 'view_timeline' },
    { id: 'sectorizacion', code: 'M1', label: 'Sectorización y Nomenclatura', icon: 'grid_view' },
    { id: 'cantidades', code: 'M2', label: 'Cantidades, CAD y Formaleta', icon: 'calculate' },
    { id: 'tenores', code: 'M3', label: 'Tenores por Subsistema', icon: 'analytics' },
    { id: 'rendimientos', code: 'M4', label: 'Rendimientos de Ejecución', icon: 'speed' },
    { id: 'suministros', code: 'M5', label: 'Programa de Suministros', icon: 'local_shipping' },
  ];

  selectNav(id: ModuleId): void {
    this.store.setModule(id);
    this.mobileNavOpen.set(false);
  }

  onSearchInput(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.store.setSearch(val);
  }

  clearSearch(): void {
    this.store.setSearch('');
  }
}
