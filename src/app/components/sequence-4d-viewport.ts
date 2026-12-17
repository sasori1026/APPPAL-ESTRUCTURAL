import { isPlatformBrowser } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  PLATFORM_ID,
  signal,
  viewChild,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { LEVEL_SPECS_3D, REGION_POLYGONS_3D } from '../data/structural-seed';
import { RegionPolygon3D } from '../models/structural.models';
import {
  ElementState4D,
  evaluateScenarioAtDay,
  FLOOR_HEIGHT_M,
  ScenarioKey4D,
  ScenarioPlan4D,
  Simulation4dService,
  SITE_LENGTH_X,
  SITE_WIDTH_Z,
  TOTAL_FLOORS_COUNT,
  TOTAL_RECONCILED_CONCRETE_M3,
  WALL_GEOMETRY_SPECS,
} from '../services/simulation-4d.service';

export type ViewMode4D = 'dual' | 'baseline' | 'optimized';
export type VisualMode4D = 'status' | 'frentes' | 'xray';
export type CameraPreset4D = 'iso' | 'top' | 'sub' | 'takt' | 'logistica';

interface InspectedElement4D {
  scenarioLabel: string;
  scenarioKey: ScenarioKey4D;
  category: string;
  code: string;
  frente: string;
  level: string;
  stateLabel: string;
  stateColorClass: string;
  cpmTaskId: string;
  cpmNote: string;
}

interface CraneRigRefs {
  root: THREE.Group;
  mastGroup: THREE.Group;
  slewGroup: THREE.Group;
  trolleyGroup: THREE.Group;
  cableMesh: THREE.Mesh;
  hookGroup: THREE.Group;
  reachRing: THREE.Mesh;
  currentAngle: number;
  currentTrolleyDist: number;
  currentHookDrop: number;
  jibLength: number;
  baseX: number;
  baseZ: number;
}

interface DrillRigRefs {
  root: THREE.Group;
  auger: THREE.Mesh;
}

interface ScenarioWorld {
  key: ScenarioKey4D;
  scene: THREE.Scene;
  pilesInst: THREE.InstancedMesh;
  pileBellsInst: THREE.InstancedMesh;
  pileCapsInst: THREE.InstancedMesh;
  beamsInst: THREE.InstancedMesh;
  talonesRingGroup: THREE.Group;
  wallsInst: THREE.InstancedMesh;
  regionSlabInsts: THREE.InstancedMesh[];
  regionFormworkInsts: THREE.InstancedMesh[];
  regionMeshMap: Map<THREE.Object3D, { regionIdx: number; fIdx: 0 | 1 | 2 | 3 }>;
  stairsInst: THREE.InstancedMesh;
  tacosInst: THREE.InstancedMesh;
  crane: CraneRigRefs;
  drillRig: DrillRigRefs;
  logisticsGroup: THREE.Group;
  riserPipeGroup: THREE.Group;
  riserPipeShaft: THREE.Mesh;
  congestionRing: THREE.Mesh;
  frenteZoneLines: THREE.Group;
  structuralMats: THREE.MeshStandardMaterial[];
  formworkMat: THREE.MeshStandardMaterial;
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  };
}

interface InstanceMeta {
  category: string;
  code: string;
  frente: string;
  level: string;
  cpmTaskId: string;
  state: ElementState4D;
}

const COLOR_CONCRETE_DONE = new THREE.Color('#7c8a9e');
const COLOR_CONCRETE_POUR = new THREE.Color('#3b82f6');
const COLOR_OUTINORD_AMBER = new THREE.Color('#d97706');
const COLOR_DROPHEAD_DECK = new THREE.Color('#b45309');
const COLOR_RESHORING_GREEN = new THREE.Color('#10b981');
const COLOR_BOTTLENECK_RED = new THREE.Color('#ef4444');
const COLOR_PILE_DONE = new THREE.Color('#64748b');
const COLOR_PILE_ACTIVE = new THREE.Color('#f59e0b');
const COLOR_BEAM_DONE = new THREE.Color('#94a3b8');
const COLOR_XRAY_CYAN = new THREE.Color('#38bdf8');
const COLOR_XRAY_PILE = new THREE.Color('#22d3ee');

const FRENTE_COLORS: THREE.Color[] = [
  new THREE.Color('#06b6d4'), // Frente 1: Cyan
  new THREE.Color('#3b82f6'), // Frente 2: Blue
  new THREE.Color('#f59e0b'), // Frente 3: Amber
  new THREE.Color('#10b981'), // Frente 4: Emerald
];

const STATE_LABELS: Record<ElementState4D, { text: string; cls: string }> = {
  pending: {
    text: 'Pendiente / Sin Iniciar',
    cls: 'text-slate-400 bg-slate-800 border-slate-700',
  },
  forming: {
    text: 'Formaleta Outinord / Drop-Head',
    cls: 'text-amber-300 bg-amber-950/70 border-amber-700',
  },
  pouring: {
    text: 'Vaciado Concreto Activo',
    cls: 'text-blue-300 bg-blue-950/70 border-blue-700',
  },
  reshoring: {
    text: 'Curado + Reapuntalamiento 2 Niveles',
    cls: 'text-emerald-300 bg-emerald-950/70 border-emerald-700',
  },
  completed: {
    text: 'Concreto Consolidado',
    cls: 'text-slate-200 bg-slate-800 border-slate-600',
  },
};

const CAMERA_PRESETS: Record<
  CameraPreset4D,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  iso: { pos: [58, 42, 66], target: [0, 16, 0] },
  top: { pos: [0, 95, 10], target: [0, 6, 0] },
  sub: { pos: [48, 8, 52], target: [0, -10, 0] },
  takt: { pos: [24, 24, 34], target: [-6, 12, 0] },
  logistica: { pos: [62, 22, 48], target: [12, 4, 0] },
};

function ensureWindingOrder(pts: { x: number; y: number }[], wantCw: boolean): THREE.Vector2[] {
  const vecs = pts.map((p) => new THREE.Vector2(p.x, p.y));
  const isCw = THREE.ShapeUtils.isClockWise(vecs);
  return isCw === wantCw ? vecs : vecs.reverse();
}

function buildExtrudedRegionGeometry(region: RegionPolygon3D): THREE.BufferGeometry {
  const outerVecs = ensureWindingOrder(region.outer, false);
  const shape = new THREE.Shape(outerVecs);
  for (const holePts of region.holes) {
    if (holePts.length >= 3) {
      const holeVecs = ensureWindingOrder(holePts, true);
      shape.holes.push(new THREE.Path(holeVecs));
    }
  }
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1,
    bevelEnabled: false,
    curveSegments: 1,
  });
  // Map plan (X, Y) -> world (X, +Y_up, -Y_plan) so Z = -Y matches PILE_ROWS and WALL_GEOMETRY_SPECS
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

