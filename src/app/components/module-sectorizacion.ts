import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Point2D, RegionPolygon3D } from '../models/structural.models';
import { StructuralStoreService } from '../services/structural-store.service';

interface SvgPolygonShape {
  key: string;
  frente: string;
  sector: string;
  pointsAttr: string;
  pathD: string;
  centroidX: number;
  centroidY: number;
  colorCss: string;
  lightCss: string;
}

@Component({
  selector: 'app-module-sectorizacion',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-slate-900 border border-slate-800">
        <div>
          <h2 class="text-lg font-semibold text-slate-100">
            Módulo 1: Sectorización y Nomenclatura Estructural — Torre 1 Montaña
          </h2>
          <p class="text-xs text-slate-400 mt-0.5">
            Frentes 1–4 (Ejes 1–34 · 67.0 × 15.0 m) · Muros M1–M15 (1,216 und en 19 niv.) · Losas P-01 a Cubierta P-20
          </p>
        </div>
        <div class="inline-flex flex-wrap p-1 bg-slate-950 border border-slate-800 rounded-lg gap-1">
          <button
            type="button"
            (click)="tab.set('frentes')"
            class="px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap"
            [class]="tab() === 'frentes' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-100'"
          >
            Frentes y Áreas (4)
          </button>
          <button
            type="button"
            (click)="tab.set('muros')"
            class="px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap"
            [class]="tab() === 'muros' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-100'"
          >
            Matriz Muros M1–M15 (15)
          </button>
          <button
            type="button"
            (click)="tab.set('losas')"
            class="px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap"
            [class]="tab() === 'losas' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-100'"
          >
            Losas por Nivel P-01–P-20 (20)
          </button>
        </div>
      </div>

      @if (tab() === 'frentes') {
        <!-- Visual Sectorization Plan (Real 12-Region Polygons + Elevator/Buitrón Voids) + Area Balance -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div class="lg:col-span-7 p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 class="text-sm font-semibold text-slate-100">
                  Planta Poligonal Real con Vacíos de Ascensores y Buitrones (67.0 × 15.0 m)
                </h3>
                <p class="text-[11px] text-slate-400">
                  Haz clic en cualquier frente para filtrar la matriz inferior · 12 regiones estructurales (Norte, Corredor, Sur)
                </p>
              </div>
              <div class="flex items-center gap-2">
                @if (selectedFrenteFilter() !== 'ALL') {
                  <button
                    type="button"
                    (click)="selectedFrenteFilter.set('ALL')"
                    class="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-medium text-slate-200"
                  >
                    Ver todos ({{ selectedFrenteFilter() }})
                  </button>
                }
                <span class="text-xs font-mono text-emerald-400">Losa Neta: 591.00 m²</span>
              </div>
            </div>

            <svg viewBox="0 0 700 225" class="w-full h-auto bg-slate-950 rounded-lg border border-slate-800">
              <!-- Grid Guide Lines -->
              <line x1="25" y1="28" x2="675" y2="28" stroke="#1e293b" stroke-dasharray="4 3" />
              <line x1="25" y1="105" x2="675" y2="105" stroke="#1e293b" stroke-dasharray="3 3" />
              <line x1="25" y1="182" x2="675" y2="182" stroke="#1e293b" stroke-dasharray="4 3" />

              <!-- Axis Boundary Dividers: F1 [-33.5..-15.5], F2 [-15.5..0], F3 [0..16.5], F4 [16.5..33.5] -->
              @for (div of frenteDividers(); track div.label) {
                <line
                  [attr.x1]="div.svgX"
                  y1="24"
                  [attr.x2]="div.svgX"
                  y2="188"
                  stroke="#334155"
                  stroke-width="1"
                  stroke-dasharray="3 3"
                />
                <text
                  [attr.x]="div.svgX"
                  y="17"
                  text-anchor="middle"
                  font-size="8.5"
                  font-family="JetBrains Mono"
                  fill="#94a3b8"
                >
                  {{ div.label }}
                </text>
              }

              <!-- 12 Real Polygonal Regions with Hole Cutouts (evenodd fill-rule) -->
              @for (poly of svgPolygons(); track poly.key) {
                <path
                  [attr.d]="poly.pathD"
                  fill-rule="evenodd"
                  [attr.fill]="poly.colorCss"
                  [attr.fill-opacity]="selectedFrenteFilter() === 'ALL' || selectedFrenteFilter() === poly.frente ? '0.32' : '0.09'"
                  [attr.stroke]="poly.lightCss"
                  [attr.stroke-width]="selectedFrenteFilter() === poly.frente ? '1.8' : '1.1'"
                  class="cursor-pointer transition-opacity"
                  (click)="toggleFrenteFilter(poly.frente)"
                />
              }

              <!-- Labels per Frente -->
              @for (lbl of frenteSvgLabels(); track lbl.frente) {
                <g class="pointer-events-none">
                  <text
                    [attr.x]="lbl.svgX"
                    y="102"
                    text-anchor="middle"
                    font-size="10.5"
                    font-weight="700"
                    [attr.fill]="lbl.color"
                  >
                    {{ lbl.frente.toUpperCase() }}
                  </text>
                  <text
                    [attr.x]="lbl.svgX"
                    y="115"
                    text-anchor="middle"
                    font-size="9"
                    font-family="JetBrains Mono"
                    fill="#f8fafc"
                  >
                    {{ lbl.netAreaM2.toFixed(2) }} m² ({{ lbl.sharePct.toFixed(1) }}%)
                  </text>
                </g>
              }

              <!-- Bottom Architectural Legend -->
              <rect x="28" y="196" width="12" height="10" fill="#06b6d4" fill-opacity="0.35" stroke="#67e8f9" />
              <text x="45" y="204" font-size="9" fill="#cbd5e1">F1 (154.30 m²)</text>
              <rect x="148" y="196" width="12" height="10" fill="#3b82f6" fill-opacity="0.35" stroke="#93c5fd" />
              <text x="165" y="204" font-size="9" fill="#cbd5e1">F2 Núcleo + Ascensores (131.50 m²)</text>
              <rect x="362" y="196" width="12" height="10" fill="#f59e0b" fill-opacity="0.35" stroke="#fcd34d" />
              <text x="379" y="204" font-size="9" fill="#cbd5e1">F3 (150.40 m²)</text>
              <rect x="478" y="196" width="12" height="10" fill="#10b981" fill-opacity="0.35" stroke="#6ee7b7" />
              <text x="495" y="204" font-size="9" fill="#cbd5e1">F4 (154.80 m²)</text>
              <rect x="595" y="196" width="12" height="10" fill="#020617" stroke="#64748b" stroke-dasharray="2 2" />
              <text x="612" y="204" font-size="9" fill="#94a3b8">Vacíos (59/piso)</text>
            </svg>
          </div>

          <div class="lg:col-span-5 p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
            <h3 class="text-sm font-semibold text-slate-100">
              Balance de Carga Operativa por Frente (Planta Tipo)
            </h3>
            <p class="text-xs text-slate-400">
              Meta Takt equilibrada: <span class="font-mono text-emerald-400">147.75 m²/frente</span> (25.0% por sector) · 16 muros/frente (64/piso).
            </p>
            <div class="space-y-3">
              @for (f of visibleFrentes(); track f.id) {
                <button
                  type="button"
                  (click)="toggleFrenteFilter(f.name)"
                  class="w-full text-left space-y-1 p-2 rounded-lg transition-colors"
                  [class]="selectedFrenteFilter() === f.name ? 'bg-slate-800/80 ring-1 ring-blue-500/60' : 'hover:bg-slate-800/40'"
                >
                  <div class="flex items-center justify-between text-xs">
                    <span class="font-medium text-slate-200">{{ f.name }} · {{ f.axes }} ({{ f.wallsPerLevel }} muros)</span>
                    <span class="font-mono text-slate-100 tabular-nums">
                      {{ f.netAreaM2.toFixed(2) }} m² ({{ f.sharePct.toFixed(1) }}%)
                    </span>
                  </div>
                  <div class="h-2.5 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                    <div
                      class="h-full transition-all duration-200"
                      [class]="f.id === 'F2' ? 'bg-blue-500' : f.id === 'F3' ? 'bg-amber-500' : f.id === 'F4' ? 'bg-emerald-500' : 'bg-cyan-500'"
                      [style.width.%]="(f.netAreaM2 / 165) * 100"
                    ></div>
                  </div>
                  <div class="flex items-center justify-between text-[11px] font-mono text-slate-400">
                    <span>Concreto/piso: {{ f.concretePerFloorM3.toFixed(2) }} m³</span>
                    <span>{{ f.sheetsCount }} mallas · {{ f.propsArmingQty }} puntales</span>
                  </div>
                </button>
              }
            </div>
          </div>
        </div>

        <!-- Complete Frentes Table -->
        <div class="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
          <div class="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-sm font-semibold text-slate-100">
              Distribución de Áreas Brutas, Vacíos de Buitrones y Áreas Netas por Frente
            </h3>
            <span class="text-xs font-mono text-slate-400">
              4 Frentes · 59 Vacíos/piso (483.00 m² acum.) · 64 Muros/piso (1,216 en 19 niv.)
            </span>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-xs border-collapse">
              <thead class="bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th class="py-2.5 px-3 text-left font-semibold">Frente</th>
                  <th class="py-2.5 px-3 text-left font-semibold">Ejes</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Área Bruta (m²)</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Vacíos (Und)</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Área Vacíos (m²)</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Área Neta (m²)</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Muros / Piso</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Concreto / Piso</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Participación</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Mallas / Puntales</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/80">
                @for (f of visibleFrentes(); track f.id) {
                  <tr class="hover:bg-slate-800/40">
                    <td class="py-2.5 px-3 font-semibold text-slate-100">{{ f.name }}</td>
                    <td class="py-2.5 px-3 font-mono text-slate-300">{{ f.axes }}</td>
                    <td class="py-2.5 px-3 numeric-cell text-slate-200">{{ f.grossAreaM2.toFixed(2) }} m²</td>
                    <td class="py-2.5 px-3 numeric-cell text-slate-300">{{ f.voidsCount }} und</td>
                    <td class="py-2.5 px-3 numeric-cell text-amber-400">−{{ f.voidsAreaM2.toFixed(2) }} m²</td>
                    <td class="py-2.5 px-3 numeric-cell font-bold text-slate-100">{{ f.netAreaM2.toFixed(2) }} m²</td>
                    <td class="py-2.5 px-3 numeric-cell text-blue-300">{{ f.wallsPerLevel }} und</td>
                    <td class="py-2.5 px-3 numeric-cell text-slate-200">{{ f.concretePerFloorM3.toFixed(2) }} m³</td>
                    <td class="py-2.5 px-3 numeric-cell text-slate-300">{{ f.sharePct.toFixed(1) }}%</td>
                    <td class="py-2.5 px-3 numeric-cell text-slate-300">
                      {{ f.sheetsCount }} und · {{ f.propsArmingQty }} pt
                    </td>
                  </tr>
                }
              </tbody>
              <tfoot class="bg-slate-950 font-semibold text-slate-100 border-t border-slate-700">
                <tr>
                  <td colspan="2" class="py-2.5 px-3">TOTAL PLANTA TIPO (4 FRENTES)</td>
                  <td class="py-2.5 px-3 numeric-cell">667.50 m²</td>
                  <td class="py-2.5 px-3 numeric-cell">59 und</td>
                  <td class="py-2.5 px-3 numeric-cell text-amber-400">−76.50 m²</td>
                  <td class="py-2.5 px-3 numeric-cell text-emerald-400">591.00 m²</td>
                  <td class="py-2.5 px-3 numeric-cell text-blue-300">64 und</td>
                  <td class="py-2.5 px-3 numeric-cell">189.01 m³</td>
                  <td class="py-2.5 px-3 numeric-cell">100.0%</td>
                  <td class="py-2.5 px-3 numeric-cell">104 und · 290 pt</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      }

      @if (tab() === 'muros') {
        <div class="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
          <div class="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-sm font-semibold text-slate-100">
              Matriz Completa de Nomenclatura de Muros y Pantallas (M-01 a M-15 · 1,216 Muros en 19 Niveles)
            </h3>
            <span class="text-xs font-mono text-emerald-400">
              {{ visibleWalls().length }} de 15 tipologías · 2,271.99 m³ · 123,186.09 kg
            </span>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-xs border-collapse">
              <thead class="bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th class="py-2.5 px-3 text-left font-semibold">Código</th>
                  <th class="py-2.5 px-3 text-left font-semibold">Tipología / Descripción</th>
                  <th class="py-2.5 px-3 text-left font-semibold">Frente</th>
                  <th class="py-2.5 px-3 text-left font-semibold">Ejes</th>
                  <th class="py-2.5 px-3 text-right font-semibold">e × L × H (m)</th>
                  <th class="py-2.5 px-3 text-left font-semibold">f'c</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Cant./Piso</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Total 19 Niv.</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Concreto (m³)</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Acero Total (kg)</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Cuantía (kg/m³)</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/80">
                @for (w of visibleWalls(); track w.code) {
                  <tr class="hover:bg-slate-800/40">
                    <td class="py-2 px-3 font-mono font-bold text-blue-400">{{ w.code }}</td>
                    <td class="py-2 px-3 text-slate-200 max-w-[230px]">
                      <div class="font-medium">{{ w.description }}</div>
                      <div class="text-[11px] font-mono text-slate-400">{{ w.reinforcementSpec }}</div>
                    </td>
                    <td class="py-2 px-3 text-slate-200 whitespace-nowrap">{{ w.frente }}</td>
                    <td class="py-2 px-3 text-slate-300 font-mono">{{ w.axes }}</td>
                    <td class="py-2 px-3 numeric-cell text-slate-300">
                      {{ w.thicknessM.toFixed(2) }} × {{ w.lengthM.toFixed(2) }} × {{ w.heightM.toFixed(2) }}
                    </td>
                    <td class="py-2 px-3 font-mono text-amber-300 whitespace-nowrap">{{ w.fcSpec }}</td>
                    <td class="py-2 px-3 numeric-cell text-slate-300">{{ w.qtyPerLevel }} und</td>
                    <td class="py-2 px-3 numeric-cell font-semibold text-blue-300">{{ w.total19Levels }} und</td>
                    <td class="py-2 px-3 numeric-cell text-slate-100 font-semibold">{{ w.concreteM3.toFixed(2) }} m³</td>
                    <td class="py-2 px-3 numeric-cell text-slate-100 font-semibold">{{ w.totalSteelKg.toLocaleString() }} kg</td>
                    <td class="py-2 px-3 numeric-cell text-emerald-400">{{ w.ratioKgM3.toFixed(2) }} kg/m³</td>
                  </tr>
                }
              </tbody>
              <tfoot class="bg-slate-950 font-semibold text-slate-100 border-t border-slate-700">
                <tr>
                  <td colspan="6" class="py-2.5 px-3">TOTAL MUROS Y PANTALLAS ESTRUCTURALES (P-01 A P-19)</td>
                  <td class="py-2.5 px-3 numeric-cell">64 und</td>
                  <td class="py-2.5 px-3 numeric-cell text-blue-300">1,216 und</td>
                  <td class="py-2.5 px-3 numeric-cell">2,271.99 m³</td>
                  <td class="py-2.5 px-3 numeric-cell">123,186.09 kg</td>
                  <td class="py-2.5 px-3 numeric-cell text-emerald-400">54.22 kg/m³</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      }

      @if (tab() === 'losas') {
        <div class="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
          <div class="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-sm font-semibold text-slate-100">
              Nomenclatura de Losas por Nivel (P-01 Contrapiso a Cubierta Técnica P-20 — 20 Niveles Completos)
            </h3>
            <span class="text-xs font-mono text-emerald-400">
              {{ visibleSlabs().length }} de 20 niveles · 1,309.14 m³ · 65,328.64 kg · 2,021 paneles netos
            </span>
          </div>
          <div class="overflow-x-auto max-h-[600px] overflow-y-auto">
            <table class="w-full text-xs border-collapse">
              <thead class="bg-slate-950 text-slate-400 border-b border-slate-800 sticky top-0">
                <tr>
                  <th class="py-2.5 px-3 text-left font-semibold">Nivel</th>
                  <th class="py-2.5 px-3 text-left font-semibold">Tipología</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Cota (m)</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Área Neta (m²)</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Espesor</th>
                  <th class="py-2.5 px-3 text-left font-semibold">f'c</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Concreto (m³)</th>
                  <th class="py-2.5 px-3 text-right font-semibold">D-106 Sup (kg)</th>
                  <th class="py-2.5 px-3 text-right font-semibold">D-84 Inf (kg)</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Bastones (kg)</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Acero Losa (kg)</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Mallas (Und)</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/80">
                @for (s of visibleSlabs(); track s.code) {
                  <tr class="hover:bg-slate-800/40">
                    <td class="py-2 px-3 font-mono font-bold text-blue-400 whitespace-nowrap">{{ s.level }}</td>
                    <td class="py-2 px-3 text-slate-200">{{ s.slabType }}</td>
                    <td class="py-2 px-3 numeric-cell text-slate-300">+{{ s.elevationM.toFixed(2) }} m</td>
                    <td class="py-2 px-3 numeric-cell font-semibold text-slate-100">{{ s.netAreaM2.toFixed(2) }} m²</td>
                    <td class="py-2 px-3 numeric-cell text-slate-300">{{ s.slabThicknessM.toFixed(2) }} m</td>
                    <td class="py-2 px-3 font-mono text-amber-300 whitespace-nowrap">{{ s.fcSpec }}</td>
                    <td class="py-2 px-3 numeric-cell font-semibold text-blue-300">{{ s.totalConcreteM3.toFixed(2) }} m³</td>
                    <td class="py-2 px-3 numeric-cell text-slate-300">{{ s.meshD106Kg.toLocaleString() }} kg</td>
                    <td class="py-2 px-3 numeric-cell text-slate-300">{{ s.meshD84Kg.toLocaleString() }} kg</td>
                    <td class="py-2 px-3 numeric-cell text-slate-300">{{ s.bastonesKg.toLocaleString() }} kg</td>
                    <td class="py-2 px-3 numeric-cell font-bold text-emerald-400">{{ s.totalSteelKg.toLocaleString() }} kg</td>
                    <td class="py-2 px-3 numeric-cell text-slate-200">{{ s.meshPanels }} pan.</td>
                  </tr>
                }
              </tbody>
              <tfoot class="bg-slate-950 font-semibold text-slate-100 border-t border-slate-700 sticky bottom-0">
                <tr>
                  <td colspan="3" class="py-2.5 px-3">TOTAL 20 NIVELES DE LOSA (P-01 A P-20)</td>
                  <td class="py-2.5 px-3 numeric-cell text-emerald-400">12,255.00 m²</td>
                  <td colspan="2" class="py-2.5 px-3 text-right text-slate-400">Bruta: 12,738.00 m² · Vacíos: 483.00 m²</td>
                  <td class="py-2.5 px-3 numeric-cell text-blue-300">1,309.14 m³</td>
                  <td class="py-2.5 px-3 numeric-cell">29,645.00 kg</td>
                  <td class="py-2.5 px-3 numeric-cell">24,780.00 kg</td>
                  <td class="py-2.5 px-3 numeric-cell">10,903.64 kg</td>
                  <td class="py-2.5 px-3 numeric-cell text-emerald-400">65,328.64 kg</td>
                  <td class="py-2.5 px-3 numeric-cell">2,021 netos</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      }
    </div>
  `,
})
export class ModuleSectorizacion {
  readonly store = inject(StructuralStoreService);
  readonly tab = signal<'frentes' | 'muros' | 'losas'>('frentes');
  readonly selectedFrenteFilter = signal<string>('ALL');

  readonly visibleFrentes = computed(() => {
    const filter = this.selectedFrenteFilter();
    return this.store.frentes().filter((f) => {
      if (filter !== 'ALL' && f.name !== filter) return false;
      return this.store.matchesSearch([f.name, f.axes, f.netAreaM2, f.description]);
    });
  });

  readonly visibleWalls = computed(() => {
    const filter = this.selectedFrenteFilter();
    return this.store.walls().filter((w) => {
      if (filter !== 'ALL' && !w.frente.includes(filter)) return false;
      return this.store.matchesSearch([w.code, w.description, w.frente, w.axes, w.fcSpec, w.reinforcementSpec]);
    });
  });

  readonly visibleSlabs = computed(() =>
    this.store
      .slabs()
      .filter((s) => this.store.matchesSearch([s.code, s.level, s.slabType, s.fcSpec, s.netAreaM2, s.totalSteelKg])),
  );

  readonly frenteDividers = computed(() => [
    { label: 'Eje 1 (−33.5m)', svgX: this.toSvgX(-33.5) },
    { label: 'F1 | F2 (−15.5m)', svgX: this.toSvgX(-15.5) },
    { label: 'Núcleo (0.0m)', svgX: this.toSvgX(0) },
    { label: 'F3 | F4 (+16.5m)', svgX: this.toSvgX(16.5) },
    { label: 'Eje 34 (+33.5m)', svgX: this.toSvgX(33.5) },
  ]);

  readonly svgPolygons = computed<SvgPolygonShape[]>(() =>
    this.store.regionPolygons3D().map((reg: RegionPolygon3D) => ({
      key: `${reg.frente}-${reg.sector}`,
      frente: reg.frente,
      sector: reg.sector,
      pointsAttr: reg.outer.map((pt) => `${this.toSvgX(pt.x)},${this.toSvgY(pt.y)}`).join(' '),
      pathD: this.buildSvgPathWithHoles(reg.outer, reg.holes),
      centroidX: this.toSvgX(reg.centroid.x),
      centroidY: this.toSvgY(reg.centroid.y),
      colorCss: reg.colorCss,
      lightCss: reg.lightCss,
    })),
  );

  readonly frenteSvgLabels = computed(() => {
    const xCenters: Record<string, number> = {
      'Frente 1': this.toSvgX(-24.5),
      'Frente 2': this.toSvgX(-7.75),
      'Frente 3': this.toSvgX(8.25),
      'Frente 4': this.toSvgX(25.0),
    };
    const colors: Record<string, string> = {
      'Frente 1': '#67e8f9',
      'Frente 2': '#93c5fd',
      'Frente 3': '#fcd34d',
      'Frente 4': '#6ee7b7',
    };
    return this.store.frentes().map((f) => ({
      frente: f.name,
      svgX: xCenters[f.name] ?? 350,
      netAreaM2: f.netAreaM2,
      sharePct: f.sharePct,
      color: colors[f.name] ?? '#f8fafc',
    }));
  });

  toggleFrenteFilter(frenteName: string): void {
    this.selectedFrenteFilter.update((cur) => (cur === frenteName ? 'ALL' : frenteName));
  }

  private toSvgX(x: number): number {
    // Map X in [-33.5, +33.5] -> [35, 665]
    return Number((35 + ((x + 33.5) / 67.0) * 630).toFixed(1));
  }

  private toSvgY(y: number): number {
    // Map Y in [-7.5, +7.5] -> [176, 34] (North +y at top)
    return Number((176 - ((y + 7.5) / 15.0) * 142).toFixed(1));
  }

  private ringToSvgSubpath(pts: Point2D[]): string {
    if (pts.length === 0) return '';
    return (
      pts
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${this.toSvgX(p.x)} ${this.toSvgY(p.y)}`)
        .join(' ') + ' Z'
    );
  }

  private buildSvgPathWithHoles(outer: Point2D[], holes: Point2D[][]): string {
    const outerSub = this.ringToSvgSubpath(outer);
    const holeSubs = holes.map((h) => this.ringToSvgSubpath(h)).join(' ');
    return `${outerSub} ${holeSubs}`.trim();
  }
}
