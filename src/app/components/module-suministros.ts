import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { StructuralStoreService } from '../services/structural-store.service';

@Component({
  selector: 'app-module-suministros',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="p-4 rounded-xl bg-slate-900 border border-slate-800">
        <h2 class="text-lg font-semibold text-slate-100">
          Módulo 5: Programa de Suministros de Insumos y Materiales — Torre 1 Montaña
        </h2>
        <p class="text-xs text-slate-400 mt-0.5">
          Acero figurado por diámetros (#10 a 6mm) · Stock 3 días en obra · Presupuesto por Frente +5% · Mallas D-106/D-84 · Materia Prima Concreto (4,973.96 m³)
        </p>
      </div>

      <!-- 1. Control de Acero por Diámetros (#10 a 6mm) -->
      <div class="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
        <div class="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-sm font-semibold text-slate-100">
            Control de Abastecimiento de Acero por Diámetros (#10 a 6mm)
          </h3>
          <span class="text-xs font-mono text-amber-400">
            Lote Pesado #10/#8/#7/#6: 62,875.57 kg → Cierra en 0 kg en Semana 4
          </span>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs border-collapse">
            <thead class="bg-slate-950 text-slate-400 border-b border-slate-800">
              <tr>
                <th class="py-2.5 px-3 text-left font-semibold">Designación</th>
                <th class="py-2.5 px-3 text-left font-semibold">Diámetro</th>
                <th class="py-2.5 px-3 text-right font-semibold">Subestructura (kg)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Superestructura (kg)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Total Neto (kg)</th>
                <th class="py-2.5 px-3 text-left font-semibold">Ventana Compra</th>
                <th class="py-2.5 px-3 text-left font-semibold">Uso y Trazabilidad</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/80">
              @for (d of visibleRebarDiameters(); track d.designation) {
                <tr class="hover:bg-slate-800/40">
                  <td class="py-2 px-3 font-mono font-bold text-blue-400 whitespace-nowrap">{{ d.designation }}</td>
                  <td class="py-2 px-3 font-mono text-slate-300 whitespace-nowrap">{{ d.diameterSpec }}</td>
                  <td class="py-2 px-3 numeric-cell text-slate-200">{{ d.substructureKg.toLocaleString() }} kg</td>
                  <td class="py-2 px-3 numeric-cell text-slate-200">{{ d.superstructureKg.toLocaleString() }} kg</td>
                  <td class="py-2 px-3 numeric-cell font-bold text-slate-100">{{ d.totalKg.toLocaleString() }} kg</td>
                  <td class="py-2 px-3 whitespace-nowrap">
                    <span
                      class="px-2 py-0.5 rounded text-[11px] font-semibold"
                      [class]="d.isHeavySem4Zero ? 'bg-amber-950/70 text-amber-300 border border-amber-800' : 'bg-emerald-950/70 text-emerald-300 border border-emerald-800'"
                    >
                      {{ d.procurementControl }}
                    </span>
                  </td>
                  <td class="py-2 px-3 text-slate-400 max-w-[280px]">{{ d.statusAndUse }}</td>
                </tr>
              }
            </tbody>
            <tfoot class="bg-slate-950 font-semibold text-slate-100 border-t border-slate-700">
              <tr>
                <td colspan="2" class="py-2.5 px-3">TOTAL BARRAS DE REFUERZO (318,032.92 kg NETO TORRE)</td>
                <td class="py-2.5 px-3 numeric-cell">125,465.56 kg</td>
                <td class="py-2.5 px-3 numeric-cell">192,567.36 kg</td>
                <td class="py-2.5 px-3 numeric-cell text-emerald-400">318,032.92 kg</td>
                <td colspan="2" class="py-2.5 px-3 text-slate-400">Incluye mallas D-106/D-84 dentro del despiece de losas (54,425.00 kg)</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <!-- 2. Stock Mínimo en Obra (3 Días Autonomía) -->
      <div class="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
        <div class="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <h3 class="text-sm font-semibold text-slate-100">
            Política de Stock Mínimo en Patio y Silos (3 Días de Autonomía Operativa)
          </h3>
          <span class="text-xs font-mono text-blue-400">Silos 2×30 Ton · Racks · Lonas Impermeables</span>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs border-collapse">
            <thead class="bg-slate-950 text-slate-400 border-b border-slate-800">
              <tr>
                <th class="py-2.5 px-3 text-left font-semibold">Material Crítico</th>
                <th class="py-2.5 px-3 text-left font-semibold">Consumo por Piso Tipo</th>
                <th class="py-2.5 px-3 text-left font-semibold">Stock Mínimo (3 Días)</th>
                <th class="py-2.5 px-3 text-left font-semibold">Almacenamiento en Obra</th>
                <th class="py-2.5 px-3 text-left font-semibold">Protocolo de Control</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/80">
              @for (st of visibleSiteStocks(); track st.material) {
                <tr class="hover:bg-slate-800/40">
                  <td class="py-2 px-3 font-semibold text-slate-100">{{ st.material }}</td>
                  <td class="py-2 px-3 font-mono text-slate-200">{{ st.consumptionPerFloor }}</td>
                  <td class="py-2 px-3 font-mono font-bold text-amber-300">{{ st.minStock3Days }}</td>
                  <td class="py-2 px-3 text-slate-300">{{ st.siteStorage }}</td>
                  <td class="py-2 px-3 text-slate-400 max-w-[300px]">{{ st.controlProtocol }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- 3. Presupuesto por Frente con +5% Desperdicio -->
      <div class="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
        <div class="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-sm font-semibold text-slate-100">
            Presupuesto de Suministros por Subsistema y Frente (Neto vs. Compra +5% Desperdicio)
          </h3>
          <span class="text-xs font-mono text-emerald-400">
            4,973.96 m³ → 5,222.66 m³ (+5%) · 318,032.92 kg → 333,934.57 kg (+5%)
          </span>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs border-collapse">
            <thead class="bg-slate-950 text-slate-400 border-b border-slate-800">
              <tr>
                <th class="py-2.5 px-3 text-left font-semibold">Elemento / Frente</th>
                <th class="py-2.5 px-3 text-right font-semibold">Conc. Neto (m³)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Conc. +5% (m³)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Acero Neto (kg)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Acero +5% (kg)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Mallas (Und)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Cemento (Bultos)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Grava / Arena (Ton)</th>
                <th class="py-2.5 px-3 text-left font-semibold">Observaciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/80">
              @for (fs of visibleFrontSuppliesPlus5(); track fs.element) {
                <tr class="hover:bg-slate-800/40">
                  <td class="py-2 px-3">
                    <div class="font-semibold text-slate-100">{{ fs.element }}</div>
                    <div class="text-[11px] text-slate-400">{{ fs.frenteAxis }}</div>
                  </td>
                  <td class="py-2 px-3 numeric-cell text-slate-200">{{ fs.netConcreteM3.toFixed(2) }} m³</td>
                  <td class="py-2 px-3 numeric-cell font-bold text-blue-300">{{ fs.concretePlus5M3.toFixed(2) }} m³</td>
                  <td class="py-2 px-3 numeric-cell text-slate-200">{{ fs.netSteelKg.toLocaleString() }} kg</td>
                  <td class="py-2 px-3 numeric-cell font-bold text-emerald-400">{{ fs.steelPlus5Kg.toLocaleString() }} kg</td>
                  <td class="py-2 px-3 numeric-cell text-amber-300">{{ fs.meshPanels !== null ? fs.meshPanels + ' pan.' : 'N/A' }}</td>
                  <td class="py-2 px-3 numeric-cell text-slate-200">{{ fs.cementBags.toLocaleString() }}</td>
                  <td class="py-2 px-3 numeric-cell text-slate-300">{{ fs.gravelTon.toFixed(1) }} / {{ fs.sandTon.toFixed(1) }}</td>
                  <td class="py-2 px-3 text-slate-400 max-w-[230px]">{{ fs.observations }}</td>
                </tr>
              }
            </tbody>
            <tfoot class="bg-slate-950 font-semibold text-slate-100 border-t border-slate-700">
              <tr>
                <td class="py-2.5 px-3">CONSOLIDADO PROYECTO (+5% RESERVA)</td>
                <td class="py-2.5 px-3 numeric-cell">4,973.96 m³</td>
                <td class="py-2.5 px-3 numeric-cell text-blue-300">5,222.66 m³</td>
                <td class="py-2.5 px-3 numeric-cell">318,032.92 kg</td>
                <td class="py-2.5 px-3 numeric-cell text-emerald-400">333,934.57 kg</td>
                <td class="py-2.5 px-3 numeric-cell text-amber-300">2,021 netos</td>
                <td class="py-2.5 px-3 numeric-cell">41,777</td>
                <td class="py-2.5 px-3 numeric-cell">4,961.5 / 4,178.1 Ton</td>
                <td class="py-2.5 px-3 text-slate-400">887,852 L agua · 23,501 L aditivos</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <!-- 4. Suministro General de Acero y Mallas -->
      <div class="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
        <div class="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-sm font-semibold text-slate-100">
            Órdenes de Compra Detalladas: Barras (#10 a 6mm), Mallas D-106 / D-84 y Alambre
          </h3>
          <span class="text-xs font-mono text-emerald-400">Neto Diseño: 318,032.92 kg · Compra con desperdicio: 329,344 kg + Alambre</span>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs border-collapse">
            <thead class="bg-slate-950 text-slate-400 border-b border-slate-800">
              <tr>
                <th class="py-2.5 px-3 text-left font-semibold">Insumo</th>
                <th class="py-2.5 px-3 text-left font-semibold">Categoría</th>
                <th class="py-2.5 px-3 text-left font-semibold">Especificación</th>
                <th class="py-2.5 px-3 text-right font-semibold">Cant. Neta</th>
                <th class="py-2.5 px-3 text-right font-semibold">Desperdicio</th>
                <th class="py-2.5 px-3 text-right font-semibold">Orden Compra</th>
                <th class="py-2.5 px-3 text-right font-semibold">Peso Neto (kg)</th>
                <th class="py-2.5 px-3 text-left font-semibold">Programación</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/80">
              @for (item of visibleSteelSupply(); track item.item) {
                <tr class="hover:bg-slate-800/40">
                  <td class="py-2 px-3 font-semibold text-slate-100">{{ item.item }}</td>
                  <td class="py-2 px-3 text-slate-300">{{ item.category }}</td>
                  <td class="py-2 px-3 font-mono text-slate-400">{{ item.spec }}</td>
                  <td class="py-2 px-3 numeric-cell text-slate-200">{{ item.netQuantity.toLocaleString() }} {{ item.unit }}</td>
                  <td class="py-2 px-3 numeric-cell text-amber-400">+{{ item.wasteFactorPct.toFixed(2) }}%</td>
                  <td class="py-2 px-3 numeric-cell font-semibold text-blue-300">{{ item.orderQuantity.toLocaleString() }} {{ item.unit }}</td>
                  <td class="py-2 px-3 numeric-cell font-bold text-slate-100">{{ item.weightKg.toLocaleString() }} kg</td>
                  <td class="py-2 px-3 text-slate-300">{{ item.deliveryBatch }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- 5. Consumo Materia Prima Concreto -->
      <div class="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
        <div class="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-sm font-semibold text-slate-100">
            Consumo de Materia Prima para Concretos en Planta (4,973.96 m³ Totales)
          </h3>
          <span class="text-xs font-mono text-blue-400">2,008.64 Ton Cemento · 4,116.21 m³ Grava · 2,949.49 m³ Arena</span>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs border-collapse">
            <thead class="bg-slate-950 text-slate-400 border-b border-slate-800">
              <tr>
                <th class="py-2.5 px-3 text-left font-semibold">Diseño de Mezcla</th>
                <th class="py-2.5 px-3 text-right font-semibold">Volumen (m³)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Cemento (Ton)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Grava (m³)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Arena (m³)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Agua (L)</th>
                <th class="py-2.5 px-3 text-right font-semibold">Aditivos (L)</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/80">
              @for (m of visibleRawMaterials(); track m.mixDesign) {
                <tr class="hover:bg-slate-800/40">
                  <td class="py-2.5 px-3 font-semibold text-slate-100">{{ m.mixDesign }}</td>
                  <td class="py-2.5 px-3 numeric-cell font-bold text-blue-400">{{ m.totalVolumeM3.toFixed(2) }} m³</td>
                  <td class="py-2.5 px-3 numeric-cell text-slate-100">{{ m.cementTon.toFixed(2) }} Ton</td>
                  <td class="py-2.5 px-3 numeric-cell text-slate-200">{{ m.gravelM3.toFixed(2) }} m³</td>
                  <td class="py-2.5 px-3 numeric-cell text-slate-200">{{ m.sandM3.toFixed(2) }} m³</td>
                  <td class="py-2.5 px-3 numeric-cell text-slate-300">{{ m.waterLiters.toLocaleString() }} L</td>
                  <td class="py-2.5 px-3 numeric-cell text-emerald-400">{{ m.admixtureLiters.toLocaleString() }} L</td>
                </tr>
              }
            </tbody>
            <tfoot class="bg-slate-950 font-semibold text-slate-100 border-t border-slate-700">
              <tr>
                <td class="py-2.5 px-3">TOTAL MATERIAS PRIMAS CONCRETO</td>
                <td class="py-2.5 px-3 numeric-cell text-blue-400">4,973.96 m³</td>
                <td class="py-2.5 px-3 numeric-cell">2,008.64 Ton</td>
                <td class="py-2.5 px-3 numeric-cell">4,116.21 m³</td>
                <td class="py-2.5 px-3 numeric-cell">2,949.49 m³</td>
                <td class="py-2.5 px-3 numeric-cell">836,850 L</td>
                <td class="py-2.5 px-3 numeric-cell text-emerald-400">16,486 L</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <!-- 6. Cronograma Operativo de Planta de Concreto -->
      <div class="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
        <div class="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <h3 class="text-sm font-semibold text-slate-100">
            Cronograma Operativo de Planta de Concreto: Despachos Diarios y Buffers de Seguridad (23 Semanas)
          </h3>
          <span class="text-xs font-mono text-amber-400">Buffer mínimo operativo: 18%–20% · Reserva Silos 52 Ton</span>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs border-collapse">
            <thead class="bg-slate-950 text-slate-400 border-b border-slate-800">
              <tr>
                <th class="py-2.5 px-3 text-left font-semibold">Ventana</th>
                <th class="py-2.5 px-3 text-left font-semibold">Frente / Etapa</th>
                <th class="py-2.5 px-3 text-left font-semibold">Frentes Activos</th>
                <th class="py-2.5 px-3 text-right font-semibold">Días Vaciado</th>
                <th class="py-2.5 px-3 text-right font-semibold">Despacho Diario</th>
                <th class="py-2.5 px-3 text-right font-semibold">Volumen Ventana</th>
                <th class="py-2.5 px-3 text-right font-semibold">Viajes Mixer/d</th>
                <th class="py-2.5 px-3 text-right font-semibold">Buffer Seg.</th>
                <th class="py-2.5 px-3 text-right font-semibold">Stock Cemento</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/80">
              @for (p of visiblePlantSchedule(); track p.week) {
                <tr class="hover:bg-slate-800/40">
                  <td class="py-2 px-3 font-mono font-semibold text-blue-400">{{ p.week }}</td>
                  <td class="py-2 px-3 font-medium text-slate-100">{{ p.phase }}</td>
                  <td class="py-2 px-3 font-mono text-slate-300">{{ p.frentesActive }}</td>
                  <td class="py-2 px-3 numeric-cell text-slate-300">{{ p.targetDays }} d</td>
                  <td class="py-2 px-3 numeric-cell font-bold text-slate-100">{{ p.dailyDispatchM3Day.toFixed(2) }} m³/d</td>
                  <td class="py-2 px-3 numeric-cell text-blue-300">{{ p.weeklyVolumeM3.toFixed(2) }} m³</td>
                  <td class="py-2 px-3 numeric-cell text-slate-200">{{ p.mixerTripsPerDay }} viajes</td>
                  <td class="py-2 px-3 numeric-cell text-emerald-400">{{ p.safetyBufferPct }}%</td>
                  <td class="py-2 px-3 numeric-cell text-amber-300">{{ p.cementReserveTon }} Ton</td>
                </tr>
              }
            </tbody>
            <tfoot class="bg-slate-950 font-semibold text-slate-100 border-t border-slate-700">
              <tr>
                <td colspan="3" class="py-2.5 px-3">TOTAL DESPACHOS EN OBRA (SEMANA 1 A 23)</td>
                <td class="py-2.5 px-3 numeric-cell">159 d</td>
                <td class="py-2.5 px-3 numeric-cell text-slate-400">Promedio 31.28 m³/d</td>
                <td class="py-2.5 px-3 numeric-cell text-blue-300">4,973.96 m³</td>
                <td colspan="3" class="py-2.5 px-3 text-slate-400">2 Silos de 30 Ton (52 Ton mínimo 3 días)</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  `,
})
export class ModuleSuministros {
  readonly store = inject(StructuralStoreService);
  readonly visibleRebarDiameters = computed(() =>
    this.store
      .rebarDiameters()
      .filter((d) =>
        this.store.matchesSearch([d.designation, d.diameterSpec, d.statusAndUse, d.procurementControl]),
      ),
  );
  readonly visibleSiteStocks = computed(() =>
    this.store
      .siteStocks()
      .filter((s) => this.store.matchesSearch([s.material, s.minStock3Days, s.siteStorage, s.controlProtocol])),
  );
  readonly visibleFrontSuppliesPlus5 = computed(() =>
    this.store
      .frontSuppliesPlus5()
      .filter((f) => this.store.matchesSearch([f.element, f.frenteAxis, f.observations])),
  );
  readonly visibleSteelSupply = computed(() =>
    this.store.steelSupplies().filter((i) => this.store.matchesSearch([i.item, i.category, i.spec, i.deliveryBatch])),
  );
  readonly visibleRawMaterials = computed(() =>
    this.store.rawMaterials().filter((m) => this.store.matchesSearch([m.mixDesign])),
  );
  readonly visiblePlantSchedule = computed(() =>
    this.store.plantSchedule().filter((p) => this.store.matchesSearch([p.week, p.phase, p.frentesActive])),
  );
}
