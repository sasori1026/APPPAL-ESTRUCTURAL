export type ModuleId =
  | 'resumen'
  | 'secuencia'
  | 'sectorizacion'
  | 'cantidades'
  | 'tenores'
  | 'rendimientos'
  | 'suministros';

export type AreaBaseMode = 'habitable' | 'bruta';

export interface GlobalKpiSummary {
  concreteVolumeM3: number;
  steelTons: number;
  steelKg: number;
  builtAreaM2: number;
  grossAreaM2: number;
  voidsAreaM2: number;
  netTypicalSlabM2: number;
  avgRatioKgM3: number;
  avgSteelPerAreaKgM2: number;
  avgConcretePerAreaM3M2: number;
  lastSyncedLabel: string;
  sourceName: string;
}

export interface FrenteSector {
  id: string;
  name: string;
  axes: string;
  description: string;
  grossAreaM2: number;
  voidsCount: number;
  voidsAreaM2: number;
  netAreaM2: number;
  wallsPerLevel: number;
  concretePerFloorM3: number;
  steelPerFloorKg: number;
  sharePct: number;
  balanceDeltaPct: number;
  sheetsCount: number;
  sheetsWhole: number;
  sheetsCut: number;
  wastePct: number;
  primaryBeamsQty: number;
  primaryBeamsLenM: number;
  primaryBeamsKg: number;
  secondaryBeamsQty: number;
  secondaryBeamsLenM: number;
  secondaryBeamsKg: number;
  propsArmingQty: number;
  tacosReshoreQty: number;
  cyclePourDays: string;
  stripDay: string;
  reshoreEndDay: string;
}

export interface WallMatrixRow {
  code: string;
  description: string;
  frente: string;
  axes: string;
  thicknessM: number;
  lengthM: number;
  heightM: number;
  fcSpec: string;
  fcMpa: number;
  qtyPerLevel: number;
  total19Levels: number;
  reinforcementSpec: string;
  concreteM3: number;
  verticalSteelKg: number;
  horizontalSteelKg: number;
  totalSteelKg: number;
  ratioKgM3: number;
}

export interface SlabLevelRow {
  code: string;
  level: string;
  slabType: string;
  elevationM: number;
  grossAreaM2: number;
  voidsM2: number;
  netAreaM2: number;
  slabThicknessM: number;
  fcSpec: string;
  meshSpec: string;
  slabConcrete21M3: number;
  nodeConcrete42M3: number;
  totalConcreteM3: number;
  meshD106Kg: number;
  meshD84Kg: number;
  bastonesKg: number;
  totalSteelKg: number;
  meshPanels: number;
  details: string;
}

export interface PileTypologyRow {
  typology: string;
  geometry: string;
  shaftDiamM: number;
  bellDiamM: number;
  quantity: number;
  totalConcreteM3: number;
  totalSteelKg: number;
  axesRange: string;
  description: string;
}

export interface PileRow {
  id: string;
  frente: string;
  axis: string;
  rigLane: string;
  shaftDiamM: number;
  bellDiamM: number;
  geometryLabel: string;
  depthM: number;
  fcMpa: number;
  concreteM3: number;
  longBarsSpec: string;
  longSteelKg: number;
  spiralSpec: string;
  spiralSteelKg: number;
  totalSteelKg: number;
  ratioKgM3: number;
  xCoordM: number;
  yCoordM: number;
  notes: string;
}

export interface VigaTypologyRow {
  typology: string;
  section: string;
  quantity: number;
  totalLengthM: number;
  concreteM3: number;
  steelKg: number;
  mainSteel: string;
  structuralFunction: string;
}

export interface FoundationBeamRow {
  code: string;
  beamType: string;
  frente: string;
  axes: string;
  widthM: number;
  heightM: number;
  sectionLabel: string;
  lengthM: number;
  fcMpa: number;
  concreteM3: number;
  longBarsSpec: string;
  stirrupsSpec: string;
  totalSteelKg: number;
  ratioKgM3: number;
  destination: string;
}