@Component({
  selector: 'app-sequence-4d-viewport',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `
    <div class="space-y-4">
      <!-- 3D Viewport Stage (Full width, clean edges, unobstructed center) -->
      <div
        class="relative w-full h-[650px] lg:h-[720px] rounded-xl bg-slate-950 border border-slate-800 overflow-hidden select-none"
      >
        <!-- Canvas Container -->
        <div
          #canvasHost
          class="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing"
          (pointerdown)="onCanvasPointerDown($event)"
          (pointerup)="onCanvasPointerUp($event)"
        ></div>

        <!-- Dual Mode Center Divider -->
        @if (viewMode() === 'dual') {
          <div
            class="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-px w-px bg-slate-700/90 z-10"
          ></div>
        }

        <!-- Top Compact Telemetry Header -->
        <div
          class="pointer-events-none absolute top-3 inset-x-3 z-20 flex flex-wrap items-start justify-between gap-2"
        >
          <!-- Left Scenario / Actual Status -->
          @if (viewMode() !== 'optimized') {
            <div
              class="pointer-events-auto px-3 py-2 rounded-lg bg-slate-900/95 border border-slate-700/90 max-w-sm"
            >
              <div class="flex items-center justify-between gap-3">
                <span class="text-xs font-semibold text-amber-400 whitespace-nowrap">
                  SECUENCIA ACTUAL · {{ sim4d.baselinePlan().cycleDaysPerFloor }}d/piso
                </span>
                <span class="text-xs font-mono font-bold text-slate-100 tabular-nums whitespace-nowrap">
                  {{ baselineSnap().floorsCompleted }}/20 niveles · {{ baselineSnap().progressPct }}%
                </span>
              </div>
              <div class="text-[11px] text-slate-300 mt-0.5 truncate">
                {{ baselineSnap().activePhaseLabel }}
              </div>
              <div
                class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] font-mono text-slate-400 tabular-nums"
              >
                <span>Pilas: {{ baselineSnap().pilesCompleted }}/40</span>
                <span>Vigas VF: {{ baselineSnap().beamsCompleted }}/44</span>
                <span>Concreto: {{ baselineSnap().activeConcreteM3 }} / {{ totalConcreteM3 }} m³</span>
              </div>
              @if (baselineSnap().isBottleneckActive) {
                <div class="mt-1 text-[10px] text-red-300 truncate">
                  Alerta: {{ baselineSnap().bottleneckReason }}
                </div>
              }
            </div>
          }

          <!-- Center Day & Delta Pill -->
          <div
            class="pointer-events-auto mx-auto px-3.5 py-2 rounded-lg bg-slate-900/95 border border-slate-700 flex items-center gap-4"
          >
            <div class="text-center">
              <div class="text-[10px] uppercase tracking-wider text-slate-400">Día Simulado</div>
              <div class="text-base font-bold font-mono text-white tabular-nums">
                D{{ currentDayRounded() }}
              </div>
            </div>
            <div class="h-7 w-px bg-slate-800"></div>
            <div class="text-center">
              <div class="text-[10px] uppercase tracking-wider text-slate-400">Ahorro Takt</div>
              <div class="text-sm font-bold font-mono text-emerald-400 tabular-nums whitespace-nowrap">
                −{{ sim4d.totalProjectSavingsDays() }} d (−{{ sim4d.totalSavingsPct() }}%)
              </div>
            </div>
            <div class="hidden sm:block h-7 w-px bg-slate-800"></div>
            <div class="hidden sm:block text-center">
              <div class="text-[10px] uppercase tracking-wider text-slate-400">Sistema</div>
              <div class="text-[11px] font-mono text-blue-300 whitespace-nowrap">
                Outinord 14h · Drop-Head 36h
              </div>
            </div>
          </div>

          <!-- Right Scenario / Optimized Status -->
          @if (viewMode() !== 'baseline') {
            <div
              class="pointer-events-auto px-3 py-2 rounded-lg bg-slate-900/95 border border-emerald-700/70 max-w-sm"
            >
              <div class="flex items-center justify-between gap-3">
                <span class="text-xs font-semibold text-emerald-400 whitespace-nowrap">
                  OPTIMIZADA TAKT · {{ sim4d.optimizedPlan().cycleDaysPerFloor }}d/piso
                </span>
                <span class="text-xs font-mono font-bold text-slate-100 tabular-nums whitespace-nowrap">
                  {{ optimizedSnap().floorsCompleted }}/20 niveles · {{ optimizedSnap().progressPct }}%
                </span>
              </div>
              <div class="text-[11px] text-slate-300 mt-0.5 truncate">
                {{ optimizedSnap().activePhaseLabel }}
              </div>
              <div
                class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] font-mono text-slate-400 tabular-nums"
              >
                <span>Pilas: {{ optimizedSnap().pilesCompleted }}/40</span>
                <span>Vigas VF: {{ optimizedSnap().beamsCompleted }}/44</span>
                <span>Concreto: {{ optimizedSnap().activeConcreteM3 }} / {{ totalConcreteM3 }} m³</span>
              </div>
            </div>
          }
        </div>

        <!-- Inspected Element Readout (Only visible when user clicks a 3D mesh) -->
        @if (inspected(); as item) {
          <div
            class="absolute left-3 z-20 p-3 rounded-lg bg-slate-900/95 border border-slate-700 max-w-xs space-y-1.5"
            [class]="dockCollapsed() ? 'bottom-16' : 'bottom-48'"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="text-[11px] font-mono font-bold text-blue-400">
                {{ item.code }} · {{ item.category }}
              </span>
              <button
                type="button"
                (click)="inspected.set(null)"
                aria-label="Cerrar inspección 3D"
                class="text-slate-400 hover:text-white"
              >
                <mat-icon class="!text-sm !w-4 !h-4">close</mat-icon>
              </button>
            </div>
            <div class="text-xs font-semibold text-slate-100">
              {{ item.scenarioLabel }}
            </div>
            <div class="text-[11px] text-slate-300">
              {{ item.frente }} · {{ item.level }}
            </div>
            <div class="pt-1 flex items-center justify-between gap-2">
              <span
                class="inline-block px-2 py-0.5 rounded border text-[10px] font-medium"
                [class]="item.stateColorClass"
              >
                {{ item.stateLabel }}
              </span>
              <span class="text-[10px] font-mono text-slate-400">CPM {{ item.cpmTaskId }}</span>
            </div>
            @if (item.cpmNote) {
              <p class="text-[10px] text-slate-400 leading-snug pt-0.5">
                {{ item.cpmNote }}
              </p>
            }
          </div>
        }

        <!-- WebGL Context Loss or Unavailable Fallback -->
        @if (webglUnavailable()) {
          <div
            class="absolute inset-0 z-30 flex flex-col items-center justify-center p-6 bg-slate-950/95 text-center space-y-3"
          >
            <mat-icon class="!text-4xl !w-10 !h-10 text-amber-400">view_in_ar</mat-icon>
            <h3 class="text-base font-semibold text-slate-100">
              Motor WebGL Suspendido o No Disponible
            </h3>
            <p class="text-xs text-slate-400 max-w-md">
              Tu navegador pausó temporalmente el contexto 3D. Puedes reintentar la escena o revisar los tiempos comparativos en el cronograma CPM.
            </p>
            <button
              type="button"
              (click)="retryWebGl()"
              class="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white"
            >
              Reintentar Escena 4D
            </button>
          </div>
        }

        <!-- Bottom Collapsible Control Dock (Keeps 3D center unobstructed) -->
        <div
          class="absolute bottom-3 inset-x-3 z-20 flex flex-col items-end gap-2 pointer-events-none"
        >
          <div
            class="w-full pointer-events-auto rounded-xl bg-slate-900/95 border border-slate-800 px-3.5 py-2.5 space-y-2"
          >
            <!-- Always-visible primary playback, scrubber, viewMode & collapse bar -->
            <div class="flex flex-wrap items-center justify-between gap-2.5">
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  (click)="togglePlay()"
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <mat-icon class="!text-base !w-4 !h-4">
                    {{ isPlaying() ? 'pause' : 'play_arrow' }}
                  </mat-icon>
                  <span>{{ isPlaying() ? 'Pausar' : 'Simular 4D' }}</span>
                </button>

                <button
                  type="button"
                  (click)="jumpToDay(0)"
                  title="Reiniciar al Día 0"
                  aria-label="Reiniciar simulación al Día 0"
                  class="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                >
                  <mat-icon class="!text-base !w-4 !h-4">replay</mat-icon>
                </button>

                <!-- Speed Pills -->
                <div class="inline-flex p-0.5 rounded-lg bg-slate-950 border border-slate-800">
                  @for (spd of [1, 2, 5]; track spd) {
                    <button
                      type="button"
                      (click)="playbackSpeed.set(spd)"
                      class="px-2 py-1 rounded text-[11px] font-mono transition-colors"
                      [class]="
                        playbackSpeed() === spd
                          ? 'bg-slate-700 text-white font-semibold'
                          : 'text-slate-400 hover:text-slate-200'
                      "
                    >
                      {{ spd }}×
                    </button>
                  }
                </div>
              </div>

              <!-- Continuous Day Scrubber -->
              <div class="flex-1 min-w-[200px] flex items-center gap-3">
                <label
                  for="sim4d-day-slider"
                  class="text-[11px] font-mono text-slate-400 whitespace-nowrap"
                >
                  Día {{ currentDayRounded() }} / {{ sim4d.maxHorizonDays() }}
                </label>
                <input
                  id="sim4d-day-slider"
                  type="range"
                  min="0"
                  [max]="sim4d.maxHorizonDays()"
                  step="0.5"
                  [value]="currentDay()"
                  (input)="onScrub($event)"
                  class="w-full accent-blue-500 cursor-pointer"
                />
              </div>

              <!-- View Mode & Collapse Button -->
              <div class="flex items-center gap-2">
                <div class="inline-flex p-0.5 rounded-lg bg-slate-950 border border-slate-800">
                  <button
                    type="button"
                    (click)="setViewMode('dual')"
                    class="px-2.5 py-1 rounded text-[11px] font-medium whitespace-nowrap"
                    [class]="
                      viewMode() === 'dual'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    "
                  >
                    Dual
                  </button>
                  <button
                    type="button"
                    (click)="setViewMode('baseline')"
                    class="px-2.5 py-1 rounded text-[11px] font-medium whitespace-nowrap"
                    [class]="
                      viewMode() === 'baseline'
                        ? 'bg-amber-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    "
                  >
                    Actual
                  </button>
                  <button
                    type="button"
                    (click)="setViewMode('optimized')"
                    class="px-2.5 py-1 rounded text-[11px] font-medium whitespace-nowrap"
                    [class]="
                      viewMode() === 'optimized'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    "
                  >
                    Takt
                  </button>
                </div>

                <button
                  type="button"
                  (click)="dockCollapsed.set(!dockCollapsed())"
                  class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] text-slate-200 whitespace-nowrap shrink-0"
                >
                  <mat-icon class="!text-sm !w-4 !h-4">
                    {{ dockCollapsed() ? 'expand_less' : 'expand_more' }}
                  </mat-icon>
                  <span>{{ dockCollapsed() ? 'Controles' : 'Ocultar' }}</span>
                </button>
              </div>
            </div>

            <!-- Expanded Camera Tomas, Visual Modes (Rayos X / Frentes / Estado), Explode, Level Isolation & Milestones -->
            @if (!dockCollapsed()) {
              <div
                class="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2.5 text-[11px]"
              >
                <!-- 5 BIM Camera Presets ("Tomas") -->
                <div class="flex flex-wrap items-center gap-1">
                  <span class="text-slate-400 mr-1">Tomas:</span>
                  <button
                    type="button"
                    (click)="applyCameraPreset('iso')"
                    class="px-2 py-1 rounded border transition-colors whitespace-nowrap"
                    [class]="
                      activeCameraPreset() === 'iso'
                        ? 'bg-blue-950 border-blue-600 text-blue-200'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                    "
                  >
                    Isométrica
                  </button>
                  <button
                    type="button"
                    (click)="applyCameraPreset('top')"
                    class="px-2 py-1 rounded border transition-colors whitespace-nowrap"
                    [class]="
                      activeCameraPreset() === 'top'
                        ? 'bg-blue-950 border-blue-600 text-blue-200'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                    "
                  >
                    Planta Vacíos
                  </button>
                  <button
                    type="button"
                    (click)="applyCameraPreset('sub')"
                    class="px-2 py-1 rounded border transition-colors whitespace-nowrap"
                    [class]="
                      activeCameraPreset() === 'sub'
                        ? 'bg-blue-950 border-blue-600 text-blue-200'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                    "
                  >
                    Pilas 22m
                  </button>
                  <button
                    type="button"
                    (click)="applyCameraPreset('takt')"
                    class="px-2 py-1 rounded border transition-colors whitespace-nowrap"
                    [class]="
                      activeCameraPreset() === 'takt'
                        ? 'bg-blue-950 border-blue-600 text-blue-200'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                    "
                  >
                    Tren Outinord
                  </button>
                  <button
                    type="button"
                    (click)="applyCameraPreset('logistica')"
                    class="px-2 py-1 rounded border transition-colors whitespace-nowrap"
                    [class]="
                      activeCameraPreset() === 'logistica'
                        ? 'bg-blue-950 border-blue-600 text-blue-200'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                    "
                  >
                    Logística Obra
                  </button>
                </div>

                <!-- Visual Mode (Estado 4D / Colores Frentes / Rayos X) -->
                <div class="inline-flex p-0.5 rounded-lg bg-slate-950 border border-slate-800">
                  <button
                    type="button"
                    (click)="visualMode.set('status')"
                    class="px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap"
                    [class]="
                      visualMode() === 'status'
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    "
                  >
                    Estado 4D
                  </button>
                  <button
                    type="button"
                    (click)="visualMode.set('frentes')"
                    class="px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap"
                    [class]="
                      visualMode() === 'frentes'
                        ? 'bg-emerald-700 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    "
                  >
                    Colores Frentes
                  </button>
                  <button
                    type="button"
                    (click)="visualMode.set('xray')"
                    class="px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap"
                    [class]="
                      visualMode() === 'xray'
                        ? 'bg-cyan-700 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    "
                  >
                    Rayos X
                  </button>
                </div>

                <!-- Level Isolation + Explode Slider -->
                <div class="flex flex-wrap items-center gap-2">
                  <label for="sim4d-level-select" class="text-slate-400">Nivel:</label>
                  <select
                    id="sim4d-level-select"
                    [value]="isolatedLevelId()"
                    (change)="onLevelIsolationChange($event)"
                    class="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-slate-200 text-[11px] focus:outline-none focus:border-blue-500"
                  >
                    <option value="ALL">Todos (Sub + P-01..P-20)</option>
                    @for (lvl of levelSpecs; track lvl.id) {
                      <option [value]="lvl.id">{{ lvl.id }} ({{ lvl.tipo }})</option>
                    }
                  </select>

                  <div class="flex items-center gap-1.5">
                    <label
                      for="sim4d-explode-slider"
                      class="text-slate-400 whitespace-nowrap"
                    >
                      Explosión:
                    </label>
                    <input
                      id="sim4d-explode-slider"
                      type="range"
                      min="0"
                      max="1.2"
                      step="0.05"
                      [value]="explodeFactor()"
                      (input)="onExplodeChange($event)"
                      class="w-20 accent-cyan-400 cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              <!-- Row 3: Layer Toggles + Milestone Jumps -->
              <div
                class="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px]"
              >
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="text-slate-400 mr-1">Capas:</span>
                  <button
                    type="button"
                    (click)="toggleLayer('piles')"
                    class="px-2 py-0.5 rounded border transition-colors whitespace-nowrap"
                    [class]="
                      showPilesLayer()
                        ? 'bg-slate-800 border-slate-600 text-slate-100'
                        : 'bg-slate-950 border-slate-800 text-slate-500'
                    "
                  >
                    40 Pilas + Campana
                  </button>
                  <button
                    type="button"
                    (click)="toggleLayer('formwork')"
                    class="px-2 py-0.5 rounded border transition-colors whitespace-nowrap"
                    [class]="
                      showFormworkLayer()
                        ? 'bg-amber-950/60 border-amber-700 text-amber-200'
                        : 'bg-slate-950 border-slate-800 text-slate-500'
                    "
                  >
                    Outinord / Drop-Head
                  </button>
                  <button
                    type="button"
                    (click)="toggleLayer('logistics')"
                    class="px-2 py-0.5 rounded border transition-colors whitespace-nowrap"
                    [class]="
                      showLogisticsLayer()
                        ? 'bg-blue-950/60 border-blue-700 text-blue-200'
                        : 'bg-slate-950 border-slate-800 text-slate-500'
                    "
                  >
                    Patio & Planta 2 Silos
                  </button>
                  <button
                    type="button"
                    (click)="toggleLayer('craneRadius')"
                    class="px-2 py-0.5 rounded border transition-colors whitespace-nowrap"
                    [class]="
                      showCraneRadiusLayer()
                        ? 'bg-slate-800 border-slate-600 text-slate-100'
                        : 'bg-slate-950 border-slate-800 text-slate-500'
                    "
                  >
                    Radio Grúa
                  </button>
                </div>

                <!-- Milestone Jumps -->
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="text-slate-400 mr-1">Hitos:</span>
                  <button
                    type="button"
                    (click)="jumpToMilestone('piles')"
                    class="px-2 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 font-mono"
                  >
                    Pilas 22m (D16)
                  </button>
                  <button
                    type="button"
                    (click)="jumpToMilestone('vf')"
                    class="px-2 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 font-mono"
                  >
                    Vigas VF + P-01 (D36)
                  </button>
                  <button
                    type="button"
                    (click)="jumpToMilestone('takt')"
                    class="px-2 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 font-mono"
                  >
                    Tren Takt (D80)
                  </button>
                  <button
                    type="button"
                    (click)="jumpToMilestone('topOpt')"
                    class="px-2 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-emerald-300 font-mono"
                  >
                    Cierre P-20
                  </button>
                </div>
              </div>

              <!-- Semantic Color Legend -->
              <div
                class="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400 pt-1"
              >
                <div class="flex flex-wrap items-center gap-3.5">
                  <span class="inline-flex items-center gap-1.5">
                    <span class="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block"></span>
                    Outinord Muros (14h)
                  </span>
                  <span class="inline-flex items-center gap-1.5">
                    <span class="w-2.5 h-2.5 rounded-sm bg-amber-700 inline-block"></span>
                    Drop-Head Losa (36h)
                  </span>
                  <span class="inline-flex items-center gap-1.5">
                    <span class="w-2.5 h-2.5 rounded-sm bg-blue-500 inline-block"></span>
                    Vaciado Concreto
                  </span>
                  <span class="inline-flex items-center gap-1.5">
                    <span class="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block"></span>
                    Reapuntalamiento 2 Niveles
                  </span>
                  <span class="inline-flex items-center gap-1.5">
                    <span class="w-2.5 h-2.5 rounded-sm bg-slate-400 inline-block"></span>
                    Concreto Consolidado
                  </span>
                  <span class="inline-flex items-center gap-1.5">
                    <span class="w-2.5 h-2.5 rounded-sm bg-red-500 inline-block"></span>
                    Cuello de Botella F2 / Radio 68m
                  </span>
                </div>
                <span class="text-slate-500">
                  Arrastrar: Orbitar · Rueda: Zoom · Clic: Inspeccionar elemento
                </span>
              </div>
            }
          </div>
        </div>
      </div>

      <!-- Synchronized Comparative Summary Strip Under Stage -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div class="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
          <div class="text-xs font-semibold text-amber-400">
            Implantación Grúa Torre (Actual 68m vs. Takt 38m)
          </div>
          <p class="text-xs text-slate-300 leading-relaxed">
            En torre de <strong class="font-mono text-slate-100">67.0 m</strong>, la grúa en extremo F1 requiere <strong class="font-mono text-red-400">68.0 m</strong> de pluma hacia F4. Al centralizarla en <strong class="font-mono text-emerald-400">Eje 15 (38.0 m)</strong> con bomba Sch 80, la congestión de izaje cae drásticamente.
          </p>
        </div>

        <div class="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
          <div class="text-xs font-semibold text-blue-400">
            Geometría Real con Vacíos + Outinord 14h + Drop-Head 36h
          </div>
          <p class="text-xs text-slate-300 leading-relaxed">
            Los <strong class="font-mono text-slate-100">591.00 m²</strong> netos por piso (descontando fosos de ascensores y buitrones) se modulan en 4 frentes de <strong class="font-mono text-emerald-400">147.75 m²</strong> promedio, bajando el ciclo de {{ sim4d.baselinePlan().cycleDaysPerFloor }}d a {{ sim4d.optimizedPlan().cycleDaysPerFloor }}d/piso.
          </p>
        </div>

        <div class="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
          <div class="text-xs font-semibold text-emerald-400">
            Proyección Completa Torre 1 Montaña (20 Niveles P-01..P-20)
          </div>
          <p class="text-xs text-slate-300 leading-relaxed">
            Horizonte estimado para <strong class="font-mono text-slate-100">4,973.96 m³</strong> (40 Pilas + 44 VF + 20 Losas): <strong class="font-mono text-amber-300">{{ sim4d.baselinePlan().totalDurationDays }} d</strong> en secuencia actual vs <strong class="font-mono text-emerald-300">{{ sim4d.optimizedPlan().totalDurationDays }} d</strong> en tren Takt.
          </p>
        </div>
      </div>
    </div>
  `,
})
export class Sequence4dViewport {
  readonly sim4d = inject(Simulation4dService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);

