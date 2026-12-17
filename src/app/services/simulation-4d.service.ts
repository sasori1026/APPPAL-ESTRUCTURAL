import { computed, inject, Injectable } from '@angular/core';
import {
  FOUNDATION_BEAM_ROWS,
  PILE_ROWS,
  SLAB_LEVEL_ROWS,
  WALL_MATRIX_ROWS,
} from '../data/structural-seed';
import { ComputedGanttTask, SequenceTask } from '../models/structural.models';
import { computeCpmSchedule, GanttRiskService } from './gantt-risk.service';

export type ElementState4D = 'pending' | 'forming' | 'pouring' | 'reshoring' | 'completed';
export type ScenarioKey4D = 'baseline' | 'optimized';

export interface FrenteInterval4D {
  frenteIdx: 0 | 1 | 2 | 3; // F1..F4
  frenteName: string;
  armStart: number;
  pourStart: number;
  pourEnd: number;
  stripDay: number;
  reshoreEnd: number;
  wallStart: number;
  wallEnd: number;
}

export interface FloorSchedule4D {
  floorIdx: number; // 0 = P-01 .. 19 = P-20
  levelName: string;
  isContrapiso: boolean;
  isRoof: boolean;
  elevationBaseM: number; // wall base Y
  slabElevationM: number; // slab top/center Y
  slabThicknessM: number;
  slabConcreteM3: number;
  wallsConcreteM3: number;
  stairConcreteM3: number;
  startDay: number;
  endDay: number;
  frentes: FrenteInterval4D[];
  stairStart: number;
  stairEnd: number;
}

export interface PileScheduleItem4D {
  index: number;
  id: string;
  frente: string;
  axis: string;
  rigLane: string;
  x: number;
  z: number;
  shaftRadiusM: number;
  bellRadiusM: number;
  geometryLabel: string;
  depthM: number;
  concreteM3: number;
  startDay: number;
  endDay: number;
}

export interface BeamScheduleItem4D {
  code: string;
  frente: string;
  axes: string;
  x: number;
  z: number;
  widthX: number;
  lengthZ: number;
  heightY: number;
  concreteM3: number;
  startDay: number;
  endDay: number;
}

export interface WallGeomSpec4D {
  code: string;
  frenteIdx: 0 | 1 | 2 | 3;
  frente: string;
  axes: string;
  x: number;
  z: number;
  sizeX: number;
  sizeZ: number;
}

export interface FrenteBounds4D {
  frenteIdx: 0 | 1 | 2 | 3;
  name: string;
  axes: string;
  areaM2: number;
  xStart: number;
  xEnd: number;
  centerX: number;
  widthX: number;
}

export interface ScenarioPlan4D {
  key: ScenarioKey4D;
  label: string;
  cycleDaysPerFloor: number;
  totalDurationDays: number;
  craneSetupEndDay: number;
  cranePosition: { x: number; z: number; maxReachM: number; label: string };
  frenteBounds: FrenteBounds4D[];
  piles: PileScheduleItem4D[];
  beams: BeamScheduleItem4D[];
  talonesStart: number;
  talonesEnd: number;
  floors: FloorSchedule4D[];
  cpmTasks: Map<string, { es: number; ef: number; isCritical: boolean; task: SequenceTask }>;
}

export interface ScenarioSnapshot4D {
  key: ScenarioKey4D;
  activePhaseLabel: string;
  activeFloorLabel: string;
  floorsCompleted: number;
  pilesCompleted: number;
  beamsCompleted: number;
  activeConcreteM3: number;
  activeFormworkCount: number;
  activeTacosCount: number;
  progressPct: number;
  craneTarget: { x: number; y: number; z: number; label: string; active: boolean };
  isBottleneckActive: boolean;
  bottleneckReason: string;
}

// Reconciled Sonora Montana Torre 1 Montaña dimensions in meters (centered at X=0, Z=0)
export const SITE_LENGTH_X = 67.0; // X in [-33.5, +33.5]
export const SITE_WIDTH_Z = 15.0; // Y in [-7.5, +7.5] -> Z = -Y in [-7.5, +7.5]
export const FLOOR_HEIGHT_M = 2.6;
export const TOTAL_FLOORS_COUNT = 20; // 20 levels: P-01 (0.0m) .. P-20 (49.4m)
export const TOTAL_RECONCILED_CONCRETE_M3 = 4973.96;

