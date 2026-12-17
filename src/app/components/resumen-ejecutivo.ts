import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { GanttRiskService } from '../services/gantt-risk.service';
import { StructuralStoreService } from '../services/structural-store.service';

@Component({
  selector: 'app-resumen-ejecutivo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `
    <div class="space-y-6">
      <!-- Sequence Diagnostic & Quick Entry Hero Banner -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div class="lg:col-span-7 p-6 rounded-xl bg-slate-900 border border-slate-800 flex flex-col justify-between space-y-4">
          <div class="space-y-2">
            <div class="text-xs font-medium text-blue-400">
              Sonora Montana · Torre 1 Montaña (Caldas, Antioquia · Taller I · Entrega II)
            </div>
            <h2 class="text-xl sm:text-2xl font-bold text-slate-100 leading-tight">
              Control Maestro Reconciliado: 4.973,96 m³ Concreto · 318,03 Ton Acero · 20 Niveles + 40 Pilas
            </h2>
            <p class="text-sm text-slate-300 leading-relaxed">
              Consolidado oficial de <span class="font-mono text-slate-100">12.255,00 m²</span> habitables netos (<span class="font-mono text-slate-200">12.738,00 m²</span> brutos menos <span class="font-mono text-amber-300">483,00 m²</span> de buitrones y vacíos). La secuencia Takt balanceada con formaleta industrializada <span class="font-mono text-emerald-300">Outinord 14h</span> + <span class="font-mono text-emerald-300">Drop-Head 36h</span> reduce la torre completa frente al ciclo lineal tradicional.
            </p>
          </div>

          <div class="grid grid-cols-3 gap-3 pt-2 border-t border-slate-800 text-xs">
            <div>
              <div class="text-slate-400">Ciclo Lineal (20 Niv.)</div>
              <div class="text-lg font-bold font-mono text-amber-400 tabular-nums">
                {{ gantt.baselineDurationDays() }} días base
              </div>
            </div>
            <div>
              <div class="text-slate-400">Ciclo Takt Optimizado</div>
              <div class="text-lg font-bold font-mono text-emerald-400 tabular-nums">
                {{ gantt.optimizedDurationDays() }} días base
              </div>
            </div>
            <div>
              <div class="text-slate-400">Exposición Riesgo (EMV)</div>
              <div class="text-lg font-bold font-mono text-red-400 tabular-nums">
                +{{ gantt.totalEmvDelayDays() }} d prob.
              </div>
            </div>
          </div>

          <div class="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              (click)="store.setModule('secuencia')"
              class="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <mat-icon class="!text-base !w-4 !h-4">view_timeline</mat-icon>
              <span>Abrir Gantt CPM y Simulación 4D BIM</span>
            </button>
            <button
              type="button"
              (click)="store.setModule('cantidades')"
              class="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <mat-icon class="!text-base !w-4 !h-4">architecture</mat-icon>
              <span>Ver 7 Capítulos Maestros y Despieces</span>
            </button>
          </div>
        </div>

        <div class="lg:col-span-5 p-5 rounded-xl bg-slate-900 border border-slate-800 flex flex-col justify-between space-y-3">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-sm font-semibold text-slate-100">Modelo 4D de Secuencia Constructiva</h3>
            <span class="text-xs font-mono text-slate-400">40 Pilas · 20 Niveles</span>
          </div>
          <video
            controls
            preload="metadata"
            src="/assets/aistudio/Presentaci_n2.pptx_3__f90fc4bd.mp4"
            class="w-full rounded-lg border border-slate-800 bg-black aspect-video"
          ></video>
          <p class="text-xs text-slate-400">
            Silueta real Torre 1 Montaña con vacíos de ascensores, 7 tráileres de campamento, bodega azul, planta de concreto con bomba estacionaria y grúa torre.
          </p>
        </div>
      </div>

      <!-- 4 Executive Reconciliation Alerts -->
      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
        <div class="p-3.5 rounded-xl bg-amber-950/30 border border-amber-800/70 space-y-1">
          <div class="text-[11px] font-mono font-semibold text-amber-300">ALERTA LOGÍSTICA · SEM 4</div>
          <div class="text-xs font-semibold text-slate-100">Lote Acero Pesado (#10, #8, #7, #6)</div>
          <div class="text-[11px] text-slate-300">
            62.875,57 kg exclusivos de subestructura (40 Pilas + Vigas VF). Cierre total a 0 kg en patio al finalizar Semana 4.
          </div>
        </div>
        <div class="p-3.5 rounded-xl bg-emerald-950/30 border border-emerald-800/70 space-y-1">
          <div class="text-[11px] font-mono font-semibold text-emerald-300">META ROTACIÓN · TAKT 7D</div>
          <div class="text-xs font-semibold text-slate-100">Outinord 14h + Drop-Head 36h</div>
          <div class="text-[11px] text-slate-300">
            Desencofrado de 64 muros/piso a 14h (≥ 8.5 MPa) y losas Drop-Head a 36h (≥ 14 MPa) con 2 niveles de reshoring.
          </div>
        </div>
        <div class="p-3.5 rounded-xl bg-blue-950/30 border border-blue-800/70 space-y-1">
          <div class="text-[11px] font-mono font-semibold text-blue-300">RECONCILIACIÓN 20 NIVELES</div>
          <div class="text-xs font-semibold text-slate-100">Normalización de Rendimientos</div>
          <div class="text-[11px] text-slate-300">
            Ampliada hoja de 16 a 20 pisos, corregido #DIV/0! en provisionales (4 cuadrillas) y error de copia (113.227 kg → 3.260,48 kg).
          </div>
        </div>
        <div class="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
          <div class="text-[11px] font-mono font-semibold text-cyan-300">MALLAS EXCLUSIVAS DE LOSA</div>
          <div class="text-xs font-semibold text-slate-100">2.021 Netos vs. 2.122/2.132 Compra</div>
          <div class="text-[11px] text-slate-300">
            D-106 sup. y D-84 inf. exclusivas de losa (+2,68% traslapo). Muros M-01..M-15 arman con parrillas #4/#3 y grapas 6mm.
          </div>
        </div>
      </div>

      <!-- Master 7 Chapters Table -->
      <div class="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
        <div class="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-sm font-semibold text-slate-100">
            Resumen Maestro de los 7 Capítulos Estructurales (Torre 1 Montaña)
          </h3>
          <span class="text-xs font-mono text-blue-400">
            Subestructura: 1.315,13 m³ (26,4%) · Superestructura: 3.658,83 m³ (73,6%)
          </span>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs border-collapse">
            <thead class="bg-slate-950 text-slate-400 border-b border-slate-800">
              <tr>
                <th class="py-2.5 px-3 text-left font-semibold">Sistema</th>
                <th class="py-2.5 px-3 text-left font-semibold">Capítulo Estructural</th>
                <th class="py-2.5 px-3 text-left font-semibold">f'c</th>
                <th class="py-2.5 px-3 text-right font-semibold">Concreto (m³)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Acero (kg)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Cuantía (kg/m³)</th>
                <th class="py-2.5 px-3 text-right font-semibold">kg/m² Hab.</th>
                <th class="py-2.5 px-3 text-left font-semibold">Nota de Control</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/80">
              @for (ch of store.masterChapters(); track ch.element) {
                <tr class="hover:bg-slate-800/40">
                  <td class="py-2 px-3">
                    <span
                      class="font-mono text-[11px] font-semibold"
                      [class]="ch.system === 'Subestructura' ? 'text-amber-300' : 'text-blue-300'"
                    >
                      {{ ch.system }}
                    </span>
                  </td>
                  <td class="py-2 px-3 font-medium text-slate-100">{{ ch.element }}</td>
                  <td class="py-2 px-3 font-mono text-slate-300 whitespace-nowrap">{{ ch.fcSpec }}</td>
                  <td class="py-2 px-3 numeric-cell font-semibold text-slate-100">
                    {{ ch.concreteM3.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }} m³
                  </td>
                  <td class="py-2 px-3 numeric-cell font-semibold text-slate-100">
                    {{ ch.steelKg.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }} kg
                  </td>
                  <td class="py-2 px-3 numeric-cell font-bold text-blue-400">{{ ch.tenorKgM3.toFixed(2) }} kg/m³</td>
                  <td class="py-2 px-3 numeric-cell text-emerald-400">{{ ch.steelPerHabitableKgM2.toFixed(3) }} kg/m²</td>
                  <td class="py-2 px-3 text-slate-400 max-w-xs">{{ ch.technicalNote }}</td>
                </tr>
              }
            </tbody>
            <tfoot class="bg-slate-950 font-semibold text-slate-100 border-t border-slate-700">
              <tr>
                <td colspan="3" class="py-2.5 px-3">TOTAL RECONCILIADO TORRE 1 MONTAÑA</td>
                <td class="py-2.5 px-3 numeric-cell text-blue-400">4,973.96 m³</td>
                <td class="py-2.5 px-3 numeric-cell text-emerald-400">318,032.92 kg</td>
                <td class="py-2.5 px-3 numeric-cell text-blue-400">63.94 kg/m³</td>
                <td class="py-2.5 px-3 numeric-cell text-emerald-400">25.95 kg/m²</td>
                <td class="py-2.5 px-3 text-slate-400">Base 12,255.00 m² hab. (12,738 m² bruta)</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <!-- 5 Delivery Modules Directory -->
      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        <button
          type="button"
          (click)="store.setModule('sectorizacion')"
          class="text-left p-5 rounded-xl bg-slate-900 hover:bg-slate-800/80 border border-slate-800 transition-colors space-y-2"
        >
          <div class="flex items-center justify-between">
            <span class="text-xs font-mono text-blue-400">MÓDULO 01</span>
            <mat-icon class="!text-lg !w-5 !h-5 text-slate-400">grid_view</mat-icon>
          </div>
          <h3 class="text-sm font-semibold text-slate-100">Sectorización y Nomenclatura</h3>
          <p class="text-xs text-slate-400">
            Frentes 1–4 (Ejes 1–34), planta poligonal 591,00 m² netos/piso, 15 muros (1.216 und) y 20 losas P-01..P-20.
          </p>
        </button>

        <button
          type="button"
          (click)="store.setModule('cantidades')"
          class="text-left p-5 rounded-xl bg-slate-900 hover:bg-slate-800/80 border border-slate-800 transition-colors space-y-2"
        >
          <div class="flex items-center justify-between">
            <span class="text-xs font-mono text-blue-400">MÓDULO 02</span>
            <mat-icon class="!text-lg !w-5 !h-5 text-slate-400">calculate</mat-icon>
          </div>
          <h3 class="text-sm font-semibold text-slate-100">Cantidades, Memorias y Dibujos CAD</h3>
          <p class="text-xs text-slate-400">
            40 Pilas con campana @ 22m, 44 Vigas VF, 20 Tramos ESC-1, 10 Excavaciones, 5 Formaletas y Mallas D-106/D-84.
          </p>
        </button>

        <button
          type="button"
          (click)="store.setModule('tenores')"
          class="text-left p-5 rounded-xl bg-slate-900 hover:bg-slate-800/80 border border-slate-800 transition-colors space-y-2"
        >
          <div class="flex items-center justify-between">
            <span class="text-xs font-mono text-emerald-400">MÓDULO 03</span>
            <mat-icon class="!text-lg !w-5 !h-5 text-slate-400">analytics</mat-icon>
          </div>
          <h3 class="text-sm font-semibold text-slate-100">Tenores por Actividad y Subsistema</h3>
          <p class="text-xs text-slate-400">
            63,94 kg/m³ Acero/Concreto · 25,95 kg/m² Habitable (24,97 kg/m² Bruta) · 0,4059 m³/m² Concreto/Área.
          </p>
        </button>

        <button
          type="button"
          (click)="store.setModule('rendimientos')"
          class="text-left p-5 rounded-xl bg-slate-900 hover:bg-slate-800/80 border border-slate-800 transition-colors space-y-2"
        >
          <div class="flex items-center justify-between">
            <span class="text-xs font-mono text-amber-400">MÓDULO 04</span>
            <mat-icon class="!text-lg !w-5 !h-5 text-slate-400">speed</mat-icon>
          </div>
          <h3 class="text-sm font-semibold text-slate-100">Rendimientos de Ejecución (20 Pisos)</h3>
          <p class="text-xs text-slate-400">
            Outinord 14h (185,7 m²/d), Drop-Head 36h, META-INF-1 (2 pilas/d), META-INF-2 (120 m³/d) y matriz 20 niveles.
          </p>
        </button>

        <button
          type="button"
          (click)="store.setModule('suministros')"
          class="text-left p-5 rounded-xl bg-slate-900 hover:bg-slate-800/80 border border-slate-800 transition-colors space-y-2"
        >
          <div class="flex items-center justify-between">
            <span class="text-xs font-mono text-amber-400">MÓDULO 05</span>
            <mat-icon class="!text-lg !w-5 !h-5 text-slate-400">local_shipping</mat-icon>
          </div>
          <h3 class="text-sm font-semibold text-slate-100">Programa de Suministros y Stocks +5%</h3>
          <p class="text-xs text-slate-400">
            8 diámetros (#10 a 6mm), 5 stocks mínimos 3 días, frentes +5% (5.222,66 m³) y 2.008,64 Ton de cemento.
          </p>
        </button>

        <button
          type="button"
          (click)="store.setModule('secuencia')"
          class="text-left p-5 rounded-xl bg-slate-900 hover:bg-slate-800/80 border border-slate-800 transition-colors space-y-2"
        >
          <div class="flex items-center justify-between">
            <span class="text-xs font-mono text-red-400">CPM + BIM 4D</span>
            <mat-icon class="!text-lg !w-5 !h-5 text-slate-400">view_timeline</mat-icon>
          </div>
          <h3 class="text-sm font-semibold text-slate-100">Gantt CPM, Riesgos y Visor 4D BIM</h3>
          <p class="text-xs text-slate-400">
            Modelo 3D/4D poligonal 20 pisos con Rayos X, 40 pilas con campana, planta de concreto y 5 tomas de cámara.
          </p>
        </button>
      </div>
    </div>
  `,
})
export class ResumenEjecutivo {
  readonly store = inject(StructuralStoreService);
  readonly gantt = inject(GanttRiskService);
}
