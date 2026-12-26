export type IconCategory = 'Coordinate' | 'Survey' | 'Road' | 'Export';

export type RibbonTabId =
  | 'HOME'
  | 'COORDINATE'
  | 'SURVEY'
  | 'ROAD_ENGINEERING'
  | 'CAD_TOOLS'
  | 'IMPORT_EXPORT'
  | 'SETTINGS';

export type LispModuleFile =
  | 'SurveyPro_Main.lsp'
  | 'SurveyPro_Startup.lsp'
  | 'SurveyPro_Tools/Coordinate_Tools.lsp'
  | 'SurveyPro_Tools/Survey_Tools.lsp'
  | 'SurveyPro_Tools/Road_Engineering.lsp'
  | 'SurveyPro_Tools/CAD_Automation.lsp'
  | 'SurveyPro_Tools/Export_Import.lsp';

export type RibbonButtonSize = 'large' | 'small';

export type IconGlyph =
  | 'compass'
  | 'crosshair'
  | 'point'
  | 'distance'
  | 'area'
  | 'settings'
  | 'bearing'
  | 'azimuth'
  | 'convert'
  | 'globe'
  | 'label'
  | 'export_coords'
  | 'traverse'
  | 'bowditch'
  | 'transit'
  | 'level'
  | 'rl'
  | 'hi'
  | 'profile'
  | 'cross_section'
  | 'offset'
  | 'chainage'
  | 'station'
  | 'offset_left'
  | 'offset_right'
  | 'l_section'
  | 'road_profile'
  | 'superelev'
  | 'earthwork'
  | 'cut_fill'
  | 'volume'
  | 'quantity'
  | 'join'
  | 'polyline'
  | 'layers'
  | 'blocks'
  | 'text_align'
  | 'auto_num'
  | 'renumber'
  | 'duplicate'
  | 'boundary'
  | 'cleanup'
  | 'import_excel'
  | 'import_csv'
  | 'export_excel'
  | 'export_csv'
  | 'import_dxf'
  | 'export_dxf'
  | 'export_kml'
  | 'export_kmz'
  | 'units'
  | 'coord_set'
  | 'utm_set'
  | 'layer_set'
  | 'text_set'
  | 'reload'
  | 'about';

export interface SurveyButtonDef {
  id: string;
  label: string;
  shortLabel: string;
  panel: string;
  tab: RibbonTabId;
  size: RibbonButtonSize;
  command: string; // e.g. SP_DIST (defun c:SP_DIST ...)
  macro: string; // e.g. ^C^C^PSP_DIST
  shortcut?: string; // requested short alias e.g. PD
  safeShortcut?: string; // conflict-free alias e.g. SPPD
  tooltip: string;
  description: string;
  moduleFile: LispModuleFile;
  iconKey: string; // base filename without extension
  iconCategory: IconCategory;
  glyph: IconGlyph;
  accentHex: string;
  simulatorMode?: 'coord' | 'traverse' | 'level' | 'road' | 'earthwork' | 'export';
}

export interface RibbonPanelDef {
  id: string;
  title: string;
  tab: RibbonTabId;
  buttonIds: string[];
}

export interface RibbonTabDef {
  id: RibbonTabId;
  title: string;
  keyTip: string;
  panels: RibbonPanelDef[];
}

export interface NativeConflictInfo {
  alias: string;
  nativeCommand: string;
  severity: 'conflict' | 'caution' | 'safe';
  note: string;
}

export interface SurveyProConfig {
  workspaceName: string;
  utmZone: number;
  hemisphere: 'N' | 'S';
  datum: 'WGS84' | 'NAD83' | 'ETRS89';
  units: 'Meters';
  coordFormat: 'P,E,N,Z,D' | 'P,N,E,Z,D';
  decimalPlaces: number;
  layerPrefix: string;
  textHeight: number;
  pointMarkerSize: number;
  installPath: string;
  shortcutMode: 'safe' | 'requested';
  customAliases: Record<string, string>;
}

export interface GeneratedFile {
  path: string;
  content: string | Uint8Array;
  kind: 'lsp' | 'xml' | 'cuix' | 'mnu' | 'pgp' | 'scr' | 'ps1' | 'txt' | 'png' | 'pdf';
  sizeBytes: number;
  description: string;
}

export interface ValidationResult {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface SurveyPoint {
  p: string;
  e: number;
  n: number;
  z: number;
  d: string;
}
