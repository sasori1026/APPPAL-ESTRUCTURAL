import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import {
  ComputedGanttTask,
  DependencyType,
  RiskCategory,
} from '../models/structural.models';
import { GanttRiskService } from '../services/gantt-risk.service';
import { StructuralStoreService } from '../services/structural-store.service';
import { Sequence4dViewport } from './sequence-4d-viewport';

interface DependencyArrow {
  key: string;
  path: string;
  isCriticalLink: boolean;
  label: string;
}

@Component({
  selector: 'app-sequence-gantt-risk',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, Sequence4dViewport],
  template: `
    <div class="space-y-6">
      <!-- Top Scenario & Sub-view Toolbar -->
      <div
        class="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-slate-900 border border-slate-800"
      >
        <div>
          <h2 class="text-lg font-semibold text-slate-100">
            Secuencia Constructiva, Gantt CPM y Análisis de Riesgos
          </h2>
          <p class="text-xs text-slate-400 mt-0.5">
            Ruta crítica interactiva · Dependencias FS/SS/FF · Impacto probabilístico en duración total
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <div class="inline-flex p-1 bg-slate-950 border border-slate-800 rounded-lg">
            <button
              type="button"
              (click)="gantt.setScenario('baseline')"
              class="px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              [class]="
                gantt.scenarioMode() === 'baseline'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              "
            >
              Secuencia Actual ({{ gantt.baselineDurationDays() }} d)
            </button>
            <button
              type="button"
              (click)="gantt.setScenario('optimized')"
              class="px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              [class]="
                gantt.scenarioMode() === 'optimized'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              "
            >
              Optimizada Takt ({{ gantt.optimizedDurationDays() }} d)
            </button>
          </div>

          <button
            type="button"
            (click)="gantt.resetActiveScenario()"
            class="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            <mat-icon class="!text-base !w-4 !h-4">restart_alt</mat-icon>
            <span>Restablecer</span>
          </button>
        </div>
      </div>

      <!-- Summary Strip (Single Elevation) -->
      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div class="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <div class="text-xs text-slate-400">Duración Ruta Crítica (CPM)</div>
          <div class="mt-1.5 flex items-baseline justify-between">
            <span class="text-2xl font-bold font-mono text-slate-100 tabular-nums">
              {{ gantt.cpmResult().projectDuration }} días
            </span>
            <span class="text-xs font-mono text-red-400">
              {{ gantt.criticalPathIds().length }} tareas críticas
            </span>
          </div>
        </div>

        <div class="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <div class="text-xs text-slate-400">Ahorro Secuencia Optimizada</div>
          <div class="mt-1.5 flex items-baseline justify-between">
            <span class="text-2xl font-bold font-mono text-emerald-400 tabular-nums">
              −{{ cycleSavingsDays() }} días
            </span>
            <span class="text-xs font-mono text-slate-400">
              Ciclo losa 16d → 7d/piso (20 Niveles)
            </span>
          </div>
        </div>

        <div class="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <div class="text-xs text-slate-400">Exposición Esperada de Retraso (EMV)</div>
          <div class="mt-1.5 flex items-baseline justify-between">
            <span class="text-2xl font-bold font-mono text-amber-400 tabular-nums">
              +{{ gantt.totalEmvDelayDays() }} días
            </span>
            <span class="text-xs font-mono text-slate-400">
              Suma P × Impacto Neto
            </span>
          </div>
        </div>

        <div class="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <div class="text-xs text-slate-400">Pronóstico Monte Carlo P80 (400 corridas)</div>
          <div class="mt-1.5 flex items-baseline justify-between">
            <span class="text-2xl font-bold font-mono text-blue-400 tabular-nums">
              {{ gantt.monteCarloSummary().p80DurationDays }} días
            </span>
            <span class="text-xs font-mono text-slate-400">
              {{ gantt.monteCarloSummary().onTimeProbabilityPct }}% en meta
            </span>
          </div>
        </div>
      </div>

      <!-- Sub-Navigation Tabs -->
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div class="inline-flex flex-wrap p-1 bg-slate-900 border border-slate-800 rounded-lg gap-1">
          <button
            type="button"
            (click)="activeTab.set('gantt')"
            class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            [class]="
              activeTab() === 'gantt'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-slate-100'
            "
          >
            <mat-icon class="!text-base !w-4 !h-4">view_timeline</mat-icon>
            <span>Diagrama de Gantt CPM</span>
          </button>
          <button
            type="button"
            (click)="activeTab.set('sim4d')"
            class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            [class]="
              activeTab() === 'sim4d'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-slate-100'
            "
          >
            <mat-icon class="!text-base !w-4 !h-4">view_in_ar</mat-icon>
            <span>Simulación 4D Dual</span>
          </button>
          <button
            type="button"
            (click)="activeTab.set('risk')"
            class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            [class]="
              activeTab() === 'risk'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-slate-100'
            "
          >
            <mat-icon class="!text-base !w-4 !h-4">warning_amber</mat-icon>
            <span>Análisis de Riesgos</span>
          </button>
          <button
            type="button"
            (click)="activeTab.set('video')"
            class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            [class]="
              activeTab() === 'video'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-slate-100'
            "
          >
            <mat-icon class="!text-base !w-4 !h-4">smart_display</mat-icon>
            <span>Diagnóstico Video 4D y Mejoras</span>
          </button>
        </div>

        @if (activeTab() === 'gantt') {
          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              (click)="criticalOnly.set(!criticalOnly())"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              [class]="
                criticalOnly()
                  ? 'bg-red-950/60 border-red-700 text-red-200'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
              "
            >
              <mat-icon class="!text-base !w-4 !h-4">route</mat-icon>
              <span>{{ criticalOnly() ? 'Mostrando Solo Ruta Crítica' : 'Filtrar Ruta Crítica' }}</span>
            </button>

            <button
              type="button"
              (click)="showAddTaskForm.set(!showAddTaskForm())"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <mat-icon class="!text-base !w-4 !h-4">add</mat-icon>
              <span>Agregar Paso</span>
            </button>
          </div>
        }
      </div>

      <!-- TAB 1: INTERACTIVE CPM GANTT -->
      @if (activeTab() === 'gantt') {
        @if (showAddTaskForm()) {
          <form
            [formGroup]="addTaskForm"
            (ngSubmit)="submitNewTask()"
            class="p-4 rounded-xl bg-slate-900 border border-slate-800 grid grid-cols-1 md:grid-cols-6 gap-3 items-end"
          >
            <div class="md:col-span-2">
              <label for="new-task-name" class="block text-xs text-slate-400 mb-1">Nombre del Paso Constructivo</label>
              <input
                id="new-task-name"
                type="text"
                formControlName="name"
                placeholder="Ej. Curado acelerado F2 + Ensayos"
                class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label for="new-task-frente" class="block text-xs text-slate-400 mb-1">Frente</label>
              <select
                id="new-task-frente"
                formControlName="frente"
                class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
              >
                <option value="Frente 1">Frente 1</option>
                <option value="Frente 2">Frente 2</option>
                <option value="Frente 3">Frente 3</option>
                <option value="Frente 4">Frente 4</option>
                <option value="F1–F4">F1–F4</option>
              </select>
            </div>
            <div>
              <label for="new-task-dur" class="block text-xs text-slate-400 mb-1">Duración (días)</label>
              <input
                id="new-task-dur"
                type="number"
                min="1"
                max="60"
                formControlName="durationDays"
                class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label for="new-task-pred" class="block text-xs text-slate-400 mb-1">Predecesora</label>
              <select
                id="new-task-pred"
                formControlName="predecessorId"
                class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
              >
                <option value="">Ninguna (Inicio)</option>
                @for (t of gantt.computedTasks(); track t.id) {
                  <option [value]="t.id">{{ t.id }} · {{ t.name.slice(0, 26) }}</option>
                }
              </select>
            </div>
            <div class="flex gap-2">
              <button
                type="submit"
                class="flex-1 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap"
              >
                Guardar
              </button>
              <button
                type="button"
                (click)="showAddTaskForm.set(false)"
                class="py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs"
              >
                Cancelar
              </button>
            </div>
          </form>
        }

        <div class="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <!-- Gantt Canvas Container -->
          <div class="xl:col-span-8 rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
            <div class="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div class="flex items-center gap-4 text-xs text-slate-300">
                <span class="font-semibold text-slate-100">Cronograma CPM Interactivo</span>
                <span class="text-slate-500">·</span>
                <span class="text-red-400 font-medium">Rojo: Ruta Crítica (Holgura 0 d)</span>
                <span class="text-slate-500">·</span>
                <span class="text-blue-400 font-medium">Azul: Con Holgura</span>
              </div>
              <div class="flex items-center gap-1.5 text-xs">
                <span class="text-slate-400">Escala:</span>
                <button
                  type="button"
                  (click)="dayWidthPx.set(16)"
                  class="px-2 py-1 rounded text-xs font-mono"
                  [class]="dayWidthPx() === 16 ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300'"
                >
                  Compacta
                </button>
                <button
                  type="button"
                  (click)="dayWidthPx.set(22)"
                  class="px-2 py-1 rounded text-xs font-mono"
                  [class]="dayWidthPx() === 22 ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300'"
                >
                  Estándar
                </button>
                <button
                  type="button"
                  (click)="dayWidthPx.set(30)"
                  class="px-2 py-1 rounded text-xs font-mono"
                  [class]="dayWidthPx() === 30 ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300'"
                >
                  Detalle
                </button>
              </div>
            </div>

            @if (visibleGanttTasks().length === 0) {
              <div class="p-10 text-center text-sm text-slate-400">
                No hay actividades que coincidan con el filtro de búsqueda actual.
              </div>
            } @else {
              <div class="flex overflow-x-auto bg-slate-950/60">
                <!-- Left Sticky Task List -->
                <div class="w-72 md:w-80 shrink-0 border-r border-slate-800 bg-slate-900/95">
                  <div
                    class="h-11 px-3 flex items-center justify-between text-xs font-semibold text-slate-400 border-b border-slate-800"
                  >
                    <span>Actividad / Frente</span>
                    <span class="font-mono">Dur · ES–EF</span>
                  </div>
                  @for (task of visibleGanttTasks(); track task.id) {
                    <button
                      type="button"
                      (click)="gantt.selectTask(task.id)"
                      class="w-full h-11 px-3 flex items-center justify-between gap-2 text-left border-b border-slate-800/60 transition-colors"
                      [class]="
                        gantt.selectedTask()?.id === task.id
                          ? 'bg-blue-950/50 text-white'
                          : 'hover:bg-slate-800/60 text-slate-200'
                      "
                    >
                      <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-1.5 text-xs font-medium truncate">
                          <span
                            class="font-mono shrink-0"
                            [class]="task.isCritical ? 'text-red-400 font-bold' : 'text-blue-400'"
                          >
                            {{ task.id }}
                          </span>
                          <span class="truncate">{{ task.name }}</span>
                        </div>
                        <div class="text-[11px] text-slate-400 truncate">
                          {{ task.frente }} · {{ task.isCritical ? 'Crítica' : 'Holgura +' + task.totalFloat + 'd' }}
                        </div>
                      </div>
                      <div class="text-right font-mono text-[11px] shrink-0 tabular-nums">
                        <div class="text-slate-100 font-semibold">{{ task.durationDays }}d</div>
                        <div class="text-slate-400">D{{ task.es }}–D{{ task.ef }}</div>
                      </div>
                    </button>
                  }
                </div>

                <!-- Right Interactive Timeline SVG + Bars -->
                <div class="flex-1 overflow-x-auto">
                  <div
                    class="relative"
                    [style.width.px]="timelineTotalWidthPx()"
                    [style.height.px]="44 + visibleGanttTasks().length * 44"
                  >
                    <!-- Day Scale Header -->
                    <div
                      class="h-11 border-b border-slate-800 bg-slate-900/90 relative select-none"
                    >
                      @for (tick of dayTicks(); track tick) {
                        <div
                          class="absolute top-0 bottom-0 border-l border-slate-800/80 pl-1 flex items-center text-[10px] font-mono text-slate-400"
                          [style.left.px]="tick * dayWidthPx()"
                        >
                          D{{ tick }}
                        </div>
                      }
                    </div>

                    <!-- Grid Columns Background -->
                    @for (tick of dayTicks(); track tick) {
                      <div
                        class="absolute top-11 bottom-0 border-l border-slate-800/40 pointer-events-none"
                        [style.left.px]="tick * dayWidthPx()"
                      ></div>
                    }

                    <!-- Dependency Connectors SVG Layer -->
                    <svg
                      class="absolute top-11 left-0 pointer-events-none z-10"
                      [attr.width]="timelineTotalWidthPx()"
                      [attr.height]="visibleGanttTasks().length * 44"
                    >
                      <defs>
                        <marker
                          id="arrow-crit"
                          markerWidth="6"
                          markerHeight="6"
                          refX="5"
                          refY="3"
                          orient="auto"
                        >
                          <path d="M0,0 L6,3 L0,6 Z" fill="#ef4444" />
                        </marker>
                        <marker
                          id="arrow-norm"
                          markerWidth="6"
                          markerHeight="6"
                          refX="5"
                          refY="3"
                          orient="auto"
                        >
                          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b" />
                        </marker>
                      </defs>
                      @for (arrow of dependencyArrows(); track arrow.key) {
                        <path
                          [attr.d]="arrow.path"
                          fill="none"
                          [attr.stroke]="arrow.isCriticalLink ? '#ef4444' : '#64748b'"
                          [attr.stroke-width]="arrow.isCriticalLink ? '1.6' : '1.1'"
                          [attr.stroke-dasharray]="arrow.isCriticalLink ? '' : '3 2'"
                          [attr.marker-end]="arrow.isCriticalLink ? 'url(#arrow-crit)' : 'url(#arrow-norm)'"
                        />
                      }
                    </svg>

                    <!-- Interactive Task Bars -->
                    @for (task of visibleGanttTasks(); track task.id; let idx = $index) {
                      <div
                        class="absolute left-0 right-0 h-11 border-b border-slate-800/50 flex items-center"
                        [style.top.px]="44 + idx * 44"
                      >
                        <!-- Float Window Bar (when TF > 0) -->
                        @if (task.totalFloat > 0) {
                          <div
                            class="absolute h-3 rounded-r border border-dashed border-slate-600 bg-slate-800/40 pointer-events-none"
                            [style.left.px]="task.ef * dayWidthPx()"
                            [style.width.px]="task.totalFloat * dayWidthPx()"
                          ></div>
                        }

                        <!-- Primary Task Bar -->
                        <button
                          type="button"
                          (click)="gantt.selectTask(task.id)"
                          [title]="task.id + ': ' + task.name + ' (ES=' + task.es + ', EF=' + task.ef + ', Holgura=' + task.totalFloat + 'd)'"
                          class="absolute z-20 h-6 rounded-md overflow-hidden border transition-all duration-150 flex items-center px-2 text-left"
                          [style.left.px]="task.es * dayWidthPx()"
                          [style.width.px]="Math.max(24, task.durationDays * dayWidthPx())"
                          [class]="
                            task.isCritical
                              ? gantt.selectedTask()?.id === task.id
                                ? 'bg-red-600 border-white text-white shadow-sm'
                                : 'bg-red-600/90 hover:bg-red-500 border-red-400/70 text-white'
                              : gantt.selectedTask()?.id === task.id
                                ? 'bg-blue-600 border-white text-white shadow-sm'
                                : 'bg-blue-600/85 hover:bg-blue-500 border-blue-400/60 text-white'
                          "
                        >
                          <div
                            class="absolute inset-y-0 left-0 bg-white/20 pointer-events-none"
                            [style.width.%]="task.progressPct"
                          ></div>
                          <span class="relative z-10 text-[10px] font-mono font-semibold truncate">
                            {{ task.durationDays }}d · {{ task.progressPct }}%
                          </span>
                        </button>
                      </div>
                    }
                  </div>
                </div>
              </div>
            }
          </div>

          <!-- Right Task & Dependency Inspector -->
          <div class="xl:col-span-4 rounded-xl bg-slate-900 border border-slate-800 p-5 space-y-5">
            @let sel = gantt.selectedTask();
            @if (sel) {
              <div class="flex items-start justify-between gap-3 pb-3 border-b border-slate-800">
                <div>
                  <div class="text-xs font-mono text-slate-400">
                    {{ sel.id }} · WBS {{ sel.wbs }} · {{ sel.frente }}
                  </div>
                  <h3 class="text-sm font-semibold text-slate-100 mt-1 leading-snug">
                    {{ sel.name }}
                  </h3>
                </div>
                <span
                  class="text-xs font-semibold px-2 py-1 rounded border shrink-0"
                  [class]="
                    sel.isCritical
                      ? 'bg-red-950/60 border-red-700 text-red-300'
                      : 'bg-blue-950/60 border-blue-700 text-blue-300'
                  "
                >
                  {{ sel.isCritical ? 'Ruta Crítica' : 'Holgura ' + sel.totalFloat + 'd' }}
                </span>
              </div>

              <!-- CPM Metrics Grid -->
              <div class="grid grid-cols-4 gap-2 text-center font-mono">
                <div class="p-2 rounded-lg bg-slate-950 border border-slate-800">
                  <div class="text-[10px] text-slate-500">ES</div>
                  <div class="text-xs font-bold text-slate-100">D{{ sel.es }}</div>
                </div>
                <div class="p-2 rounded-lg bg-slate-950 border border-slate-800">
                  <div class="text-[10px] text-slate-500">EF</div>
                  <div class="text-xs font-bold text-slate-100">D{{ sel.ef }}</div>
                </div>
                <div class="p-2 rounded-lg bg-slate-950 border border-slate-800">
                  <div class="text-[10px] text-slate-500">LS / LF</div>
                  <div class="text-xs font-bold text-slate-100">D{{ sel.ls }}–{{ sel.lf }}</div>
                </div>
                <div class="p-2 rounded-lg bg-slate-950 border border-slate-800">
                  <div class="text-[10px] text-slate-500">Impacto</div>
                  <div class="text-xs font-bold text-amber-400">+{{ sel.netProjectDelayImpactDays }}d</div>
                </div>
              </div>

              <!-- Duration & Progress Interactive Controls -->
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label for="sel-dur-input" class="block text-xs text-slate-400 mb-1">Duración (días)</label>
                  <div class="flex items-center gap-1">
                    <button
                      type="button"
                      (click)="gantt.updateTaskDuration(sel.id, sel.durationDays - 1)"
                      class="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-mono text-slate-200"
                    >
                      −
                    </button>
                    <input
                      id="sel-dur-input"
                      type="number"
                      min="1"
                      max="90"
                      [value]="sel.durationDays"
                      (change)="onDurationChange(sel.id, $event)"
                      class="w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-center text-xs font-mono text-slate-100"
                    />
                    <button
                      type="button"
                      (click)="gantt.updateTaskDuration(sel.id, sel.durationDays + 1)"
                      class="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-mono text-slate-200"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div>
                  <label for="sel-prog-input" class="block text-xs text-slate-400 mb-1">Avance Ejecutado (%)</label>
                  <input
                    id="sel-prog-input"
                    type="number"
                    min="0"
                    max="100"
                    step="5"
                    [value]="sel.progressPct"
                    (change)="onProgressChange(sel.id, $event)"
                    class="w-full px-3 py-1.5 rounded bg-slate-950 border border-slate-700 text-xs font-mono text-slate-100"
                  />
                </div>
              </div>

              <!-- Dependencies Editor -->
              <div class="space-y-2.5 pt-2 border-t border-slate-800">
                <div class="flex items-center justify-between">
                  <h4 class="text-xs font-semibold text-slate-200">
                    Dependencias Predecesoras ({{ sel.dependencies.length }})
                  </h4>
                </div>

                @if (sel.dependencies.length === 0) {
                  <p class="text-xs text-slate-500">Inicio del proyecto (sin predecesoras).</p>
                } @else {
                  <div class="space-y-2">
                    @for (dep of sel.dependencies; track dep.predecessorId) {
                      <div
                        class="flex items-center gap-2 p-2 rounded-lg bg-slate-950 border border-slate-800 text-xs"
                      >
                        <span class="font-mono font-semibold text-blue-400 shrink-0">
                          {{ dep.predecessorId }}
                        </span>
                        <select
                          [value]="dep.type"
                          (change)="onDepTypeChange(sel.id, dep.predecessorId, dep.lagDays, $event)"
                          class="px-2 py-1 rounded bg-slate-900 border border-slate-700 font-mono text-xs text-slate-200"
                        >
                          <option value="FS">FS</option>
                          <option value="SS">SS</option>
                          <option value="FF">FF</option>
                        </select>
                        <div class="flex items-center gap-1 flex-1">
                          <span class="text-slate-500">Lag:</span>
                          <input
                            type="number"
                            [value]="dep.lagDays"
                            (change)="onDepLagChange(sel.id, dep.predecessorId, dep.type, $event)"
                            class="w-14 px-1.5 py-1 rounded bg-slate-900 border border-slate-700 font-mono text-xs text-slate-100 text-right"
                          />
                          <span class="text-slate-500">d</span>
                        </div>
                        <button
                          type="button"
                          (click)="gantt.removeDependency(sel.id, dep.predecessorId)"
                          class="p-1 text-slate-400 hover:text-red-400"
                          title="Quitar dependencia"
                        >
                          <mat-icon class="!text-base !w-4 !h-4">delete_outline</mat-icon>
                        </button>
                      </div>
                    }
                  </div>
                }

                <!-- Add dependency row -->
                <div class="flex items-center gap-1.5 pt-1">
                  <select
                    #newPredSelect
                    class="flex-1 min-w-0 px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-xs text-slate-200"
                  >
                    <option value="">+ Agregar predecesora...</option>
                    @for (cand of candidatePredecessors(); track cand.id) {
                      <option [value]="cand.id">{{ cand.id }} · {{ cand.name.slice(0, 22) }}</option>
                    }
                  </select>
                  <select
                    #newTypeSelect
                    class="px-2 py-1.5 rounded bg-slate-950 border border-slate-700 font-mono text-xs text-slate-200"
                  >
                    <option value="FS">FS</option>
                    <option value="SS">SS</option>
                    <option value="FF">FF</option>
                  </select>
                  <button
                    type="button"
                    (click)="onAddDependency(sel.id, newPredSelect.value, newTypeSelect.value); newPredSelect.value = ''"
                    class="px-2.5 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shrink-0"
                  >
                    Vincular
                  </button>
                </div>
              </div>

              <!-- Quick Risk Preview for Selected Task -->
              <div class="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-2">
                <div class="flex items-center justify-between text-xs">
                  <span class="font-semibold text-slate-200">Riesgo de Este Paso</span>
                  <span class="font-mono text-amber-400">
                    P: {{ sel.risk.probabilityPct }}% · EMV: +{{ sel.expectedProjectDelayEmvDays }}d
                  </span>
                </div>
                <p class="text-xs text-slate-300">{{ sel.risk.riskTitle }}</p>
                <p class="text-[11px] text-slate-400">
                  Mitigación: {{ sel.risk.mitigationPlan }}
                </p>
                <button
                  type="button"
                  (click)="activeTab.set('risk')"
                  class="text-xs text-blue-400 hover:text-blue-300 font-medium"
                >
                  Editar parámetros de riesgo y ver impacto total →
                </button>
              </div>
            }
          </div>
        </div>
      }

      <!-- TAB 2: RISK ANALYSIS & MONTE CARLO SIMULATION -->
      @if (activeTab() === 'risk') {
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <!-- Left: Risk Probability x Impact Matrix (SVG) -->
          <div class="lg:col-span-6 p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
            <div class="flex items-center justify-between gap-2">
              <div>
                <h3 class="text-sm font-semibold text-slate-100">
                  Matriz Probabilidad vs. Impacto Total en Obra
                </h3>
                <p class="text-xs text-slate-400">
                  Eje X: Impacto neto en ruta crítica (días) · Eje Y: Probabilidad de retraso (%)
                </p>
              </div>
            </div>

            <svg viewBox="0 0 460 270" class="w-full h-auto bg-slate-950 rounded-lg border border-slate-800">
              <!-- Quadrant fills -->
              <rect x="46" y="16" width="194" height="108" fill="#f59e0b" fill-opacity="0.06" />
              <rect x="240" y="16" width="204" height="108" fill="#ef4444" fill-opacity="0.12" />
              <rect x="46" y="124" width="194" height="108" fill="#10b981" fill-opacity="0.06" />
              <rect x="240" y="124" width="204" height="108" fill="#f59e0b" fill-opacity="0.06" />

              <!-- Grid & Axes -->
              <line x1="46" y1="16" x2="46" y2="232" stroke="#334155" stroke-width="1" />
              <line x1="46" y1="232" x2="444" y2="232" stroke="#334155" stroke-width="1" />
              <line x1="240" y1="16" x2="240" y2="232" stroke="#334155" stroke-dasharray="4 3" stroke-width="1" />
              <line x1="46" y1="124" x2="444" y2="124" stroke="#334155" stroke-dasharray="4 3" stroke-width="1" />

              <text x="54" y="30" font-size="9" fill="#fbbf24" font-weight="600">ALTA PROB · BAJO IMPACTO</text>
              <text x="436" y="30" text-anchor="end" font-size="9" fill="#f87171" font-weight="700">ZONA CRÍTICA (PRIORIDAD 1)</text>
              <text x="54" y="224" font-size="9" fill="#34d399" font-weight="600">CONTROL NOMINAL</text>
              <text x="436" y="224" text-anchor="end" font-size="9" fill="#fbbf24" font-weight="600">BAJA PROB · ALTO IMPACTO</text>

              <!-- Y Labels -->
              <text x="38" y="22" text-anchor="end" font-size="9" font-family="JetBrains Mono" fill="#94a3b8">100%</text>
              <text x="38" y="127" text-anchor="end" font-size="9" font-family="JetBrains Mono" fill="#94a3b8">50%</text>
              <text x="38" y="234" text-anchor="end" font-size="9" font-family="JetBrains Mono" fill="#94a3b8">0%</text>

              <!-- X Labels -->
              <text x="46" y="248" text-anchor="middle" font-size="9" font-family="JetBrains Mono" fill="#94a3b8">0d</text>
              <text x="240" y="248" text-anchor="middle" font-size="9" font-family="JetBrains Mono" fill="#94a3b8">3d</text>
              <text x="444" y="248" text-anchor="end" font-size="9" font-family="JetBrains Mono" fill="#94a3b8">6d+</text>
              <text x="245" y="262" text-anchor="middle" font-size="9" fill="#94a3b8">Impacto en Duración Total del Proyecto (días)</text>

              <!-- Plot points -->
              @for (pt of riskMatrixPoints(); track pt.id) {
                <g
                  class="cursor-pointer"
                  (click)="gantt.selectTask(pt.id)"
                >
                  <circle
                    [attr.cx]="pt.cx"
                    [attr.cy]="pt.cy"
                    [attr.r]="gantt.selectedTask()?.id === pt.id ? 9 : 7"
                    [attr.fill]="pt.color"
                    fill-opacity="0.88"
                    [attr.stroke]="gantt.selectedTask()?.id === pt.id ? '#ffffff' : '#0f172a'"
                    stroke-width="1.5"
                  />
                  <text
                    [attr.x]="pt.cx"
                    [attr.y]="pt.cy - 10"
                    text-anchor="middle"
                    font-size="8.5"
                    font-family="JetBrains Mono"
                    font-weight="600"
                    fill="#e2e8f0"
                  >
                    {{ pt.id }}
                  </text>
                </g>
              }
            </svg>
          </div>

          <!-- Right: Monte Carlo Distribution -->
          <div class="lg:col-span-6 p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 class="text-sm font-semibold text-slate-100">
                  Simulación Estocástica de Plazo Total (Monte Carlo)
                </h3>
                <p class="text-xs text-slate-400">
                  Distribución PERT sobre {{ gantt.monteCarloSummary().iterations }} escenarios considerando holguras CPM
                </p>
              </div>
              <button
                type="button"
                (click)="gantt.runMonteCarloAgain()"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0"
              >
                <mat-icon class="!text-base !w-4 !h-4">casino</mat-icon>
                <span>Recalcular</span>
              </button>
            </div>

            <div class="grid grid-cols-4 gap-2 text-center font-mono">
              <div class="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <div class="text-[10px] text-slate-400">Base CPM</div>
                <div class="text-sm font-bold text-slate-100">{{ gantt.monteCarloSummary().baselineDurationDays }}d</div>
              </div>
              <div class="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <div class="text-[10px] text-slate-400">Mediana P50</div>
                <div class="text-sm font-bold text-blue-400">{{ gantt.monteCarloSummary().p50DurationDays }}d</div>
              </div>
              <div class="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <div class="text-[10px] text-slate-400">Percentil P80</div>
                <div class="text-sm font-bold text-amber-400">{{ gantt.monteCarloSummary().p80DurationDays }}d</div>
              </div>
              <div class="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <div class="text-[10px] text-slate-400">Percentil P95</div>
                <div class="text-sm font-bold text-red-400">{{ gantt.monteCarloSummary().p95DurationDays }}d</div>
              </div>
            </div>

            <div class="space-y-2.5 pt-2">
              @for (bin of gantt.monteCarloSummary().histogram; track bin.label) {
                <div class="flex items-center gap-3 text-xs">
                  <span class="w-16 font-mono text-slate-300 shrink-0">{{ bin.label }}</span>
                  <div class="flex-1 h-5 bg-slate-950 rounded border border-slate-800 overflow-hidden">
                    <div
                      class="h-full bg-blue-600/80 transition-all duration-200"
                      [style.width.%]="Math.max(2, bin.pct * 1.4)"
                    ></div>
                  </div>
                  <span class="w-16 text-right font-mono text-slate-300 tabular-nums">
                    {{ bin.pct }}% ({{ bin.count }})
                  </span>
                </div>
              }
            </div>
          </div>
        </div>

        <!-- Complete Per-Step Risk Table (Interactive Probability & Delay Impact Calculator) -->
        <div class="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
          <div class="px-5 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 class="text-sm font-semibold text-slate-100">
                Matriz Detallada de Riesgo por Paso Constructivo (100% Tareas)
              </h3>
              <p class="text-xs text-slate-400">
                Edita la probabilidad o días de retraso probable para recalcular automáticamente el impacto neto en la fecha de entrega.
              </p>
            </div>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-xs border-collapse">
              <thead class="bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th class="py-2.5 px-3 text-left font-semibold">Paso / Actividad</th>
                  <th class="py-2.5 px-3 text-left font-semibold">Evento de Riesgo</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Holgura</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Prob. (%)</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Retraso Prob. (d)</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Retraso Pesim. (d)</th>
                  <th class="py-2.5 px-3 text-right font-semibold">Impacto Total (d)</th>
                  <th class="py-2.5 px-3 text-right font-semibold">EMV (d)</th>
                  <th class="py-2.5 px-3 text-center font-semibold">Nivel</th>
                  <th class="py-2.5 px-3 text-left font-semibold">Mitigación</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/80">
                @for (task of visibleGanttTasks(); track task.id) {
                  <tr class="hover:bg-slate-800/40">
                    <td class="py-2.5 px-3 align-top">
                      <div class="font-mono font-semibold text-slate-100">{{ task.id }} · {{ task.frente }}</div>
                      <div class="text-slate-400 max-w-[200px] truncate" [title]="task.name">{{ task.name }}</div>
                    </td>
                    <td class="py-2.5 px-3 align-top max-w-[220px]">
                      <div class="text-slate-200">{{ task.risk.riskTitle }}</div>
                      <div class="text-[11px] text-slate-500">{{ task.risk.category }}</div>
                    </td>
                    <td class="py-2.5 px-3 text-right font-mono align-top tabular-nums">
                      <span [class]="task.isCritical ? 'text-red-400 font-semibold' : 'text-emerald-400'">
                        {{ task.totalFloat }} d
                      </span>
                    </td>
                    <td class="py-2.5 px-3 text-right align-top">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="5"
                        [value]="task.risk.probabilityPct"
                        (change)="onRiskProbChange(task.id, $event)"
                        class="w-16 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-right font-mono text-xs text-slate-100"
                      />
                    </td>
                    <td class="py-2.5 px-3 text-right align-top">
                      <input
                        type="number"
                        min="0"
                        max="30"
                        [value]="task.risk.likelyDelayDays"
                        (change)="onRiskLikelyChange(task.id, $event)"
                        class="w-14 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-right font-mono text-xs text-slate-100"
                      />
                    </td>
                    <td class="py-2.5 px-3 text-right align-top">
                      <input
                        type="number"
                        min="0"
                        max="45"
                        [value]="task.risk.pessimisticDelayDays"
                        (change)="onRiskPessimisticChange(task.id, $event)"
                        class="w-14 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-right font-mono text-xs text-slate-100"
                      />
                    </td>
                    <td class="py-2.5 px-3 text-right font-mono font-bold align-top tabular-nums">
                      <span
                        [class]="
                          task.netProjectDelayImpactDays >= 3
                            ? 'text-red-400'
                            : task.netProjectDelayImpactDays > 0
                              ? 'text-amber-400'
                              : 'text-emerald-400'
                        "
                      >
                        +{{ task.netProjectDelayImpactDays }} d
                      </span>
                    </td>
                    <td class="py-2.5 px-3 text-right font-mono font-semibold text-amber-300 align-top tabular-nums">
                      +{{ task.expectedProjectDelayEmvDays }} d
                    </td>
                    <td class="py-2.5 px-3 text-center align-top">
                      <span
                        class="inline-block px-2 py-0.5 rounded text-[11px] font-semibold"
                        [class]="riskBadgeClass(task.riskLevel)"
                      >
                        {{ task.riskLevel }}
                      </span>
                    </td>
                    <td class="py-2.5 px-3 text-slate-400 max-w-[240px] align-top">
                      {{ task.risk.mitigationPlan }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <!-- TAB 3: 4D VIDEO DIAGNOSIS & OPTIMIZATION PLAN -->
      @if (activeTab() === 'video') {
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div class="lg:col-span-6 p-5 rounded-xl bg-slate-900 border border-slate-800 flex flex-col justify-between space-y-4">
            <div class="space-y-3">
              <div class="flex items-center justify-between gap-2">
                <h3 class="text-sm font-semibold text-slate-100">
                  Secuencia Actual Observada en Modelo 4D (Torre 1 Montaña)
                </h3>
                <span class="text-xs font-mono text-amber-400">Ciclo Lineal · 20 Niveles</span>
              </div>
              <video
                #sequenceVideo
                controls
                preload="metadata"
                src="/assets/aistudio/Presentaci_n2.pptx_3__f90fc4bd.mp4"
                class="w-full rounded-lg border border-slate-800 bg-black aspect-video"
              ></video>
            </div>

            <div class="space-y-2">
              <div class="text-xs text-slate-400">Marcadores clave del video:</div>
              <div class="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  (click)="jumpVideo(0)"
                  class="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 font-mono"
                >
                  00:00 BIM General
                </button>
                <button
                  type="button"
                  (click)="jumpVideo(2)"
                  class="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 font-mono"
                >
                  00:02 40 Pilas
                </button>
                <button
                  type="button"
                  (click)="jumpVideo(6)"
                  class="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 font-mono"
                >
                  00:06 Planta y Grúa
                </button>
                <button
                  type="button"
                  (click)="jumpVideo(12)"
                  class="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 font-mono"
                >
                  00:12 Ciclo F1→F4
                </button>
                <button
                  type="button"
                  (click)="jumpVideo(30)"
                  class="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 font-mono"
                >
                  00:30 Tren Vertical
                </button>
              </div>
            </div>
          </div>

          <div class="lg:col-span-6 p-5 rounded-xl bg-slate-900 border border-slate-800 flex flex-col justify-between space-y-4">
            <div class="space-y-3">
              <h3 class="text-sm font-semibold text-slate-100">
                5 Palancas Concretas para Mejorar la Secuencia Constructiva
              </h3>
              <div class="space-y-2.5 text-xs">
                <div class="p-3 rounded-lg bg-slate-950 border border-slate-800">
                  <div class="font-semibold text-blue-400">
                    1. Re-sectorización Poligonal Real (591,00 m² netos ÷ 4 ≈ 147,75 m²/frente)
                  </div>
                  <p class="text-slate-300 mt-1">
                    Balancear F1 (154,30 m²), F2 (131,50 m² núcleo), F3 (150,40 m²) y F4 (154,80 m²) asignando 104 paneles de malla netos por piso (27+23+26+28) y controlando los 76,50 m² de vacíos.
                  </p>
                </div>
                <div class="p-3 rounded-lg bg-slate-950 border border-slate-800">
                  <div class="font-semibold text-emerald-400">
                    2. Sistema Outinord 14h + Drop-Head 36h (Ciclo 7 días/piso en 20 niveles)
                  </div>
                  <p class="text-slate-300 mt-1">
                    Liberar formaleta vertical Outinord a las 14–16 h (≥ 8,5 MPa) y recuperar tableros de losa Drop-Head a las 36 h (≥ 14 MPa) conservando 290 puntales en 2 niveles inferiores.
                  </p>
                </div>
                <div class="p-3 rounded-lg bg-slate-950 border border-slate-800">
                  <div class="font-semibold text-amber-400">
                    3. Tren Vertical Continuo F1 → F4 sin Espera de Losa Completa
                  </div>
                  <p class="text-slate-300 mt-1">
                    Al arrancar muros Piso N+1 sobre Frente 1 mientras Frente 3–4 completan fraguado Drop-Head, se estabiliza el flujo de 64 muros y 184,92 m³/piso sin tiempos muertos de hierro.
                  </p>
                </div>
                <div class="p-3 rounded-lg bg-slate-950 border border-slate-800">
                  <div class="font-semibold text-slate-100">
                    4. Carriles Continuos en 40 Pilas (@ 22m) y Grúa Torre Centralizada
                  </div>
                  <p class="text-slate-300 mt-1">
                    Ejecutar las 40 pilas (39 con campana Ø1,40–2,60m + P-10 cilíndrica) por carriles A→D a razón de 2 pilas/día y centrar el mástil respecto a los 67,0 m de torre equilibra todos los izajes.
                  </p>
                </div>
                <div class="p-3 rounded-lg bg-slate-950 border border-slate-800">
                  <div class="font-semibold text-slate-100">
                    5. Planta 2 Silos en Sitio + Bomba Putzmeister (META-INF-2: 120 m³/día)
                  </div>
                  <p class="text-slate-300 mt-1">
                    Alimentar la tubería ascendente vertical Sch 80 desde bahías secas y tolvas con reserva mínima de 3 días (52 Ton cemento) evita juntas frías entre Frente 1 y Frente 4.
                  </p>
                </div>
              </div>
            </div>

            <div class="flex flex-wrap gap-3 pt-2 border-t border-slate-800">
              <button
                type="button"
                (click)="gantt.setScenario('optimized'); activeTab.set('gantt')"
                class="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <mat-icon class="!text-base !w-4 !h-4">bolt</mat-icon>
                <span>Aplicar Secuencia Optimizada en Gantt</span>
              </button>
              <button
                type="button"
                (click)="activeTab.set('sim4d')"
                class="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <mat-icon class="!text-base !w-4 !h-4">view_in_ar</mat-icon>
                <span>Abrir Simulación 4D Dual</span>
              </button>
            </div>
          </div>
        </div>
      }

      <!-- TAB 4: DUAL 3D/4D BIM SIMULATION -->
      @if (activeTab() === 'sim4d') {
        <app-sequence-4d-viewport />
      }
    </div>
  `,
})
export class SequenceGanttRisk {
  readonly gantt = inject(GanttRiskService);
  readonly store = inject(StructuralStoreService);
  readonly Math = Math;

