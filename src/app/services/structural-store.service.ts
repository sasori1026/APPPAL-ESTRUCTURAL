import { computed, Injectable, signal } from '@angular/core';
import * as XLSX from 'xlsx';
import {
  BASTON_HOOK_ROWS,
  CONCRETE_POUR_YIELD_ROWS,
  CONCRETE_RAW_MATERIALS,
  EXCAVACION_ROWS,
  FORMALETA_SUMMARY_ROWS,
  FORMWORK_YIELD_ROWS,
  FOUNDATION_BEAM_ROWS,
  FRENTE_SECTORS,
  FRONT_SUPPLY_PLUS5_ROWS,
  INITIAL_GLOBAL_KPI,
  LEVEL_SPECS_3D,
  MASTER_CHAPTER_ROWS,
  MESH_SCHEDULE_ROWS,
  NORMALIZED_RENDIMIENTOS_ROWS,
  PILE_ROWS,
  PILE_TYPOLOGY_ROWS,
  PLANT_SCHEDULE_ROWS,
  REBAR_DIAMETER_ROWS,
  REGION_POLYGONS_3D,
  SITE_STOCK_ROWS,
  SLAB_LEVEL_ROWS,
  STAIR_ROWS,
  STEEL_SUPPLY_ROWS,
  STEEL_YIELD_ROWS,
  TENOR_SUBSISTEMA_ROWS,
  VIGA_TYPOLOGY_ROWS,
  WALL_MATRIX_ROWS,
} from '../data/structural-seed';
import {
  AreaBaseMode,
  GlobalKpiSummary,
  ImportedSheetPreview,
  ModuleId,
} from '../models/structural.models';

@Injectable({
  providedIn: 'root',
})
export class StructuralStoreService {
  readonly activeModule = signal<ModuleId>('resumen');
  readonly globalSearch = signal<string>('');
  readonly syncModalOpen = signal<boolean>(false);
  readonly syncStatus = signal<'idle' | 'loading' | 'synced' | 'error'>('idle');
  readonly syncMessage = signal<string>('');
  readonly areaBaseMode = signal<AreaBaseMode>('habitable');

  readonly kpiSummary = signal<GlobalKpiSummary>({ ...INITIAL_GLOBAL_KPI });

  readonly frentes = signal(FRENTE_SECTORS);
  readonly walls = signal(WALL_MATRIX_ROWS);
  readonly slabs = signal(SLAB_LEVEL_ROWS);
  readonly pileTypologies = signal(PILE_TYPOLOGY_ROWS);
  readonly piles = signal(PILE_ROWS);
  readonly vigaTypologies = signal(VIGA_TYPOLOGY_ROWS);
  readonly foundationBeams = signal(FOUNDATION_BEAM_ROWS);
  readonly stairs = signal(STAIR_ROWS);
  readonly masterChapters = signal(MASTER_CHAPTER_ROWS);
  readonly excavaciones = signal(EXCAVACION_ROWS);
  readonly formaletaSummary = signal(FORMALETA_SUMMARY_ROWS);
  readonly meshes = signal(MESH_SCHEDULE_ROWS);
  readonly bastones = signal(BASTON_HOOK_ROWS);
  readonly tenores = signal(TENOR_SUBSISTEMA_ROWS);
  readonly formworkYields = signal(FORMWORK_YIELD_ROWS);
  readonly steelYields = signal(STEEL_YIELD_ROWS);
  readonly pourYields = signal(CONCRETE_POUR_YIELD_ROWS);
  readonly normalizedRendimientos = signal(NORMALIZED_RENDIMIENTOS_ROWS);
  readonly rebarDiameters = signal(REBAR_DIAMETER_ROWS);
  readonly siteStocks = signal(SITE_STOCK_ROWS);
  readonly frontSuppliesPlus5 = signal(FRONT_SUPPLY_PLUS5_ROWS);
  readonly steelSupplies = signal(STEEL_SUPPLY_ROWS);
  readonly rawMaterials = signal(CONCRETE_RAW_MATERIALS);
  readonly plantSchedule = signal(PLANT_SCHEDULE_ROWS);
  readonly regionPolygons3D = signal(REGION_POLYGONS_3D);
  readonly levelSpecs3D = signal(LEVEL_SPECS_3D);

  readonly importedSheets = signal<ImportedSheetPreview[]>([]);
  readonly activeImportedSheetIdx = signal<number>(0);

  readonly activeSearchNormalized = computed(() => this.globalSearch().trim().toLowerCase());

  readonly activeBuiltAreaM2 = computed(() => {
    const kpi = this.kpiSummary();
    return this.areaBaseMode() === 'bruta' ? kpi.grossAreaM2 : kpi.builtAreaM2;
  });

