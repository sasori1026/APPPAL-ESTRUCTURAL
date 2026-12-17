import { computed, Injectable, signal } from '@angular/core';
import { BASELINE_SEQUENCE_TASKS, OPTIMIZED_SEQUENCE_TASKS } from '../data/structural-seed';
import {
  ComputedGanttTask,
  DependencyType,
  MonteCarloSummary,
  RiskCategory,
  SequenceTask,
} from '../models/structural.models';

function cloneTasks(tasks: SequenceTask[]): SequenceTask[] {
  return tasks.map((t) => ({
    ...t,
    dependencies: t.dependencies.map((d) => ({ ...d })),
    risk: { ...t.risk },
  }));
}

export function computeCpmSchedule(tasks: SequenceTask[]): {
  nodes: Map<string, { es: number; ef: number; ls: number; lf: number; tf: number; ff: number }>;
  projectDuration: number;
  hasCycle: boolean;
} {
  const byId = new Map<string, SequenceTask>();
  for (const t of tasks) {
    byId.set(t.id, t);
  }

  // Kahn topological sort
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();
  for (const t of tasks) {
    inDegree.set(t.id, 0);
    adj.set(t.id, []);
  }
  for (const t of tasks) {
    for (const dep of t.dependencies) {
      if (byId.has(dep.predecessorId) && dep.predecessorId !== t.id) {
        adj.get(dep.predecessorId)!.push(t.id);
        inDegree.set(t.id, (inDegree.get(t.id) ?? 0) + 1);
      }
    }
  }

  const queue: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id);
  }

  const topo: string[] = [];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    topo.push(cur);
    for (const nxt of adj.get(cur) ?? []) {
      const nd = (inDegree.get(nxt) ?? 0) - 1;
      inDegree.set(nxt, nd);
      if (nd === 0) queue.push(nxt);
    }
  }

  const hasCycle = topo.length !== tasks.length;
  const order = hasCycle ? tasks.map((t) => t.id) : topo;

  const esMap = new Map<string, number>();
  const efMap = new Map<string, number>();

  // Forward pass
  for (const id of order) {
    const task = byId.get(id)!;
    const dur = Math.max(1, task.durationDays);
    let es = 0;

    for (const dep of task.dependencies) {
      if (!byId.has(dep.predecessorId) || dep.predecessorId === id) continue;
      const predEs = esMap.get(dep.predecessorId) ?? 0;
      const predEf = efMap.get(dep.predecessorId) ?? 0;

      if (dep.type === 'FS') {
        es = Math.max(es, predEf + dep.lagDays);
      } else if (dep.type === 'SS') {
        es = Math.max(es, predEs + dep.lagDays);
      } else if (dep.type === 'FF') {
        es = Math.max(es, predEf + dep.lagDays - dur);
      }
    }

    es = Math.max(0, es);
    esMap.set(id, es);
    efMap.set(id, es + dur);
  }

  let projectDuration = 0;
  for (const ef of efMap.values()) {
    if (ef > projectDuration) projectDuration = ef;
  }

  // Backward pass
  const lsMap = new Map<string, number>();
  const lfMap = new Map<string, number>();

  // Precompute outgoing dependency links
  const outgoing = new Map<string, { succId: string; type: DependencyType; lagDays: number }[]>();
  for (const t of tasks) outgoing.set(t.id, []);
  for (const t of tasks) {
    for (const dep of t.dependencies) {
      if (byId.has(dep.predecessorId) && dep.predecessorId !== t.id) {
        outgoing.get(dep.predecessorId)!.push({
          succId: t.id,
          type: dep.type,
          lagDays: dep.lagDays,
        });
      }
    }
  }

  for (let i = order.length - 1; i >= 0; i--) {
    const id = order[i];
    const task = byId.get(id)!;
    const dur = Math.max(1, task.durationDays);
    const succs = outgoing.get(id) ?? [];

    let lf = projectDuration;
    if (succs.length > 0) {
      let minLf = Number.POSITIVE_INFINITY;
      for (const s of succs) {
        const succLs = lsMap.get(s.succId) ?? projectDuration;
        const succLf = lfMap.get(s.succId) ?? projectDuration;
        if (s.type === 'FS') {
          minLf = Math.min(minLf, succLs - s.lagDays);
        } else if (s.type === 'SS') {
          // ES_pred + lag <= ES_succ => LS_pred <= LS_succ - lag => LF_pred <= LS_succ - lag + dur
          minLf = Math.min(minLf, succLs - s.lagDays + dur);
        } else if (s.type === 'FF') {
          minLf = Math.min(minLf, succLf - s.lagDays);
        }
      }
      lf = Number.isFinite(minLf) ? minLf : projectDuration;
    }

    const ls = lf - dur;
    lfMap.set(id, lf);
    lsMap.set(id, ls);
  }

  const nodes = new Map<
    string,
    { es: number; ef: number; ls: number; lf: number; tf: number; ff: number }
  >();

  for (const t of tasks) {
    const es = esMap.get(t.id) ?? 0;
    const ef = efMap.get(t.id) ?? 0;
    const ls = lsMap.get(t.id) ?? 0;
    const lf = lfMap.get(t.id) ?? 0;
    const tf = Math.max(0, Math.round((ls - es) * 100) / 100);

    // Free float
    const succs = outgoing.get(t.id) ?? [];
    let ff = tf;
    if (succs.length > 0) {
      let minGap = Number.POSITIVE_INFINITY;
      for (const s of succs) {
        const succEs = esMap.get(s.succId) ?? 0;
        const succEf = efMap.get(s.succId) ?? 0;
        if (s.type === 'FS') {
          minGap = Math.min(minGap, succEs - (ef + s.lagDays));
        } else if (s.type === 'SS') {
          minGap = Math.min(minGap, succEs - (es + s.lagDays));
        } else if (s.type === 'FF') {
          minGap = Math.min(minGap, succEf - (ef + s.lagDays));
        }
      }
      if (Number.isFinite(minGap)) {
        ff = Math.max(0, Math.round(minGap * 100) / 100);
      }
    }

    nodes.set(t.id, { es, ef, ls, lf, tf, ff });
  }

  return { nodes, projectDuration, hasCycle };
}