  readonly videoRef = viewChild<ElementRef<HTMLVideoElement>>('sequenceVideo');

  readonly activeTab = signal<'gantt' | 'sim4d' | 'risk' | 'video'>('gantt');
  readonly criticalOnly = signal<boolean>(false);
  readonly showAddTaskForm = signal<boolean>(false);
  readonly dayWidthPx = signal<number>(22);

  readonly addTaskForm = new FormGroup({
    name: new FormControl<string>('', { nonNullable: true, validators: [Validators.required] }),
    frente: new FormControl<string>('Frente 2', { nonNullable: true }),
    durationDays: new FormControl<number>(3, { nonNullable: true }),
    predecessorId: new FormControl<string>('T-04', { nonNullable: true }),
  });

  readonly cycleSavingsDays = computed(() =>
    Math.max(0, this.gantt.baselineDurationDays() - this.gantt.optimizedDurationDays()),
  );

  readonly visibleGanttTasks = computed<ComputedGanttTask[]>(() => {
    const tasks = this.gantt.computedTasks();
    return tasks.filter((t) => {
      if (this.criticalOnly() && !t.isCritical) return false;
      return this.store.matchesSearch([
        t.id,
        t.wbs,
        t.name,
        t.frente,
        t.phase,
        t.risk.riskTitle,
        t.risk.category,
      ]);
    });
  });