function buildFrenteBounds(key: ScenarioKey4D): FrenteBounds4D[] {
  // Real polygonal frente X ranges from REGION_POLYGONS_3D
  const specs: {
    frenteIdx: 0 | 1 | 2 | 3;
    name: string;
    axes: string;
    areaM2: number;
    xStart: number;
    xEnd: number;
  }[] = [
    {
      frenteIdx: 0,
      name: key === 'baseline' ? 'Frente 1' : 'Frente 1 (Takt)',
      axes: 'Ejes 1-9',
      areaM2: 154.3,
      xStart: -33.5,
      xEnd: -15.5,
    },
    {
      frenteIdx: 1,
      name: key === 'baseline' ? 'Frente 2 (Núcleo)' : 'Frente 2 (Takt)',
      axes: 'Ejes 10-17',
      areaM2: 131.5,
      xStart: -15.5,
      xEnd: 0.0,
    },
    {
      frenteIdx: 2,
      name: key === 'baseline' ? 'Frente 3' : 'Frente 3 (Takt)',
      axes: 'Ejes 18-25',
      areaM2: 150.4,
      xStart: 0.0,
      xEnd: 16.5,
    },
    {
      frenteIdx: 3,
      name: key === 'baseline' ? 'Frente 4' : 'Frente 4 (Takt)',
      axes: 'Ejes 26-34',
      areaM2: 154.8,
      xStart: 16.5,
      xEnd: 33.5,
    },
  ];

  return specs.map((s) => ({
    ...s,
    centerX: (s.xStart + s.xEnd) / 2,
    widthX: s.xEnd - s.xStart,
  }));
}

// Architectural shear wall layout inside the 12 polygonal regions (avoids elevator/buitrón voids)
export const WALL_GEOMETRY_SPECS: WallGeomSpec4D[] = (() => {
  const specs: WallGeomSpec4D[] = [];
  const fIdxFor = (frente: string): 0 | 1 | 2 | 3 =>
    frente.includes('1') ? 0 : frente.includes('2') ? 1 : frente.includes('3') ? 2 : 3;

  // Deterministic multi-wing architectural ribs per frente aligned with REGION_POLYGONS_3D
  const presetPositions: Record<string, { x: number; z: number; sx: number; sz: number }[]> = {
    'M-01': [
      { x: -27.2, z: -6.8, sx: 4.2, sz: 0.2 },
      { x: -27.2, z: 6.8, sx: 4.2, sz: 0.2 },
      { x: -22.5, z: -4.2, sx: 0.2, sz: 4.8 },
      { x: -22.5, z: 4.2, sx: 0.2, sz: 4.8 },
    ],
    'M-02': [
      { x: -25.0, z: -1.6, sx: 8.8, sz: 0.22 },
      { x: -25.0, z: 1.6, sx: 8.8, sz: 0.22 },
      { x: -17.6, z: -4.2, sx: 0.22, sz: 4.6 },
      { x: -17.6, z: 4.2, sx: 0.22, sz: 4.6 },
    ],
    'M-03': [
      { x: -4.7, z: -3.2, sx: 0.26, sz: 3.4 },
      { x: -0.3, z: -3.2, sx: 0.26, sz: 3.4 },
      { x: -2.5, z: -4.9, sx: 4.4, sz: 0.26 },
    ],
    'M-04': [
      { x: -12.8, z: -4.4, sx: 0.24, sz: 4.8 },
      { x: -12.8, z: 4.4, sx: 0.24, sz: 4.8 },
      { x: -8.2, z: -4.3, sx: 0.24, sz: 4.4 },
      { x: -8.2, z: 4.3, sx: 0.24, sz: 4.4 },
    ],
    'M-05': [
      { x: -9.8, z: -1.55, sx: 7.5, sz: 0.18 },
      { x: -9.8, z: 1.55, sx: 7.5, sz: 0.18 },
    ],
    'M-06': [
      { x: -4.4, z: 4.2, sx: 0.22, sz: 4.4 },
      { x: -1.4, z: 4.2, sx: 0.22, sz: 4.4 },
      { x: -2.9, z: 6.4, sx: 3.1, sz: 0.22 },
    ],
    'M-07': [
      { x: 2.2, z: -4.2, sx: 0.22, sz: 4.6 },
      { x: 2.2, z: 4.2, sx: 0.22, sz: 4.6 },
      { x: 6.8, z: -4.2, sx: 0.22, sz: 4.8 },
      { x: 6.8, z: 4.2, sx: 0.22, sz: 4.8 },
    ],
    'M-08': [
      { x: 4.25, z: -3.4, sx: 2.1, sz: 0.18 },
      { x: 4.25, z: 3.4, sx: 2.1, sz: 0.18 },
    ],
    'M-09': [
      { x: 8.8, z: -1.55, sx: 11.4, sz: 0.18 },
      { x: 8.8, z: 1.55, sx: 11.4, sz: 0.18 },
      { x: 11.8, z: -4.3, sx: 0.2, sz: 4.6 },
      { x: 11.8, z: 4.3, sx: 0.2, sz: 4.6 },
    ],
    'M-10': [
      { x: 14.2, z: -4.0, sx: 0.18, sz: 3.8 },
      { x: 14.2, z: 4.0, sx: 0.18, sz: 3.8 },
    ],
    'M-11': [
      { x: 18.6, z: -4.2, sx: 0.22, sz: 4.8 },
      { x: 18.6, z: 4.2, sx: 0.22, sz: 4.8 },
    ],
    'M-12': [
      { x: 23.4, z: -4.3, sx: 0.18, sz: 4.4 },
      { x: 23.4, z: 4.3, sx: 0.18, sz: 4.4 },
    ],
    'M-13': [
      { x: 24.0, z: -6.7, sx: 4.8, sz: 0.18 },
      { x: 24.0, z: 6.7, sx: 4.8, sz: 0.18 },
    ],
    'M-14': [
      { x: 23.2, z: -1.55, sx: 10.6, sz: 0.22 },
      { x: 23.2, z: 1.55, sx: 10.6, sz: 0.22 },
    ],
    'M-15': [
      { x: 28.4, z: -4.1, sx: 0.22, sz: 4.6 },
      { x: 28.4, z: 4.1, sx: 0.22, sz: 4.6 },
      { x: 33.1, z: 0.0, sx: 0.22, sz: 2.3 },
    ],
  };

  for (const w of WALL_MATRIX_ROWS) {
    const fIdx = fIdxFor(w.frente);
    const placements = presetPositions[w.code] ?? [
      { x: -20 + fIdx * 15, z: 0, sx: w.thicknessM, sz: 4.0 },
    ];
    for (const pl of placements) {
      specs.push({
        code: w.code,
        frenteIdx: fIdx,
        frente: w.frente,
        axes: w.axes,
        x: pl.x,
        z: pl.z,
        sizeX: pl.sx,
        sizeZ: pl.sz,
      });
    }
  }
  return specs;
})();

