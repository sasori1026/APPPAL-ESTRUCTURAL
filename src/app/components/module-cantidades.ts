import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Point2D, RegionPolygon3D } from '../models/structural.models';
import { StructuralStoreService } from '../services/structural-store.service';

interface BoardCatalogItem {
  id: string;
  name: string;
  phiMn: number;
  phiVn: number;
  ei: number;
  thicknessM: number;
}

interface PropCatalogItem {
  id: string;
  code: string;
  name: string;
  minH: number;
  maxH: number;
  fixedCapacityKg?: number;
  tiers: { maxH: number; capacityKg: number }[];
}

const TABLEROS: BoardCatalogItem[] = [
  { id: 'fenolico_18_clase', name: 'Tablero Fenólico 18 mm (Clase ACI 347)', phiMn: 0.45, phiVn: 6.5, ei: 2.8, thicknessM: 0.018 },
  { id: 'triplex_18', name: 'Triplex Fenólico 18 mm (Estándar)', phiMn: 0.65, phiVn: 5.8, ei: 3.6, thicknessM: 0.018 },
  { id: 'triplex_21', name: 'Triplex Fenólico 21 mm', phiMn: 0.88, phiVn: 7.0, ei: 5.5, thicknessM: 0.021 },
  { id: 'metalico', name: 'Tablero Metálico / Outinord Estructural', phiMn: 1.4, phiVn: 12.0, ei: 9.0, thicknessM: 0.025 },
];

const PARALES: PropCatalogItem[] = [
  { id: 'pdf_64007', code: '64007', name: 'Puntal 1.5 m (Cód. 64007)', minH: 1.0, maxH: 1.5, tiers: [{ maxH: 1.0, capacityKg: 1500 }, { maxH: 1.5, capacityKg: 1300 }] },
  { id: 'pdf_64003', code: '64003', name: 'Puntal 3.0 m (Cód. 64003)', minH: 1.8, maxH: 3.1, tiers: [{ maxH: 1.8, capacityKg: 2200 }, { maxH: 2.4, capacityKg: 1900 }, { maxH: 3.1, capacityKg: 1300 }] },
  { id: 'pdf_64005', code: '64005', name: 'Puntal 4.0 m (Cód. 64005)', minH: 2.45, maxH: 4.0, tiers: [{ maxH: 2.45, capacityKg: 1750 }, { maxH: 3.2, capacityKg: 1200 }, { maxH: 4.0, capacityKg: 870 }] },
  { id: 'torre_pesada', code: 'TORRE', name: 'Torre de Cimbra (Carga Pesada)', minH: 1.0, maxH: 12.0, fixedCapacityKg: 5000, tiers: [{ maxH: 12.0, capacityKg: 5000 }] },
];