  readonly timelineDaysSpan = computed(() => {
    const maxFinish = this.gantt.cpmResult().projectDuration;
    return Math.max(40, maxFinish + 6);
  });

  readonly timelineTotalWidthPx = computed(() => this.timelineDaysSpan() * this.dayWidthPx());

  readonly dayTicks = computed<number[]>(() => {
    const max = this.timelineDaysSpan();
    const step = this.dayWidthPx() >= 28 ? 2 : 5;
    const arr: number[] = [];
    for (let d = 0; d <= max; d += step) {
      arr.push(d);
    }
    return arr;
  });

  readonly dependencyArrows = computed<DependencyArrow[]>(() => {
    const tasks = this.visibleGanttTasks();
    const rowIdxById = new Map<string, number>();
    const taskById = new Map<string, ComputedGanttTask>();
    tasks.forEach((t, idx) => {
      rowIdxById.set(t.id, idx);
      taskById.set(t.id, t);
    });

    const w = this.dayWidthPx();
    const arrows: DependencyArrow[] = [];

    for (const succ of tasks) {
      const succRow = rowIdxById.get(succ.id);
      if (succRow === undefined) continue;
      const y2 = succRow * 44 + 22;

      for (const dep of succ.dependencies) {
        const pred = taskById.get(dep.predecessorId);
        const predRow = rowIdxById.get(dep.predecessorId);
        if (!pred || predRow === undefined) continue;

        const y1 = predRow * 44 + 22;
        const x1 = (dep.type === 'SS' ? pred.es : pred.ef) * w;
        const x2 = (dep.type === 'FF' ? succ.ef : succ.es) * w;
        const elbowX = x1 + 8;
        const midY = y1 < y2 ? y2 - 14 : y2 + 14;

        const path =
          x2 >= elbowX + 4
            ? `M ${x1} ${y1} L ${elbowX} ${y1} L ${elbowX} ${y2} L ${x2} ${y2}`
            : `M ${x1} ${y1} L ${x1 + 6} ${y1} L ${x1 + 6} ${midY} L ${Math.max(0, x2 - 8)} ${midY} L ${Math.max(0, x2 - 8)} ${y2} L ${x2} ${y2}`;

        arrows.push({
          key: `${pred.id}->${succ.id}-${dep.type}`,
          path,
          isCriticalLink: pred.isCritical && succ.isCritical,
          label: `${pred.id} (${dep.type}) → ${succ.id}`,
        });
      }
    }
    return arrows;
  });

