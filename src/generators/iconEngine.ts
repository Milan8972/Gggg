import { IconGlyph, SurveyButtonDef } from '../types/surveypro';
import { SURVEY_BUTTONS } from '../data/catalog';

export interface RenderedIconSet {
  iconKey: string;
  category: SurveyButtonDef['iconCategory'];
  dataUrl16: string;
  dataUrl32: string;
  bytes16: Uint8Array;
  bytes32: Uint8Array;
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] || '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Draws crisp, pixel-aligned AutoCAD engineering icons onto an HTML5 Canvas
 * scaled cleanly for both 16x16 and 32x32 binary PNG outputs.
 */
function drawGlyph(
  ctx: CanvasRenderingContext2D,
  glyph: IconGlyph,
  accent: string,
  size: number,
) {
  ctx.clearRect(0, 0, size, size);
  const s = size / 32;
  ctx.save();
  ctx.scale(s, s);

  // Subtle crisp tile backdrop with CAD drafting feel (keeps transparency at outer 1px)
  const r = 5;
  ctx.fillStyle = '#1E242D';
  ctx.strokeStyle = '#3B4657';
  ctx.lineWidth = size <= 16 ? 1.8 : 1.3;
  ctx.beginPath();
  ctx.moveTo(2 + r, 2);
  ctx.lineTo(30 - r, 2);
  ctx.quadraticCurveTo(30, 2, 30, 2 + r);
  ctx.lineTo(30, 30 - r);
  ctx.quadraticCurveTo(30, 30, 30 - r, 30);
  ctx.lineTo(2 + r, 30);
  ctx.quadraticCurveTo(2, 30, 2, 30 - r);
  ctx.lineTo(2, 2 + r);
  ctx.quadraticCurveTo(2, 2, 2 + r, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Accent corner marker
  ctx.fillStyle = accent;
  ctx.fillRect(25, 4, 3, 3);

  ctx.strokeStyle = '#E6EDF7';
  ctx.fillStyle = accent;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const sw = size <= 16 ? 2.6 : 2.0;
  ctx.lineWidth = sw;

  const drawCircle = (x: number, y: number, rad: number, fill?: boolean) => {
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    if (fill) ctx.fill();
    else ctx.stroke();
  };

  const line = (x1: number, y1: number, x2: number, y2: number, color?: string) => {
    if (color) ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };

  switch (glyph) {
    case 'compass':
    case 'about':
      drawCircle(16, 16, 9);
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(16, 7);
      ctx.lineTo(19, 16);
      ctx.lineTo(16, 14);
      ctx.lineTo(13, 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#E6EDF7';
      ctx.beginPath();
      ctx.moveTo(16, 25);
      ctx.lineTo(19, 16);
      ctx.lineTo(16, 18);
      ctx.lineTo(13, 16);
      ctx.closePath();
      ctx.fill();
      break;

    case 'crosshair':
    case 'coord_set':
      drawCircle(16, 16, 7);
      line(16, 5, 16, 27, accent);
      line(5, 16, 27, 16, accent);
      drawCircle(16, 16, 2.2, true);
      break;

    case 'point':
      line(16, 7, 16, 25, '#9FB0C8');
      line(7, 16, 25, 16, '#9FB0C8');
      ctx.fillStyle = accent;
      drawCircle(16, 16, 4.5, true);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.4;
      drawCircle(16, 16, 4.5);
      break;

    case 'distance':
      line(8, 22, 24, 10, accent);
      line(7, 18, 7, 25, '#E6EDF7');
      line(25, 7, 25, 14, '#E6EDF7');
      drawCircle(8, 22, 2.3, true);
      drawCircle(24, 10, 2.3, true);
      break;

    case 'area':
    case 'boundary':
      ctx.fillStyle = accent + '44';
      ctx.beginPath();
      ctx.moveTo(8, 23);
      ctx.lineTo(11, 10);
      ctx.lineTo(24, 8);
      ctx.lineTo(22, 22);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.stroke();
      ctx.fillStyle = '#E6EDF7';
      drawCircle(8, 23, 1.8, true);
      drawCircle(11, 10, 1.8, true);
      drawCircle(24, 8, 1.8, true);
      drawCircle(22, 22, 1.8, true);
      break;

    case 'settings':
    case 'units':
      drawCircle(16, 16, 5.2);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        line(
          16 + Math.cos(a) * 6.5,
          16 + Math.sin(a) * 6.5,
          16 + Math.cos(a) * 9.5,
          16 + Math.sin(a) * 9.5,
          accent,
        );
      }
      break;

    case 'bearing':
    case 'azimuth':
      line(16, 25, 16, 7, '#9FB0C8');
      line(16, 25, 25, 11, accent);
      ctx.strokeStyle = '#E6EDF7';
      ctx.beginPath();
      ctx.arc(16, 25, 10, -Math.PI / 2, -Math.PI / 3.1);
      ctx.stroke();
      ctx.fillStyle = '#E6EDF7';
      ctx.font = 'bold 8px sans-serif';
      ctx.fillText('N', 13, 12);
      break;

    case 'convert':
      line(7, 12, 23, 12, accent);
      line(19, 8, 23, 12, accent);
      line(19, 16, 23, 12, accent);
      line(25, 21, 9, 21, '#E6EDF7');
      line(13, 17, 9, 21, '#E6EDF7');
      line(13, 25, 9, 21, '#E6EDF7');
      break;

    case 'globe':
    case 'utm_set':
      drawCircle(16, 16, 9, false);
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.ellipse(16, 16, 4.2, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      line(7, 16, 25, 16, accent);
      line(9, 11, 23, 11, '#9FB0C8');
      line(9, 21, 23, 21, '#9FB0C8');
      break;

    case 'label':
    case 'text_set':
      ctx.strokeStyle = '#E6EDF7';
      ctx.beginPath();
      ctx.moveTo(8, 24);
      ctx.lineTo(13, 14);
      ctx.lineTo(25, 14);
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.fillRect(14, 8, 11, 4);
      drawCircle(8, 24, 2.2, true);
      break;

    case 'export_coords':
    case 'export_csv':
    case 'export_excel':
      ctx.strokeStyle = '#CBD5E1';
      ctx.strokeRect(7, 8, 12, 16);
      line(10, 12, 16, 12, '#94A3B8');
      line(10, 16, 16, 16, '#94A3B8');
      line(16, 19, 26, 19, accent);
      line(22, 15, 26, 19, accent);
      line(22, 23, 26, 19, accent);
      break;

    case 'import_csv':
    case 'import_excel':
      ctx.strokeStyle = '#CBD5E1';
      ctx.strokeRect(13, 8, 12, 16);
      line(16, 12, 22, 12, '#94A3B8');
      line(16, 16, 22, 16, '#94A3B8');
      line(6, 19, 16, 19, accent);
      line(12, 15, 16, 19, accent);
      line(12, 23, 16, 19, accent);
      break;

    case 'import_dxf':
    case 'export_dxf':
      ctx.strokeStyle = accent;
      ctx.strokeRect(7, 9, 18, 14);
      ctx.fillStyle = '#E6EDF7';
      ctx.font = 'bold 7px monospace';
      ctx.fillText('DXF', 9.5, 19);
      break;

    case 'export_kml':
    case 'export_kmz':
      drawCircle(16, 14, 7.5, false);
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(16, 14, 3, 0, Math.PI * 2);
      ctx.fill();
      line(16, 21.5, 16, 26, accent);
      line(12, 25.5, 20, 25.5, '#E6EDF7');
      break;

    case 'traverse':
    case 'bowditch':
    case 'transit':
      ctx.strokeStyle = glyph === 'bowditch' ? '#475569' : accent;
      ctx.beginPath();
      ctx.moveTo(7, 22);
      ctx.lineTo(13, 9);
      ctx.lineTo(25, 12);
      ctx.lineTo(22, 24);
      ctx.closePath();
      ctx.stroke();
      if (glyph !== 'traverse') {
        ctx.strokeStyle = accent;
        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        ctx.moveTo(8, 21);
        ctx.lineTo(14, 11);
        ctx.lineTo(24, 13);
        ctx.lineTo(21, 23);
        ctx.closePath();
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.fillStyle = '#E6EDF7';
      drawCircle(7, 22, 2, true);
      drawCircle(13, 9, 2, true);
      drawCircle(25, 12, 2, true);
      drawCircle(22, 24, 2, true);
      break;

    case 'level':
    case 'hi':
      line(6, 12, 26, 12, accent);
      line(11, 12, 11, 25, '#E6EDF7');
      ctx.fillStyle = '#E6EDF7';
      ctx.fillRect(18, 10, 4, 15);
      ctx.fillStyle = accent;
      ctx.fillRect(18, 14, 4, 3);
      ctx.fillRect(18, 20, 4, 3);
      break;

    case 'rl':
      line(7, 23, 25, 23, '#94A3B8');
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(16, 10);
      ctx.lineTo(22, 19);
      ctx.lineTo(10, 19);
      ctx.closePath();
      ctx.fill();
      line(7, 10, 25, 10, '#E6EDF7');
      break;

    case 'profile':
    case 'l_section':
    case 'road_profile':
      line(7, 24, 25, 24, '#64748B');
      line(7, 8, 7, 24, '#64748B');
      ctx.strokeStyle = '#94A3B8';
      ctx.beginPath();
      ctx.moveTo(7, 19);
      ctx.lineTo(12, 14);
      ctx.lineTo(18, 16);
      ctx.lineTo(25, 10);
      ctx.stroke();
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.moveTo(7, 21);
      ctx.lineTo(25, 12);
      ctx.stroke();
      break;

    case 'cross_section':
      line(6, 22, 26, 22, '#64748B');
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.moveTo(7, 19);
      ctx.lineTo(12, 12);
      ctx.lineTo(16, 11);
      ctx.lineTo(20, 12);
      ctx.lineTo(25, 19);
      ctx.stroke();
      line(16, 8, 16, 24, '#94A3B8');
      break;

    case 'offset':
    case 'offset_left':
    case 'offset_right':
      line(16, 7, 16, 25, '#E6EDF7');
      if (glyph !== 'offset_right') {
        line(10, 7, 10, 25, accent);
      }
      if (glyph !== 'offset_left') {
        line(22, 7, 22, 25, accent);
      }
      line(10, 16, 22, 16, '#94A3B8');
      break;

    case 'chainage':
    case 'station':
      line(6, 20, 26, 12, '#E6EDF7');
      line(9, 15, 12, 22, accent);
      line(15, 12, 18, 19, accent);
      line(21, 9, 24, 16, accent);
      break;

    case 'superelev':
      line(6, 23, 26, 23, '#64748B');
      ctx.strokeStyle = accent;
      ctx.lineWidth = sw + 0.6;
      ctx.beginPath();
      ctx.moveTo(7, 20);
      ctx.lineTo(25, 11);
      ctx.stroke();
      ctx.fillStyle = '#E6EDF7';
      ctx.fillRect(14, 11, 5, 3);
      break;

    case 'earthwork':
    case 'cut_fill':
      ctx.fillStyle = '#EF444466';
      ctx.beginPath();
      ctx.moveTo(7, 17);
      ctx.lineTo(13, 10);
      ctx.lineTo(17, 17);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#22C55E66';
      ctx.beginPath();
      ctx.moveTo(17, 17);
      ctx.lineTo(21, 24);
      ctx.lineTo(25, 17);
      ctx.closePath();
      ctx.fill();
      line(6, 17, 26, 17, '#E6EDF7');
      break;

    case 'volume':
    case 'quantity':
      ctx.strokeStyle = accent;
      ctx.strokeRect(9, 12, 11, 11);
      ctx.beginPath();
      ctx.moveTo(9, 12);
      ctx.lineTo(14, 8);
      ctx.lineTo(25, 8);
      ctx.lineTo(20, 12);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(25, 8);
      ctx.lineTo(25, 19);
      ctx.lineTo(20, 23);
      ctx.stroke();
      break;

    case 'join':
    case 'polyline':
      ctx.strokeStyle = '#94A3B8';
      line(7, 20, 14, 14);
      line(18, 14, 25, 9);
      ctx.strokeStyle = accent;
      line(12, 16, 20, 12);
      drawCircle(16, 14, 2.2, true);
      break;

    case 'layers':
    case 'layer_set':
      ctx.strokeStyle = '#94A3B8';
      ctx.beginPath();
      ctx.moveTo(16, 24);
      ctx.lineTo(25, 19);
      ctx.lineTo(16, 14);
      ctx.lineTo(7, 19);
      ctx.closePath();
      ctx.stroke();
      ctx.strokeStyle = accent;
      ctx.fillStyle = accent + '55';
      ctx.beginPath();
      ctx.moveTo(16, 18);
      ctx.lineTo(25, 13);
      ctx.lineTo(16, 8);
      ctx.lineTo(7, 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;

    case 'blocks':
      ctx.strokeStyle = accent;
      ctx.strokeRect(8, 8, 7, 7);
      ctx.strokeRect(17, 8, 7, 7);
      ctx.strokeRect(8, 17, 16, 7);
      break;

    case 'text_align':
      line(8, 7, 8, 25, accent);
      line(11, 10, 24, 10, '#E6EDF7');
      line(11, 16, 20, 16, '#E6EDF7');
      line(11, 22, 23, 22, '#E6EDF7');
      break;

    case 'auto_num':
    case 'renumber':
      ctx.fillStyle = '#E6EDF7';
      ctx.font = 'bold 9px monospace';
      ctx.fillText('1', 8, 15);
      ctx.fillStyle = accent;
      ctx.fillText('2', 14, 20);
      ctx.fillText('3', 20, 25);
      break;

    case 'duplicate':
      drawCircle(13, 15, 5.5, false);
      ctx.strokeStyle = accent;
      drawCircle(19, 17, 5.5, false);
      break;

    case 'cleanup':
      line(10, 24, 22, 8, '#E6EDF7');
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(16, 17);
      ctx.lineTo(25, 19);
      ctx.lineTo(21, 25);
      ctx.lineTo(12, 23);
      ctx.closePath();
      ctx.fill();
      break;

    case 'reload':
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.arc(16, 16, 8, -0.4, Math.PI * 1.45);
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(22, 7);
      ctx.lineTo(26, 13);
      ctx.lineTo(19, 13);
      ctx.closePath();
      ctx.fill();
      break;
  }

  ctx.restore();
}

const iconCache = new Map<string, RenderedIconSet>();

export function renderIconSet(btn: SurveyButtonDef): RenderedIconSet {
  const existing = iconCache.get(btn.iconKey);
  if (existing) return existing;

  const renderSize = (size: number): string => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      drawGlyph(ctx, btn.glyph, btn.accentHex, size);
    }
    return canvas.toDataURL('image/png');
  };

  const dataUrl16 = renderSize(16);
  const dataUrl32 = renderSize(32);

  const entry: RenderedIconSet = {
    iconKey: btn.iconKey,
    category: btn.iconCategory,
    dataUrl16,
    dataUrl32,
    bytes16: dataUrlToBytes(dataUrl16),
    bytes32: dataUrlToBytes(dataUrl32),
  };

  iconCache.set(btn.iconKey, entry);
  return entry;
}

export function buildAllIcons(): RenderedIconSet[] {
  return SURVEY_BUTTONS.map((btn) => renderIconSet(btn));
}