@Injectable({
  providedIn: 'root',
})
export class GanttRiskService {
  readonly scenarioMode = signal<'baseline' | 'optimized'>('baseline');
  readonly baselineTasks = signal<SequenceTask[]>(cloneTasks(BASELINE_SEQUENCE_TASKS));
  readonly optimizedTasks = signal<SequenceTask[]>(cloneTasks(OPTIMIZED_SEQUENCE_TASKS));
  readonly selectedTaskId = signal<string>('T-07');
  readonly mcSeedOffset = signal<number>(1);

  readonly activeRawTasks = computed<SequenceTask[]>(() =>
    this.scenarioMode() === 'baseline' ? this.baselineTasks() : this.optimizedTasks(),
  );

  readonly cpmResult = computed(() => computeCpmSchedule(this.activeRawTasks()));

  readonly baselineDurationDays = computed(
    () => computeCpmSchedule(this.baselineTasks()).projectDuration,
  );
  readonly optimizedDurationDays = computed(
    () => computeCpmSchedule(this.optimizedTasks()).projectDuration,
  );

  readonly computedTasks = computed<ComputedGanttTask[]>(() => {
    const raw = this.activeRawTasks();
    const baseCpm = this.cpmResult();
    const baseDuration = baseCpm.projectDuration;

    return raw.map((task) => {
      const node = baseCpm.nodes.get(task.id) ?? {
        es: 0,
        ef: task.durationDays,
        ls: 0,
        lf: task.durationDays,
        tf: 0,
        ff: 0,
      };

      const isCritical = node.tf <= 0.001;
      const expectedPert =
        (task.risk.optimisticDelayDays +
          4 * task.risk.likelyDelayDays +
          task.risk.pessimisticDelayDays) /
        6;

      // Exact CPM network simulation if this step experiences its likely delay
      const delayedTasks = raw.map((t) =>
        t.id === task.id
          ? { ...t, durationDays: t.durationDays + Math.max(0, task.risk.likelyDelayDays) }
          : t,
      );
      const delayedDuration = computeCpmSchedule(delayedTasks).projectDuration;
      const netProjectDelayImpactDays = Math.max(
        0,
        Math.round((delayedDuration - baseDuration) * 100) / 100,
      );

      const prob = Math.max(0, Math.min(100, task.risk.probabilityPct)) / 100;
      const expectedProjectDelayEmvDays =
        Math.round(prob * netProjectDelayImpactDays * 100) / 100;

      // Normalized exposure score (0..100)
      const normalizedImpact = Math.min(1, netProjectDelayImpactDays / 6);
      const riskExposureScore = Math.round(
        Math.min(100, (prob * 0.55 + normalizedImpact * 0.45) * 100 * (isCritical ? 1.15 : 0.9)),
      );

      let riskLevel: ComputedGanttTask['riskLevel'] = 'Bajo';
      if (riskExposureScore >= 65 || (isCritical && task.risk.probabilityPct >= 60)) {
        riskLevel = 'Crítico';
      } else if (riskExposureScore >= 42) {
        riskLevel = 'Alto';
      } else if (riskExposureScore >= 22) {
        riskLevel = 'Moderado';
      }

      return {
        ...task,
        es: node.es,
        ef: node.ef,
        ls: node.ls,
        lf: node.lf,
        totalFloat: node.tf,
        freeFloat: node.ff,
        isCritical,
        expectedPertDelayDays: Math.round(expectedPert * 100) / 100,
        netProjectDelayImpactDays,
        expectedProjectDelayEmvDays,
        riskExposureScore,
        riskLevel,
      };
    });
  });