  readonly candidatePredecessors = computed(() => {
    const sel = this.gantt.selectedTask();
    if (!sel) return [];
    return this.gantt.computedTasks().filter((t) => t.id !== sel.id);
  });

  readonly riskMatrixPoints = computed(() => {
    return this.visibleGanttTasks().map((t) => {
      const clampedImpact = Math.min(6, Math.max(0, t.netProjectDelayImpactDays));
      const cx = 46 + (clampedImpact / 6) * 392;
      const cy = 232 - (t.risk.probabilityPct / 100) * 212;
      let color = '#10b981';
      if (t.riskLevel === 'Crítico') color = '#ef4444';
      else if (t.riskLevel === 'Alto') color = '#f59e0b';
      else if (t.riskLevel === 'Moderado') color = '#3b82f6';
      return { id: t.id, cx, cy, color };
    });
  });

  jumpVideo(seconds: number): void {
    const el = this.videoRef()?.nativeElement;
    if (!el) return;
    el.currentTime = seconds;
    void el.play();
  }

  onDurationChange(taskId: string, event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    this.gantt.updateTaskDuration(taskId, val);
  }

  onProgressChange(taskId: string, event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    this.gantt.updateTaskProgress(taskId, val);
  }

  onDepTypeChange(
    taskId: string,
    predId: string,
    lagDays: number,
    event: Event,
  ): void {
    const type = (event.target as HTMLSelectElement).value as DependencyType;
    this.gantt.updateDependency(taskId, predId, type, lagDays);
  }