  readonly activeSteelPerAreaKgM2 = computed(() => {
    const area = this.activeBuiltAreaM2();
    return area > 0 ? Number((this.kpiSummary().steelKg / area).toFixed(2)) : 0;
  });

  readonly activeConcretePerAreaM3M2 = computed(() => {
    const area = this.activeBuiltAreaM2();
    return area > 0 ? Number((this.kpiSummary().concreteVolumeM3 / area).toFixed(4)) : 0;
  });

  setModule(id: ModuleId): void {
    this.activeModule.set(id);
  }

  setAreaBaseMode(mode: AreaBaseMode): void {
    this.areaBaseMode.set(mode);
  }

  setSearch(value: string): void {
    this.globalSearch.set(value);
  }

  openSyncModal(): void {
    this.syncModalOpen.set(true);
  }

  closeSyncModal(): void {
    this.syncModalOpen.set(false);
  }

  matchesSearch(values: (string | number | undefined | null)[]): boolean {
    const q = this.activeSearchNormalized();
    if (!q) return true;
    return values.some((v) => String(v ?? '').toLowerCase().includes(q));
  }

  async syncFromLocalFile(file: File): Promise<void> {
    this.syncStatus.set('loading');
    this.syncMessage.set(`Leyendo ${file.name}...`);
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      this.processWorkbook(workbook, file.name);
      this.syncStatus.set('synced');
      this.syncMessage.set(
        `Sincronizado "${file.name}" (${workbook.SheetNames.length} pestañas completas procesadas).`,
      );
    } catch (err) {
      this.syncStatus.set('error');
      this.syncMessage.set(
        err instanceof Error
          ? `Error al procesar archivo: ${err.message}`
          : 'No fue posible leer la hoja de cálculo.',
      );
    }
  }

  async syncFromGoogleSheetsUrl(rawUrl: string): Promise<void> {
    const url = rawUrl.trim();
    if (!url) {
      this.syncStatus.set('error');
      this.syncMessage.set('Ingresa una URL válida de Google Sheets publicado o CSV.');
      return;
    }
    this.syncStatus.set('loading');
    this.syncMessage.set('Conectando con hoja de cálculo en línea...');
    try {
      let fetchUrl = url;
      const gsheetMatch = url.match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
      if (gsheetMatch && !url.includes('output=csv') && !url.includes('format=csv')) {
        fetchUrl = `https://docs.google.com/spreadsheets/d/${gsheetMatch[1]}/export?format=csv`;
      }
      const res = await fetch(fetchUrl);
      if (!res.ok) {
        throw new Error(
          `HTTP ${res.status} — Verifica que la hoja tenga acceso público o CSV habilitado.`,
        );
      }
      const csvText = await res.text();
      const workbook = XLSX.read(csvText, { type: 'string' });
      this.processWorkbook(workbook, 'Google Sheets en Vivo');
      this.syncStatus.set('synced');
      this.syncMessage.set(
        `Sincronizado en vivo desde Google Sheets (${workbook.SheetNames.length} hoja procesada).`,
      );
    } catch (err) {
      this.syncStatus.set('error');
      this.syncMessage.set(
        err instanceof Error ? err.message : 'Error de conexión CORS o URL privada.',
      );
    }
  }

  private processWorkbook(workbook: XLSX.WorkBook, sourceName: string): void {
    const previews: ImportedSheetPreview[] = [];

    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      if (!sheet) continue;
      const matrix = XLSX.utils.sheet_to_json<(string | number)[]>(sheet, {
        header: 1,
        defval: '',
      });
      const nonEmpty = matrix.filter((r) => r.some((cell) => String(cell).trim() !== ''));
      if (nonEmpty.length === 0) continue;

      const headers = (nonEmpty[0] ?? []).map((h, i) => String(h || `Col ${i + 1}`));
      const rows = nonEmpty.slice(1);
      previews.push({
        sheetName,
        headers,
        rows,
        totalRowCount: rows.length,
      });

      this.trySyncMetricsFromSheet(sheetName, headers, rows);
    }

    this.importedSheets.set(previews);
    this.activeImportedSheetIdx.set(0);

    const now = new Date();
    const hh = now.getHours().toString().padStart(2, '0');
    const mm = now.getMinutes().toString().padStart(2, '0');
    this.kpiSummary.update((prev) => ({
      ...prev,
      lastSyncedLabel: `Sincronizado ${hh}:${mm} · ${previews.length} pestañas`,
      sourceName,
    }));
  }

  private parseSmartNumber(raw: unknown): number {
    if (typeof raw === 'number') {
      return Number.isFinite(raw) ? raw : 0;
    }
    const text = String(raw ?? '')
      .trim()
      .replace(/[^\d.,-]/g, '');
    if (!text) return 0;

    const hasComma = text.includes(',');
    const hasDot = text.includes('.');

    if (hasComma && hasDot) {
      if (text.lastIndexOf(',') > text.lastIndexOf('.')) {
        // Colombian / European format: 4.973,96
        return Number(text.replace(/\./g, '').replace(',', '.')) || 0;
      }
      // US format: 4,973.96
      return Number(text.replace(/,/g, '')) || 0;
    }

    if (hasComma) {
      const parts = text.split(',');
      if (parts.length === 2 && parts[1].length <= 3) {
        return Number(text.replace(',', '.')) || 0;
      }
      return Number(text.replace(/,/g, '')) || 0;
    }

    return Number(text) || 0;
  }

  private trySyncMetricsFromSheet(
    sheetName: string,
    headers: string[],
    rows: (string | number)[][],
  ): void {
    const lowerName = sheetName.toLowerCase();
    const lowerHeaders = headers.map((h) => h.toLowerCase());
    const volCol = lowerHeaders.findIndex((h) => h.includes('concreto') || h.includes('volumen'));
    const steelCol = lowerHeaders.findIndex((h) => h.includes('acero') || h.includes('kg'));
    const areaCol = lowerHeaders.findIndex((h) => h.includes('area') || h.includes('área'));

    if (
      lowerName.includes('resumen') ||
      lowerName.includes('tenor') ||
      lowerName.includes('kpi') ||
      lowerName.includes('cantidad')
    ) {
      let sumVol = 0;
      let sumSteelKg = 0;
      let sumArea = 0;
      for (const r of rows) {
        const firstCell = String(r[0] ?? '').toLowerCase();
        if (firstCell.includes('total')) continue;
        if (volCol >= 0) sumVol += this.parseSmartNumber(r[volCol]);
        if (steelCol >= 0) sumSteelKg += this.parseSmartNumber(r[steelCol]);
        if (areaCol >= 0) sumArea += this.parseSmartNumber(r[areaCol]);
      }
      if (sumVol > 10 && sumSteelKg > 100) {
        const area = sumArea > 50 ? sumArea : this.kpiSummary().builtAreaM2;
        this.kpiSummary.update((prev) => ({
          ...prev,
          concreteVolumeM3: Number(sumVol.toFixed(2)),
          steelKg: Number(sumSteelKg.toFixed(2)),
          steelTons: Number((sumSteelKg / 1000).toFixed(2)),
          builtAreaM2: Number(area.toFixed(2)),
          avgRatioKgM3: Number((sumSteelKg / sumVol).toFixed(2)),
          avgSteelPerAreaKgM2: Number((sumSteelKg / area).toFixed(2)),
          avgConcretePerAreaM3M2: Number((sumVol / area).toFixed(4)),
        }));
      }
    }
  }

  exportMasterWorkbook(): void {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(this.masterChapters()),
      'Cantidades_Maestras',
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(this.frentes()),
      'Sectorizacion_Frentes',
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(this.pileTypologies()),
      'Pilas_Tipologias',
    );
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(this.piles()), '40_Pilas');
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(this.vigaTypologies()),
      'Vigas_Tipologias',
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(this.foundationBeams()),
      '44_Vigas_VF',
    );
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(this.walls()), '15_Muros');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(this.slabs()), '20_Losas');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(this.stairs()), '20_Escaleras');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(this.excavaciones()), 'Excavaciones');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(this.formaletaSummary()), 'Formaleta');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(this.meshes()), 'Mallas_D106_D84');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(this.bastones()), 'Bastones_Ganchos');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(this.tenores()), 'Tenores');
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(this.normalizedRendimientos()),
      'Rendimientos_20Niv',
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(this.rebarDiameters()),
      'Suministros_Aceros',
    );
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(this.siteStocks()), 'Stocks_3Dias');
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(this.frontSuppliesPlus5()),
      'Frentes_Mas5',
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(this.rawMaterials()),
      'Materia_Prima_Concreto',
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(this.plantSchedule()),
      'Cronograma_Planta',
    );
    XLSX.writeFile(wb, 'SONORA_MONTANA_TORRE1_MAESTRO.xlsx');
  }

  resetDemoMetrics(): void {
    this.kpiSummary.set({ ...INITIAL_GLOBAL_KPI });
    this.areaBaseMode.set('habitable');
    this.importedSheets.set([]);
    this.syncStatus.set('idle');
    this.syncMessage.set('');
  }
}