  readonly canvasHost = viewChild<ElementRef<HTMLDivElement>>('canvasHost');

  readonly levelSpecs = LEVEL_SPECS_3D;
  readonly totalConcreteM3 = TOTAL_RECONCILED_CONCRETE_M3;

  readonly currentDay = signal<number>(80);
  readonly currentDayRounded = computed(() => Math.round(this.currentDay()));
  readonly isPlaying = signal<boolean>(false);
  readonly playbackSpeed = signal<number>(2);
  readonly viewMode = signal<ViewMode4D>('dual');
  readonly visualMode = signal<VisualMode4D>('status');
  readonly isolatedLevelId = signal<string>('ALL');
  readonly explodeFactor = signal<number>(0);
  readonly activeCameraPreset = signal<CameraPreset4D>('iso');
  readonly showPilesLayer = signal<boolean>(true);
  readonly showFormworkLayer = signal<boolean>(true);
  readonly showLogisticsLayer = signal<boolean>(true);
  readonly showCraneRadiusLayer = signal<boolean>(true);
  readonly dockCollapsed = signal<boolean>(false);
  readonly webglUnavailable = signal<boolean>(false);
  readonly inspected = signal<InspectedElement4D | null>(null);

  readonly baselineSnap = computed(() =>
    evaluateScenarioAtDay(this.sim4d.baselinePlan(), this.currentDay()),
  );

  readonly optimizedSnap = computed(() =>
    evaluateScenarioAtDay(this.sim4d.optimizedPlan(), this.currentDay()),
  );

  private renderer: THREE.WebGLRenderer | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private controls: OrbitControls | null = null;
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private pmremGenerator: THREE.PMREMGenerator | null = null;
  private actualWorld: ScenarioWorld | null = null;
  private optimizedWorld: ScenarioWorld | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private rafId: number | null = null;
  private timeoutId: number | null = null;
  private lastTimestampMs = 0;
  private isSoftwareGl = false;
  private dirtyRender = true;

  // Pre-allocated math objects to avoid GC churn during sync/render
  private readonly _dummy = new THREE.Object3D();
  private readonly _color = new THREE.Color();

  // Camera smooth damping target
  private camGlideActive = false;
  private camDesiredPos = new THREE.Vector3(...CAMERA_PRESETS.iso.pos);
  private camDesiredTarget = new THREE.Vector3(...CAMERA_PRESETS.iso.target);

  // Pointer click vs drag detection
  private pointerDownXY = { x: 0, y: 0 };

  // Metadata caches per world for raycasting
  private baselinePileMeta: InstanceMeta[] = [];
  private optimizedPileMeta: InstanceMeta[] = [];
  private baselineBeamMeta: InstanceMeta[] = [];
  private optimizedBeamMeta: InstanceMeta[] = [];
  private baselineWallMeta: InstanceMeta[] = [];
  private optimizedWallMeta: InstanceMeta[] = [];
  private baselineRegionMeta: InstanceMeta[][] = [];
  private optimizedRegionMeta: InstanceMeta[][] = [];

  private contextLostHandler = (e: Event) => {
    e.preventDefault();
    this.webglUnavailable.set(true);
    this.isPlaying.set(false);
  };

  private contextRestoredHandler = () => {
    this.webglUnavailable.set(false);
    this.dirtyRender = true;
  };

  constructor() {
    afterNextRender(() => {
      if (isPlatformBrowser(this.platformId)) {
        this.initWebGl();
      }
    });

    // Reactively sync Three.js worlds whenever day, Gantt plans, visual mode, isolation, explode, or layers change
    effect(() => {
      const day = this.currentDay();
      const basePlan = this.sim4d.baselinePlan();
      const optPlan = this.sim4d.optimizedPlan();
      const pilesOn = this.showPilesLayer();
      const formOn = this.showFormworkLayer();
      const logiOn = this.showLogisticsLayer();
      const radOn = this.showCraneRadiusLayer();
      const vMode = this.visualMode();
      const isoLvl = this.isolatedLevelId();
      const explode = this.explodeFactor();

      if (this.actualWorld) {
        this.syncWorldToDay(
          this.actualWorld,
          basePlan,
          day,
          pilesOn,
          formOn,
          logiOn,
          radOn,
          vMode,
          isoLvl,
          explode,
          this.baselinePileMeta,
          this.baselineBeamMeta,
          this.baselineWallMeta,
          this.baselineRegionMeta,
        );
      }
      if (this.optimizedWorld) {
        this.syncWorldToDay(
          this.optimizedWorld,
          optPlan,
          day,
          pilesOn,
          formOn,
          logiOn,
          radOn,
          vMode,
          isoLvl,
          explode,
          this.optimizedPileMeta,
          this.optimizedBeamMeta,
          this.optimizedWallMeta,
          this.optimizedRegionMeta,
        );
      }
      this.dirtyRender = true;
    });

    this.destroyRef.onDestroy(() => {
      this.disposeThree();
    });
  }

  togglePlay(): void {
    if (this.currentDay() >= this.sim4d.maxHorizonDays()) {
      this.currentDay.set(0);
    }
    this.isPlaying.update((p) => !p);
    this.lastTimestampMs = 0;
    this.dirtyRender = true;
  }

  jumpToDay(day: number): void {
    this.isPlaying.set(false);
    this.currentDay.set(Math.max(0, Math.min(this.sim4d.maxHorizonDays(), day)));
    this.dirtyRender = true;
  }

  onScrub(event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    this.isPlaying.set(false);
    this.currentDay.set(val);
    this.dirtyRender = true;
  }

  onLevelIsolationChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value || 'ALL';
    this.isolatedLevelId.set(val);
    this.dirtyRender = true;
  }

  onExplodeChange(event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    this.explodeFactor.set(Number.isFinite(val) ? val : 0);
    this.dirtyRender = true;
  }

  setViewMode(mode: ViewMode4D): void {
    this.viewMode.set(mode);
    this.dirtyRender = true;
  }

  toggleLayer(layer: 'piles' | 'formwork' | 'logistics' | 'craneRadius'): void {
    if (layer === 'piles') this.showPilesLayer.update((v) => !v);
    else if (layer === 'formwork') this.showFormworkLayer.update((v) => !v);
    else if (layer === 'logistics') this.showLogisticsLayer.update((v) => !v);
    else this.showCraneRadiusLayer.update((v) => !v);
    this.dirtyRender = true;
  }

  applyCameraPreset(preset: CameraPreset4D): void {
    this.activeCameraPreset.set(preset);
    const cfg = CAMERA_PRESETS[preset];
    this.camDesiredPos.set(...cfg.pos);
    this.camDesiredTarget.set(...cfg.target);
    this.camGlideActive = true;
    this.dirtyRender = true;
  }

  jumpToMilestone(kind: 'piles' | 'vf' | 'takt' | 'topOpt'): void {
    this.isPlaying.set(false);
    if (kind === 'piles') {
      this.currentDay.set(16);
      this.applyCameraPreset('sub');
    } else if (kind === 'vf') {
      this.currentDay.set(36);
      this.applyCameraPreset('iso');
    } else if (kind === 'takt') {
      this.currentDay.set(80);
      this.applyCameraPreset('takt');
    } else {
      this.currentDay.set(this.sim4d.optimizedPlan().totalDurationDays);
      this.applyCameraPreset('iso');
    }
  }

  retryWebGl(): void {
    this.disposeThree();
    this.webglUnavailable.set(false);
    this.initWebGl();
  }

  onCanvasPointerDown(e: PointerEvent): void {
    this.pointerDownXY = { x: e.clientX, y: e.clientY };
    this.camGlideActive = false;
  }

  onCanvasPointerUp(e: PointerEvent): void {
    const dx = e.clientX - this.pointerDownXY.x;
    const dy = e.clientY - this.pointerDownXY.y;
    if (Math.hypot(dx, dy) > 6) return;
    this.performRaycastClick(e);
  }

  private performRaycastClick(e: PointerEvent): void {
    const host = this.canvasHost()?.nativeElement;
    if (!host || !this.camera || !this.actualWorld || !this.optimizedWorld) return;

    const rect = host.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;

    let targetKey: ScenarioKey4D;
    let ndcX: number;
    const ndcY = -((relY / rect.height) * 2 - 1);

    const mode = this.viewMode();
    if (mode === 'dual') {
      const halfW = rect.width / 2;
      if (relX <= halfW) {
        targetKey = 'baseline';
        ndcX = (relX / halfW) * 2 - 1;
        this.camera.aspect = halfW / rect.height;
      } else {
        targetKey = 'optimized';
        ndcX = ((relX - halfW) / halfW) * 2 - 1;
        this.camera.aspect = halfW / rect.height;
      }
    } else {
      targetKey = mode;
      ndcX = (relX / rect.width) * 2 - 1;
      this.camera.aspect = rect.width / rect.height;
    }
    this.camera.updateProjectionMatrix();

    const world = targetKey === 'baseline' ? this.actualWorld : this.optimizedWorld;
    const pileMeta = targetKey === 'baseline' ? this.baselinePileMeta : this.optimizedPileMeta;
    const beamMeta = targetKey === 'baseline' ? this.baselineBeamMeta : this.optimizedBeamMeta;
    const wallMeta = targetKey === 'baseline' ? this.baselineWallMeta : this.optimizedWallMeta;
    const regionMeta = targetKey === 'baseline' ? this.baselineRegionMeta : this.optimizedRegionMeta;

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);

    const candidates: THREE.Object3D[] = [
      ...world.regionSlabInsts,
      world.wallsInst,
      world.beamsInst,
      world.pilesInst,
      world.crane.root,
      world.logisticsGroup,
    ];

    const hits = raycaster.intersectObjects(candidates, true);
    if (hits.length === 0) {
      this.inspected.set(null);
      return;
    }

    const hit = hits[0];
    let meta: InstanceMeta | null = null;

    const regionInfo = world.regionMeshMap.get(hit.object);
    if (regionInfo && hit.instanceId !== undefined) {
      meta = regionMeta[regionInfo.regionIdx]?.[hit.instanceId] ?? null;
    } else if (hit.object === world.pilesInst && hit.instanceId !== undefined) {
      meta = pileMeta[hit.instanceId] ?? null;
    } else if (hit.object === world.beamsInst && hit.instanceId !== undefined) {
      meta = beamMeta[hit.instanceId] ?? null;
    } else if (hit.object === world.wallsInst && hit.instanceId !== undefined) {
      meta = wallMeta[hit.instanceId] ?? null;
    } else if (this.isDescendantOf(hit.object, world.crane.root)) {
      meta = {
        category: 'Grúa Torre BIM',
        code: targetKey === 'baseline' ? 'GT-F1 (Pluma 68m)' : 'GT-Eje15 (Pluma 38m)',
        frente: targetKey === 'baseline' ? 'Extremo F1 (-35.8m)' : 'Central Eje 15',
        level: 'Cobertura torre 67.0m',
        cpmTaskId: 'T-01',
        state: 'pouring',
      };
    } else if (this.isDescendantOf(hit.object, world.logisticsGroup)) {
      meta = {
        category: 'Logística de Obra',
        code: 'PATIO-MAESTRO',
        frente: 'Planta 2 Silos + Bodega + Campamento',
        level: 'Cota 0.0 m + Tubería Sch 80',
        cpmTaskId: 'T-01',
        state: 'completed',
      };
    }

    if (!meta) return;

    const st = STATE_LABELS[meta.state];
    const ganttTask = this.sim4d.findRelatedGanttTask(targetKey, meta.cpmTaskId);
    const plan = targetKey === 'baseline' ? this.sim4d.baselinePlan() : this.sim4d.optimizedPlan();
    this.inspected.set({
      scenarioLabel:
        targetKey === 'baseline'
          ? `Secuencia Actual (${plan.cycleDaysPerFloor}d/piso)`
          : `Optimizada Takt (${plan.cycleDaysPerFloor}d/piso)`,
      scenarioKey: targetKey,
      category: meta.category,
      code: meta.code,
      frente: meta.frente,
      level: meta.level,
      stateLabel: st.text,
      stateColorClass: st.cls,
      cpmTaskId: meta.cpmTaskId,
      cpmNote: ganttTask
        ? `${ganttTask.name.slice(0, 64)} · Riesgo ${ganttTask.risk.probabilityPct}%`
        : '',
    });
  }

  private isDescendantOf(obj: THREE.Object3D, parent: THREE.Object3D): boolean {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (cur === parent) return true;
      cur = cur.parent;
    }
    return false;
  }

  private initWebGl(): void {
    const host = this.canvasHost()?.nativeElement;
    if (!host) return;

    try {
      const probeCanvas = document.createElement('canvas');
      const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (!probeGl) {
        this.webglUnavailable.set(true);
        return;
      }

      const dbg = probeGl.getExtension('WEBGL_debug_renderer_info');
      const rendererName = dbg
        ? String(probeGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '')
        : '';
      this.isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
        rendererName,
      );
      probeGl.getExtension('WEBGL_lose_context')?.loseContext();

      const renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });

      const w = Math.max(320, host.clientWidth);
      const h = Math.max(320, host.clientHeight);
      const dpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.shadowMap.enabled = !this.isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      renderer.domElement.addEventListener('webglcontextlost', this.contextLostHandler);
      renderer.domElement.addEventListener('webglcontextrestored', this.contextRestoredHandler);

      host.innerHTML = '';
      host.appendChild(renderer.domElement);
      this.renderer = renderer;

      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      const envTarget = pmrem.fromScene(roomEnv, 0.04);
      roomEnv.dispose();
      this.pmremGenerator = pmrem;
      this.envTarget = envTarget;

      const camera = new THREE.PerspectiveCamera(44, w / h, 0.5, 480);
      camera.position.set(...CAMERA_PRESETS.iso.pos);
      this.camera = camera;

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(...CAMERA_PRESETS.iso.target);
      controls.enableDamping = !this.isSoftwareGl;
      controls.dampingFactor = 0.08;
      controls.maxPolarAngle = Math.PI * 0.54;
      controls.minDistance = 14;
      controls.maxDistance = 190;
      controls.addEventListener('change', () => {
        this.dirtyRender = true;
      });
      this.controls = controls;

      this.actualWorld = this.createScenarioWorld(
        'baseline',
        this.sim4d.baselinePlan(),
        envTarget.texture,
      );
      this.optimizedWorld = this.createScenarioWorld(
        'optimized',
        this.sim4d.optimizedPlan(),
        envTarget.texture,
      );

      this.syncWorldToDay(
        this.actualWorld,
        this.sim4d.baselinePlan(),
        this.currentDay(),
        this.showPilesLayer(),
        this.showFormworkLayer(),
        this.showLogisticsLayer(),
        this.showCraneRadiusLayer(),
        this.visualMode(),
        this.isolatedLevelId(),
        this.explodeFactor(),
        this.baselinePileMeta,
        this.baselineBeamMeta,
        this.baselineWallMeta,
        this.baselineRegionMeta,
      );
      this.syncWorldToDay(
        this.optimizedWorld,
        this.sim4d.optimizedPlan(),
        this.currentDay(),
        this.showPilesLayer(),
        this.showFormworkLayer(),
        this.showLogisticsLayer(),
        this.showCraneRadiusLayer(),
        this.visualMode(),
        this.isolatedLevelId(),
        this.explodeFactor(),
        this.optimizedPileMeta,
        this.optimizedBeamMeta,
        this.optimizedWallMeta,
        this.optimizedRegionMeta,
      );

      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(host);

      this.startLoop();
    } catch {
      this.webglUnavailable.set(true);
    }
  }

  private createScenarioWorld(
    key: ScenarioKey4D,
    plan: ScenarioPlan4D,
    envTex: THREE.Texture,
  ): ScenarioWorld {
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const regMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#020617');
    scene.fog = new THREE.FogExp2('#020617', 0.0034);
    scene.environment = envTex;
    scene.environmentIntensity = 0.75;

    // 3-Point Studio Lighting
    const hemi = new THREE.HemisphereLight('#bae6fd', '#0f172a', 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff5e6', 2.0);
    keyLight.position.set(44, 78, 48);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 12;
      keyLight.shadow.camera.far = 200;
      keyLight.shadow.camera.left = -58;
      keyLight.shadow.camera.right = 58;
      keyLight.shadow.camera.top = 58;
      keyLight.shadow.camera.bottom = -58;
      keyLight.shadow.bias = -0.0008;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#38bdf8', 0.72);
    rimLight.position.set(-48, 44, -42);
    scene.add(rimLight);

    // Site Pad & Translucent Subgrade Plane so 22m piles & bells stay visible
    const groundGeo = regGeo(new THREE.PlaneGeometry(142, 74));
    const groundMat = regMat(
      new THREE.MeshStandardMaterial({
        color: '#0b1220',
        roughness: 0.92,
        metalness: 0.04,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
      }),
    );
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = -0.05;
    groundMesh.receiveShadow = !this.isSoftwareGl;
    scene.add(groundMesh);

    const grid = new THREE.GridHelper(136, 28, '#1e293b', '#0f172a');
    grid.position.y = -0.03;
    scene.add(grid);

    // Apron Banner showing Frente 1..4 & Sonora Montana Area
    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 1024;
    labelCanvas.height = 128;
    const ctx = labelCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#09111f';
      ctx.fillRect(0, 0, 1024, 128);
      ctx.font = 'bold 24px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      plan.frenteBounds.forEach((fb) => {
        const px = ((fb.centerX + SITE_LENGTH_X / 2) / SITE_LENGTH_X) * 1024;
        ctx.fillStyle = key === 'baseline' && fb.frenteIdx === 1 ? '#f87171' : '#38bdf8';
        ctx.fillText(`${fb.name} (${fb.areaM2}m²)`, px, 46);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '19px monospace';
        ctx.fillText(fb.axes, px, 86);
        ctx.font = 'bold 24px monospace';
      });
    }
    const apronTex = new THREE.CanvasTexture(labelCanvas);
    apronTex.colorSpace = THREE.SRGBColorSpace;
    textures.push(apronTex);
    const apronMat = regMat(
      new THREE.MeshBasicMaterial({ map: apronTex, transparent: true, opacity: 0.95 }),
    );
    const apronMesh = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(SITE_LENGTH_X, 5.8)), apronMat);
    apronMesh.rotation.x = -Math.PI / 2;
    apronMesh.position.set(0, 0.02, SITE_WIDTH_Z / 2 + 4.4);
    scene.add(apronMesh);

    // Frente Divider Bars on Apron
    const frenteZoneLines = new THREE.Group();
    const divMat = regMat(
      new THREE.MeshBasicMaterial({
        color: key === 'baseline' ? '#f59e0b' : '#10b981',
        transparent: true,
        opacity: 0.65,
      }),
    );
    plan.frenteBounds.forEach((fb) => {
      const bar = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.12, 0.06, SITE_WIDTH_Z + 1.4)), divMat);
      bar.position.set(fb.xStart, 0.04, 0);
      frenteZoneLines.add(bar);
    });
    const endBar = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.12, 0.06, SITE_WIDTH_Z + 1.4)), divMat);
    endBar.position.set(SITE_LENGTH_X / 2, 0.04, 0);
    frenteZoneLines.add(endBar);
    scene.add(frenteZoneLines);

    // 1. 40 Deep Piles (22m shafts + 39 bells + active yellow caps)
    const pileMat = regMat(
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.78, metalness: 0.1 }),
    );
    const pilesInst = new THREE.InstancedMesh(
      regGeo(new THREE.CylinderGeometry(1, 1, 1, 12)),
      pileMat,
      plan.piles.length,
    );
    pilesInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    pilesInst.frustumCulled = false;
    scene.add(pilesInst);

    const bellGeo = regGeo(new THREE.CylinderGeometry(0.52, 1.0, 1.0, 14));
    const pileBellsInst = new THREE.InstancedMesh(bellGeo, pileMat, plan.piles.length);
    pileBellsInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    pileBellsInst.frustumCulled = false;
    scene.add(pileBellsInst);

    const capMat = regMat(
      new THREE.MeshStandardMaterial({
        color: '#facc15',
        emissive: '#ca8a04',
        emissiveIntensity: 0.45,
        roughness: 0.35,
      }),
    );
    const pileCapsInst = new THREE.InstancedMesh(
      regGeo(new THREE.CylinderGeometry(1, 1, 0.25, 14)),
      capMat,
      plan.piles.length,
    );
    pileCapsInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    pileCapsInst.frustumCulled = false;
    scene.add(pileCapsInst);

    // 2. 44 Foundation Beams (VF-J..VF-33)
    const unitBoxGeo = regGeo(new THREE.BoxGeometry(1, 1, 1));
    const beamMat = regMat(
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82, metalness: 0.08 }),
    );
    const beamsInst = new THREE.InstancedMesh(unitBoxGeo, beamMat, plan.beams.length);
    beamsInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    beamsInst.frustumCulled = false;
    scene.add(beamsInst);

    // Talones & Perimeter Tie Ring
    const talonesRingGroup = new THREE.Group();
    const talMat = regMat(
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.8, metalness: 0.12 }),
    );
    const perimeterN = new THREE.Mesh(regGeo(new THREE.BoxGeometry(63.0, 0.42, 0.45)), talMat);
    perimeterN.position.set(0, -0.25, -7.2);
    talonesRingGroup.add(perimeterN);
    const perimeterS = new THREE.Mesh(regGeo(new THREE.BoxGeometry(63.0, 0.42, 0.45)), talMat);
    perimeterS.position.set(0, -0.25, 7.2);
    talonesRingGroup.add(perimeterS);
    const perimeterW = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.45, 0.42, 14.4)), talMat);
    perimeterW.position.set(-31.5, -0.25, 0);
    talonesRingGroup.add(perimeterW);
    const perimeterE = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.45, 0.42, 14.4)), talMat);
    perimeterE.position.set(31.5, -0.25, 0);
    talonesRingGroup.add(perimeterE);
    scene.add(talonesRingGroup);

    // 3. Shear Walls M1-M15 x 20 Stories
    const wallMat = regMat(
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.84, metalness: 0.06 }),
    );
    const wallsInst = new THREE.InstancedMesh(
      unitBoxGeo,
      wallMat,
      WALL_GEOMETRY_SPECS.length * TOTAL_FLOORS_COUNT,
    );
    wallsInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    wallsInst.castShadow = !this.isSoftwareGl;
    wallsInst.receiveShadow = !this.isSoftwareGl;
    wallsInst.frustumCulled = false;
    scene.add(wallsInst);

    // 4. Real Polygonal Slabs & Drop-Head Formwork (12 extruded regions x 20 levels)
    const slabMat = regMat(
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, metalness: 0.08 }),
    );
    const formworkMat = regMat(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        roughness: 0.58,
        metalness: 0.22,
        transparent: true,
        opacity: 0.88,
      }),
    );

    const regionSlabInsts: THREE.InstancedMesh[] = [];
    const regionFormworkInsts: THREE.InstancedMesh[] = [];
    const regionMeshMap = new Map<THREE.Object3D, { regionIdx: number; fIdx: 0 | 1 | 2 | 3 }>();

    REGION_POLYGONS_3D.forEach((region, rIdx) => {
      const rGeo = regGeo(buildExtrudedRegionGeometry(region));
      const fIdx: 0 | 1 | 2 | 3 = region.frente.includes('1')
        ? 0
        : region.frente.includes('2')
          ? 1
          : region.frente.includes('3')
            ? 2
            : 3;

      const sInst = new THREE.InstancedMesh(rGeo, slabMat, TOTAL_FLOORS_COUNT);
      sInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      sInst.castShadow = !this.isSoftwareGl;
      sInst.receiveShadow = !this.isSoftwareGl;
      sInst.frustumCulled = false;
      scene.add(sInst);
      regionSlabInsts.push(sInst);
      regionMeshMap.set(sInst, { regionIdx: rIdx, fIdx });

      const fInst = new THREE.InstancedMesh(rGeo, formworkMat, TOTAL_FLOORS_COUNT);
      fInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      fInst.frustumCulled = false;
      scene.add(fInst);
      regionFormworkInsts.push(fInst);
    });

    // 5. Stair Core ESC-1 (20 levels)
    const stairMat = regMat(
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, metalness: 0.12 }),
    );
    const stairsInst = new THREE.InstancedMesh(unitBoxGeo, stairMat, TOTAL_FLOORS_COUNT);
    stairsInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    stairsInst.frustumCulled = false;
    scene.add(stairsInst);

    // 6. Drop-Head / Reshoring Props (6 props per frente-floor = 480)
    const tacoGeo = regGeo(new THREE.CylinderGeometry(0.08, 0.08, 1, 6));
    const tacoMat = regMat(
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45, metalness: 0.5 }),
    );
    const tacosInst = new THREE.InstancedMesh(tacoGeo, tacoMat, 6 * 4 * TOTAL_FLOORS_COUNT);
    tacosInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    tacosInst.frustumCulled = false;
    scene.add(tacosInst);

    // 7. Composite Tower Crane Rig
    const crane = this.buildTowerCraneRig(key, plan.cranePosition, regGeo, regMat);
    scene.add(crane.root);

    // 8. Composite Rotary Drill Rig
    const drillRig = this.buildDrillRig(regGeo, regMat);
    scene.add(drillRig.root);

    // 9. Full Site Logistics (Warehouse + Canopy + Racks + 7 Camp Trailers + 2-Silo Plant + Riser Pipe)
    const { logisticsGroup, riserPipeGroup, riserPipeShaft, congestionRing } =
      this.buildSiteLogistics(regGeo, regMat);
    scene.add(logisticsGroup);
    scene.add(riserPipeGroup);
    scene.add(congestionRing);

    return {
      key,
      scene,
      pilesInst,
      pileBellsInst,
      pileCapsInst,
      beamsInst,
      talonesRingGroup,
      wallsInst,
      regionSlabInsts,
      regionFormworkInsts,
      regionMeshMap,
      stairsInst,
      tacosInst,
      crane,
      drillRig,
      logisticsGroup,
      riserPipeGroup,
      riserPipeShaft,
      congestionRing,
      frenteZoneLines,
      structuralMats: [pileMat, beamMat, talMat, wallMat, slabMat, stairMat],
      formworkMat,
      disposables: { geometries, materials, textures },
    };
  }

  private buildTowerCraneRig(
    key: ScenarioKey4D,
    cfg: { x: number; z: number; maxReachM: number },
    regGeo: <T extends THREE.BufferGeometry>(g: T) => T,
    regMat: <T extends THREE.Material>(m: T) => T,
  ): CraneRigRefs {
    const root = new THREE.Group();
    root.position.set(cfg.x, 0, cfg.z);

    const blackLattice = regMat(
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.48, metalness: 0.72 }),
    );
    const yellowCab = regMat(
      new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.35, metalness: 0.55 }),
    );
    const concreteMat = regMat(
      new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.85, metalness: 0.05 }),
    );
    const darkSteel = regMat(
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5, metalness: 0.75 }),
    );
    const hookRed = regMat(
      new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.4, metalness: 0.6 }),
    );

    const pad = new THREE.Mesh(regGeo(new THREE.BoxGeometry(4.4, 0.9, 4.4)), concreteMat);
    pad.position.y = 0.45;
    root.add(pad);

    const mastGroup = new THREE.Group();
    root.add(mastGroup);

    const mastShaft = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.5, 1, 1.5)), blackLattice);
    mastShaft.position.y = 0.5;
    mastGroup.add(mastShaft);

    const slewGroup = new THREE.Group();
    slewGroup.position.y = 26;
    root.add(slewGroup);

    const slewRing = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(1.1, 1.1, 0.75, 16)), darkSteel);
    slewGroup.add(slewRing);

    const cab = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.65, 2.1, 1.75)), yellowCab);
    cab.position.set(0.45, 1.25, 1.35);
    slewGroup.add(cab);

    const cathead = new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.95, 4.6, 4)), blackLattice);
    cathead.position.set(0, 3.2, 0);
    cathead.rotation.y = Math.PI / 4;
    slewGroup.add(cathead);

    const jibLength = cfg.maxReachM;
    const jibBoom = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(jibLength, 1.0, 1.2)),
      blackLattice,
    );
    jibBoom.position.set(jibLength / 2 - 1.0, 1.25, 0);
    slewGroup.add(jibBoom);

    const counterLen = 12.0;
    const counterBoom = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(counterLen, 0.85, 1.25)),
      blackLattice,
    );
    counterBoom.position.set(-counterLen / 2 - 0.5, 1.15, 0);
    slewGroup.add(counterBoom);

    for (let c = 0; c < 3; c++) {
      const cw = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.45, 2.3, 1.95)), concreteMat);
      cw.position.set(-counterLen + 1.6 + c * 1.65, 0.85, 0);
      slewGroup.add(cw);
    }

    const frontTie = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.06, 0.06, jibLength * 0.65, 6)),
      darkSteel,
    );
    frontTie.position.set(jibLength * 0.31, 3.1, 0);
    frontTie.rotation.z = Math.PI / 2 - 0.09;
    slewGroup.add(frontTie);

    const trolleyGroup = new THREE.Group();
    trolleyGroup.position.set(16, 0.6, 0);
    slewGroup.add(trolleyGroup);

    const trolleyCar = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.7, 0.55, 1.4)), darkSteel);
    trolleyGroup.add(trolleyCar);

    const cableMesh = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.055, 0.055, 1, 6)),
      darkSteel,
    );
    cableMesh.position.y = -4;
    trolleyGroup.add(cableMesh);

    const hookGroup = new THREE.Group();
    hookGroup.position.y = -8;
    trolleyGroup.add(hookGroup);

    const hookBlock = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.75, 0.85, 0.5)), hookRed);
    hookGroup.add(hookBlock);

    const loadBundle = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(2.9, 0.35, 1.15)),
      regMat(new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.45, metalness: 0.7 })),
    );
    loadBundle.position.y = -0.85;
    hookGroup.add(loadBundle);

    const reachGeo = regGeo(new THREE.RingGeometry(jibLength - 0.48, jibLength, 64));
    const reachMat = regMat(
      new THREE.MeshBasicMaterial({
        color: key === 'baseline' ? '#ef4444' : '#10b981',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.52,
      }),
    );
    const reachRing = new THREE.Mesh(reachGeo, reachMat);
    reachRing.rotation.x = -Math.PI / 2;
    reachRing.position.y = 0.08;
    root.add(reachRing);

    return {
      root,
      mastGroup,
      slewGroup,
      trolleyGroup,
      cableMesh,
      hookGroup,
      reachRing,
      currentAngle: 1.0,
      currentTrolleyDist: 16,
      currentHookDrop: 8,
      jibLength,
      baseX: cfg.x,
      baseZ: cfg.z,
    };
  }

  private buildDrillRig(
    regGeo: <T extends THREE.BufferGeometry>(g: T) => T,
    regMat: <T extends THREE.Material>(m: T) => T,
  ): DrillRigRefs {
    const root = new THREE.Group();
    const orangeMat = regMat(
      new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.45, metalness: 0.45 }),
    );
    const darkMat = regMat(
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.55, metalness: 0.65 }),
    );

    const tracks = new THREE.Mesh(regGeo(new THREE.BoxGeometry(3.2, 0.75, 2.4)), darkMat);
    tracks.position.y = 0.38;
    root.add(tracks);

    const body = new THREE.Mesh(regGeo(new THREE.BoxGeometry(2.6, 1.5, 2.0)), orangeMat);
    body.position.y = 1.45;
    root.add(body);

    const mast = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.65, 11.5, 0.65)), orangeMat);
    mast.position.set(1.3, 6.0, 0);
    root.add(mast);

    const auger = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.28, 0.28, 9.5, 10)), darkMat);
    auger.position.set(1.9, 4.7, 0);
    root.add(auger);

    return { root, auger };
  }

  private buildSiteLogistics(
    regGeo: <T extends THREE.BufferGeometry>(g: T) => T,
    regMat: <T extends THREE.Material>(m: T) => T,
  ): {
    logisticsGroup: THREE.Group;
    riserPipeGroup: THREE.Group;
    riserPipeShaft: THREE.Mesh;
    congestionRing: THREE.Mesh;
  } {
    const logisticsGroup = new THREE.Group();

    const blueMat = regMat(
      new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.48, metalness: 0.35 }),
    );
    const brightBlueMat = regMat(
      new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.45, metalness: 0.3 }),
    );
    const brownRebarMat = regMat(
      new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.65, metalness: 0.4 }),
    );
    const darkSteelMat = regMat(
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.55, metalness: 0.72 }),
    );
    const siloMat = regMat(
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.35, metalness: 0.55 }),
    );
    const orangeMat = regMat(
      new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.42, metalness: 0.45 }),
    );
    const whiteMat = regMat(
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.65, metalness: 0.1 }),
    );
    const greenMat = regMat(
      new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.55, metalness: 0.25 }),
    );
    const gravelMat = regMat(
      new THREE.MeshStandardMaterial({ color: '#d6c7a9', roughness: 0.92, metalness: 0.02 }),
    );
    const binMat = regMat(
      new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.8, metalness: 0.15 }),
    );

    // A. LEFT PATIO (Bodega Azul + Tejadillo + 3 Racks de Acero)
    const warehouse = new THREE.Group();
    warehouse.position.set(-45.5, 0, 1.5);
    const whBody = new THREE.Mesh(regGeo(new THREE.BoxGeometry(11.0, 3.8, 6.2)), blueMat);
    whBody.position.y = 1.9;
    warehouse.add(whBody);
    const whRoof = new THREE.Mesh(regGeo(new THREE.ConeGeometry(5.6, 2.2, 4)), brightBlueMat);
    whRoof.rotation.y = Math.PI / 4;
    whRoof.scale.set(1.45, 1, 0.82);
    whRoof.position.y = 4.9;
    warehouse.add(whRoof);
    const whDoor = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.18, 2.6, 3.0)), darkSteelMat);
    whDoor.position.set(5.55, 1.3, 0);
    warehouse.add(whDoor);
    logisticsGroup.add(warehouse);

    // Blue open canopy beside warehouse
    const canopy = new THREE.Group();
    canopy.position.set(-40.5, 0, 7.2);
    const canopyDeck = new THREE.Mesh(regGeo(new THREE.BoxGeometry(7.6, 0.28, 6.0)), brightBlueMat);
    canopyDeck.position.y = 3.2;
    canopy.add(canopyDeck);
    for (const cx of [-3.4, 3.4]) {
      for (const cz of [-2.6, 2.6]) {
        const post = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.22, 3.2, 0.22)), darkSteelMat);
        post.position.set(cx, 1.6, cz);
        canopy.add(post);
      }
    }
    logisticsGroup.add(canopy);

    // 3 Brown Rebar Racks (Figurado #3 a #10)
    for (let r = 0; r < 3; r++) {
      const rack = new THREE.Mesh(regGeo(new THREE.BoxGeometry(7.5, 0.72, 0.85)), brownRebarMat);
      rack.position.set(-37.8, 0.36, 12.2 + r * 1.45);
      logisticsGroup.add(rack);
    }

    // B. REAR PATIO (7 Contenedores de Campamento + Caseta Portería)
    const campConfigs: { x: number; w: number; mat: THREE.Material }[] = [
      { x: -27.0, w: 5.5, mat: orangeMat },
      { x: -19.5, w: 6.2, mat: blueMat },
      { x: -11.5, w: 6.2, mat: blueMat },
      { x: -1.5, w: 9.8, mat: greenMat },
      { x: 8.5, w: 6.0, mat: whiteMat },
      { x: 18.0, w: 9.0, mat: whiteMat },
      { x: 26.5, w: 4.5, mat: blueMat },
    ];
    campConfigs.forEach((c) => {
      const trailer = new THREE.Mesh(regGeo(new THREE.BoxGeometry(c.w, 2.5, 2.8)), c.mat);
      trailer.position.set(c.x, 1.25, -13.5);
      logisticsGroup.add(trailer);
      const roof = new THREE.Mesh(regGeo(new THREE.BoxGeometry(c.w + 0.2, 0.2, 3.0)), whiteMat);
      roof.position.set(c.x, 2.6, -13.5);
      logisticsGroup.add(roof);
    });
    // Guardhouse behind green unit
    const guardHouse = new THREE.Mesh(regGeo(new THREE.BoxGeometry(3.0, 2.8, 3.0)), whiteMat);
    guardHouse.position.set(-1.5, 1.4, -17.5);
    logisticsGroup.add(guardHouse);

    // C. RIGHT PATIO (Planta de Concreto: 2 Silos, Cinta, 3 Bahías Áridos, Mixer, Bomba Putzmeister)
    const plant = new THREE.Group();
    plant.position.set(42.0, 0, 5.5);

    // 2 Vertical Cement Silos on legs
    [-2.0, 2.0].forEach((sz) => {
      const legs = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.95, 1.2, 2.6, 8)), darkSteelMat);
      legs.position.set(0, 1.3, sz);
      plant.add(legs);
      const silo = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(1.25, 1.25, 8.8, 16)), siloMat);
      silo.position.set(0, 6.8, sz);
      plant.add(silo);
      const cap = new THREE.Mesh(regGeo(new THREE.ConeGeometry(1.25, 1.1, 16)), darkSteelMat);
      cap.position.set(0, 11.75, sz);
      plant.add(cap);
    });

    // Mixer / Batcher tower + inclined conveyor belt
    const batcher = new THREE.Mesh(regGeo(new THREE.BoxGeometry(4.2, 4.4, 4.8)), darkSteelMat);
    batcher.position.set(4.5, 2.2, 0);
    plant.add(batcher);

    const conveyor = new THREE.Mesh(regGeo(new THREE.BoxGeometry(11.5, 0.45, 1.1)), darkSteelMat);
    conveyor.position.set(10.8, 3.1, 0);
    conveyor.rotation.z = -0.26;
    plant.add(conveyor);

    // 3 Aggregate Bays with gravel/sand cones
    for (let b = 0; b < 3; b++) {
      const bz = -3.4 + b * 3.4;
      const bayWall = new THREE.Mesh(regGeo(new THREE.BoxGeometry(4.2, 1.9, 3.1)), binMat);
      bayWall.position.set(16.2, 0.95, bz);
      plant.add(bayWall);
      const conePile = new THREE.Mesh(regGeo(new THREE.ConeGeometry(1.25, 1.6, 12)), gravelMat);
      conePile.position.set(16.2, 1.85, bz);
      plant.add(conePile);
    }

    // Blue water tank + control box
    const waterTank = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(1.15, 1.15, 2.3, 14)),
      brightBlueMat,
    );
    waterTank.position.set(1.2, 1.15, 5.2);
    plant.add(waterTank);

    // Mixer Truck + Stationary Pump feeding riser pipe
    const mixerGroup = new THREE.Group();
    mixerGroup.position.set(-10.5, 0, 5.8);
    const truckChassis = new THREE.Mesh(regGeo(new THREE.BoxGeometry(4.8, 0.75, 2.0)), darkSteelMat);
    truckChassis.position.y = 0.55;
    mixerGroup.add(truckChassis);
    const truckCab = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.5, 1.65, 1.9)), whiteMat);
    truckCab.position.set(1.8, 1.45, 0);
    mixerGroup.add(truckCab);
    const mixerDrum = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.95, 0.7, 3.2, 14)),
      orangeMat,
    );
    mixerDrum.rotation.z = Math.PI / 2 - 0.18;
    mixerDrum.position.set(-0.6, 1.8, 0);
    mixerGroup.add(mixerDrum);
    plant.add(mixerGroup);

    const stationaryPump = new THREE.Mesh(regGeo(new THREE.BoxGeometry(3.4, 1.65, 1.85)), orangeMat);
    stationaryPump.position.set(-16.2, 0.85, 5.8);
    plant.add(stationaryPump);

    // Ground delivery pipe from pump (x≈25.8, z≈11.3) to tower riser (x=0, z=8.6)
    const groundPipe = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.14, 0.14, 26.0, 8)),
      darkSteelMat,
    );
    groundPipe.rotation.z = Math.PI / 2;
    groundPipe.position.set(-29.0, 0.25, 3.1);
    plant.add(groundPipe);

    logisticsGroup.add(plant);

    // Vertical Climbing Sch 80 Riser Pipe on Front Facade (x=0, z=8.6)
    const riserPipeGroup = new THREE.Group();
    const riserPipeShaft = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.14, 0.14, 1, 8)),
      darkSteelMat,
    );
    riserPipeShaft.position.set(0, 0.5, 8.6);
    riserPipeGroup.add(riserPipeShaft);

    const congGeo = regGeo(new THREE.RingGeometry(6.2, 7.0, 48));
    const congMat = regMat(
      new THREE.MeshBasicMaterial({
        color: '#ef4444',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55,
      }),
    );
    const congestionRing = new THREE.Mesh(congGeo, congMat);
    congestionRing.rotation.x = -Math.PI / 2;
    congestionRing.position.set(26.0, 0.12, 11.3);
    congestionRing.visible = false;

    return { logisticsGroup, riserPipeGroup, riserPipeShaft, congestionRing };
  }

  private syncWorldToDay(
    world: ScenarioWorld,
    plan: ScenarioPlan4D,
    day: number,
    showPiles: boolean,
    showFormwork: boolean,
    showLogistics: boolean,
    showCraneRadius: boolean,
    visualMode: VisualMode4D,
    isolatedLevelId: string,
    explodeFactor: number,
    pileMetaOut: InstanceMeta[],
    beamMetaOut: InstanceMeta[],
    wallMetaOut: InstanceMeta[],
    regionMetaOut: InstanceMeta[][],
  ): void {
    const dummy = this._dummy;
    const color = this._color;
    const isXray = visualMode === 'xray';
    const isFrenteColors = visualMode === 'frentes';
    const floorSpacingMult = 1 + explodeFactor;

    // Layer toggles
    world.pilesInst.visible = showPiles;
    world.pileBellsInst.visible = showPiles;
    world.pileCapsInst.visible = showPiles;
    world.crane.reachRing.visible = showCraneRadius;
    world.logisticsGroup.visible = showLogistics;
    world.riserPipeGroup.visible = showLogistics;

    // Configure X-Ray transparency on structural materials
    world.structuralMats.forEach((mat) => {
      const targetTransparent = isXray;
      const targetOpacity = isXray ? 0.28 : 1.0;
      const targetDepthWrite = !isXray;
      if (
        mat.transparent !== targetTransparent ||
        mat.opacity !== targetOpacity ||
        mat.depthWrite !== targetDepthWrite
      ) {
        mat.transparent = targetTransparent;
        mat.opacity = targetOpacity;
        mat.depthWrite = targetDepthWrite;
        mat.needsUpdate = true;
      }
    });

    const targetFormOpacity = isXray ? 0.22 : 0.88;
    if (world.formworkMat.opacity !== targetFormOpacity || world.formworkMat.depthWrite !== !isXray) {
      world.formworkMat.opacity = targetFormOpacity;
      world.formworkMat.depthWrite = !isXray;
      world.formworkMat.needsUpdate = true;
    }

    const showSubstructure = isolatedLevelId === 'ALL' || isolatedLevelId === 'SUBESTRUCTURA';

    // 1. Update 40 Piles + 39 Bells + Active Caps
    pileMetaOut.length = 0;
    let activePilePos: { x: number; z: number } | null = null;
    plan.piles.forEach((p, idx) => {
      let state: ElementState4D = 'pending';
      let depthFrac = 0;
      if (day >= p.endDay) {
        state = 'completed';
        depthFrac = 1;
        color.copy(isXray ? COLOR_XRAY_PILE : COLOR_PILE_DONE);
      } else if (day >= p.startDay) {
        state = 'pouring';
        depthFrac = Math.max(0.15, (day - p.startDay) / Math.max(0.1, p.endDay - p.startDay));
        color.copy(COLOR_PILE_ACTIVE);
        activePilePos = { x: p.x, z: p.z };
      }

      if (depthFrac <= 0 || !showSubstructure) {
        dummy.position.set(0, -120, 0);
        dummy.scale.set(0.0001, 0.0001, 0.0001);
        dummy.updateMatrix();
        world.pilesInst.setMatrixAt(idx, dummy.matrix);
        world.pileBellsInst.setMatrixAt(idx, dummy.matrix);
        world.pileCapsInst.setMatrixAt(idx, dummy.matrix);
      } else {
        const curH = p.depthM * depthFrac;
        dummy.position.set(p.x, -curH / 2, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(p.shaftRadiusM, curH, p.shaftRadiusM);
        dummy.updateMatrix();
        world.pilesInst.setMatrixAt(idx, dummy.matrix);
        world.pilesInst.setColorAt(idx, color);

        // Belled base when completed & bellRadiusM > 0 (39 belled piles, P-10 cylindrical)
        if (p.bellRadiusM > 0 && depthFrac >= 0.85) {
          const bellH = 1.65;
          dummy.position.set(p.x, -p.depthM + bellH / 2, p.z);
          dummy.scale.set(p.bellRadiusM, bellH, p.bellRadiusM);
          dummy.updateMatrix();
          world.pileBellsInst.setMatrixAt(idx, dummy.matrix);
          world.pileBellsInst.setColorAt(idx, color);
        } else {
          dummy.position.set(0, -120, 0);
          dummy.scale.set(0.0001, 0.0001, 0.0001);
          dummy.updateMatrix();
          world.pileBellsInst.setMatrixAt(idx, dummy.matrix);
        }

        // Active yellow pouring collar cap on top of active pile
        if (state === 'pouring') {
          dummy.position.set(p.x, 0.14, p.z);
          dummy.scale.set(p.shaftRadiusM * 1.15, 1, p.shaftRadiusM * 1.15);
          dummy.updateMatrix();
          world.pileCapsInst.setMatrixAt(idx, dummy.matrix);
        } else {
          dummy.position.set(0, -120, 0);
          dummy.scale.set(0.0001, 0.0001, 0.0001);
          dummy.updateMatrix();
          world.pileCapsInst.setMatrixAt(idx, dummy.matrix);
        }
      }

      pileMetaOut.push({
        category: `Pila (${p.geometryLabel})`,
        code: p.id,
        frente: p.frente,
        level: `Eje ${p.axis} · ${p.rigLane} (${p.concreteM3} m³)`,
        cpmTaskId: 'T-02',
        state,
      });
    });
    world.pilesInst.instanceMatrix.needsUpdate = true;
    if (world.pilesInst.instanceColor) world.pilesInst.instanceColor.needsUpdate = true;
    world.pileBellsInst.instanceMatrix.needsUpdate = true;
    if (world.pileBellsInst.instanceColor) world.pileBellsInst.instanceColor.needsUpdate = true;
    world.pileCapsInst.instanceMatrix.needsUpdate = true;

    // Position Drill Rig on active pile
    world.drillRig.root.visible =
      showPiles && showSubstructure && day >= plan.craneSetupEndDay && activePilePos !== null;
    if (activePilePos) {
      const targetPos = activePilePos as { x: number; z: number };
      world.drillRig.root.position.set(targetPos.x - 1.9, 0, targetPos.z);
    }

    // 2. Update 44 Foundation Beams (VF-J..VF-33)
    beamMetaOut.length = 0;
    plan.beams.forEach((b, idx) => {
      let state: ElementState4D = 'pending';
      let visible = false;
      if (day >= b.endDay) {
        state = 'completed';
        color.copy(isXray ? COLOR_XRAY_CYAN : COLOR_BEAM_DONE);
        visible = true;
      } else if (day >= b.startDay) {
        const frac = (day - b.startDay) / Math.max(0.1, b.endDay - b.startDay);
        state = frac < 0.5 ? 'forming' : 'pouring';
        color.copy(state === 'forming' ? COLOR_OUTINORD_AMBER : COLOR_CONCRETE_POUR);
        visible = true;
      }

      if (!visible || !showSubstructure) {
        dummy.position.set(0, -120, 0);
        dummy.scale.set(0.0001, 0.0001, 0.0001);
      } else {
        dummy.position.set(b.x, -b.heightY / 2, b.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(b.widthX, b.heightY, b.lengthZ);
      }
      dummy.updateMatrix();
      world.beamsInst.setMatrixAt(idx, dummy.matrix);
      world.beamsInst.setColorAt(idx, color);

      beamMetaOut.push({
        category: 'Viga Cimentación VF',
        code: b.code,
        frente: b.frente,
        level: `${b.axes} · ${b.concreteM3} m³`,
        cpmTaskId: 'T-03',
        state,
      });
    });
    world.beamsInst.instanceMatrix.needsUpdate = true;
    if (world.beamsInst.instanceColor) world.beamsInst.instanceColor.needsUpdate = true;

    world.talonesRingGroup.visible = showSubstructure && day >= plan.talonesStart;

    // 3. Shear Walls M1-M15 x 20 Levels
    wallMetaOut.length = 0;
    let wallInstanceIdx = 0;
    for (let f = 0; f < TOTAL_FLOORS_COUNT; f++) {
      const floor = plan.floors[f];
      const levelVisible = isolatedLevelId === 'ALL' || isolatedLevelId === floor.levelName;
      const floorBaseY = floor.elevationBaseM * floorSpacingMult;

      for (const w of WALL_GEOMETRY_SPECS) {
        const fr = floor.frentes[w.frenteIdx];
        let state: ElementState4D = 'pending';
        let heightFrac = 0;

        if (!floor.isRoof) {
          if (day >= fr.wallEnd) {
            state = 'completed';
            heightFrac = 1;
            color.copy(
              isXray
                ? COLOR_XRAY_CYAN
                : isFrenteColors
                  ? FRENTE_COLORS[w.frenteIdx]
                  : COLOR_CONCRETE_DONE,
            );
          } else if (day >= fr.wallStart) {
            const frac = (day - fr.wallStart) / Math.max(0.1, fr.wallEnd - fr.wallStart);
            state = frac < 0.55 ? 'forming' : 'pouring';
            heightFrac = Math.max(0.35, frac);
            color.copy(state === 'forming' ? COLOR_OUTINORD_AMBER : COLOR_CONCRETE_POUR);
          }
        }

        if (heightFrac <= 0 || !levelVisible) {
          dummy.position.set(0, -120, 0);
          dummy.scale.set(0.0001, 0.0001, 0.0001);
        } else {
          const h = (FLOOR_HEIGHT_M - 0.14) * heightFrac;
          dummy.position.set(w.x, floorBaseY + h / 2, w.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(w.sizeX, h, w.sizeZ);
        }
        dummy.updateMatrix();
        world.wallsInst.setMatrixAt(wallInstanceIdx, dummy.matrix);
        world.wallsInst.setColorAt(wallInstanceIdx, color);

        wallMetaOut.push({
          category: 'Muro Outinord',
          code: `${w.code} · ${floor.levelName}`,
          frente: fr.frenteName,
          level: `${floor.levelName} (${w.axes})`,
          cpmTaskId: 'T-04',
          state,
        });
        wallInstanceIdx++;
      }
    }
    world.wallsInst.instanceMatrix.needsUpdate = true;
    if (world.wallsInst.instanceColor) world.wallsInst.instanceColor.needsUpdate = true;

    // 4. Polygonal Slabs (12 regions x 20 levels), Drop-Head Formwork, ESC-1 & Reshore Tacos
    if (regionMetaOut.length !== REGION_POLYGONS_3D.length) {
      regionMetaOut.length = 0;
      REGION_POLYGONS_3D.forEach(() => {
        regionMetaOut.push([]);
      });
    } else {
      regionMetaOut.forEach((arr) => (arr.length = 0));
    }

    let tacoIdx = 0;
    let highestElevation = 22;
    let congestionVisible = false;

    for (let f = 0; f < TOTAL_FLOORS_COUNT; f++) {
      const floor = plan.floors[f];
      const levelVisible = isolatedLevelId === 'ALL' || isolatedLevelId === floor.levelName;
      const floorBaseY = floor.elevationBaseM * floorSpacingMult;
      const slabTopY = floor.slabElevationM * floorSpacingMult;

      // Stair core ESC-1 (at Frente 2 core)
      if (day < floor.stairStart || !levelVisible) {
        dummy.position.set(0, -120, 0);
        dummy.scale.set(0.0001, 0.0001, 0.0001);
      } else {
        const done = day >= floor.stairEnd;
        dummy.position.set(-2.9, floorBaseY + FLOOR_HEIGHT_M / 2, -2.8);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(3.2, FLOOR_HEIGHT_M - 0.12, 3.0);
        color.copy(
          isXray
            ? COLOR_XRAY_CYAN
            : isFrenteColors
              ? FRENTE_COLORS[1]
              : done
                ? COLOR_CONCRETE_DONE
                : COLOR_CONCRETE_POUR,
        );
        world.stairsInst.setColorAt(f, color);
      }
      dummy.updateMatrix();
      world.stairsInst.setMatrixAt(f, dummy.matrix);

      // Determine state per frente (0..3) for this floor
      const frenteStates: {
        state: ElementState4D;
        slabVisible: boolean;
        formVisible: boolean;
        tacosVisible: boolean;
        slabColor: THREE.Color;
      }[] = [];

      for (let frIdx = 0; frIdx < 4; frIdx++) {
        const fr = floor.frentes[frIdx];
        const bounds = plan.frenteBounds[frIdx];
        let state: ElementState4D = 'pending';
        let slabVisible = false;
        let formVisible = false;
        let tacosVisible = false;
        const fColor = new THREE.Color(COLOR_CONCRETE_DONE);

        if (day >= fr.reshoreEnd) {
          state = 'completed';
          slabVisible = true;
          fColor.copy(
            isXray ? COLOR_XRAY_CYAN : isFrenteColors ? FRENTE_COLORS[frIdx] : COLOR_CONCRETE_DONE,
          );
        } else if (day >= fr.stripDay) {
          state = 'reshoring';
          slabVisible = true;
          tacosVisible = showFormwork;
          fColor.copy(
            isXray ? COLOR_XRAY_CYAN : isFrenteColors ? FRENTE_COLORS[frIdx] : COLOR_CONCRETE_DONE,
          );
        } else if (day >= fr.pourStart) {
          state = day < fr.pourEnd ? 'pouring' : 'reshoring';
          slabVisible = true;
          formVisible = showFormwork;
          if (day < fr.pourEnd) {
            fColor.copy(COLOR_CONCRETE_POUR);
            if (plan.key === 'baseline' && frIdx === 1) {
              fColor.copy(COLOR_BOTTLENECK_RED);
              congestionVisible = true;
            }
          } else {
            fColor.copy(isFrenteColors ? FRENTE_COLORS[frIdx] : COLOR_RESHORING_GREEN);
          }
        } else if (day >= fr.armStart) {
          state = 'forming';
          formVisible = showFormwork;
        }

        if (levelVisible && (slabVisible || formVisible)) {
          highestElevation = Math.max(highestElevation, slabTopY + 6.5);
        }

        // Render 6 Reshore / Drop-Head Props per frente bay
        for (let p = 0; p < 6; p++) {
          if (!levelVisible || (!formVisible && !tacosVisible) || floor.isContrapiso) {
            dummy.position.set(0, -120, 0);
            dummy.scale.set(0.0001, 0.0001, 0.0001);
          } else {
            const col = p % 3;
            const row = Math.floor(p / 3);
            const px = bounds.xStart + bounds.widthX * (0.2 + col * 0.3);
            const pz = row === 0 ? -4.1 : 4.1;
            const propH = FLOOR_HEIGHT_M - 0.25;
            dummy.position.set(px, floorBaseY + propH / 2, pz);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, propH, 1);
            world.tacosInst.setColorAt(
              tacoIdx,
              formVisible ? COLOR_DROPHEAD_DECK : COLOR_RESHORING_GREEN,
            );
          }
          dummy.updateMatrix();
          world.tacosInst.setMatrixAt(tacoIdx, dummy.matrix);
          tacoIdx++;
        }

        frenteStates.push({ state, slabVisible, formVisible, tacosVisible, slabColor: fColor });
      }

      // Apply matrices & colors to all 12 extruded polygonal regions for floor `f`
      REGION_POLYGONS_3D.forEach((region, rIdx) => {
        const meshInfo = world.regionMeshMap.get(world.regionSlabInsts[rIdx]);
        const fIdx = meshInfo ? meshInfo.fIdx : 0;
        const st = frenteStates[fIdx];
        const fr = floor.frentes[fIdx];
        const bounds = plan.frenteBounds[fIdx];
        const sInst = world.regionSlabInsts[rIdx];
        const fInst = world.regionFormworkInsts[rIdx];

        if (!levelVisible || !st.slabVisible) {
          dummy.position.set(0, -120, 0);
          dummy.scale.set(0.0001, 0.0001, 0.0001);
        } else {
          const thick = Math.max(0.14, floor.slabThicknessM);
          dummy.position.set(0, slabTopY - thick, 0);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, thick, 1);
        }
        dummy.updateMatrix();
        sInst.setMatrixAt(f, dummy.matrix);
        sInst.setColorAt(f, st.slabColor);

        if (!levelVisible || !st.formVisible || floor.isContrapiso) {
          dummy.position.set(0, -120, 0);
          dummy.scale.set(0.0001, 0.0001, 0.0001);
        } else {
          dummy.position.set(0, slabTopY - 0.34, 0);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 0.16, 1);
          fInst.setColorAt(f, isFrenteColors ? FRENTE_COLORS[fIdx] : COLOR_DROPHEAD_DECK);
        }
        dummy.updateMatrix();
        fInst.setMatrixAt(f, dummy.matrix);

        const cpmTaskMap = ['T-05', 'T-07', 'T-09', 'T-10'];
        regionMetaOut[rIdx].push({
          category: `Losa (${region.sector})`,
          code: `${floor.levelName} · F${fIdx + 1} (${region.sector})`,
          frente: `${fr.frenteName} (${bounds.areaM2} m²)`,
          level: `Cota +${floor.slabElevationM.toFixed(1)} m`,
          cpmTaskId: cpmTaskMap[fIdx],
          state: st.state,
        });
      });
    }

    world.regionSlabInsts.forEach((sInst) => {
      sInst.instanceMatrix.needsUpdate = true;
      if (sInst.instanceColor) sInst.instanceColor.needsUpdate = true;
    });
    world.regionFormworkInsts.forEach((fInst) => {
      fInst.instanceMatrix.needsUpdate = true;
      if (fInst.instanceColor) fInst.instanceColor.needsUpdate = true;
    });

    world.stairsInst.instanceMatrix.needsUpdate = true;
    if (world.stairsInst.instanceColor) world.stairsInst.instanceColor.needsUpdate = true;
    world.tacosInst.instanceMatrix.needsUpdate = true;
    if (world.tacosInst.instanceColor) world.tacosInst.instanceColor.needsUpdate = true;

    world.congestionRing.visible = congestionVisible && showLogistics;

    // 5. Scale Tower Crane & Climbing Concrete Riser Pipe Sch 80 to match active height
    const mastH = Math.max(20, Math.min(64, highestElevation + 6));
    world.crane.mastGroup.scale.set(1, mastH, 1);
    world.crane.slewGroup.position.y = mastH;
    world.crane.root.visible = day >= 1;

    const pipeH = Math.max(2.0, highestElevation - 2.0);
    world.riserPipeShaft.scale.set(1, pipeH, 1);
    world.riserPipeShaft.position.set(0, pipeH / 2, 8.6);
  }

  private animateCraneAndRig(world: ScenarioWorld, plan: ScenarioPlan4D, dt: number): void {
    const snap = evaluateScenarioAtDay(plan, this.currentDay());
    const crane = world.crane;

    if (snap.craneTarget.active) {
      const dx = snap.craneTarget.x - crane.baseX;
      const dz = snap.craneTarget.z - crane.baseZ;
      const desiredAngle = Math.atan2(-dz, dx);
      const dist = Math.min(crane.jibLength - 2.0, Math.max(6.0, Math.hypot(dx, dz)));
      const desiredDrop = Math.max(2.5, crane.slewGroup.position.y - snap.craneTarget.y);

      let diff = desiredAngle - crane.currentAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;

      crane.currentAngle = THREE.MathUtils.damp(
        crane.currentAngle,
        crane.currentAngle + diff,
        3.5,
        dt,
      );
      crane.currentTrolleyDist = THREE.MathUtils.damp(
        crane.currentTrolleyDist,
        dist,
        3.5,
        dt,
      );
      crane.currentHookDrop = THREE.MathUtils.damp(
        crane.currentHookDrop,
        desiredDrop,
        3.5,
        dt,
      );
    }

    crane.slewGroup.rotation.y = crane.currentAngle;
    crane.trolleyGroup.position.x = crane.currentTrolleyDist;
    crane.cableMesh.scale.y = crane.currentHookDrop;
    crane.cableMesh.position.y = -crane.currentHookDrop / 2;
    crane.hookGroup.position.y = -crane.currentHookDrop;

    if (world.drillRig.root.visible) {
      world.drillRig.auger.rotation.y += dt * 8.0;
    }
  }

  private handleResize(): void {
    const host = this.canvasHost()?.nativeElement;
    if (!host || !this.renderer || !this.camera) return;
    const w = Math.max(320, host.clientWidth);
    const h = Math.max(320, host.clientHeight);
    this.renderer.setSize(w, h, false);
    this.dirtyRender = true;
  }

  private afterDraw(cb: () => void): void {
    const renderer = this.renderer;
    if (!renderer) return;
    const gl = renderer.getContext();
    if ('fenceSync' in gl) {
      const gl2 = gl as WebGL2RenderingContext;
      const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl2.flush();
      const poll = () => {
        const state = sync && gl2.getSyncParameter(sync, gl2.SYNC_STATUS);
        if (state === gl2.UNSIGNALED) {
          this.timeoutId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl2.deleteSync(sync);
          this.timeoutId = window.setTimeout(cb, 80);
        }
      };
      this.timeoutId = window.setTimeout(poll, 5);
    } else {
      this.timeoutId = window.setTimeout(cb, 80);
    }
  }

  private startLoop(): void {
    const tick = (nowMs: number) => {
      if (this.webglUnavailable() || !this.renderer || !this.camera || !this.controls) {
        this.rafId = requestAnimationFrame(tick);
        return;
      }

      const dt =
        this.lastTimestampMs > 0
          ? Math.min(0.05, (nowMs - this.lastTimestampMs) / 1000)
          : 0.016;
      this.lastTimestampMs = nowMs;

      if (this.isPlaying()) {
        const speedDaysPerSec = this.playbackSpeed() * 4.0;
        const maxD = this.sim4d.maxHorizonDays();
        const nextDay = this.currentDay() + dt * speedDaysPerSec;
        if (nextDay >= maxD) {
          this.currentDay.set(maxD);
          this.isPlaying.set(false);
        } else {
          this.currentDay.set(nextDay);
        }
        this.dirtyRender = true;
      }

      if (this.camGlideActive) {
        this.camera.position.x = THREE.MathUtils.damp(
          this.camera.position.x,
          this.camDesiredPos.x,
          6,
          dt,
        );
        this.camera.position.y = THREE.MathUtils.damp(
          this.camera.position.y,
          this.camDesiredPos.y,
          6,
          dt,
        );
        this.camera.position.z = THREE.MathUtils.damp(
          this.camera.position.z,
          this.camDesiredPos.z,
          6,
          dt,
        );
        this.controls.target.x = THREE.MathUtils.damp(
          this.controls.target.x,
          this.camDesiredTarget.x,
          6,
          dt,
        );
        this.controls.target.y = THREE.MathUtils.damp(
          this.controls.target.y,
          this.camDesiredTarget.y,
          6,
          dt,
        );
        this.controls.target.z = THREE.MathUtils.damp(
          this.controls.target.z,
          this.camDesiredTarget.z,
          6,
          dt,
        );
        if (this.camera.position.distanceTo(this.camDesiredPos) < 0.08) {
          this.camGlideActive = false;
        }
        this.dirtyRender = true;
      }

      this.controls.update();

      if (this.actualWorld) {
        this.animateCraneAndRig(this.actualWorld, this.sim4d.baselinePlan(), dt);
      }
      if (this.optimizedWorld) {
        this.animateCraneAndRig(this.optimizedWorld, this.sim4d.optimizedPlan(), dt);
      }

      let renderedThisTick = false;
      if (this.dirtyRender || this.isPlaying()) {
        this.renderCurrentFrame();
        renderedThisTick = true;
        if (!this.isPlaying() && !this.camGlideActive) {
          this.dirtyRender = false;
        }
      }

      if (this.isSoftwareGl && renderedThisTick) {
        this.afterDraw(() => {
          this.rafId = requestAnimationFrame(tick);
        });
      } else {
        this.rafId = requestAnimationFrame(tick);
      }
    };

    this.rafId = requestAnimationFrame(tick);
  }

  private renderCurrentFrame(): void {
    const renderer = this.renderer;
    const camera = this.camera;
    if (!renderer || !camera) return;

    const host = this.canvasHost()?.nativeElement;
    if (!host) return;

    const w = Math.max(320, host.clientWidth);
    const h = Math.max(320, host.clientHeight);
    const mode = this.viewMode();

    if (mode === 'dual' && this.actualWorld && this.optimizedWorld) {
      const halfW = Math.floor(w / 2);
      const rightW = w - halfW;
      renderer.setScissorTest(true);

      camera.aspect = halfW / h;
      camera.updateProjectionMatrix();
      renderer.setViewport(0, 0, halfW, h);
      renderer.setScissor(0, 0, halfW, h);
      renderer.render(this.actualWorld.scene, camera);

      camera.aspect = rightW / h;
      camera.updateProjectionMatrix();
      renderer.setViewport(halfW, 0, rightW, h);
      renderer.setScissor(halfW, 0, rightW, h);
      renderer.render(this.optimizedWorld.scene, camera);

      renderer.setScissorTest(false);
    } else if (mode === 'baseline' && this.actualWorld) {
      renderer.setScissorTest(false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setViewport(0, 0, w, h);
      renderer.render(this.actualWorld.scene, camera);
    } else if (mode === 'optimized' && this.optimizedWorld) {
      renderer.setScissorTest(false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setViewport(0, 0, w, h);
      renderer.render(this.optimizedWorld.scene, camera);
    }
  }

  private disposeWorld(world: ScenarioWorld | null): void {
    if (!world) return;
    world.disposables.geometries.forEach((g) => g.dispose());
    world.disposables.materials.forEach((m) => m.dispose());
    world.disposables.textures.forEach((t) => t.dispose());
    world.scene.clear();
  }

  private disposeThree(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.timeoutId !== null) {
      clearTimeout(this.timeoutId);
      this.timeoutId = null;
    }
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;

    this.controls?.dispose();
    this.controls = null;

    this.disposeWorld(this.actualWorld);
    this.actualWorld = null;
    this.disposeWorld(this.optimizedWorld);
    this.optimizedWorld = null;

    this.envTarget?.dispose();
    this.envTarget = null;
    this.pmremGenerator?.dispose();
    this.pmremGenerator = null;

    if (this.renderer) {
      this.renderer.domElement.removeEventListener('webglcontextlost', this.contextLostHandler);
      this.renderer.domElement.removeEventListener(
        'webglcontextrestored',
        this.contextRestoredHandler,
      );
      this.renderer.dispose();
      this.renderer = null;
    }
  }
}