  readonly selectedTask = computed<ComputedGanttTask | null>(() => {
    const id = this.selectedTaskId();
    const list = this.computedTasks();
    return list.find((t) => t.id === id) ?? list[0] ?? null;
  });

  readonly criticalPathIds = computed<string[]>(() =>
    this.computedTasks()
      .filter((t) => t.isCritical)
      .map((t) => t.id),
  );

  readonly totalEmvDelayDays = computed<number>(() => {
    // Sum EMV across critical and near-critical risks
    const total = this.computedTasks().reduce(
      (acc, t) => acc + t.expectedProjectDelayEmvDays,
      0,
    );
    return Math.round(total * 10) / 10;
  });

  readonly monteCarloSummary = computed<MonteCarloSummary>(() => {
    const raw = this.activeRawTasks();
    const baseline = this.cpmResult().projectDuration;
    const iterations = 400;
    const seedBase = this.mcSeedOffset() * 9301 + (this.scenarioMode() === 'baseline' ? 17 : 83);
    const results: number[] = [];

    // Deterministic LCG PRNG for reproducible OnPush signals
    let seed = seedBase;
    const nextRand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    for (let i = 0; i < iterations; i++) {
      const simTasks: SequenceTask[] = raw.map((t) => {
        const occurs = nextRand() * 100 < t.risk.probabilityPct;
        let extra = 0;
        if (occurs) {
          const a = t.risk.optimisticDelayDays;
          const m = t.risk.likelyDelayDays;
          const b = Math.max(m, t.risk.pessimisticDelayDays);
          // Triangular distribution sample
          const u = nextRand();
          const fc = b > a ? (m - a) / (b - a) : 0.5;
          extra =
            u < fc
              ? a + Math.sqrt(u * (b - a) * (m - a))
              : b - Math.sqrt((1 - u) * (b - a) * (b - m));
        }
        return {
          ...t,
          durationDays: Math.max(1, Math.round(t.durationDays + extra)),
        };
      });
      results.push(computeCpmSchedule(simTasks).projectDuration);
    }

    results.sort((a, b) => a - b);
    const mean = results.reduce((s, v) => s + v, 0) / iterations;
    const p50 = results[Math.floor(iterations * 0.5)] ?? baseline;
    const p80 = results[Math.floor(iterations * 0.8)] ?? baseline;
    const p95 = results[Math.floor(iterations * 0.95)] ?? baseline;
    const onTimeCount = results.filter((d) => d <= baseline + 1).length;

    const minVal = results[0] ?? baseline;
    const maxVal = results[results.length - 1] ?? baseline;
    const bins = 6;
    const span = Math.max(bins, maxVal - minVal + 1);
    const binSize = Math.ceil(span / bins);
    const histogram: { label: string; count: number; pct: number }[] = [];

    for (let b = 0; b < bins; b++) {
      const lo = minVal + b * binSize;
      const hi = lo + binSize - 1;
      const count = results.filter((v) => v >= lo && v <= hi).length;
      histogram.push({
        label: lo === hi ? `${lo}d` : `${lo}–${hi}d`,
        count,
        pct: Math.round((count / iterations) * 100),
      });
    }

    return {
      iterations,
      baselineDurationDays: baseline,
      meanDurationDays: Math.round(mean * 10) / 10,
      p50DurationDays: p50,
      p80DurationDays: p80,
      p95DurationDays: p95,
      onTimeProbabilityPct: Math.round((onTimeCount / iterations) * 100),
      histogram,
    };
  });

