import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { StructuralStoreService } from '../services/structural-store.service';

@Component({
  selector: 'app-sync-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule],
  template: `
    @if (store.syncModalOpen()) {
      <div
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sync-modal-title"
      >
        <div
          class="w-full max-w-4xl max-h-[90vh] flex flex-col bg-slate-900 border border-slate-800 rounded-xl shadow-xl overflow-hidden"
        >
          <div class="flex items-center justify-between px-6 py-4 border-b border-slate-800">
            <div>
              <h2 id="sync-modal-title" class="text-base font-semibold text-slate-100">
                Sincronizar Excel Maestro
              </h2>
              <p class="text-xs text-slate-400 mt-0.5">
                Fuente actual: {{ store.kpiSummary().sourceName }} · {{ store.kpiSummary().lastSyncedLabel }}
              </p>
            </div>
            <button
              type="button"
              (click)="store.closeSyncModal()"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <mat-icon class="!text-base !w-4 !h-4">close</mat-icon>
              <span>Cerrar</span>
            </button>
          </div>

          <div class="p-6 overflow-y-auto space-y-6">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div class="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-3">
                <h3 class="text-sm font-semibold text-slate-100">
                  Cargar Archivo Local (.xlsx / .csv)
                </h3>
                <p class="text-xs text-slate-400 leading-relaxed">
                  Procesa todas las pestañas de <span class="font-mono text-slate-200">CANTIDADES__31ccc25d</span> / <span class="font-mono text-slate-200">SONORA_MONTANA_TORRE1_MAESTRO.xlsx</span> sin recorte ni omisión de filas.
                </p>
                <label
                  class="flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  <mat-icon class="!text-base !w-4 !h-4">upload_file</mat-icon>
                  <span>Seleccionar Excel Maestro</span>
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    (change)="onFileSelected($event)"
                    class="sr-only"
                  />
                </label>
              </div>

              <div class="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-3">
                <h3 class="text-sm font-semibold text-slate-100">
                  Conexión en Vivo (Google Sheets CSV)
                </h3>
                <p class="text-xs text-slate-400 leading-relaxed">
                  Pega el enlace público de Google Sheets o un archivo CSV publicado (soporta decimales <span class="font-mono text-slate-200">4.973,96</span> o <span class="font-mono text-slate-200">4973.96</span>).
                </p>
                <div class="flex gap-2">
                  <input
                    type="url"
                    [formControl]="sheetsUrlControl"
                    placeholder="https://docs.google.com/spreadsheets/d/..."
                    class="flex-1 min-w-0 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    (click)="connectUrl()"
                    class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    <mat-icon class="!text-base !w-4 !h-4">sync</mat-icon>
                    <span>Conectar</span>
                  </button>
                </div>
              </div>
            </div>

            @if (store.syncStatus() !== 'idle') {
              <div
                class="px-4 py-3 rounded-lg border text-xs flex items-center justify-between gap-4"
                [class]="
                  store.syncStatus() === 'error'
                    ? 'bg-red-950/40 border-red-800 text-red-200'
                    : store.syncStatus() === 'synced'
                      ? 'bg-emerald-950/40 border-emerald-800 text-emerald-200'
                      : 'bg-blue-950/40 border-blue-800 text-blue-200'
                "
              >
                <span>{{ store.syncMessage() }}</span>
                @if (store.syncStatus() === 'synced') {
                  <button
                    type="button"
                    (click)="store.resetDemoMetrics()"
                    class="text-xs underline text-slate-300 hover:text-white whitespace-nowrap shrink-0"
                  >
                    Restaurar Base
                  </button>
                }
              </div>
            }

            <div class="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
              <div class="text-xs text-slate-400">
                Descarga la plantilla reconciliada Sonora Montana con 20 pestañas (40 pilas, 44 vigas VF, 15 muros, 20 losas, 20 escaleras y suministros +5%).
              </div>
              <button
                type="button"
                (click)="store.exportMasterWorkbook()"
                class="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-100 transition-colors whitespace-nowrap shrink-0"
              >
                <mat-icon class="!text-base !w-4 !h-4">download</mat-icon>
                <span>Exportar SONORA_MONTANA (.xlsx)</span>
              </button>
            </div>

            @if (store.importedSheets().length > 0) {
              <div class="space-y-3 pt-2 border-t border-slate-800">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <h3 class="text-sm font-semibold text-slate-100">
                    Pestañas Sincronizadas ({{ store.importedSheets().length }} hojas completas)
                  </h3>
                  <div class="flex flex-wrap gap-1.5">
                    @for (sheet of store.importedSheets(); track sheet.sheetName; let i = $index) {
                      <button
                        type="button"
                        (click)="store.activeImportedSheetIdx.set(i)"
                        class="px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                        [class]="
                          store.activeImportedSheetIdx() === i
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        "
                      >
                        {{ sheet.sheetName }} ({{ sheet.totalRowCount }})
                      </button>
                    }
                  </div>
                </div>

                @let currentSheet = store.importedSheets()[store.activeImportedSheetIdx()];
                @if (currentSheet) {
                  <div class="border border-slate-800 rounded-lg overflow-auto max-h-72 bg-slate-950">
                    <table class="w-full text-xs border-collapse">
                      <thead class="bg-slate-900 sticky top-0 text-slate-300">
                        <tr>
                          @for (col of currentSheet.headers; track $index) {
                            <th class="py-2 px-3 text-left font-semibold border-b border-slate-800 whitespace-nowrap">
                              {{ col }}
                            </th>
                          }
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-slate-800/70">
                        @for (row of currentSheet.rows; track $index) {
                          <tr class="hover:bg-slate-900/60">
                            @for (cell of row; track $index) {
                              <td class="py-1.5 px-3 text-slate-300 font-mono whitespace-nowrap">
                                {{ cell }}
                              </td>
                            }
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                }
              </div>
            }
          </div>
        </div>
      </div>
    }
  `,
})
export class SyncModal {
  readonly store = inject(StructuralStoreService);
  readonly sheetsUrlControl = new FormControl<string>('', { nonNullable: true });

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      void this.store.syncFromLocalFile(file);
      input.value = '';
    }
  }

  connectUrl(): void {
    void this.store.syncFromGoogleSheetsUrl(this.sheetsUrlControl.value);
  }
}
