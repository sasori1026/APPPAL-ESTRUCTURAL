import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { StructuralStoreService } from '../services/structural-store.service';

@Component({
  selector: 'app-module-rendimientos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="p-4 rounded-xl bg-slate-900 border border-slate-800">
        <h2 class="text-lg font-semibold text-slate-100">
          Módulo 4: Rendimientos de Ejecución, Rotación Outinord/Drop-Head y Matriz Normalizada a 20 Niveles
        </h2>
        <p class="text-xs text-slate-400 mt-0.5">
          Tiempos operativos de formaleta (m²/día), acero (kg/día), vaciado de concreto (m³/h) y matriz completa normalizada sin #DIV/0! ni truncamiento
        </p>
      </div>

      <!-- Operational Benchmarks Strip -->
      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div class="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <div class="text-xs text-slate-400">Formaleta Muros Outinord (14h ≥ 8.5 MPa)</div>
          <div class="mt-1 text-2xl font-bold font-mono text-amber-400">185.70 m²/d</div>
          <div class="text-[11px] text-slate-400 mt-0.5">1,300 m²/piso · Rotación diaria por frente</div>
        </div>
        <div class="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <div class="text-xs text-slate-400">Formaleta Losa Drop-Head (36h ≥ 14 MPa)</div>
          <div class="mt-1 text-2xl font-bold font-mono text-blue-400">84.42 m²/d</div>
          <div class="text-[11px] text-slate-400 mt-0.5">591 m²/piso · 290 puntales + 145 cabezales</div>
        </div>
        <div class="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <div class="text-xs text-slate-400">META-INF-1 · Pilas Profundas @ 22m</div>
          <div class="mt-1 text-2xl font-bold font-mono text-emerald-400">2 pilas/día</div>
          <div class="text-[11px] text-slate-400 mt-0.5">35.3 m³/día Tremie · 40 pilas en 20 días</div>
        </div>
        <div class="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <div class="text-xs text-slate-400">META-INF-2 · Vigas VF Bombeadas</div>
          <div class="mt-1 text-2xl font-bold font-mono text-slate-100">120.0 m³/día</div>
          <div class="text-[11px] text-slate-400 mt-0.5">Bomba Putzmeister 60 m³/h · 609.13 m³ totales</div>
        </div>
      </div>

      <!-- 1. Rendimientos de Formaleta -->
      <div class="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
        <div class="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <h3 class="text-sm font-semibold text-slate-100">
            Rendimientos de Formaleta y Ratio de Rotación (FORM-01 a FORM-05)
          </h3>
          <span class="text-xs font-mono text-amber-400">Unidad: m²/cuadrilla-día · Horas Desencofrado</span>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs border-collapse">
            <thead class="bg-slate-950 text-slate-400 border-b border-slate-800">
              <tr>
                <th class="py-2.5 px-3 text-left font-semibold">Código</th>
                <th class="py-2.5 px-3 text-left font-semibold">Frente</th>
                <th class="py-2.5 px-3 text-left font-semibold">Sistema / Elemento</th>
                <th class="py-2.5 px-3 text-right font-semibold">Área por Piso (m²)</th>
                <th class="py-2.5 px-3 text-left font-semibold">Cuadrilla</th>
                <th class="py-2.5 px-3 text-right font-semibold">Rendimiento (m²/d)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Ciclo (días)</th>
                <th class="py-2.5 px-3 text-left font-semibold">Ratio Rotación</th>
                <th class="py-2.5 px-3 text-right font-semibold">Desencofrado</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/80">
              @for (r of visibleFormwork(); track r.code) {
                <tr class="hover:bg-slate-800/40">
                  <td class="py-2 px-3 font-mono font-bold text-blue-400">{{ r.code }}</td>
                  <td class="py-2 px-3 font-semibold text-slate-100">{{ r.frente }}</td>
                  <td class="py-2 px-3 text-slate-300">{{ r.element }}</td>
                  <td class="py-2 px-3 numeric-cell text-slate-200">{{ r.areaPerFloorM2.toFixed(2) }} m²</td>
                  <td class="py-2 px-3 text-slate-300">{{ r.crewSize }}</td>
                  <td class="py-2 px-3 numeric-cell font-bold text-blue-400">{{ r.dailyOutputM2Day.toFixed(2) }} m²/d</td>
                  <td class="py-2 px-3 numeric-cell text-slate-200">{{ r.rotationDaysPerCycle }} d</td>
                  <td class="py-2 px-3 font-mono text-amber-300">{{ r.effectiveRotationRatio }}</td>
                  <td class="py-2 px-3 numeric-cell text-emerald-400">{{ r.stripSpec }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- 2. Rendimientos de Acero -->
      <div class="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
        <div class="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <h3 class="text-sm font-semibold text-slate-100">
            Rendimientos de Acero (Canastas Pilas, VF, Muros M1–M15, Mallas y Bastones — 318,032.92 kg)
          </h3>
          <span class="text-xs font-mono text-emerald-400">Unidad: kg/cuadrilla-día · Horas/Ton</span>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs border-collapse">
            <thead class="bg-slate-950 text-slate-400 border-b border-slate-800">
              <tr>
                <th class="py-2.5 px-3 text-left font-semibold">Actividad de Refuerzo</th>
                <th class="py-2.5 px-3 text-left font-semibold">Alcance</th>
                <th class="py-2.5 px-3 text-left font-semibold">Fuerza Operativa</th>
                <th class="py-2.5 px-3 text-right font-semibold">Rendimiento (kg/d)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Masa Total (kg)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Días-Cuadrilla</th>
                <th class="py-2.5 px-3 text-right font-semibold">Horas / Ton</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/80">
              @for (s of visibleSteel(); track s.activity) {
                <tr class="hover:bg-slate-800/40">
                  <td class="py-2 px-3 font-semibold text-slate-100">{{ s.activity }}</td>
                  <td class="py-2 px-3 text-slate-300">{{ s.frenteScope }}</td>
                  <td class="py-2 px-3 text-slate-300">{{ s.crewSpec }}</td>
                  <td class="py-2 px-3 numeric-cell font-bold text-emerald-400">{{ s.dailyOutputKgDay.toLocaleString() }} kg/d</td>
                  <td class="py-2 px-3 numeric-cell text-slate-200">{{ s.totalMassKg.toLocaleString() }} kg</td>
                  <td class="py-2 px-3 numeric-cell text-slate-200">{{ s.estimatedCrewDays.toFixed(1) }} d</td>
                  <td class="py-2 px-3 numeric-cell text-slate-300">{{ s.hoursPerTon.toFixed(1) }} h/t</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- 3. Rendimientos de Vaciado -->
      <div class="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
        <div class="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <h3 class="text-sm font-semibold text-slate-100">
            Rendimientos de Vaciado de Concreto (Bomba Putzmeister 60 m³/h y Tremie)
          </h3>
          <span class="text-xs font-mono text-blue-400">Unidad: m³/hora · m³/día</span>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs border-collapse">
            <thead class="bg-slate-950 text-slate-400 border-b border-slate-800">
              <tr>
                <th class="py-2.5 px-3 text-left font-semibold">Subsistema</th>
                <th class="py-2.5 px-3 text-left font-semibold">Equipo de Bombeo / Colocación</th>
                <th class="py-2.5 px-3 text-right font-semibold">Tasa Bombeo (m³/h)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Mixer (m³)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Ciclo Planta (min)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Avance Efectivo (m³/d)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Horas/Cuadrilla</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/80">
              @for (p of visiblePour(); track p.subsystem) {
                <tr class="hover:bg-slate-800/40">
                  <td class="py-2 px-3 font-semibold text-slate-100">{{ p.subsystem }}</td>
                  <td class="py-2 px-3 text-slate-300">{{ p.deliveryMethod }}</td>
                  <td class="py-2 px-3 numeric-cell font-bold text-blue-400">{{ p.pumpRateM3Hr.toFixed(1) }} m³/h</td>
                  <td class="py-2 px-3 numeric-cell text-slate-200">{{ p.mixerCapacityM3.toFixed(1) }} m³</td>
                  <td class="py-2 px-3 numeric-cell text-slate-300">{{ p.plantCycleMin }} min</td>
                  <td class="py-2 px-3 numeric-cell font-semibold text-emerald-400">{{ p.effectiveAdvanceRateM3Day.toFixed(2) }} m³/d</td>
                  <td class="py-2 px-3 numeric-cell text-slate-300">{{ p.crewHours }} h</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- 4. Matriz Normalizada Completa a 20 Niveles (23 filas) -->
      <div class="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
        <div class="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="text-sm font-semibold text-slate-100">
              Matriz de Rendimientos Normalizada a 20 Niveles + Subestructura ({{ visibleNormalized().length }} de 23 filas)
            </h3>
            <p class="text-[11px] text-slate-400 mt-0.5">
              Normaliza provisionales (#DIV/0! corregido con 4 cuadrillas), corrige error de copy-paste en losas (3,260.48 kg) y completa P-17..P-20
            </p>
          </div>
          <span class="text-xs font-mono text-emerald-400">20 Niveles Completos</span>
        </div>
        <div class="overflow-x-auto max-h-[540px] overflow-y-auto">
          <table class="w-full text-xs border-collapse">
            <thead class="bg-slate-950 text-slate-400 border-b border-slate-800 sticky top-0">
              <tr>
                <th class="py-2.5 px-3 text-left font-semibold">Nivel / Etapa</th>
                <th class="py-2.5 px-3 text-left font-semibold">Frente</th>
                <th class="py-2.5 px-3 text-left font-semibold">Actividad</th>
                <th class="py-2.5 px-3 text-right font-semibold">Concreto (m³)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Acero (kg)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Formaleta (m²)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Cuadrillas</th>
                <th class="py-2.5 px-3 text-right font-semibold">Días</th>
                <th class="py-2.5 px-3 text-left font-semibold">Notas de Normalización</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/80">
              @for (n of visibleNormalized(); track n.floor + n.activity) {
                <tr class="hover:bg-slate-800/40">
                  <td class="py-2 px-3 font-mono font-bold text-blue-400 whitespace-nowrap">{{ n.floor }}</td>
                  <td class="py-2 px-3 text-slate-200 whitespace-nowrap">{{ n.frente }}</td>
                  <td class="py-2 px-3 text-slate-100">{{ n.activity }}</td>
                  <td class="py-2 px-3 numeric-cell text-slate-200">{{ n.concreteM3.toFixed(2) }} m³</td>
                  <td class="py-2 px-3 numeric-cell font-semibold text-emerald-400">{{ n.steelKg.toLocaleString() }} kg</td>
                  <td class="py-2 px-3 numeric-cell text-slate-300">{{ n.formworkM2.toLocaleString() }} m²</td>
                  <td class="py-2 px-3 numeric-cell text-blue-300">{{ n.crews }} cud.</td>
                  <td class="py-2 px-3 numeric-cell text-slate-200">{{ n.days }} d</td>
                  <td class="py-2 px-3 text-slate-400 max-w-[280px]">{{ n.notes }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
})
export class ModuleRendimientos {
  readonly store = inject(StructuralStoreService);
  readonly visibleFormwork = computed(() =>
    this.store
      .formworkYields()
      .filter((r) => this.store.matchesSearch([r.code, r.frente, r.element, r.crewSize, r.stripSpec])),
  );
  readonly visibleSteel = computed(() =>
    this.store.steelYields().filter((s) => this.store.matchesSearch([s.activity, s.frenteScope, s.crewSpec])),
  );
  readonly visiblePour = computed(() =>
    this.store.pourYields().filter((p) => this.store.matchesSearch([p.subsystem, p.deliveryMethod])),
  );
  readonly visibleNormalized = computed(() =>
    this.store
      .normalizedRendimientos()
      .filter((n) => this.store.matchesSearch([n.floor, n.frente, n.activity, n.notes])),
  );
}