  setScenario(mode: 'baseline' | 'optimized'): void {
    this.scenarioMode.set(mode);
    const list = this.activeRawTasks();
    if (!list.some((t) => t.id === this.selectedTaskId())) {
      this.selectedTaskId.set(list[0]?.id ?? '');
    }
  }

  selectTask(id: string): void {
    this.selectedTaskId.set(id);
  }

  runMonteCarloAgain(): void {
    this.mcSeedOffset.update((n) => n + 1);
  }

  resetActiveScenario(): void {
    if (this.scenarioMode() === 'baseline') {
      this.baselineTasks.set(cloneTasks(BASELINE_SEQUENCE_TASKS));
    } else {
      this.optimizedTasks.set(cloneTasks(OPTIMIZED_SEQUENCE_TASKS));
    }
  }

  private updateActiveTasks(updater: (tasks: SequenceTask[]) => SequenceTask[]): void {
    if (this.scenarioMode() === 'baseline') {
      this.baselineTasks.update(updater);
    } else {
      this.optimizedTasks.update(updater);
    }
  }

  updateTaskDuration(taskId: string, durationDays: number): void {
    const clean = Math.max(1, Math.min(90, Math.round(durationDays || 1)));
    this.updateActiveTasks((list) =>
      list.map((t) => (t.id === taskId ? { ...t, durationDays: clean } : t)),
    );
  }

  updateTaskProgress(taskId: string, progressPct: number): void {
    const clean = Math.max(0, Math.min(100, Math.round(progressPct || 0)));
    this.updateActiveTasks((list) =>
      list.map((t) => (t.id === taskId ? { ...t, progressPct: clean } : t)),
    );
  }

  addDependency(taskId: string, predecessorId: string, type: DependencyType, lagDays: number): void {
    if (!predecessorId || taskId === predecessorId) return;
    const candidate = this.activeRawTasks().map((t) => {
      if (t.id !== taskId) return t;
      const filtered = t.dependencies.filter((d) => d.predecessorId !== predecessorId);
      return {
        ...t,
        dependencies: [...filtered, { predecessorId, type, lagDays: Math.round(lagDays || 0) }],
      };
    });
    if (computeCpmSchedule(candidate).hasCycle) {
      return; // Prevent dependency cycle
    }
    this.updateActiveTasks(() => candidate);
  }

  updateDependency(taskId: string, predecessorId: string, type: DependencyType, lagDays: number): void {
    this.updateActiveTasks((list) =>
      list.map((t) => {
        if (t.id !== taskId) return t;
        return {
          ...t,
          dependencies: t.dependencies.map((d) =>
            d.predecessorId === predecessorId
              ? { ...d, type, lagDays: Math.round(lagDays || 0) }
              : d,
          ),
        };
      }),
    );
  }

