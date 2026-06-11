import { Component } from '@angular/core';
import { Observable } from 'rxjs';
import { ToolMode } from '../../../../core/models';
import { DesignerStore } from '../../state/designer.store';

interface ToolDef {
  mode: ToolMode;
  label: string;
  icon: string;
  requiresCalibration?: boolean;
}

@Component({
  selector: 'app-toolbar',
  templateUrl: './toolbar.component.html',
  styleUrls: ['./toolbar.component.scss'],
})
export class ToolbarComponent {
  readonly tools: ToolDef[] = [
    { mode: 'select', label: 'Seleccionar', icon: '↖' },
    { mode: 'calibrate', label: 'Calibrar', icon: '📏' },
    { mode: 'row', label: 'Fila', icon: '〰', requiresCalibration: true },
    { mode: 'table', label: 'Mesa', icon: '◎', requiresCalibration: true },
    { mode: 'structure', label: 'Polígono', icon: '⬡', requiresCalibration: true },
    { mode: 'duplicate', label: 'Duplicar', icon: '⧉', requiresCalibration: true },
    { mode: 'grid', label: 'Rejilla', icon: '▦', requiresCalibration: true },
  ];

  readonly activeTool$: Observable<ToolMode>;
  readonly isCalibrated$: Observable<boolean>;

  constructor(public readonly store: DesignerStore) {
    this.activeTool$ = this.store.toolModeChanges$;
    this.isCalibrated$ = this.store.isCalibrated$;
  }

  isDisabled(tool: ToolDef, calibrated: boolean): boolean {
    return !!tool.requiresCalibration && !calibrated;
  }

  selectTool(mode: ToolMode, calibrated: boolean, tool: ToolDef): void {
    if (this.isDisabled(tool, calibrated)) {
      return;
    }
    this.store.setToolMode(mode);
  }
}