@Component({
  selector: 'app-module-cantidades',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-slate-900 border border-slate-800">
        <div>
          <h2 class="text-lg font-semibold text-slate-100">
            Módulo 2: Cantidades de Obra, Memorias de Cálculo y Dibujos Técnicos
          </h2>
          <p class="text-xs text-slate-400 mt-0.5">
            Consolidado 4,973.96 m³ · 318,032.92 kg Acero · 40 Pilas @ 22m (39 con campana) · 44 Vigas VF · 20 Losas · Mallas D-106/D-84
          </p>
        </div>

        <div class="inline-flex flex-wrap p-1 bg-slate-950 border border-slate-800 rounded-lg gap-1">
          <button
            type="button"
            (click)="section.set('maestro')"
            class="px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap"
            [class]="section() === 'maestro' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-100'"
          >
            Consolidado Maestro (7)
          </button>
          <button
            type="button"
            (click)="section.set('subestructura')"
            class="px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap"
            [class]="section() === 'subestructura' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-100'"
          >
            2.1 Subestructura y Verticales
          </button>
          <button
            type="button"
            (click)="section.set('superestructura')"
            class="px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap"
            [class]="section() === 'superestructura' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-100'"
          >
            2.2 Superestructura y Mallas CAD
          </button>
          <button
            type="button"
            (click)="section.set('formaleta')"
            class="px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap"
            [class]="section() === 'formaleta' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-100'"
          >
            2.3 Formaletería (FormaLosa)
          </button>
        </div>
      </div>

      <!-- 2.0 CONSOLIDADO MAESTRO (7 CAPITULOS) -->
      @if (section() === 'maestro') {
        <div class="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
          <div class="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-sm font-semibold text-slate-100">
              Consolidado Maestro de Cantidades por Capítulo Estructural (Torre 1 Montaña)
            </h3>
            <span class="text-xs font-mono text-emerald-400">
              4,973.96 m³ · 318,032.92 kg · 63.94 kg/m³ · Base Habitable 12,255.00 m²
            </span>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-xs border-collapse">
              <thead class="bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th class="py-2.5 px-3 text-left font-semibold">Sistema</th>
                  <th class="py-2.5 px-3 text-left font-semibold">Capítulo / Elemento</th>
                  <th class="py-2.5 px-3 text-left font-semibold">f'c</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Concreto (m³)</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Acero (kg)</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Tenor (kg/m³)</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Concreto/m²</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Acero/m²</th>
                  <th class="py-2.5 px-3 text-left font-semibold">Notas Técnicas</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/80">
                @for (ch of visibleMasterChapters(); track ch.element) {
                  <tr class="hover:bg-slate-800/40">
                    <td class="py-2.5 px-3 whitespace-nowrap">
                      <span
                        class="px-2 py-0.5 rounded text-[11px] font-semibold"
                        [class]="ch.system === 'Subestructura' ? 'bg-amber-950/70 text-amber-300 border border-amber-800' : 'bg-blue-950/70 text-blue-300 border border-blue-800'"
                      >
                        {{ ch.system }}
                      </span>
                    </td>
                    <td class="py-2.5 px-3">
                      <div class="font-semibold text-slate-100">{{ ch.element }}</div>
                      <div class="text-[11px] text-slate-400">{{ ch.sublabel }}</div>
                    </td>
                    <td class="py-2.5 px-3 font-mono text-amber-300 whitespace-nowrap">{{ ch.fcSpec }}</td>
                    <td class="py-2.5 px-3 numeric-cell font-semibold text-slate-100">{{ ch.concreteM3.toFixed(2) }} m³</td>
                    <td class="py-2.5 px-3 numeric-cell font-semibold text-slate-100">{{ ch.steelKg.toLocaleString() }} kg</td>
                    <td class="py-2.5 px-3 numeric-cell font-bold text-blue-400">{{ ch.tenorKgM3.toFixed(2) }} kg/m³</td>
                    <td class="py-2.5 px-3 numeric-cell text-slate-300">{{ ch.concretePerHabitableM3M2.toFixed(4) }} m³/m²</td>
                    <td class="py-2.5 px-3 numeric-cell text-emerald-400">{{ ch.steelPerHabitableKgM2.toFixed(2) }} kg/m²</td>
                    <td class="py-2.5 px-3 text-slate-400 max-w-[260px]">{{ ch.technicalNote }}</td>
                  </tr>
                }
              </tbody>
              <tfoot class="bg-slate-950 font-semibold text-slate-100 border-t border-slate-700">
                <tr>
                  <td colspan="3" class="py-2.5 px-3">CONSOLIDADO GLOBAL TORRE 1 MONTAÑA</td>
                  <td class="py-2.5 px-3 numeric-cell text-blue-300">4,973.96 m³</td>
                  <td class="py-2.5 px-3 numeric-cell text-emerald-300">318,032.92 kg</td>
                  <td class="py-2.5 px-3 numeric-cell text-blue-400">63.94 kg/m³</td>
                  <td class="py-2.5 px-3 numeric-cell">0.4059 m³/m²</td>
                  <td class="py-2.5 px-3 numeric-cell text-emerald-400">25.95 kg/m²</td>
                  <td class="py-2.5 px-3 text-slate-400">12,255.00 m² habitables / 12,738.00 m² brutos</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      }

      <!-- 2.1 SUBESTRUCTURA Y VERTICALES -->
      @if (section() === 'subestructura') {
        <div class="inline-flex flex-wrap p-1 bg-slate-900 border border-slate-800 rounded-lg gap-1">
          <button
            type="button"
            (click)="subTab.set('pilas')"
            class="px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap"
            [class]="subTab() === 'pilas' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'"
          >
            40 Pilas @ 22m ({{ visiblePiles().length }})
          </button>
          <button
            type="button"
            (click)="subTab.set('vigas')"
            class="px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap"
            [class]="subTab() === 'vigas' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'"
          >
            44 Vigas VF ({{ visibleBeams().length }})
          </button>
          <button
            type="button"
            (click)="subTab.set('muros_esc')"
            class="px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap"
            [class]="subTab() === 'muros_esc' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'"
          >
            Muros M1–M15 y Escaleras ESC-1 ({{ visibleWalls().length + visibleStairs().length }})
          </button>
          <button
            type="button"
            (click)="subTab.set('excavaciones')"
            class="px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap"
            [class]="subTab() === 'excavaciones' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'"
          >
            Excavaciones y Tierras ({{ visibleExcavaciones().length }})
          </button>
        </div>

        @if (subTab() === 'pilas') {
          <!-- 5 Pile Typologies Cards -->
          <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
            @for (pt of store.pileTypologies(); track pt.typology) {
              <div class="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-bold text-blue-400">{{ pt.typology }}</span>
                  <span class="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-[11px] font-mono text-slate-200">
                    {{ pt.quantity }} und
                  </span>
                </div>
                <div class="text-[11px] font-mono text-amber-300">{{ pt.geometry }}</div>
                <div class="text-xs font-mono text-slate-100 tabular-nums">
                  {{ pt.totalConcreteM3.toFixed(2) }} m³ · {{ pt.totalSteelKg.toLocaleString() }} kg
                </div>
                <div class="text-[11px] text-slate-400">{{ pt.axesRange }}</div>
              </div>
            }
          </div>

          <div class="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
            <div class="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <h3 class="text-sm font-semibold text-slate-100">
                Cimentación Profunda: Despiece Completo de 40 Pilas @ 22.00 m (39 Acampanadas + 1 Cilíndrica P-10)
              </h3>
              <span class="text-xs font-mono text-emerald-400">
                Total: 706.00 m³ (28 MPa) · 44,524.32 kg Acero · 63.07 kg/m³
              </span>
            </div>
            <div class="overflow-x-auto max-h-[540px] overflow-y-auto">
              <table class="w-full text-xs border-collapse">
                <thead class="bg-slate-950 text-slate-400 border-b border-slate-800 sticky top-0">
                  <tr>
                    <th class="py-2.5 px-3 text-left font-semibold">Pila</th>
                    <th class="py-2.5 px-3 text-left font-semibold">Frente</th>
                    <th class="py-2.5 px-3 text-left font-semibold">Eje / Coord.</th>
                    <th class="py-2.5 px-3 text-left font-semibold">Carril Pilotera</th>
                    <th class="py-2.5 px-3 text-left font-semibold">Geometría (Fuste / Campana)</th>
                    <th class="py-2.5 px-3 text-right font-semibold">Prof.</th>
                    <th class="py-2.5 px-3 text-right font-semibold">Concreto (m³)</th>
                    <th class="py-2.5 px-3 text-left font-semibold">Acero Long.</th>
                    <th class="py-2.5 px-3 text-right font-semibold">Long. (kg)</th>
                    <th class="py-2.5 px-3 text-right font-semibold">Espiral (kg)</th>
                    <th class="py-2.5 px-3 text-right font-semibold">Total (kg)</th>
                    <th class="py-2.5 px-3 text-right font-semibold">Cuantía</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-800/80">
                  @for (p of visiblePiles(); track p.id) {
                    <tr class="hover:bg-slate-800/40">
                      <td class="py-1.5 px-3 font-mono font-bold text-blue-400">{{ p.id }}</td>
                      <td class="py-1.5 px-3 text-slate-200 whitespace-nowrap">{{ p.frente }}</td>
                      <td class="py-1.5 px-3 font-mono text-slate-300">
                        <div>{{ p.axis }}</div>
                        <div class="text-[10px] text-slate-500">({{ p.xCoordM.toFixed(1) }}, {{ p.yCoordM.toFixed(1) }})</div>
                      </td>
                      <td class="py-1.5 px-3 text-slate-400 whitespace-nowrap">{{ p.rigLane }}</td>
                      <td class="py-1.5 px-3 font-mono text-amber-300 whitespace-nowrap">{{ p.geometryLabel }}</td>
                      <td class="py-1.5 px-3 numeric-cell text-slate-300">{{ p.depthM.toFixed(2) }} m</td>
                      <td class="py-1.5 px-3 numeric-cell font-semibold text-slate-100">{{ p.concreteM3.toFixed(2) }} m³</td>
                      <td class="py-1.5 px-3 font-mono text-slate-300 whitespace-nowrap">{{ p.longBarsSpec }}</td>
                      <td class="py-1.5 px-3 numeric-cell text-slate-300">{{ p.longSteelKg.toLocaleString() }} kg</td>
                      <td class="py-1.5 px-3 numeric-cell text-slate-300">{{ p.spiralSteelKg.toLocaleString() }} kg</td>
                      <td class="py-1.5 px-3 numeric-cell font-bold text-slate-100">{{ p.totalSteelKg.toLocaleString() }} kg</td>
                      <td class="py-1.5 px-3 numeric-cell text-emerald-400">{{ p.ratioKgM3.toFixed(2) }} kg/m³</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }

        @if (subTab() === 'vigas') {
          <!-- 3 Viga Typologies Cards -->
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            @for (vt of store.vigaTypologies(); track vt.typology) {
              <div class="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-bold text-blue-400">{{ vt.typology }}</span>
                  <span class="text-xs font-mono text-amber-300">{{ vt.section }} · {{ vt.quantity }} und</span>
                </div>
                <div class="text-xs font-mono text-slate-100">
                  {{ vt.totalLengthM.toFixed(1) }} m · {{ vt.concreteM3.toFixed(2) }} m³ · {{ vt.steelKg.toLocaleString() }} kg
                </div>
                <div class="text-[11px] font-mono text-slate-300">{{ vt.mainSteel }}</div>
                <div class="text-[11px] text-slate-400">{{ vt.structuralFunction }}</div>
              </div>
            }
          </div>

          <div class="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
            <div class="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <h3 class="text-sm font-semibold text-slate-100">
                Despiece y Geometría Completa de 44 Vigas de Cimentación y Amarre (VF-J a VF-33)
              </h3>
              <span class="text-xs font-mono text-emerald-400">
                Total: 562.01 m³ · 69,539.24 kg · 123.73 kg/m³ (+47.12 m³ talones = 609.13 m³)
              </span>
            </div>
            <div class="overflow-x-auto max-h-[540px] overflow-y-auto">
              <table class="w-full text-xs border-collapse">
                <thead class="bg-slate-950 text-slate-400 border-b border-slate-800 sticky top-0">
                  <tr>
                    <th class="py-2.5 px-3 text-left font-semibold">Viga</th>
                    <th class="py-2.5 px-3 text-left font-semibold">Tipología</th>
                    <th class="py-2.5 px-3 text-left font-semibold">Frente</th>
                    <th class="py-2.5 px-3 text-left font-semibold">Ejes / Destino</th>
                    <th class="py-2.5 px-3 text-left font-semibold">Sección</th>
                    <th class="py-2.5 px-3 text-right font-semibold">Long. (m)</th>
                    <th class="py-2.5 px-3 text-right font-semibold">Concreto (m³)</th>
                    <th class="py-2.5 px-3 text-left font-semibold">Refuerzo Long.</th>
                    <th class="py-2.5 px-3 text-left font-semibold">Estribos</th>
                    <th class="py-2.5 px-3 text-right font-semibold">Acero (kg)</th>
                    <th class="py-2.5 px-3 text-right font-semibold">Cuantía</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-800/80">
                  @for (v of visibleBeams(); track v.code) {
                    <tr class="hover:bg-slate-800/40">
                      <td class="py-2 px-3 font-mono font-bold text-blue-400 whitespace-nowrap">{{ v.code }}</td>
                      <td class="py-2 px-3 text-slate-300 whitespace-nowrap">{{ v.beamType }}</td>
                      <td class="py-2 px-3 text-slate-200 whitespace-nowrap">{{ v.frente }}</td>
                      <td class="py-2 px-3 text-slate-300">
                        <div class="font-mono">{{ v.axes }}</div>
                        <div class="text-[11px] text-slate-400">{{ v.destination }}</div>
                      </td>
                      <td class="py-2 px-3 font-mono text-amber-300 whitespace-nowrap">{{ v.sectionLabel }}</td>
                      <td class="py-2 px-3 numeric-cell text-slate-200">{{ v.lengthM.toFixed(2) }} m</td>
                      <td class="py-2 px-3 numeric-cell font-semibold text-slate-100">{{ v.concreteM3.toFixed(2) }} m³</td>
                      <td class="py-2 px-3 font-mono text-slate-300 whitespace-nowrap">{{ v.longBarsSpec }}</td>
                      <td class="py-2 px-3 font-mono text-slate-300 whitespace-nowrap">{{ v.stirrupsSpec }}</td>
                      <td class="py-2 px-3 numeric-cell font-bold text-slate-100">{{ v.totalSteelKg.toLocaleString() }} kg</td>
                      <td class="py-2 px-3 numeric-cell text-emerald-400">{{ v.ratioKgM3.toFixed(2) }} kg/m³</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }

        @if (subTab() === 'muros_esc') {
          <div class="space-y-5">
            <div class="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
              <div class="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
                <h3 class="text-sm font-semibold text-slate-100">
                  Muros y Pantallas M-01 a M-15 (1,216 muros en 19 niv. · 2,271.99 m³ · 123,186.09 kg)
                </h3>
              </div>
              <div class="overflow-x-auto">
                <table class="w-full text-xs border-collapse">
                  <thead class="bg-slate-950 text-slate-400 border-b border-slate-800">
                    <tr>
                      <th class="py-2 px-3 text-left font-semibold">Muro</th>
                      <th class="py-2 px-3 text-left font-semibold">Frente / Ejes</th>
                      <th class="py-2 px-3 text-left font-semibold">f'c / Cant.</th>
                      <th class="py-2 px-3 text-right font-semibold">Concreto (m³)</th>
                      <th class="py-2 px-3 text-right font-semibold">Acero Vert. (kg)</th>
                      <th class="py-2 px-3 text-right font-semibold">Acero Horiz. (kg)</th>
                      <th class="py-2 px-3 text-right font-semibold">Acero Total (kg)</th>
                      <th class="py-2 px-3 text-right font-semibold">Cuantía (kg/m³)</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-800/80">
                    @for (w of visibleWalls(); track w.code) {
                      <tr class="hover:bg-slate-800/40">
                        <td class="py-2 px-3 font-mono font-bold text-blue-400">{{ w.code }}</td>
                        <td class="py-2 px-3 text-slate-200">{{ w.frente }} · {{ w.axes }}</td>
                        <td class="py-2 px-3 font-mono text-amber-300">{{ w.fcSpec }} · {{ w.total19Levels }} und</td>
                        <td class="py-2 px-3 numeric-cell text-slate-100">{{ w.concreteM3.toFixed(2) }} m³</td>
                        <td class="py-2 px-3 numeric-cell text-slate-300">{{ w.verticalSteelKg.toLocaleString() }} kg</td>
                        <td class="py-2 px-3 numeric-cell text-slate-300">{{ w.horizontalSteelKg.toLocaleString() }} kg</td>
                        <td class="py-2 px-3 numeric-cell font-bold text-slate-100">{{ w.totalSteelKg.toLocaleString() }} kg</td>
                        <td class="py-2 px-3 numeric-cell text-emerald-400">{{ w.ratioKgM3.toFixed(2) }} kg/m³</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>

            <div class="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
              <div class="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
                <h3 class="text-sm font-semibold text-slate-100">
                  Circulaciones Verticales: Escaleras ESC-1 (20 Tramos · 43.75 m³ · 2,982.34 kg)
                </h3>
              </div>
              <div class="overflow-x-auto max-h-[420px] overflow-y-auto">
                <table class="w-full text-xs border-collapse">
                  <thead class="bg-slate-950 text-slate-400 border-b border-slate-800 sticky top-0">
                    <tr>
                      <th class="py-2 px-3 text-left font-semibold">Tramo</th>
                      <th class="py-2 px-3 text-left font-semibold">Niveles</th>
                      <th class="py-2 px-3 text-right font-semibold">Peldaños</th>
                      <th class="py-2 px-3 text-right font-semibold">Garganta</th>
                      <th class="py-2 px-3 text-right font-semibold">Concreto (m³)</th>
                      <th class="py-2 px-3 text-right font-semibold">Acero Princ. (kg)</th>
                      <th class="py-2 px-3 text-right font-semibold">Repart. (kg)</th>
                      <th class="py-2 px-3 text-right font-semibold">Total (kg)</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-800/80">
                    @for (e of visibleStairs(); track e.code) {
                      <tr class="hover:bg-slate-800/40">
                        <td class="py-1.5 px-3 font-mono font-semibold text-blue-400">{{ e.code }}</td>
                        <td class="py-1.5 px-3 text-slate-200">{{ e.levelRange }}</td>
                        <td class="py-1.5 px-3 numeric-cell text-slate-300">{{ e.stepsCount }} und</td>
                        <td class="py-1.5 px-3 numeric-cell text-slate-300">{{ e.waistThicknessM.toFixed(2) }} m</td>
                        <td class="py-1.5 px-3 numeric-cell text-slate-100">{{ e.concreteM3.toFixed(2) }} m³</td>
                        <td class="py-1.5 px-3 numeric-cell text-slate-300">{{ e.mainSteelKg.toLocaleString() }} kg</td>
                        <td class="py-1.5 px-3 numeric-cell text-slate-300">{{ e.distSteelKg.toLocaleString() }} kg</td>
                        <td class="py-1.5 px-3 numeric-cell font-bold text-slate-100">{{ e.totalSteelKg.toLocaleString() }} kg</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        }

        @if (subTab() === 'excavaciones') {
          <div class="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
            <div class="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <h3 class="text-sm font-semibold text-slate-100">
                Movimiento de Tierras, Excavaciones de Pilas y Vigas VF (10 Actividades)
              </h3>
              <span class="text-xs font-mono text-amber-400">
                1,819.32 m³ en banco · 2,274.15 m³ suelto (+25%) · 152 viajes volqueta 15 m³
              </span>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-xs border-collapse">
                <thead class="bg-slate-950 text-slate-400 border-b border-slate-800">
                  <tr>
                    <th class="py-2.5 px-3 text-left font-semibold">Código</th>
                    <th class="py-2.5 px-3 text-left font-semibold">Actividad / Frente</th>
                    <th class="py-2.5 px-3 text-left font-semibold">Ejes / Material</th>
                    <th class="py-2.5 px-3 text-right font-semibold">Banco (m³)</th>
                    <th class="py-2.5 px-3 text-right font-semibold">Exp.</th>
                    <th class="py-2.5 px-3 text-right font-semibold">Suelto (m³)</th>
                    <th class="py-2.5 px-3 text-left font-semibold">Equipo / Rendimiento</th>
                    <th class="py-2.5 px-3 text-right font-semibold">Días</th>
                    <th class="py-2.5 px-3 text-right font-semibold">Viajes 15m³</th>
                    <th class="py-2.5 px-3 text-left font-semibold">Disposición</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-800/80">
                  @for (ex of visibleExcavaciones(); track ex.id) {
                    <tr class="hover:bg-slate-800/40">
                      <td class="py-2 px-3 font-mono font-bold text-blue-400">{{ ex.id }}</td>
                      <td class="py-2 px-3">
                        <div class="font-semibold text-slate-100">{{ ex.activity }}</div>
                        <div class="text-[11px] text-slate-400">{{ ex.frente }}</div>
                      </td>
                      <td class="py-2 px-3 text-slate-300">
                        <div class="font-mono">{{ ex.axes }}</div>
                        <div class="text-[11px] text-slate-400">{{ ex.material }}</div>
                      </td>
                      <td class="py-2 px-3 numeric-cell font-semibold text-slate-100">{{ ex.bankM3.toFixed(2) }} m³</td>
                      <td class="py-2 px-3 numeric-cell text-slate-300">{{ ex.swellFactor.toFixed(2) }}</td>
                      <td class="py-2 px-3 numeric-cell font-semibold text-amber-300">{{ ex.looseM3.toFixed(2) }} m³</td>
                      <td class="py-2 px-3 text-slate-300">
                        <div>{{ ex.equipment }}</div>
                        <div class="text-[11px] font-mono text-slate-400">{{ ex.yieldRate }}</div>
                      </td>
                      <td class="py-2 px-3 numeric-cell text-slate-200">{{ ex.days }} d</td>
                      <td class="py-2 px-3 numeric-cell font-bold text-blue-300">{{ ex.trips15M3 }} v.</td>
                      <td class="py-2 px-3 text-slate-400 max-w-[200px]">{{ ex.destination }}</td>
                    </tr>
                  }
                </tbody>
                <tfoot class="bg-slate-950 font-semibold text-slate-100 border-t border-slate-700">
                  <tr>
                    <td colspan="3" class="py-2.5 px-3">TOTAL EXCAVACIONES Y ACARREO</td>
                    <td class="py-2.5 px-3 numeric-cell">1,819.32 m³</td>
                    <td class="py-2.5 px-3 numeric-cell">1.25</td>
                    <td class="py-2.5 px-3 numeric-cell text-amber-300">2,274.15 m³</td>
                    <td colspan="2" class="py-2.5 px-3 text-right text-slate-400">Volquetas doble troque 15 m³</td>
                    <td class="py-2.5 px-3 numeric-cell text-blue-300">152 viajes</td>
                    <td class="py-2.5 px-3 text-slate-400">ZODME / Botadero Caldas</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        }
      }

      <!-- 2.2 SUPERESTRUCTURA Y MALLAS CAD -->
      @if (section() === 'superestructura') {
        <!-- Mesh Reconciliation Banner -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div class="p-4 rounded-xl bg-slate-900 border border-slate-800">
            <div class="text-xs text-slate-400">Mallas Netas en 20 Losas (45 + 19 × 104)</div>
            <div class="mt-1 text-xl font-bold font-mono text-blue-400">2,021 paneles netos</div>
            <div class="text-[11px] text-slate-400 mt-0.5">Solo uso en losas (D-106 sup. · D-84 inf.)</div>
          </div>
          <div class="p-4 rounded-xl bg-slate-900 border border-slate-800">
            <div class="text-xs text-slate-400">Orden Comercial con Traslapos y Recortes</div>
            <div class="mt-1 text-xl font-bold font-mono text-emerald-400">2,122 / 2,132 paneles</div>
            <div class="text-[11px] text-slate-400 mt-0.5">Malla estándar 2.35 × 6.00 m (14.10 m²/panel)</div>
          </div>
          <div class="p-4 rounded-xl bg-slate-900 border border-slate-800">
            <div class="text-xs text-slate-400">Desperdicio por Buitrones y Bordes</div>
            <div class="mt-1 text-xl font-bold font-mono text-amber-400">2.68% (15.77 m²/piso)</div>
            <div class="text-[11px] text-slate-400 mt-0.5">54,425.00 kg mallas + 10,903.64 kg bastones = 65,328.64 kg</div>
          </div>
        </div>

        <!-- Interactive CAD Mesh Modulation Viewer over Real Polygonal Footprint -->
        <div class="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 class="text-sm font-semibold text-slate-100">
                Visor Interactivo CAD: Modulación de Mallas Electrosoldadas sobre Planta Real (591.00 m²)
              </h3>
              <p class="text-xs text-slate-400 mt-0.5">
                Panel 2.35 × 6.00 m (14.10 m²) · Traslapo normativo 0.30 m · Corte en 59 vacíos y retranqueos
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <div class="inline-flex p-1 bg-slate-950 border border-slate-800 rounded-lg">
                <button
                  type="button"
                  (click)="meshLayer.set('D-106')"
                  class="px-2.5 py-1 rounded text-xs font-semibold"
                  [class]="meshLayer() === 'D-106' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'"
                >
                  Sup. D-106 (2.64 kg/m²)
                </button>
                <button
                  type="button"
                  (click)="meshLayer.set('D-84')"
                  class="px-2.5 py-1 rounded text-xs font-semibold"
                  [class]="meshLayer() === 'D-84' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'"
                >
                  Inf. D-84 (2.09 kg/m²)
                </button>
                <button
                  type="button"
                  (click)="meshLayer.set('Ambos')"
                  class="px-2.5 py-1 rounded text-xs font-semibold"
                  [class]="meshLayer() === 'Ambos' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-slate-200'"
                >
                  Ambos
                </button>
              </div>
              <button
                type="button"
                (click)="showMeshOverlap.set(!showMeshOverlap())"
                class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium"
                [class]="showMeshOverlap() ? 'bg-amber-950/60 border-amber-700 text-amber-200' : 'bg-slate-800 border-slate-700 text-slate-300'"
              >
                <mat-icon class="!text-base !w-4 !h-4">straighten</mat-icon>
                <span>Traslapo 0.30m</span>
              </button>
              <button
                type="button"
                (click)="showBastonesOverlay.set(!showBastonesOverlay())"
                class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium"
                [class]="showBastonesOverlay() ? 'bg-blue-950/60 border-blue-700 text-blue-200' : 'bg-slate-800 border-slate-700 text-slate-300'"
              >
                <span>Bastones</span>
              </button>
              <div class="inline-flex p-0.5 bg-slate-950 border border-slate-800 rounded-lg">
                @for (z of [1, 1.4, 1.8]; track z) {
                  <button
                    type="button"
                    (click)="cadZoom.set(z)"
                    class="px-2 py-1 rounded text-[11px] font-mono"
                    [class]="cadZoom() === z ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'"
                  >
                    {{ z }}x
                  </button>
                }
              </div>
            </div>
          </div>

          <div class="overflow-x-auto bg-slate-950 rounded-lg border border-slate-800 p-2">
            <svg
              [attr.viewBox]="'0 0 760 250'"
              [style.width.%]="cadZoom() * 100"
              class="h-auto block"
            >
              <!-- Real polygonal slab outline & voids -->
              @for (reg of cadFootprintPaths(); track reg.key) {
                <path
                  [attr.d]="reg.pathD"
                  fill-rule="evenodd"
                  fill="#0f172a"
                  stroke="#475569"
                  stroke-width="1.2"
                />
              }

              <!-- Whole vs Cut Mesh Panels clipped/arranged along Ejes 1..34 -->
              @for (panel of meshCanvasPanels(); track panel.id) {
                <g>
                  <rect
                    [attr.x]="panel.x"
                    [attr.y]="panel.y"
                    [attr.width]="panel.w"
                    [attr.height]="panel.h"
                    [attr.fill]="panel.isCut ? '#d97706' : (meshLayer() === 'D-84' ? '#059669' : '#2563eb')"
                    [attr.fill-opacity]="panel.isCut ? '0.26' : '0.18'"
                    [attr.stroke]="panel.isCut ? '#f59e0b' : (meshLayer() === 'D-84' ? '#34d399' : '#60a5fa')"
                    [attr.stroke-dasharray]="panel.isCut ? '4 2' : ''"
                    stroke-width="1.1"
                  />
                  <text
                    [attr.x]="panel.x + panel.w / 2"
                    [attr.y]="panel.y + panel.h / 2 + 3"
                    text-anchor="middle"
                    font-size="8"
                    font-family="JetBrains Mono"
                    fill="#e2e8f0"
                  >
                    {{ panel.label }}
                  </text>
                </g>
              }

              <!-- Optional Bastones negative reinforcement bars -->
              @if (showBastonesOverlay()) {
                @for (bx of [120, 215, 310, 395, 480, 565, 650]; track bx) {
                  <line [attr.x1]="bx" y1="44" [attr.x2]="bx" y2="188" stroke="#f43f5e" stroke-width="1.6" stroke-dasharray="5 3" />
                }
              }

              <!-- Overlap Callouts (0.30 m) -->
              @if (showMeshOverlap()) {
                @for (ovX of [185, 360, 535]; track ovX) {
                  <g>
                    <rect [attr.x]="ovX - 4" y="34" width="8" height="160" fill="#fbbf24" fill-opacity="0.32" />
                    <line [attr.x1]="ovX - 4" y1="22" [attr.x2]="ovX + 4" y2="22" stroke="#fbbf24" stroke-width="1.5" />
                    <text [attr.x]="ovX" y="16" text-anchor="middle" font-size="8.5" font-family="JetBrains Mono" fill="#fcd34d">
                      0.30m traslapo
                    </text>
                  </g>
                }
              }

              <!-- Legend -->
              <rect x="30" y="218" width="12" height="10" fill="#2563eb" fill-opacity="0.35" stroke="#60a5fa" />
              <text x="48" y="226" font-size="9" fill="#cbd5e1">Malla Entera (2.35 × 6.00 m)</text>
              <rect x="210" y="218" width="12" height="10" fill="#d97706" fill-opacity="0.35" stroke="#f59e0b" stroke-dasharray="3 2" />
              <text x="228" y="226" font-size="9" fill="#fcd34d">Malla Ajustada Borde / Ascensor / Buitrón</text>
              <rect x="465" y="218" width="12" height="10" fill="#fbbf24" fill-opacity="0.45" />
              <text x="483" y="226" font-size="9" fill="#fde68a">Traslapo 0.30m</text>
              <line x1="585" y1="223" x2="603" y2="223" stroke="#f43f5e" stroke-width="2" stroke-dasharray="4 2" />
              <text x="610" y="226" font-size="9" fill="#fda4af">Bastones #3/#4</text>
            </svg>
          </div>
        </div>

        <!-- Mallas Electrosoldadas Schedule -->
        <div class="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
          <div class="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-sm font-semibold text-slate-100">
              Modulación y Despiece de Mallas Electrosoldadas D-106 (Sup.) y D-84 (Inf.) — 20 Losas (Uso Exclusivo Losas)
            </h3>
            <span class="text-xs font-mono text-emerald-400">
              54,425.00 kg totales (D-106: 29,645 kg · D-84: 24,780 kg)
            </span>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-xs border-collapse">
              <thead class="bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th class="py-2 px-3 text-left font-semibold">Frente</th>
                  <th class="py-2 px-3 text-left font-semibold">Lecho / Malla</th>
                  <th class="py-2 px-3 text-left font-semibold">Panel Estándar</th>
                  <th class="py-2 px-3 text-right font-semibold">Enteras (Und)</th>
                  <th class="py-2 px-3 text-right font-semibold">Cortadas (Und)</th>
                  <th class="py-2 px-3 text-right font-semibold">Traslapo (m)</th>
                  <th class="py-2 px-3 text-right font-semibold">Área Neta (m²)</th>
                  <th class="py-2 px-3 text-right font-semibold">Desperdicio</th>
                  <th class="py-2 px-3 text-right font-semibold">Peso Total (kg)</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/80">
                @for (m of visibleMeshes(); track m.id) {
                  <tr class="hover:bg-slate-800/40">
                    <td class="py-2 px-3 font-semibold text-slate-100">{{ m.frente }}</td>
                    <td class="py-2 px-3 text-blue-300">{{ m.layer }}</td>
                    <td class="py-2 px-3 font-mono text-slate-300">{{ m.panelSpec }}</td>
                    <td class="py-2 px-3 numeric-cell text-slate-200">{{ m.wholePanels }} und</td>
                    <td class="py-2 px-3 numeric-cell text-amber-300">{{ m.cutPanels }} und</td>
                    <td class="py-2 px-3 numeric-cell text-slate-300">{{ m.overlapM.toFixed(2) }} m</td>
                    <td class="py-2 px-3 numeric-cell text-slate-200">{{ m.netAreaM2.toLocaleString() }} m²</td>
                    <td class="py-2 px-3 numeric-cell text-slate-300">{{ m.wastePct.toFixed(2) }}%</td>
                    <td class="py-2 px-3 numeric-cell font-bold text-slate-100">{{ m.totalKg.toLocaleString() }} kg</td>
                  </tr>
                }
              </tbody>
              <tfoot class="bg-slate-950 font-semibold text-slate-100 border-t border-slate-700">
                <tr>
                  <td colspan="3" class="py-2.5 px-3">TOTAL MALLAS ELECTROSOLDADAS (20 LOSAS)</td>
                  <td class="py-2.5 px-3 numeric-cell">1,322 und</td>
                  <td class="py-2.5 px-3 numeric-cell text-amber-300">699 und</td>
                  <td class="py-2.5 px-3 numeric-cell">0.30 m</td>
                  <td class="py-2.5 px-3 numeric-cell">23,085.8 m² (doble)</td>
                  <td class="py-2.5 px-3 numeric-cell">2.68%</td>
                  <td class="py-2.5 px-3 numeric-cell text-emerald-400">54,425.00 kg</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <!-- Bastones, Ganchos & Refuerzos Adicionales -->
        <div class="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
          <div class="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
            <h3 class="text-sm font-semibold text-slate-100">
              Planilla Detallada de Bastones, Ganchos y Refuerzos Adicionales (20 Niveles)
            </h3>
            <span class="text-xs font-mono text-emerald-400">10,903.64 kg totales</span>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-xs border-collapse">
              <thead class="bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th class="py-2 px-3 text-left font-semibold">Marca</th>
                  <th class="py-2 px-3 text-left font-semibold">Frente</th>
                  <th class="py-2 px-3 text-left font-semibold">Ubicación</th>
                  <th class="py-2 px-3 text-left font-semibold">Diámetro</th>
                  <th class="py-2 px-3 text-right font-semibold">Cantidad</th>
                  <th class="py-2 px-3 text-right font-semibold">Tramo Recto</th>
                  <th class="py-2 px-3 text-right font-semibold">Gancho</th>
                  <th class="py-2 px-3 text-right font-semibold">Long. Corte</th>
                  <th class="py-2 px-3 text-right font-semibold">Total (kg)</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/80">
                @for (b of visibleBastones(); track b.mark) {
                  <tr class="hover:bg-slate-800/40">
                    <td class="py-2 px-3 font-mono font-bold text-blue-400">{{ b.mark }}</td>
                    <td class="py-2 px-3 text-slate-200">{{ b.frente }}</td>
                    <td class="py-2 px-3 text-slate-300">{{ b.location }}</td>
                    <td class="py-2 px-3 font-mono text-slate-200">{{ b.barDiameter }}</td>
                    <td class="py-2 px-3 numeric-cell text-slate-200">{{ b.quantity.toLocaleString() }} und</td>
                    <td class="py-2 px-3 numeric-cell text-slate-300">{{ b.straightLenM.toFixed(2) }} m</td>
                    <td class="py-2 px-3 numeric-cell text-slate-300">{{ b.hookLenM.toFixed(2) }} m</td>
                    <td class="py-2 px-3 numeric-cell text-slate-200">{{ b.totalCutLenM.toFixed(2) }} m</td>
                    <td class="py-2 px-3 numeric-cell font-bold text-slate-100">{{ b.totalKg.toLocaleString() }} kg</td>
                  </tr>
                }
              </tbody>
              <tfoot class="bg-slate-950 font-semibold text-slate-100 border-t border-slate-700">
                <tr>
                  <td colspan="4" class="py-2.5 px-3">TOTAL BASTONES Y GANCHOS EN LOSAS (20 NIVELES)</td>
                  <td class="py-2.5 px-3 numeric-cell">6,722 und</td>
                  <td colspan="3" class="py-2.5 px-3 text-right text-slate-400">Complemento acero losas: 54,425.00 + 10,903.64 = 65,328.64 kg</td>
                  <td class="py-2.5 px-3 numeric-cell text-emerald-400">10,903.64 kg</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      }

      <!-- 2.3 FORMALETERÍA Y CIMBRA (OUTINORD + DROP-HEAD + FORMALOSA ACI 347 / NSR-10) -->
      @if (section() === 'formaleta') {
        <!-- Formaleta Summary 5 Subsystems -->
        <div class="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
          <div class="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-sm font-semibold text-slate-100">
              Resumen Maestro de Formaleta y Desmolde (39,322.00 m² Acumulados · Outinord 14h + Drop-Head 36h)
            </h3>
            <span class="text-xs font-mono text-amber-400">Outinord: 185.7 m²/d · Drop-Head: 84.42 m²/d</span>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-xs border-collapse">
              <thead class="bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th class="py-2.5 px-3 text-left font-semibold">Código</th>
                  <th class="py-2.5 px-3 text-left font-semibold">Elemento / Sistema</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Área/Piso (m²)</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Pisos</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Área Total (m²)</th>
                  <th class="py-2.5 px-3 text-left font-semibold">Desencofrado</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Rend. (m²/d)</th>
                  <th class="py-2.5 px-3 text-left font-semibold">Accesorios y Rotación</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/80">
                @for (fm of store.formaletaSummary(); track fm.id) {
                  <tr class="hover:bg-slate-800/40">
                    <td class="py-2 px-3 font-mono font-bold text-blue-400">{{ fm.id }}</td>
                    <td class="py-2 px-3">
                      <div class="font-semibold text-slate-100">{{ fm.element }}</div>
                      <div class="text-[11px] text-slate-400">{{ fm.system }}</div>
                    </td>
                    <td class="py-2 px-3 numeric-cell text-slate-200">{{ fm.areaPerFloorM2.toFixed(1) }} m²</td>
                    <td class="py-2 px-3 numeric-cell text-slate-300">{{ fm.floorsLabel }}</td>
                    <td class="py-2 px-3 numeric-cell font-bold text-slate-100">{{ fm.totalAreaM2.toLocaleString() }} m²</td>
                    <td class="py-2 px-3 font-mono text-emerald-400 whitespace-nowrap">{{ fm.stripHours }} ({{ fm.minFcMPa }})</td>
                    <td class="py-2 px-3 numeric-cell font-bold text-amber-300">{{ fm.yieldM2Day.toFixed(2) }} m²/d</td>
                    <td class="py-2 px-3 text-slate-400 max-w-[280px]">
                      <div>{{ fm.accessories }}</div>
                      <div class="text-[11px] text-slate-500">{{ fm.crewRotationNote }}</div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>

        <div class="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <!-- Interactive Calculator Controls -->
          <div class="xl:col-span-5 p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
              <div>
                <h3 class="text-sm font-semibold text-slate-100">Calculadora FormaLosa (ACI 347 / NSR-10)</h3>
                <p class="text-xs text-slate-400">Losa Maciza e = {{ hL().toFixed(2) }} m · H = {{ clearHeight().toFixed(2) }} m</p>
              </div>
              <div class="flex gap-1.5">
                <button
                  type="button"
                  (click)="applyPreset(2.0, 2.1)"
                  class="px-2.5 py-1 rounded text-xs font-mono border"
                  [class]="lVigueta() === 2.0 ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-300'"
                >
                  2.00×2.10
                </button>
                <button
                  type="button"
                  (click)="applyPreset(2.4, 1.8)"
                  class="px-2.5 py-1 rounded text-xs font-mono border"
                  [class]="lVigueta() === 2.4 ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-300'"
                >
                  2.40×1.80
                </button>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label for="fl-hl" class="block text-slate-400 mb-1">Espesor Losa hL (m)</label>
                <input
                  id="fl-hl"
                  type="number"
                  step="0.01"
                  [value]="hL()"
                  (input)="onNumInput(hL, $event)"
                  class="w-full px-3 py-1.5 rounded bg-slate-950 border border-slate-700 font-mono text-slate-100"
                />
              </div>
              <div>
                <label for="fl-clear-h" class="block text-slate-400 mb-1">Altura Libre H (m)</label>
                <input
                  id="fl-clear-h"
                  type="number"
                  step="0.05"
                  [value]="clearHeight()"
                  (input)="onNumInput(clearHeight, $event)"
                  class="w-full px-3 py-1.5 rounded bg-slate-950 border border-slate-700 font-mono text-slate-100"
                />
              </div>
              <div>
                <label for="fl-sv" class="block text-slate-400 mb-1">Separación Viguetas Sv (m)</label>
                <input
                  id="fl-sv"
                  type="number"
                  step="0.01"
                  [value]="sv()"
                  (input)="onNumInput(sv, $event)"
                  class="w-full px-3 py-1.5 rounded bg-slate-950 border border-slate-700 font-mono text-slate-100"
                />
              </div>
              <div>
                <label for="fl-lc" class="block text-slate-400 mb-1">Carga Viva Lc (kgf/m²)</label>
                <input
                  id="fl-lc"
                  type="number"
                  step="10"
                  [value]="lc()"
                  (input)="onNumInput(lc, $event)"
                  class="w-full px-3 py-1.5 rounded bg-slate-950 border border-slate-700 font-mono text-slate-100"
                />
              </div>
              <div class="col-span-2">
                <label for="fl-board" class="block text-slate-400 mb-1">Tablero de Contacto</label>
                <select
                  id="fl-board"
                  [value]="boardId()"
                  (change)="onSelectBoard($event)"
                  class="w-full px-3 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                >
                  @for (b of tableros; track b.id) {
                    <option [value]="b.id">{{ b.name }}</option>
                  }
                </select>
              </div>
              <div class="col-span-2">
                <label for="fl-prop" class="block text-slate-400 mb-1">Puntal / Paral Metálico</label>
                <select
                  id="fl-prop"
                  [value]="propId()"
                  (change)="onSelectProp($event)"
                  class="w-full px-3 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                >
                  @for (p of parales; track p.id) {
                    <option [value]="p.id">{{ p.name }}</option>
                  }
                </select>
              </div>
            </div>

            <!-- Calculated Check Summary -->
            <div class="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-2 text-xs font-mono">
              <div class="flex justify-between">
                <span class="text-slate-400 font-sans">Carga Total Diseño (W_TC):</span>
                <span class="font-bold text-slate-100">{{ calcSummary().wtcKgfM2.toFixed(0) }} kgf/m² ({{ calcSummary().wtcKnM2.toFixed(3) }} kN/m²)</span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-400 font-sans">Vigueta HT-20 (Cortante / Momento):</span>
                <span [class]="calcSummary().joistOk ? 'text-emerald-400' : 'text-red-400'">
                  {{ calcSummary().vuPct.toFixed(1) }}% V / {{ calcSummary().muPct.toFixed(1) }}% M · {{ calcSummary().joistOk ? 'CUMPLE' : 'FALLA' }}
                </span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-400 font-sans">Puntal (H_paral={{ calcSummary().hParal.toFixed(2) }}m):</span>
                <span [class]="calcSummary().propOk ? 'text-emerald-400 font-bold' : 'text-red-400 font-bold'">
                  {{ calcSummary().wParKgf.toFixed(0) }} / {{ calcSummary().phiRnKgf }} kgf ({{ calcSummary().propPct.toFixed(1) }}%) · {{ calcSummary().propOk ? 'CUMPLE' : 'FALLA' }}
                </span>
              </div>
            </div>

            <a
              href="/assets/aistudio/informe_completo_formaleteria_2__388cf0d5.html"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center justify-center gap-2 w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 transition-colors"
            >
              <mat-icon class="!text-base !w-4 !h-4">description</mat-icon>
              <span>Abrir Informe Técnico Original FormaLosa (HTML Imprimible)</span>
            </a>
          </div>

          <!-- Sx x Sy Grid Matrix + Rotation Summary -->
          <div class="xl:col-span-7 space-y-5">
            <div class="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h3 class="text-sm font-semibold text-slate-100">
                  Matriz Interactiva de Modulación de Puntales (Sx × Sy)
                </h3>
                <span class="text-xs font-mono text-blue-400">
                  Activa: {{ lVigueta().toFixed(2) }} × {{ primarySpan().toFixed(2) }} m = {{ (lVigueta() * primarySpan()).toFixed(2) }} m²
                </span>
              </div>
              <div class="overflow-x-auto">
                <table class="w-full text-[11px] font-mono border-separate border-spacing-1">
                  <thead>
                    <tr class="text-slate-400">
                      <th class="p-1 text-left font-sans">Sy / Sx</th>
                      @for (sx of modGrid; track sx) {
                        <th class="p-1 text-center">{{ sx.toFixed(1) }}m</th>
                      }
                    </tr>
                  </thead>
                  <tbody>
                    @for (sy of modGrid; track sy) {
                      <tr>
                        <th class="p-1 text-left text-slate-400">{{ sy.toFixed(1) }}m</th>
                        @for (sx of modGrid; track sx) {
                          @let cell = evalGridCell(sx, sy);
                          <td>
                            <button
                              type="button"
                              (click)="applyPreset(sx, sy)"
                              class="w-full py-1.5 px-1 rounded border text-center transition-colors"
                              [class]="
                                cell.selected
                                  ? 'bg-emerald-600 border-white text-white font-bold'
                                  : cell.ok
                                    ? 'bg-emerald-950/50 border-emerald-800 text-emerald-300 hover:bg-emerald-900/60'
                                    : 'bg-red-950/40 border-red-900 text-red-400 opacity-75'
                              "
                            >
                              <div>{{ cell.area.toFixed(2) }} m²</div>
                              <div class="text-[10px]">{{ cell.pct > 250 ? 'OUT' : cell.pct.toFixed(0) + '%' }}</div>
                            </button>
                          </td>
                        }
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>

            <!-- 4-Frente Rotation Table (Outinord + Drop-Head Takt 7d/piso) -->
            <div class="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
              <div class="px-5 py-3 border-b border-slate-800 flex items-center justify-between">
                <h3 class="text-sm font-semibold text-slate-100">
                  Rotación Tren Takt (Outinord 14h + Drop-Head 36h · 290 Puntales · 591.00 m²)
                </h3>
                <span class="text-xs font-mono text-emerald-400">Ciclo Takt: 7 días / piso</span>
              </div>
              <div class="overflow-x-auto">
                <table class="w-full text-xs border-collapse">
                  <thead class="bg-slate-950 text-slate-400 border-b border-slate-800">
                    <tr>
                      <th class="py-2 px-3 text-left font-semibold">Frente</th>
                      <th class="py-2 px-3 text-right font-semibold">Área Neta</th>
                      <th class="py-2 px-3 text-right font-semibold">Mallas</th>
                      <th class="py-2 px-3 text-right font-semibold">Prim. / Sec.</th>
                      <th class="py-2 px-3 text-right font-semibold">Puntales</th>
                      <th class="py-2 px-3 text-right font-semibold">Drop-Head</th>
                      <th class="py-2 px-3 text-left font-semibold">Armado / Vac.</th>
                      <th class="py-2 px-3 text-left font-semibold">Descimbre</th>
                      <th class="py-2 px-3 text-left font-semibold">Retiro Tacos</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-800/80">
                    @for (f of store.frentes(); track f.id) {
                      <tr class="hover:bg-slate-800/40">
                        <td class="py-2 px-3 font-semibold text-slate-100">{{ f.name }}</td>
                        <td class="py-2 px-3 numeric-cell text-slate-200">{{ f.netAreaM2.toFixed(2) }} m²</td>
                        <td class="py-2 px-3 numeric-cell text-slate-200">{{ f.sheetsCount }} und</td>
                        <td class="py-2 px-3 numeric-cell text-slate-300">{{ f.primaryBeamsQty }} / {{ f.secondaryBeamsQty }}</td>
                        <td class="py-2 px-3 numeric-cell text-blue-300">{{ f.propsArmingQty }} und</td>
                        <td class="py-2 px-3 numeric-cell text-amber-300">{{ f.tacosReshoreQty }} und</td>
                        <td class="py-2 px-3 font-mono text-slate-300">{{ f.cyclePourDays }}</td>
                        <td class="py-2 px-3 font-mono text-emerald-400">{{ f.stripDay }}</td>
                        <td class="py-2 px-3 font-mono text-slate-300">{{ f.reshoreEndDay }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class ModuleCantidades {
  readonly store = inject(StructuralStoreService);

  readonly section = signal<'maestro' | 'subestructura' | 'superestructura' | 'formaleta'>('subestructura');
  readonly subTab = signal<'pilas' | 'vigas' | 'muros_esc' | 'excavaciones'>('pilas');
  readonly meshLayer = signal<'D-106' | 'D-84' | 'Ambos'>('D-106');
  readonly showMeshOverlap = signal<boolean>(true);
  readonly showBastonesOverlay = signal<boolean>(true);
  readonly cadZoom = signal<number>(1);

  // FormaLosa Calculator Signals (Sonora Montana e = 0.12 m, H = 2.60 m)
  readonly tableros = TABLEROS;
  readonly parales = PARALES;
  readonly modGrid = [1.2, 1.5, 1.8, 2.0, 2.1, 2.4];

  readonly hL = signal<number>(0.12);
  readonly clearHeight = signal<number>(2.6);
  readonly sv = signal<number>(0.61);
  readonly lc = signal<number>(200);
  readonly lVigueta = signal<number>(2.0);
  readonly primarySpan = signal<number>(2.1);
  readonly boardId = signal<string>('fenolico_18_clase');
  readonly propId = signal<string>('pdf_64003');

  readonly visibleMasterChapters = computed(() =>
    this.store
      .masterChapters()
      .filter((ch) => this.store.matchesSearch([ch.system, ch.element, ch.sublabel, ch.fcSpec, ch.technicalNote])),
  );

  readonly visiblePiles = computed(() =>
    this.store
      .piles()
      .filter((p) =>
        this.store.matchesSearch([p.id, p.frente, p.axis, p.rigLane, p.geometryLabel, p.longBarsSpec, p.notes]),
      ),
  );

  readonly visibleBeams = computed(() =>
    this.store
      .foundationBeams()
      .filter((v) =>
        this.store.matchesSearch([v.code, v.beamType, v.frente, v.axes, v.sectionLabel, v.longBarsSpec, v.destination]),
      ),
  );

  readonly visibleWalls = computed(() =>
    this.store.walls().filter((w) => this.store.matchesSearch([w.code, w.description, w.frente, w.axes, w.fcSpec])),
  );

  readonly visibleStairs = computed(() =>
    this.store.stairs().filter((e) => this.store.matchesSearch([e.code, e.levelRange, e.frente])),
  );

  readonly visibleExcavaciones = computed(() =>
    this.store
      .excavaciones()
      .filter((ex) => this.store.matchesSearch([ex.id, ex.activity, ex.frente, ex.axes, ex.material, ex.equipment])),
  );

  readonly visibleMeshes = computed(() =>
    this.store.meshes().filter((m) => this.store.matchesSearch([m.frente, m.layer, m.meshType, m.panelSpec])),
  );

  readonly visibleBastones = computed(() =>
    this.store.bastones().filter((b) => this.store.matchesSearch([b.mark, b.frente, b.location, b.barDiameter])),
  );

  readonly cadFootprintPaths = computed(() =>
    this.store.regionPolygons3D().map((reg: RegionPolygon3D) => ({
      key: `${reg.frente}-${reg.sector}`,
      pathD: this.buildSvgPathWithHoles(reg.outer, reg.holes),
    })),
  );

  readonly meshCanvasPanels = computed(() => {
    const panels: { id: string; x: number; y: number; w: number; h: number; isCut: boolean; label: string }[] = [];
    const layerTag = this.meshLayer() === 'Ambos' ? 'D106/84' : this.meshLayer();
    const cols = [
      { x: 42, w: 143, label: 'F1' },
      { x: 185, w: 175, label: 'F2' },
      { x: 360, w: 175, label: 'F3' },
      { x: 535, w: 142, label: 'F4' },
      { x: 677, w: 46, label: 'Remate', isCut: true },
    ];
    const rows = [
      { y: 38, h: 48, prefix: 'Norte' },
      { y: 88, h: 48, prefix: 'Corr', cutThird: true },
      { y: 138, h: 52, prefix: 'Sur', isCutRow: true },
    ];
    rows.forEach((r, ri) => {
      cols.forEach((c, ci) => {
        const isCut = Boolean(c.isCut || r.isCutRow || (r.cutThird && ci === 1));
        panels.push({
          id: `${ri}-${ci}`,
          x: c.x,
          y: r.y,
          w: c.w - 3,
          h: r.h,
          isCut,
          label: isCut ? `${layerTag} Cort.` : `${layerTag} Ent.`,
        });
      });
    });
    return panels;
  });

  readonly calcSummary = computed(() => {
    const board = TABLEROS.find((b) => b.id === this.boardId()) ?? TABLEROS[0];
    const prop = PARALES.find((p) => p.id === this.propId()) ?? PARALES[1];
    const dc = 2400 * this.hL();
    const wtcKgfM2 = dc + this.lc();
    const wtcKnM2 = (wtcKgfM2 * 9.8) / 1000;

    const wKn = (wtcKgfM2 * this.sv() * 9.8) / 1000;
    const vu = (wKn * this.lVigueta()) / 2;
    const mu = (wKn * this.lVigueta() * this.lVigueta()) / 8;
    const vuPct = (vu / 11.0) * 100;
    const muPct = (mu / 5.0) * 100;
    const joistOk = vuPct <= 100 && muPct <= 100;

    const hParal = Math.max(0.1, this.clearHeight() - board.thicknessM - 0.2 - 0.2);
    let phiRnKgf = 0;
    if (prop.fixedCapacityKg) {
      phiRnKgf = hParal <= prop.maxH ? prop.fixedCapacityKg : 0;
    } else if (hParal >= prop.minH && hParal <= prop.maxH) {
      const tier = prop.tiers.find((t) => hParal <= t.maxH + 1e-6);
      phiRnKgf = tier?.capacityKg ?? 0;
    }
    const aAf = this.lVigueta() * this.primarySpan();
    const wParKgf = wtcKgfM2 * aAf;
    const propOk = phiRnKgf > 0 && wParKgf <= phiRnKgf * 1.001;
    const propPct = phiRnKgf > 0 ? Math.min(100, (wParKgf / phiRnKgf) * 100) : 999;

    return { wtcKgfM2, wtcKnM2, vuPct, muPct, joistOk, hParal, phiRnKgf, wParKgf, propOk, propPct };
  });

  evalGridCell(sx: number, sy: number): { area: number; pct: number; ok: boolean; selected: boolean } {
    const sum = this.calcSummary();
    const area = sx * sy;
    const load = sum.wtcKgfM2 * area;
    const ok = sum.phiRnKgf > 0 && load <= sum.phiRnKgf * 1.001;
    const pct = sum.phiRnKgf > 0 ? (load / sum.phiRnKgf) * 100 : 999;
    const selected = Math.abs(this.lVigueta() - sx) < 0.01 && Math.abs(this.primarySpan() - sy) < 0.01;
    return { area, pct, ok, selected };
  }

  applyPreset(lv: number, lp: number): void {
    this.lVigueta.set(lv);
    this.primarySpan.set(lp);
  }

  onNumInput(targetSignal: { set: (v: number) => void }, event: Event): void {
    const v = Number((event.target as HTMLInputElement).value);
    if (Number.isFinite(v) && v >= 0) targetSignal.set(v);
  }

  onSelectBoard(event: Event): void {
    this.boardId.set((event.target as HTMLSelectElement).value);
  }

  onSelectProp(event: Event): void {
    this.propId.set((event.target as HTMLSelectElement).value);
  }

  private toCadSvgX(x: number): number {
    return Number((38 + ((x + 33.5) / 67.0) * 684).toFixed(1));
  }

  private toCadSvgY(y: number): number {
    return Number((190 - ((y + 7.5) / 15.0) * 156).toFixed(1));
  }

  private ringToCadSubpath(pts: Point2D[]): string {
    if (pts.length === 0) return '';
    return (
      pts
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${this.toCadSvgX(p.x)} ${this.toCadSvgY(p.y)}`)
        .join(' ') + ' Z'
    );
  }

  private buildSvgPathWithHoles(outer: Point2D[], holes: Point2D[][]): string {
    const outerSub = this.ringToCadSubpath(outer);
    const holeSubs = holes.map((h) => this.ringToCadSubpath(h)).join(' ');
    return `${outerSub} ${holeSubs}`.trim();
  }
}