  removeDependency(taskId: string, predecessorId: string): void {
    this.updateActiveTasks((list) =>
      list.map((t) =>
        t.id === taskId
          ? { ...t, dependencies: t.dependencies.filter((d) => d.predecessorId !== predecessorId) }
          : t,
      ),
    );
  }

  updateTaskRisk(
    taskId: string,
    patch: Partial<{
      riskTitle: string;
      category: RiskCategory;
      probabilityPct: number;
      optimisticDelayDays: number;
      likelyDelayDays: number;
      pessimisticDelayDays: number;
      mitigationPlan: string;
    }>,
  ): void {
    this.updateActiveTasks((list) =>
      list.map((t) => {
        if (t.id !== taskId) return t;
        const nextProb =
          patch.probabilityPct !== undefined
            ? Math.max(0, Math.min(100, Math.round(patch.probabilityPct)))
            : t.risk.probabilityPct;
        const nextOpt =
          patch.optimisticDelayDays !== undefined
            ? Math.max(0, Math.round(patch.optimisticDelayDays))
            : t.risk.optimisticDelayDays;
        const nextLik =
          patch.likelyDelayDays !== undefined
            ? Math.max(nextOpt, Math.round(patch.likelyDelayDays))
            : Math.max(nextOpt, t.risk.likelyDelayDays);
        const nextPes =
          patch.pessimisticDelayDays !== undefined
            ? Math.max(nextLik, Math.round(patch.pessimisticDelayDays))
            : Math.max(nextLik, t.risk.pessimisticDelayDays);

        return {
          ...t,
          risk: {
            ...t.risk,
            ...patch,
            probabilityPct: nextProb,
            optimisticDelayDays: nextOpt,
            likelyDelayDays: nextLik,
            pessimisticDelayDays: nextPes,
          },
        };
      }),
    );
  }

  addCustomTask(payload: {
    name: string;
    phase: string;
    frente: string;
    durationDays: number;
    predecessorId: string;
    depType: DependencyType;
    lagDays: number;
    probabilityPct: number;
    likelyDelayDays: number;
    category: RiskCategory;
  }): void {
    const raw = this.activeRawTasks();
    const nextNum = raw.length + 1;
    const id = `T-${nextNum.toString().padStart(2, '0')}`;
    const newTask: SequenceTask = {
      id,
      wbs: `4.${nextNum}`,
      name: payload.name.trim() || `Actividad Secuencia ${id}`,
      phase: payload.phase || 'Adicional',
      frente: payload.frente || 'F1–F4',
      durationDays: Math.max(1, Math.round(payload.durationDays || 3)),
      progressPct: 0,
      crewLabel: 'Cuadrilla Asignada',
      dependencies: payload.predecessorId
        ? [{ predecessorId: payload.predecessorId, type: payload.depType, lagDays: payload.lagDays }]
        : [],
      risk: {
        riskTitle: `Riesgo operativo en ${payload.name.trim() || id}`,
        category: payload.category,
        probabilityPct: Math.max(0, Math.min(100, payload.probabilityPct)),
        optimisticDelayDays: Math.max(0, Math.floor(payload.likelyDelayDays / 2)),
        likelyDelayDays: Math.max(0, payload.likelyDelayDays),
        pessimisticDelayDays: Math.max(payload.likelyDelayDays, payload.likelyDelayDays * 2),
        mitigationPlan: 'Monitoreo diario en comité de obra y reserva de cuadrilla.',
      },
    };
    this.updateActiveTasks((list) => [...list, newTask]);
    this.selectedTaskId.set(id);
  }

  removeCustomTask(taskId: string): void {
    if (this.activeRawTasks().length <= 2) return;
    this.updateActiveTasks((list) =>
      list
        .filter((t) => t.id !== taskId)
        .map((t) => ({
          ...t,
          dependencies: t.dependencies.filter((d) => d.predecessorId !== taskId),
        })),
    );
    if (this.selectedTaskId() === taskId) {
      this.selectedTaskId.set(this.activeRawTasks()[0]?.id ?? '');
    }
  }
}