function buildBeams(startDay: number, endDay: number): BeamScheduleItem4D[] {
  const span = Math.max(2, endDay - startDay);
  const result: BeamScheduleItem4D[] = [];
  const total = FOUNDATION_BEAM_ROWS.length;

  const longitudinalConfig: Record<string, { x: number; z: number; lenX: number }> = {
    'VF-J': { x: -22.2, z: -6.0, lenX: 14.5 },
    'VF-I': { x: -22.2, z: 0.0, lenX: 14.5 },
    'VF-H': { x: -22.2, z: 6.0, lenX: 14.5 },
    'VF-G': { x: -7.75, z: -6.0, lenX: 15.0 },
    'VF-F': { x: -7.75, z: 0.0, lenX: 15.0 },
    'VF-E': { x: -7.75, z: 6.0, lenX: 15.0 },
    'VF-D': { x: 7.75, z: -4.2, lenX: 15.5 },
    'VF-C': { x: 7.75, z: 4.2, lenX: 15.5 },
    'VF-B': { x: 23.25, z: -4.2, lenX: 13.5 },
    'VF-A': { x: 23.25, z: 4.2, lenX: 13.5 },
  };

  FOUNDATION_BEAM_ROWS.forEach((b, idx) => {
    const beamStart = startDay + (idx / total) * (span * 0.72);
    const beamEnd = Math.min(endDay, beamStart + Math.max(1.2, span * 0.25));

    const longCfg = longitudinalConfig[b.code];
    if (longCfg) {
      result.push({
        code: b.code,
        frente: b.frente,
        axes: b.axes,
        x: longCfg.x,
        z: longCfg.z,
        widthX: longCfg.lenX,
        lengthZ: Math.max(0.45, b.widthM),
        heightY: b.heightM,
        concreteM3: b.concreteM3,
        startDay: beamStart,
        endDay: beamEnd,
      });
      return;
    }

    if (b.code === 'VF-COMP-RED') {
      result.push({
        code: b.code,
        frente: b.frente,
        axes: b.axes,
        x: 0.0,
        z: 0.0,
        widthX: 59.5,
        lengthZ: 0.6,
        heightY: b.heightM,
        concreteM3: b.concreteM3,
        startDay: beamStart,
        endDay: beamEnd,
      });
      return;
    }

    const numMatch = /\d+/.exec(b.code);
    const num = numMatch ? Number(numMatch[0]) : idx;

    if (num >= 25 && num <= 33) {
      // Cabezal diagonal / tie connectors between bell caps
      const fIdx = num <= 26 ? 0 : num <= 29 ? 1 : num <= 31 ? 2 : 3;
      const fx = -25.5 + fIdx * 16.8 + ((num % 2) * 3.8 - 1.9);
      const zLane = num % 2 === 0 ? -3.0 : 3.0;
      result.push({
        code: b.code,
        frente: b.frente,
        axes: b.axes,
        x: fx,
        z: zLane,
        widthX: 0.42,
        lengthZ: 6.2,
        heightY: b.heightM,
        concreteM3: b.concreteM3,
        startDay: beamStart,
        endDay: beamEnd,
      });
      return;
    }

    // Transverse VF-01 .. VF-24
    const tFrac = Math.min(1, Math.max(0, (num - 1) / 23));
    const xPos = -27.5 + tFrac * 56.0;
    result.push({
      code: b.code,
      frente: b.frente,
      axes: b.axes,
      x: xPos,
      z: 0,
      widthX: Math.max(0.42, b.widthM),
      lengthZ: 12.6,
      heightY: b.heightM,
      concreteM3: b.concreteM3,
      startDay: beamStart,
      endDay: beamEnd,
    });
  });

  return result;
}