export interface StairElementRow {
  code: string;
  levelRange: string;
  frente: string;
  stepsCount: number;
  waistThicknessM: number;
  widthM: number;
  fcMpa: number;
  concreteM3: number;
  mainSteelKg: number;
  distSteelKg: number;
  totalSteelKg: number;
  ratioKgM3: number;
}

export interface MeshSheetScheduleRow {
  id: string;
  frente: string;
  layer: 'Superior (D-106)' | 'Inferior (D-84)';
  meshType: 'D-106' | 'D-84';
  panelSpec: string;
  wholePanels: number;
  cutPanels: number;
  overlapM: number;
  netAreaM2: number;
  unitWeightKgM2: number;
  wastePct: number;
  totalKg: number;
}

export interface BastonHookRow {
  mark: string;
  frente: string;
  location: string;
  barDiameter: string;
  quantity: number;
  straightLenM: number;
  hookLenM: number;
  totalCutLenM: number;
  unitWeightKgM: number;
  totalKg: number;
}

export interface MasterChapterRow {
  system: 'Subestructura' | 'Superestructura';
  sublabel: string;
  element: string;
  fcSpec: string;
  concreteM3: number;
  steelKg: number;
  concretePerHabitableM3M2: number;
  steelPerHabitableKgM2: number;
  tenorKgM3: number;
  technicalNote: string;
}

export interface ExcavacionRow {
  id: string;
  activity: string;
  frente: string;
  axes: string;
  material: string;
  bankM3: number;
  swellFactor: number;
  looseM3: number;
  equipment: string;
  yieldRate: string;
  days: number;
  trips15M3: number;
  destination: string;
}

export interface FormaletaSummaryRow {
  id: string;
  element: string;
  frente: string;
  system: string;
  areaPerFloorM2: number;
  floorsLabel: string;
  totalAreaM2: number;
  stripHours: string;
  minFcMPa: string;
  releaseAgentGalPerFloor: number;
  yieldM2Day: number;
  accessories: string;
  crewRotationNote: string;
}

export interface SubsistemaTenorRow {
  subsystem: string;
  system: 'Subestructura' | 'Superestructura';
  concreteSpec: string;
  concreteM3: number;
  steelKg: number;
  areaRefM2: number;
  ratioKgM3: number;
  steelPerAreaKgM2: number;
  concretePerAreaM3M2: number;
  statusNote: string;
}

export interface FormworkYieldRow {
  code: string;
  frente: string;
  element: string;
  areaPerFloorM2: number;
  crewSize: string;
  dailyOutputM2Day: number;
  rotationDaysPerCycle: number;
  effectiveRotationRatio: string;
  hoursPerCrew: number;
  stripSpec: string;
}

export interface SteelYieldRow {
  activity: string;
  frenteScope: string;
  crewSpec: string;
  dailyOutputKgDay: number;
  totalMassKg: number;
  estimatedCrewDays: number;
  hoursPerTon: number;
}

export interface ConcretePourYieldRow {
  subsystem: string;
  deliveryMethod: string;
  pumpRateM3Hr: number;
  mixerCapacityM3: number;
  plantCycleMin: number;
  effectiveAdvanceRateM3Day: number;
  crewHours: number;
}

export interface NormalizedRendimientoRow {
  floor: string;
  frente: string;
  activity: string;
  concreteM3: number;
  steelKg: number;
  formworkM2: number;
  crews: number;
  days: number;
  notes: string;
}

export interface RebarDiameterRow {
  designation: string;
  diameterSpec: string;
  substructureKg: number;
  superstructureKg: number;
  totalKg: number;
  statusAndUse: string;
  procurementControl: string;
  isHeavySem4Zero: boolean;
}

export interface SiteStockRow {
  material: string;
  consumptionPerFloor: string;
  minStock3Days: string;
  siteStorage: string;
  controlProtocol: string;
}