  onDepLagChange(
    taskId: string,
    predId: string,
    type: DependencyType,
    event: Event,
  ): void {
    const lag = Number((event.target as HTMLInputElement).value);
    this.gantt.updateDependency(taskId, predId, type, lag);
  }

  onAddDependency(taskId: string, predId: string, rawType: string): void {
    if (!predId) return;
    const type = (rawType as DependencyType) || 'FS';
    this.gantt.addDependency(taskId, predId, type, 0);
  }

  onRiskProbChange(taskId: string, event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    this.gantt.updateTaskRisk(taskId, { probabilityPct: val });
  }

  onRiskLikelyChange(taskId: string, event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    this.gantt.updateTaskRisk(taskId, { likelyDelayDays: val });
  }

  onRiskPessimisticChange(taskId: string, event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    this.gantt.updateTaskRisk(taskId, { pessimisticDelayDays: val });
  }

  submitNewTask(): void {
    if (this.addTaskForm.invalid) return;
    const v = this.addTaskForm.getRawValue();
    this.gantt.addCustomTask({
      name: v.name,
      phase: 'Adicional',
      frente: v.frente,
      durationDays: v.durationDays,
      predecessorId: v.predecessorId,
      depType: 'FS',
      lagDays: 0,
      probabilityPct: 35,
      likelyDelayDays: 2,
      category: 'Mano de Obra y Rendimiento' as RiskCategory,
    });
    this.addTaskForm.reset({
      name: '',
      frente: 'Frente 2',
      durationDays: 3,
      predecessorId: 'T-04',
    });
    this.showAddTaskForm.set(false);
  }

  riskBadgeClass(level: ComputedGanttTask['riskLevel']): string {
    switch (level) {
      case 'Crítico':
        return 'bg-red-950/70 text-red-300 border border-red-800';
      case 'Alto':
        return 'bg-amber-950/70 text-amber-300 border border-amber-800';
      case 'Moderado':
        return 'bg-blue-950/70 text-blue-300 border border-blue-800';
      default:
        return 'bg-emerald-950/70 text-emerald-300 border border-emerald-800';
    }
  }
}