function buildScenarioPlan(key: ScenarioKey4D, rawTasks: SequenceTask[]): ScenarioPlan4D {
  const cpm = computeCpmSchedule(rawTasks);
  const cpmTasks = new Map<
    string,
    { es: number; ef: number; isCritical: boolean; task: SequenceTask }
  >();
  for (const t of rawTasks) {
    const n = cpm.nodes.get(t.id) ?? { es: 0, ef: t.durationDays, tf: 0 };
    cpmTasks.set(t.id, { es: n.es, ef: n.ef, isCritical: n.tf <= 0.001, task: t });
  }

  const getWindow = (id: string, fallbackEs: number, fallbackEf: number) => {
    const n = cpm.nodes.get(id);
    return n ? { es: n.es, ef: n.ef } : { es: fallbackEs, ef: fallbackEf };
  };

  const t01 = getWindow('T-01', 0, 5);
  const t02 = getWindow('T-02', 5, 27);
  const t03 = getWindow('T-03', 27, 44);
  const t04 = getWindow('T-04', 44, 50);
  const t05 = getWindow('T-05', 50, 53);
  const t06 = getWindow('T-06', 53, 57);
  const t07 = getWindow('T-07', 57, 60);
  const t08 = getWindow('T-08', 60, 64);
  const t09 = getWindow('T-09', 64, 70);
  const t10 = getWindow('T-10', 70, 76);
  const t12 = getWindow('T-12', 76, 81);

  // Build 40 piles using exact X/Y coordinates mapped into Three.js world (Z = -Y)
  const pileSpan = Math.max(4, t02.ef - t02.es);
  const pilesRaw = PILE_ROWS.map((p, idx) => ({
    p,
    idx,
    x: p.xCoordM,
    z: -p.yCoordM, // Plan +Y (Norte) maps to World -Z so extruded Shape.rotateX(-PI/2) aligns identically
  }));

  // Baseline exhibits non-linear row jumps; Optimized runs continuous rig lanes A -> D
  const orderedPiles =
    key === 'baseline'
      ? [...pilesRaw].sort((a, b) => ((a.idx * 7) % 40) - ((b.idx * 7) % 40))
      : [...pilesRaw].sort((a, b) => {
          const laneA = Math.floor(a.idx / 10);
          const laneB = Math.floor(b.idx / 10);
          if (laneA !== laneB) return laneA - laneB;
          return laneA % 2 === 0 ? a.x - b.x : b.x - a.x;
        });

  const piles: PileScheduleItem4D[] = orderedPiles.map((item, seqIdx) => {
    const startDay = t02.es + (seqIdx / orderedPiles.length) * (pileSpan * 0.92);
    const dur = Math.max(0.8, (pileSpan / orderedPiles.length) * 1.4);
    return {
      index: item.idx,
      id: item.p.id,
      frente: item.p.frente,
      axis: item.p.axis,
      rigLane: item.p.rigLane,
      x: item.x,
      z: item.z,
      shaftRadiusM: item.p.shaftDiamM / 2,
      bellRadiusM: item.p.bellDiamM / 2,
      geometryLabel: item.p.geometryLabel,
      depthM: item.p.depthM,
      concreteM3: item.p.concreteM3,
      startDay,
      endDay: Math.min(t02.ef, startDay + dur),
    };
  });

  const beams = buildBeams(t03.es, t03.ef - 1.5);
  const talonesStart = Math.max(t03.es + 1.5, t03.ef - 3.5);
  const talonesEnd = t03.ef;

  // Multi-floor Takt cadence across all 20 levels (P-01 .. P-20)
  const cycleStartBase = t04.es;
  const rawAdvance = Math.max(4, t12.es - cycleStartBase);
  const cycleDaysPerFloor = key === 'optimized' ? Math.min(7, rawAdvance) : Math.max(12, rawAdvance);

  const floors: FloorSchedule4D[] = [];
  for (let f = 0; f < TOTAL_FLOORS_COUNT; f++) {
    const offset = f * cycleDaysPerFloor;
    const spec = SLAB_LEVEL_ROWS[f];
    const levelName = spec?.code ?? `P-${(f + 1).toString().padStart(2, '0')}`;
    const isContrapiso = f === 0;
    const isRoof = f === TOTAL_FLOORS_COUNT - 1;
    const elevBase = f * FLOOR_HEIGHT_M;
    const slabElev = f * FLOOR_HEIGHT_M; // Contrapiso at 0.0m, P-02 at 2.6m, ..., P-20 at 49.4m
    const slabConcreteM3 = spec?.totalConcreteM3 ?? 65.34;
    const wallsConcreteM3 = isRoof ? 2.19 : 119.58;
    const stairConcreteM3 = isRoof ? 2.14 : 2.19;

    const wallWindowDur = Math.max(2, t04.ef - t04.es);
    const f1ArmDur = Math.max(1, t05.ef - t05.es);
    const f2ArmDur = Math.max(1, t07.ef - t07.es);
    const f3Dur = Math.max(2, t09.ef - t09.es);
    const f4Dur = Math.max(2, t10.ef - t10.es);

    const wallFrenteDur = wallWindowDur / 4;
    const frentes: FrenteInterval4D[] = [];

    if (key === 'baseline') {
      // Linear without Takt overlap
      const f1Start = offset + t05.es;
      const f1Pour = f1Start + Math.max(0.8, f1ArmDur - 1);
      const f1Strip = offset + t06.ef;
      frentes.push({
        frenteIdx: 0,
        frenteName: 'Frente 1',
        wallStart: offset + t04.es,
        wallEnd: offset + t04.es + wallFrenteDur,
        armStart: f1Start,
        pourStart: f1Pour,
        pourEnd: f1Start + f1ArmDur,
        stripDay: f1Strip,
        reshoreEnd: f1Strip + 14,
      });

      const f2Start = offset + t07.es;
      const f2Pour = f2Start + Math.max(0.8, f2ArmDur - 1);
      const f2Strip = offset + t08.ef;
      frentes.push({
        frenteIdx: 1,
        frenteName: 'Frente 2 (Núcleo)',
        wallStart: offset + t04.es + wallFrenteDur,
        wallEnd: offset + t04.es + wallFrenteDur * 2.1,
        armStart: f2Start,
        pourStart: f2Pour,
        pourEnd: f2Start + f2ArmDur,
        stripDay: f2Strip,
        reshoreEnd: f2Strip + 14,
      });

      const f3Start = offset + t09.es;
      const f3Pour = f3Start + Math.max(1.2, f3Dur * 0.35);
      const f3Strip = f3Start + f3Dur;
      frentes.push({
        frenteIdx: 2,
        frenteName: 'Frente 3',
        wallStart: offset + t04.es + wallFrenteDur * 2.1,
        wallEnd: offset + t04.es + wallFrenteDur * 3.1,
        armStart: f3Start,
        pourStart: f3Pour,
        pourEnd: f3Pour + 1.2,
        stripDay: f3Strip,
        reshoreEnd: f3Strip + 14,
      });

      const f4Start = offset + t10.es;
      const f4Pour = f4Start + Math.max(1.2, f4Dur * 0.35);
      const f4Strip = f4Start + f4Dur;
      frentes.push({
        frenteIdx: 3,
        frenteName: 'Frente 4',
        wallStart: offset + t04.es + wallFrenteDur * 3.1,
        wallEnd: offset + t04.ef,
        armStart: f4Start,
        pourStart: f4Pour,
        pourEnd: f4Pour + 1.2,
        stripDay: f4Strip,
        reshoreEnd: f4Strip + 14,
      });
    } else {
      // Optimized Takt: Outinord 14h + Drop-Head 36h, 7d/floor cadence
      const f1Start = offset + t05.es;
      const f1Pour = f1Start + Math.max(0.7, f1ArmDur * 0.65);
      const f1Strip = offset + t06.ef;
      frentes.push({
        frenteIdx: 0,
        frenteName: 'Frente 1 (Takt)',
        wallStart: offset + t04.es,
        wallEnd: offset + t04.es + wallFrenteDur,
        armStart: f1Start,
        pourStart: f1Pour,
        pourEnd: f1Start + f1ArmDur,
        stripDay: f1Strip,
        reshoreEnd: f1Strip + 14,
      });

      const f2Start = offset + t07.es;
      const f2Pour = f2Start + Math.max(0.7, f2ArmDur * 0.65);
      const f2Strip = offset + t08.ef;
      frentes.push({
        frenteIdx: 1,
        frenteName: 'Frente 2 (Takt)',
        wallStart: offset + t04.es + wallFrenteDur,
        wallEnd: offset + t04.es + wallFrenteDur * 2,
        armStart: f2Start,
        pourStart: f2Pour,
        pourEnd: f2Start + f2ArmDur,
        stripDay: f2Strip,
        reshoreEnd: f2Strip + 14,
      });

      const f3Start = offset + t09.es;
      const f3Pour = f3Start + Math.max(0.8, f3Dur * 0.65);
      const f3Strip = f3Start + f3Dur + 1.5;
      frentes.push({
        frenteIdx: 2,
        frenteName: 'Frente 3 (Takt)',
        wallStart: offset + t04.es + wallFrenteDur * 2,
        wallEnd: offset + t04.es + wallFrenteDur * 3,
        armStart: f3Start,
        pourStart: f3Pour,
        pourEnd: f3Start + f3Dur,
        stripDay: f3Strip,
        reshoreEnd: f3Strip + 14,
      });

      const f4Start = offset + t10.es;
      const f4Pour = f4Start + Math.max(0.8, f4Dur * 0.65);
      const f4Strip = f4Start + f4Dur + 1.5;
      frentes.push({
        frenteIdx: 3,
        frenteName: 'Frente 4 (Takt)',
        wallStart: offset + t04.es + wallFrenteDur * 3,
        wallEnd: offset + t04.ef,
        armStart: f4Start,
        pourStart: f4Pour,
        pourEnd: f4Start + f4Dur,
        stripDay: f4Strip,
        reshoreEnd: f4Strip + 14,
      });
    }

    floors.push({
      floorIdx: f,
      levelName,
      isContrapiso,
      isRoof,
      elevationBaseM: elevBase,
      slabElevationM: slabElev,
      slabThicknessM: spec?.slabThicknessM ?? 0.12,
      slabConcreteM3,
      wallsConcreteM3,
      stairConcreteM3,
      startDay: offset + t04.es,
      endDay: Math.max(...frentes.map((fr) => fr.stripDay)),
      frentes,
      stairStart: frentes[1].pourStart,
      stairEnd: frentes[3].pourEnd,
    });
  }

  const lastFloorEnd = floors[floors.length - 1]?.endDay ?? 170;
  return {
    key,
    label:
      key === 'baseline'
        ? 'Secuencia Actual (Lineal · 20 Niveles)'
        : 'Secuencia Optimizada (Takt Outinord 14h + Drop-Head 36h)',
    cycleDaysPerFloor,
    totalDurationDays: Math.ceil(lastFloorEnd + 3),
    craneSetupEndDay: t01.ef,
    cranePosition:
      key === 'baseline'
        ? { x: -35.8, z: -2.0, maxReachM: 68.0, label: 'Grúa Extremo F1 (-35.8m)' }
        : { x: -1.5, z: -13.2, maxReachM: 38.0, label: 'Grúa Central Eje 15 (Radio 38m)' },
    frenteBounds: buildFrenteBounds(key),
    piles,
    beams,
    talonesStart,
    talonesEnd,
    floors,
    cpmTasks,
  };
}

