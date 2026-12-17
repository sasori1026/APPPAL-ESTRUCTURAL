import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { StructuralStoreService } from '../services/structural-store.service';

@Component({
  selector: 'app-module-tenores',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-slate-900 border border-slate-800">
        <div>
          <h2 class="text-lg font-semibold text-slate-100">
            Módulo 3: Definición de Tenores por Actividad y Subsistema
          </h2>
          <p class="text-xs text-slate-400 mt-0.5">
            Indicadores de eficiencia estructural (kg/m³, kg/m², m³/m²) calibrados para Torre 1 Montaña (4,973.96 m³ · 318.03 Ton)
          </p>
        </div>

        <div class="inline-flex p-1 bg-slate-950 border border-slate-800 rounded-lg gap-1">
          <button
            type="button"
            (click)="store.setAreaBaseMode('habitable')"
            class="px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap"
            [class]="store.areaBaseMode() === 'habitable' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-100'"
          >
            Área Habitable Neta (12,255.00 m²)
          </button>
          <button
            type="button"
            (click)="store.setAreaBaseMode('bruta')"
            class="px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap"
            [class]="store.areaBaseMode() === 'bruta' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-100'"
          >
            Área Bruta + Vacíos (12,738.00 m²)
          </button>
        </div>
      </div>

      <!-- Global Tenores Highlight -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div class="p-5 rounded-xl bg-slate-900 border border-slate-800">
          <div class="text-xs text-slate-400">Cuantía Acero / Concreto Global</div>
          <div class="mt-2 text-3xl font-bold font-mono text-blue-400 tabular-nums">
            {{ store.kpiSummary().avgRatioKgM3.toFixed(2) }} <span class="text-base font-normal text-slate-400">kg/m³</span>
          </div>
          <div class="mt-2 text-xs font-mono text-slate-400">
            {{ store.kpiSummary().steelKg.toLocaleString() }} kg / {{ store.kpiSummary().concreteVolumeM3.toLocaleString() }} m³
          </div>
        </div>

        <div class="p-5 rounded-xl bg-slate-900 border border-slate-800">
          <div class="text-xs text-slate-400">Ratio Acero / Área Construida</div>
          <div class="mt-2 text-3xl font-bold font-mono text-emerald-400 tabular-nums">
            {{ store.activeSteelPerAreaKgM2().toFixed(2) }} <span class="text-base font-normal text-slate-400">kg/m²</span>
          </div>
          <div class="mt-2 text-xs font-mono text-slate-400">
            Base activa: {{ store.activeBuiltAreaM2().toLocaleString() }} m² ({{ store.areaBaseMode() === 'habitable' ? 'Habitable Neta' : 'Bruta Total' }})
          </div>
        </div>

        <div class="p-5 rounded-xl bg-slate-900 border border-slate-800">
          <div class="text-xs text-slate-400">Ratio Concreto / Área Construida</div>
          <div class="mt-2 text-3xl font-bold font-mono text-amber-400 tabular-nums">
            {{ store.activeConcretePerAreaM3M2().toFixed(4) }} <span class="text-base font-normal text-slate-400">m³/m²</span>
          </div>
          <div class="mt-2 text-xs font-mono text-slate-400">
            Espesor equivalente global: {{ (store.activeConcretePerAreaM3M2() * 100).toFixed(2) }} cm
          </div>
        </div>
      </div>

      <!-- Visual Ratio Comparison Bars -->
      <div class="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-sm font-semibold text-slate-100">
            Comparativa de Cuantía por Subsistema vs. Promedio Global (63.94 kg/m³)
          </h3>
          <span class="text-xs font-mono text-slate-400">Unidad: kg/m³ · kg/m² · m³/m²</span>
        </div>
        <div class="space-y-3">
          @for (row of computedTenores(); track row.subsystem) {
            <div class="space-y-1">
              <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span class="font-medium text-slate-200">{{ row.subsystem }}</span>
                <span class="font-mono text-slate-100 tabular-nums">
                  {{ row.ratioKgM3.toFixed(2) }} kg/m³ · {{ row.dynamicSteelPerArea.toFixed(2) }} kg/m² · {{ row.dynamicConcretePerArea.toFixed(4) }} m³/m²
                </span>
              </div>
              <div class="h-2.5 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                <div
                  class="h-full transition-all duration-200"
                  [class]="row.ratioKgM3 >= 120 ? 'bg-amber-500' : row.ratioKgM3 >= 63.94 ? 'bg-blue-500' : 'bg-emerald-500'"
                  [style.width.%]="Math.min(100, (row.ratioKgM3 / 250) * 100)"
                ></div>
              </div>
            </div>
          }
        </div>
      </div>

      <!-- Subsystem Tenores Table -->
      <div class="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
        <div class="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-sm font-semibold text-slate-100">
            Tenores Específicos por Subsistema Estructural (7 Capítulos)
          </h3>
          <span class="text-xs font-mono text-slate-400">
            Base {{ store.activeBuiltAreaM2().toLocaleString() }} m²
          </span>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs border-collapse">
            <thead class="bg-slate-950 text-slate-400 border-b border-slate-800">
              <tr>
                <th class="py-2.5 px-3 text-left font-semibold">Subsistema</th>
                <th class="py-2.5 px-3 text-left font-semibold">Sistema</th>
                <th class="py-2.5 px-3 text-left font-semibold">Especificación Concreto</th>
                <th class="py-2.5 px-3 text-right font-semibold">Concreto (m³)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Acero (kg)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Cuantía (kg/m³)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Acero/Área (kg/m²)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Concreto/Área (m³/m²)</th>
                <th class="py-2.5 px-3 text-left font-semibold">Control</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/80">
              @for (row of computedTenores(); track row.subsystem) {
                <tr class="hover:bg-slate-800/40">
                  <td class="py-2.5 px-3 font-semibold text-slate-100">{{ row.subsystem }}</td>
                  <td class="py-2.5 px-3">
                    <span
                      class="px-2 py-0.5 rounded text-[11px] font-semibold"
                      [class]="row.system === 'Subestructura' ? 'bg-amber-950/70 text-amber-300' : 'bg-blue-950/70 text-blue-300'"
                    >
                      {{ row.system }}
                    </span>
                  </td>
                  <td class="py-2.5 px-3 font-mono text-slate-300">{{ row.concreteSpec }}</td>
                  <td class="py-2.5 px-3 numeric-cell text-slate-200">{{ row.concreteM3.toFixed(2) }} m³</td>
                  <td class="py-2.5 px-3 numeric-cell text-slate-200">{{ row.steelKg.toLocaleString() }} kg</td>
                  <td class="py-2.5 px-3 numeric-cell font-bold text-blue-400">{{ row.ratioKgM3.toFixed(2) }} kg/m³</td>
                  <td class="py-2.5 px-3 numeric-cell text-emerald-400">{{ row.dynamicSteelPerArea.toFixed(2) }} kg/m²</td>
                  <td class="py-2.5 px-3 numeric-cell text-amber-400">{{ row.dynamicConcretePerArea.toFixed(4) }} m³/m²</td>
                  <td class="py-2.5 px-3 text-slate-400 max-w-[230px]">{{ row.statusNote }}</td>
                </tr>
              }
            </tbody>
            <tfoot class="bg-slate-950 font-semibold text-slate-100 border-t border-slate-700">
              <tr>
                <td colspan="3" class="py-2.5 px-3">CONSOLIDADO GLOBAL DEL PROYECTO (20 NIVELES + SUB)</td>
                <td class="py-2.5 px-3 numeric-cell">{{ store.kpiSummary().concreteVolumeM3.toFixed(2) }} m³</td>
                <td class="py-2.5 px-3 numeric-cell">{{ store.kpiSummary().steelKg.toLocaleString() }} kg</td>
                <td class="py-2.5 px-3 numeric-cell text-blue-400">{{ store.kpiSummary().avgRatioKgM3.toFixed(2) }} kg/m³</td>
                <td class="py-2.5 px-3 numeric-cell text-emerald-400">{{ store.activeSteelPerAreaKgM2().toFixed(2) }} kg/m²</td>
                <td class="py-2.5 px-3 numeric-cell text-amber-400">{{ store.activeConcretePerAreaM3M2().toFixed(4) }} m³/m²</td>
                <td class="py-2.5 px-3 text-slate-400">{{ store.activeBuiltAreaM2().toLocaleString() }} m² área base</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  `,
})
export class ModuleTenores {
  readonly store = inject(StructuralStoreService);
  readonly Math = Math;

  readonly computedTenores = computed(() => {
    const area = Math.max(1, this.store.activeBuiltAreaM2());
    return this.store
      .tenores()
      .filter((t) => this.store.matchesSearch([t.subsystem, t.system, t.concreteSpec, t.statusNote]))
      .map((t) => ({
        ...t,
        dynamicSteelPerArea: t.steelKg / area,
        dynamicConcretePerArea: t.concreteM3 / area,
      }));
  });
}