export interface FrontSupplyPlus5Row {
  element: string;
  frenteAxis: string;
  netConcreteM3: number;
  concretePlus5M3: number;
  netSteelKg: number;
  steelPlus5Kg: number;
  meshPanels: number | null;
  cementBags: number;
  gravelTon: number;
  sandTon: number;
  waterLiters: number;
  admixtureLiters: number;
  observations: string;
}

export interface SteelSupplyRow {
  item: string;
  category: 'Barra Figurada' | 'Malla Electrosoldada' | 'Alambre y Accesorios';
  spec: string;
  unit: string;
  netQuantity: number;
  wasteFactorPct: number;
  orderQuantity: number;
  weightKg: number;
  deliveryBatch: string;
}

export interface ConcreteRawMaterialRow {
  mixDesign: string;
  totalVolumeM3: number;
  cementTon: number;
  gravelM3: number;
  sandM3: number;
  waterLiters: number;
  admixtureLiters: number;
}

export interface PlantScheduleRow {
  week: string;
  phase: string;
  frentesActive: string;
  targetDays: number;
  dailyDispatchM3Day: number;
  weeklyVolumeM3: number;
  mixerTripsPerDay: number;
  safetyBufferPct: number;
  cementReserveTon: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface RegionPolygon3D {
  frente: string;
  sector: 'Norte' | 'Corredor' | 'Sur';
  outer: Point2D[];
  holes: Point2D[][];
  colorCss: string;
  lightCss: string;
  centroid: Point2D;
}

export interface LevelSpec3D {
  id: string;
  nivelNumero: number;
  nombre: string;
  tipo: string;
  alturaZ: number;
  espesorLosaM: number;
  alturaPisoM: number;
  concretoLosaM3: number;
  aceroLosaKg: number;
  concretoMurosM3: number;
  aceroMurosKg: number;
  concretoTotalNivelM3: number;
  aceroTotalNivelKg: number;
  areaBrutaM2: number;
  areaNetaM2: number;
  cuantiaKgM3: number;
  cuantiaKgM2: number;
  fcMPa: string;
  murosPrincipales: string[];
  detallesTecnicos: string;
}

export type DependencyType = 'FS' | 'SS' | 'FF';

export interface TaskDependency {
  predecessorId: string;
  type: DependencyType;
  lagDays: number;
}

export type RiskCategory =
  | 'Desbalance de Frente'
  | 'Logística y Grúa Torre'
  | 'Curado y Formaleta'
  | 'Geotecnia y Cimentación'
  | 'Suministro Concreto'
  | 'Mano de Obra y Rendimiento';

export interface TaskRiskAssessment {
  riskTitle: string;
  category: RiskCategory;
  probabilityPct: number;
  optimisticDelayDays: number;
  likelyDelayDays: number;
  pessimisticDelayDays: number;
  mitigationPlan: string;
}

export interface SequenceTask {
  id: string;
  wbs: string;
  name: string;
  phase: string;
  frente: string;
  durationDays: number;
  progressPct: number;
  crewLabel: string;
  dependencies: TaskDependency[];
  risk: TaskRiskAssessment;
}

export interface ComputedGanttTask extends SequenceTask {
  es: number;
  ef: number;
  ls: number;
  lf: number;
  totalFloat: number;
  freeFloat: number;
  isCritical: boolean;
  expectedPertDelayDays: number;
  netProjectDelayImpactDays: number;
  expectedProjectDelayEmvDays: number;
  riskExposureScore: number;
  riskLevel: 'Crítico' | 'Alto' | 'Moderado' | 'Bajo';
}

export interface MonteCarloSummary {
  iterations: number;
  baselineDurationDays: number;
  meanDurationDays: number;
  p50DurationDays: number;
  p80DurationDays: number;
  p95DurationDays: number;
  onTimeProbabilityPct: number;
  histogram: { label: string; count: number; pct: number }[];
}

export interface ImportedSheetPreview {
  sheetName: string;
  headers: string[];
  rows: (string | number)[][];
  totalRowCount: number;
}