export function evaluateScenarioAtDay(plan: ScenarioPlan4D, day: number): ScenarioSnapshot4D {
  const pilesDone = plan.piles.filter((p) => day >= p.endDay).length;
  const activePile = plan.piles.find((p) => day >= p.startDay && day < p.endDay);
  const beamsDone = plan.beams.filter((b) => day >= b.endDay).length;
  const activeBeam = plan.beams.find((b) => day >= b.startDay && day < b.endDay);

  let floorsCompleted = 0;
  let activeFloorLabel = 'Subestructura';
  let activePhaseLabel = 'Implantación Grúa, Planta 2 Silos y Campamento';
  let activeFormworkCount = 0;
  let activeTacosCount = 0;
  let concreteAccumulator = 0;
  let isBottleneckActive = false;
  let bottleneckReason = '';

  // 1. Piles concrete (sum = 706.00 m³)
  for (const p of plan.piles) {
    if (day >= p.endDay) concreteAccumulator += p.concreteM3;
    else if (day >= p.startDay) {
      const frac = (day - p.startDay) / Math.max(0.1, p.endDay - p.startDay);
      concreteAccumulator += p.concreteM3 * frac;
    }
  }

  // 2. VF Beams concrete (sum = 562.01 m³)
  for (const b of plan.beams) {
    if (day >= b.endDay) concreteAccumulator += b.concreteM3;
    else if (day >= b.startDay) {
      const frac = (day - b.startDay) / Math.max(0.1, b.endDay - b.startDay);
      concreteAccumulator += b.concreteM3 * frac;
    }
  }

  // 3. Talones & Anillo Perimetral (47.12 m³)
  if (day >= plan.talonesEnd) concreteAccumulator += 47.12;
  else if (day >= plan.talonesStart) {
    concreteAccumulator +=
      47.12 * ((day - plan.talonesStart) / Math.max(0.1, plan.talonesEnd - plan.talonesStart));
  }

  let craneTarget = {
    x: plan.cranePosition.x + 14,
    y: 14,
    z: -2,
    label: 'Espera en patio logístico',
    active: day >= 1,
  };

  if (day < plan.craneSetupEndDay) {
    activePhaseLabel = 'Montaje Grúa Torre, Bodega Azul y Planta 2 Silos';
    activeFloorLabel = 'Cota 0.0 m';
  } else if (activePile) {
    activePhaseLabel = `Pilotaje ${activePile.id} (${activePile.geometryLabel} · ${activePile.rigLane})`;
    activeFloorLabel = '40 Pilas @ 22m';
    craneTarget = {
      x: activePile.x,
      y: 6,
      z: activePile.z,
      label: `Canasta #6 ${activePile.id} (${activePile.axis})`,
      active: true,
    };
    if (plan.key === 'baseline') {
      isBottleneckActive = true;
      bottleneckReason = 'Saltos entre carriles A–D y radio extremo de grúa hacia Frente 4';
    }
  } else if (activeBeam || (day >= plan.talonesStart && day < plan.talonesEnd)) {
    activePhaseLabel = 'Vigas VF-J..VF-33 (562 m³) + Talones y Contrapiso P-01';
    activeFloorLabel = 'Subestructura / P-01';
    if (activeBeam) {
      craneTarget = {
        x: activeBeam.x,
        y: 4,
        z: activeBeam.z,
        label: `Armado ${activeBeam.code} (${activeBeam.axes})`,
        active: true,
      };
    }
  }

  let highestActiveFloorIdx = -1;
  let foundPouringTarget = false;

  // 4. Superstructure: 20 Floors (slabs 1,309.14 + walls 2,271.99 + stairs 43.75 + vigas piso 33.95 = 3,658.83 m³)
  const vigasPisoPerFloor = 33.95 / TOTAL_FLOORS_COUNT;
  for (const fl of plan.floors) {
    if (day >= fl.endDay) floorsCompleted++;
    if (day >= fl.startDay) highestActiveFloorIdx = fl.floorIdx;

    if (day >= fl.stairEnd) {
      concreteAccumulator += fl.stairConcreteM3 + vigasPisoPerFloor;
    } else if (day >= fl.stairStart) {
      const sf = (day - fl.stairStart) / Math.max(0.1, fl.stairEnd - fl.stairStart);
      concreteAccumulator += (fl.stairConcreteM3 + vigasPisoPerFloor) * sf;
    }

    const wallShareM3 = fl.wallsConcreteM3 / 4;
    const slabShareM3 = fl.slabConcreteM3 / 4;

    for (const fr of fl.frentes) {
      const bounds = plan.frenteBounds[fr.frenteIdx];
      if (day >= fr.wallEnd) {
        concreteAccumulator += wallShareM3;
      } else if (day >= fr.wallStart) {
        const wf = (day - fr.wallStart) / Math.max(0.1, fr.wallEnd - fr.wallStart);
        concreteAccumulator += wallShareM3 * wf;
        if (!foundPouringTarget) {
          craneTarget = {
            x: bounds.centerX,
            y: fl.elevationBaseM + 3.0,
            z: 0,
            label: `Outinord Muros ${fl.levelName} · F${fr.frenteIdx + 1}`,
            active: true,
          };
          activePhaseLabel = `Muros Outinord ${fl.levelName} · F${fr.frenteIdx + 1}`;
        }
      }

      if (day >= fr.armStart && day < fr.stripDay) {
        activeFormworkCount += 28;
      }
      if (day >= fr.stripDay && day < fr.reshoreEnd) {
        activeTacosCount += 72;
      }

      if (day >= fr.pourEnd) {
        concreteAccumulator += slabShareM3;
      } else if (day >= fr.armStart) {
        if (day >= fr.pourStart) {
          const pf = (day - fr.pourStart) / Math.max(0.1, fr.pourEnd - fr.pourStart);
          concreteAccumulator += slabShareM3 * pf;
          craneTarget = {
            x: bounds.centerX,
            y: fl.slabElevationM + 2.4,
            z: 0.4,
            label: `Vaciado Losa ${fl.levelName} · F${fr.frenteIdx + 1}`,
            active: true,
          };
          foundPouringTarget = true;
          activePhaseLabel = `Vaciado Losa ${fl.levelName} · Frente ${fr.frenteIdx + 1}`;
        } else if (!foundPouringTarget) {
          craneTarget = {
            x: bounds.centerX,
            y: fl.slabElevationM + 2.2,
            z: -0.4,
            label: `Drop-Head + Malla D-106 ${fl.levelName} · F${fr.frenteIdx + 1}`,
            active: true,
          };
          activePhaseLabel = `Drop-Head + Mallas ${fl.levelName} · Frente ${fr.frenteIdx + 1}`;
        }

        if (plan.key === 'baseline' && fr.frenteIdx === 1) {
          isBottleneckActive = true;
          bottleneckReason = 'Frente 2 (Núcleo Ascensores + ESC-1) sin descimbre rápido Drop-Head';
        }
        if (plan.key === 'baseline' && fr.frenteIdx === 3) {
          isBottleneckActive = true;
          bottleneckReason = 'Alcance extremo de grúa (67.0 m torre) hacia Frente 4';
        }
      }
    }
  }

  if (highestActiveFloorIdx >= 0) {
    const fl = plan.floors[highestActiveFloorIdx];
    activeFloorLabel =
      floorsCompleted >= TOTAL_FLOORS_COUNT
        ? 'Cubierta P-20 Completa (+49.4m)'
        : `${fl.levelName} (+${fl.slabElevationM.toFixed(1)}m)`;
  }

  if (floorsCompleted >= TOTAL_FLOORS_COUNT) {
    activePhaseLabel = 'Torre 1 Montaña (20 Niveles) 100% Estructurada';
  }

  const progressPct = Math.min(100, Math.round((day / Math.max(1, plan.totalDurationDays)) * 100));

  return {
    key: plan.key,
    activePhaseLabel,
    activeFloorLabel,
    floorsCompleted,
    pilesCompleted: pilesDone,
    beamsCompleted: beamsDone,
    activeConcreteM3: Math.min(
      TOTAL_RECONCILED_CONCRETE_M3,
      Math.round(concreteAccumulator * 100) / 100,
    ),
    activeFormworkCount,
    activeTacosCount,
    progressPct,
    craneTarget,
    isBottleneckActive,
    bottleneckReason,
  };
}

