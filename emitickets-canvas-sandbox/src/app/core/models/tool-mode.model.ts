export type ToolMode =
  | 'select'
  | 'calibrate'
  | 'row'
  | 'table'
  | 'structure'
  | 'duplicate'
  | 'grid';

export type DesignerLifecycle =
  | 'EMPTY'
  | 'IMAGE_LOADED'
  | 'CALIBRATION_REQUIRED'
  | 'CALIBRATED'
  | 'EDITING';

export type NumberingMode = 'consecutive' | 'odd' | 'even';