@Injectable({
  providedIn: 'root',
})
export class Simulation4dService {
  private readonly gantt = inject(GanttRiskService);

  readonly baselinePlan = computed<ScenarioPlan4D>(() =>
    buildScenarioPlan('baseline', this.gantt.baselineTasks()),
  );

  readonly optimizedPlan = computed<ScenarioPlan4D>(() =>
    buildScenarioPlan('optimized', this.gantt.optimizedTasks()),
  );

  readonly maxHorizonDays = computed<number>(() =>
    Math.max(this.baselinePlan().totalDurationDays, this.optimizedPlan().totalDurationDays),
  );

  readonly totalProjectSavingsDays = computed<number>(() =>
    Math.max(0, this.baselinePlan().totalDurationDays - this.optimizedPlan().totalDurationDays),
  );

  readonly totalSavingsPct = computed<number>(() => {
    const base = this.baselinePlan().totalDurationDays;
    if (base <= 0) return 0;
    return Math.round(((base - this.optimizedPlan().totalDurationDays) / base) * 100);
  });

  findRelatedGanttTask(key: ScenarioKey4D, taskId: string): ComputedGanttTask | null {
    const plan = key === 'baseline' ? this.baselinePlan() : this.optimizedPlan();
    const rawTasks = key === 'baseline' ? this.gantt.baselineTasks() : this.gantt.optimizedTasks();
    const cpm = computeCpmSchedule(rawTasks);
    const entry = plan.cpmTasks.get(taskId);
    if (!entry) return null;
    const node = cpm.nodes.get(taskId);
    return {
      ...entry.task,
      es: node?.es ?? entry.es,
      ef: node?.ef ?? entry.ef,
      ls: node?.es ?? entry.es,
      lf: node?.ef ?? entry.ef,
      totalFloat: node?.tf ?? 0,
      freeFloat: node?.ff ?? 0,
      isCritical: entry.isCritical,
      expectedPertDelayDays: entry.task.risk.likelyDelayDays,
      netProjectDelayImpactDays: entry.isCritical ? entry.task.risk.likelyDelayDays : 0,
      expectedProjectDelayEmvDays:
        Math.round((entry.task.risk.probabilityPct / 100) * entry.task.risk.likelyDelayDays * 10) /
        10,
      riskExposureScore: entry.task.risk.probabilityPct,
      riskLevel:
        entry.task.risk.probabilityPct >= 60
          ? 'Crítico'
          : entry.task.risk.probabilityPct >= 35
            ? 'Alto'
            : 'Moderado',
    };
  }
}
