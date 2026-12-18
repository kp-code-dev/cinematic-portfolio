import * as THREE from 'three';
import opentype from 'opentype.js';
import { assetManager, ASSET_PRIORITY } from './AssetManager.js';

/**
 * Load an OpenType (.otf/.ttf) font from a URL via centralized AssetManager.
 * @param {string} url
 * @returns {Promise<opentype.Font>}
 */
export async function loadOpenTypeFont(url) {
  const id = `font:${url}`;
  assetManager.register({
    id,
    url,
    type: 'font',
    priority: ASSET_PRIORITY.CRITICAL,
    critical: true,
    timeoutMs: 10000,
    retries: 1,
  });

  return assetManager.load(id, async (signal, onBytes) => {
    const response = await fetch(url, { signal });
    if (!response.ok) {
      const err = new Error(`HTTP ${response.status} while fetching font at ${url}`);
      err.permanent = response.status === 404;
      throw err;
    }
    const buffer = await response.arrayBuffer();
    onBytes(buffer.byteLength);
    const font = opentype.parse(buffer);
    if (!font || !font.unitsPerEm) {
      throw new Error(`Invalid OpenType font parsed from ${url}`);
    }
    return font;
  });
}

/**
 * Validate a Three.js BufferGeometry for non-empty positions, finite values,
 * bounding box, and normals.
 * @param {THREE.BufferGeometry} geo
 * @param {string} label
 * @returns {THREE.Box3}
 */
export function validateGeometry(geo, label) {
  const pos = geo.attributes.position;
  if (!pos || pos.count === 0) {
    throw new Error(`Geometry "${label}" has empty position attribute`);
  }
  const arr = pos.array;
  for (let i = 0; i < arr.length; i++) {
    if (!Number.isFinite(arr[i])) {
      throw new Error(`Geometry "${label}" contains non-finite vertex coordinate at index ${i}`);
    }
  }
  if (!geo.attributes.normal) {
    geo.computeVertexNormals();
  }
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  const box = geo.boundingBox;
  if (
    !box ||
    !Number.isFinite(box.min.x) ||
    !Number.isFinite(box.max.x) ||
    !Number.isFinite(box.min.y) ||
    !Number.isFinite(box.max.y) ||
    !Number.isFinite(box.min.z) ||
    !Number.isFinite(box.max.z)
  ) {
    throw new Error(`Geometry "${label}" has invalid bounding box`);
  }
  return box;
}

/**
 * Compute signed area of a 2D polygon (positive = CCW, negative = CW).
 * @param {THREE.Vector2[]} pts
 * @returns {number}
 */
function signedArea(pts) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += a.x * b.y - b.x * a.y;
  }
  return area * 0.5;
}

/**
 * Ray-casting point-in-polygon test.
 * @param {THREE.Vector2} p
 * @param {THREE.Vector2[]} poly
 * @returns {boolean}
 */
function pointInPolygon(p, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    const intersect =
      yi > p.y !== yj > p.y &&
      p.x < ((xj - xi) * (p.y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Convert an opentype.Path into an array of closed THREE.Path contours,
 * sampled into 2D polygons for reliable containment/winding classification.
 * @param {opentype.Path} otPath
 * @param {number} curveSegments
 * @returns {{ path: THREE.Path, points: THREE.Vector2[], area: number }[]}
 */
function extractContours(otPath, curveSegments = 16) {
  const contours = [];
  let current = null;

  const finalizeCurrent = () => {
    if (!current) return;
    current.closePath();
    const pts = current.getPoints(curveSegments);
    if (pts.length >= 3) {
      const area = signedArea(pts);
      if (Math.abs(area) > 1e-5) {
        contours.push({ path: current, points: pts, area });
      }
    }
    current = null;
  };

  for (const cmd of otPath.commands) {
    if (cmd.type === 'M') {
      finalizeCurrent();
      current = new THREE.Path();
      current.moveTo(cmd.x, cmd.y);
    } else if (cmd.type === 'L' && current) {
      current.lineTo(cmd.x, cmd.y);
    } else if (cmd.type === 'Q' && current) {
      current.quadraticCurveTo(cmd.x1, cmd.y1, cmd.x, cmd.y);
    } else if (cmd.type === 'C' && current) {
      current.bezierCurveTo(cmd.x1, cmd.y1, cmd.x2, cmd.y2, cmd.x, cmd.y);
    } else if (cmd.type === 'Z' && current) {
      finalizeCurrent();
    }
  }
  finalizeCurrent();

  return contours;
}

/**
 * Sample a THREE.Path cleanly: keep exact endpoints for LineCurves (no redundant
 * collinear subdivisions that can break bevels on sharp corners like 'E'), and
 * sample curved segments smoothly. Deduplicates consecutive identical points.
 * @param {THREE.Path} path
 * @param {number} curveSegments
 * @returns {THREE.Vector2[]}
 */
export function sampleCleanPoints(path, curveSegments = 16) {
  const pts = [];
  const pushUnique = (v) => {
    if (pts.length === 0 || pts[pts.length - 1].distanceToSquared(v) > 1e-10) {
      pts.push(v.clone());
    }
  };

  for (const c of path.curves) {
    if (c.isLineCurve) {
      pushUnique(c.v1);
      pushUnique(c.v2);
    } else {
      const segPts = c.getPoints(curveSegments);
      for (const p of segPts) {
        pushUnique(p);
      }
    }
  }

  if (pts.length > 1 && pts[0].distanceToSquared(pts[pts.length - 1]) < 1e-10) {
    pts.pop();
  }
  return pts;
}

function segmentsIntersect(a1, a2, b1, b2) {
  const ccw = (p1, p2, p3) => (p3.y - p1.y) * (p2.x - p1.x) > (p2.y - p1.y) * (p3.x - p1.x);
  return ccw(a1, b1, b2) !== ccw(a2, b1, b2) && ccw(a1, a2, b1) !== ccw(a1, a2, b2);
}

/**
 * Validate that no two cutout polygons intersect each other.
 * @param {THREE.Vector2[][]} polys
 * @param {string} label
 */
export function validateNoPolygonIntersections(polys, label) {
  for (let i = 0; i < polys.length; i++) {
    for (let j = i + 1; j < polys.length; j++) {
      const pA = polys[i];
      const pB = polys[j];
      for (let ia = 0; ia < pA.length; ia++) {
        const a1 = pA[ia];
        const a2 = pA[(ia + 1) % pA.length];
        for (let ib = 0; ib < pB.length; ib++) {
          const b1 = pB[ib];
          const b2 = pB[(ib + 1) % pB.length];
          if (segmentsIntersect(a1, a2, b1, b2)) {
            throw new Error(`Contour intersection detected in "${label}" between glyph ${i} and ${j}`);
          }
        }
      }
    }
  }
}

/**
 * Apply the calibrated 5-stop vertical brushed stainless-steel gradient
 * (#B9BDBB top -> #A6AEAC -> #929C9B center -> #7E8989 -> #687576 bottom)
 * as linear vertex colors across a geometry spanning [-halfHeight, +halfHeight].
 *
 * @param {THREE.BufferGeometry} geo
 * @param {number} halfHeight
 * @param {number} yOffset
 */
export function applyVerticalMetallicGradient(geo, halfHeight, yOffset = 0) {
  const stops = [
    { t: 0.0, col: new THREE.Color('#687576') },
    { t: 0.25, col: new THREE.Color('#7E8989') },
    { t: 0.5, col: new THREE.Color('#929C9B') },
    { t: 0.75, col: new THREE.Color('#A6AEAC') },
    { t: 1.0, col: new THREE.Color('#B9BDBB') },
  ];

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const worldY = pos.getY(i) + yOffset;
    const t = Math.max(0, Math.min(1, (worldY + halfHeight) / (2 * halfHeight)));

    let idx = 0;
    while (idx < stops.length - 2 && t > stops[idx + 1].t) {
      idx++;
    }
    const s0 = stops[idx];
    const s1 = stops[idx + 1];
    const localT = (t - s0.t) / Math.max(1e-6, s1.t - s0.t);
    tmp.copy(s0.col).lerp(s1.col, localT);

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

/**
 * Build a glyph's outer shapes and inner hole paths using containment depth.
 * Depth 0 = outer solid contour, Depth 1 = hole (e.g. A triangle, P/O/R loop).
 * @param {opentype.Path} otPath
 * @param {number} curveSegments
 * @returns {{ outers: THREE.Path[], holes: THREE.Path[] }}
 */
function classifyGlyphContours(otPath, curveSegments = 16) {
  const contours = extractContours(otPath, curveSegments);
  const outers = [];
  const holes = [];

  for (let i = 0; i < contours.length; i++) {
    let depth = 0;
    const testPt = contours[i].points[0];
    for (let j = 0; j < contours.length; j++) {
      if (i === j) continue;
      if (
        Math.abs(contours[j].area) > Math.abs(contours[i].area) &&
        pointInPolygon(testPt, contours[j].points)
      ) {
        depth++;
      }
    }
    if (depth % 2 === 0) {
      outers.push(contours[i].path);
    } else {
      holes.push(contours[i].path);
    }
  }

  return { outers, holes };
}

/**
 * Ensure a THREE.Path has the desired winding (CCW = true, CW = false).
 * @param {THREE.Path} path
 * @param {boolean} wantCCW
 * @returns {THREE.Path}
 */
function ensureWinding(path, wantCCW) {
  const pts = path.getPoints(16);
  const isCCW = signedArea(pts) > 0;
  if (isCCW === wantCCW) return path;

  const reversed = new THREE.Path();
  const curves = path.curves.slice().reverse();
  if (curves.length === 0) return path;

  const firstEnd = curves[0].getPoint(1);
  reversed.moveTo(firstEnd.x, firstEnd.y);

  for (const c of curves) {
    if (c.isLineCurve) {
      reversed.lineTo(c.v1.x, c.v1.y);
    } else if (c.isQuadraticBezierCurve) {
      reversed.quadraticCurveTo(c.v1.x, c.v1.y, c.v0.x, c.v0.y);
    } else if (c.isCubicBezierCurve) {
      reversed.bezierCurveTo(c.v2.x, c.v2.y, c.v1.x, c.v1.y, c.v0.x, c.v0.y);
    }
  }
  reversed.closePath();
  return reversed;
}

/**
 * Compute horizontal glyph placements for a string with custom letter-spacing.
 * @param {opentype.Font} font
 * @param {string} text
 * @param {number} fontSize
 * @param {number} letterSpacingEm - Extra spacing in em units (can be negative for tight tracking)
 * @returns {{ glyphs: { glyph: opentype.Glyph, x: number, path: opentype.Path }[], totalWidth: number, minX: number, maxX: number, minY: number, maxY: number }}
 */
export function layoutTextGlyphs(font, text, fontSize, letterSpacingEm = 0) {
  const scale = fontSize / font.unitsPerEm;
  const letterSpacingPx = letterSpacingEm * fontSize;
  const glyphs = [];
  let cursorX = 0;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const glyph = font.charToGlyph(ch);
    // opentype.js getPath uses Y-down by default; flip Y by passing -fontSize?
    // Actually opentype.js: glyph.getPath(x, y, fontSize) has y increasing downward unless we invert.
    // Let's build path at (0, 0) and flip Y manually so Y points UP in Three.js!
    const rawPath = glyph.getPath(0, 0, fontSize);
    const flippedPath = new opentype.Path();
    for (const cmd of rawPath.commands) {
      const nc = { type: cmd.type };
      if ('x' in cmd) nc.x = cmd.x + cursorX;
      if ('y' in cmd) nc.y = -cmd.y;
      if ('x1' in cmd) nc.x1 = cmd.x1 + cursorX;
      if ('y1' in cmd) nc.y1 = -cmd.y1;
      if ('x2' in cmd) nc.x2 = cmd.x2 + cursorX;
      if ('y2' in cmd) nc.y2 = -cmd.y2;
      flippedPath.commands.push(nc);
    }

    const bb = flippedPath.getBoundingBox();
    if (bb.x1 < bb.x2 && bb.y1 < bb.y2) {
      minX = Math.min(minX, bb.x1);
      maxX = Math.max(maxX, bb.x2);
      minY = Math.min(minY, bb.y1);
      maxY = Math.max(maxY, bb.y2);
    }

    glyphs.push({ glyph, x: cursorX, path: flippedPath });

    const adv = (glyph.advanceWidth || 0) * scale;
    const kern =
      i < text.length - 1
        ? font.getKerningValue(glyph, font.charToGlyph(text[i + 1])) * scale
        : 0;
    cursorX += adv + kern + (i < text.length - 1 ? letterSpacingPx : 0);
  }

  return {
    glyphs,
    totalWidth: maxX - minX,
    minX,
    maxX,
    minY,
    maxY,
  };
}

/**
 * Create solid extruded 3D text shapes (with proper holes for O, R, etc.),
 * centered around (0, 0) in X and Y.
 * @param {opentype.Font} font
 * @param {string} text
 * @param {number} fontSize
 * @param {number} letterSpacingEm
 * @returns {{ shapes: THREE.Shape[], width: number, height: number }}
 */
export function createSolidTextShapes(font, text, fontSize, letterSpacingEm = 0) {
  const layout = layoutTextGlyphs(font, text, fontSize, letterSpacingEm);
  const offsetX = -(layout.minX + layout.maxX) * 0.5;
  const offsetY = -(layout.minY + layout.maxY) * 0.5;

  const shapes = [];

  for (const item of layout.glyphs) {
    const { outers, holes } = classifyGlyphContours(item.path, 16);

    for (const outer of outers) {
      const ccwOuter = ensureWinding(outer, true);
      const shape = new THREE.Shape(
        sampleCleanPoints(ccwOuter, 16).map((p) => new THREE.Vector2(p.x + offsetX, p.y + offsetY))
      );

      for (const hole of holes) {
        const cwHole = ensureWinding(hole, false);
        const holePath = new THREE.Path(
          sampleCleanPoints(cwHole, 16).map((p) => new THREE.Vector2(p.x + offsetX, p.y + offsetY))
        );
        shape.holes.push(holePath);
      }

      shapes.push(shape);
    }
  }

  return {
    shapes,
    width: layout.maxX - layout.minX,
    height: layout.maxY - layout.minY,
  };
}

/**
 * Create per-letter shapes centered around each letter's own local X center
 * (while preserving overall text centering) so letters can rotate/swing individually.
 * @param {opentype.Font} font
 * @param {string} text
 * @param {number} fontSize
 * @param {number} letterSpacingEm
 * @returns {{ letters: { char: string, shapes: THREE.Shape[], centerX: number }[], width: number, height: number }}
 */
export function createSolidTextLetterGroups(font, text, fontSize, letterSpacingEm = 0) {
  const layout = layoutTextGlyphs(font, text, fontSize, letterSpacingEm);
  const offsetX = -(layout.minX + layout.maxX) * 0.5;
  const offsetY = -(layout.minY + layout.maxY) * 0.5;

  const letters = [];

  for (let i = 0; i < layout.glyphs.length; i++) {
    const item = layout.glyphs[i];
    const ch = text[i];
    const bb = item.path.getBoundingBox();
    const letterCenterX = (bb.x1 + bb.x2) * 0.5 + offsetX;

    const { outers, holes } = classifyGlyphContours(item.path, 16);
    const shapes = [];

    for (const outer of outers) {
      const ccwOuter = ensureWinding(outer, true);
      const shape = new THREE.Shape(
        sampleCleanPoints(ccwOuter, 16).map(
          (p) => new THREE.Vector2(p.x + offsetX - letterCenterX, p.y + offsetY)
        )
      );

      for (const hole of holes) {
        const cwHole = ensureWinding(hole, false);
        const holePath = new THREE.Path(
          sampleCleanPoints(cwHole, 16).map(
            (p) => new THREE.Vector2(p.x + offsetX - letterCenterX, p.y + offsetY)
          )
        );
        shape.holes.push(holePath);
      }

      shapes.push(shape);
    }

    if (shapes.length > 0) {
      letters.push({ char: ch, shapes, centerX: letterCenterX });
    }
  }

  return {
    letters,
    width: layout.maxX - layout.minX,
    height: layout.maxY - layout.minY,
  };
}

/**
 * Create a rectangular plate THREE.Shape with text cut completely through as negative space,
 * plus separate island THREE.Shapes for internal contours (e.g., inside A, P, R, O).
 * Centered around (0, 0) in X and Y.
 *
 * @param {opentype.Font} font
 * @param {string} text
 * @param {number} fontSize
 * @param {number} letterSpacingEm
 * @param {number} paddingX
 * @param {number} paddingY
 * @returns {{ plateShape: THREE.Shape, islandShapes: THREE.Shape[], cutoutOutlines: THREE.Path[], width: number, height: number }}
 */
export function createCutoutPlateShapes(
  font,
  text,
  fontSize,
  letterSpacingEm = -0.04,
  paddingX = 0.16,
  paddingY = 0.18
) {
  const layout = layoutTextGlyphs(font, text, fontSize, letterSpacingEm);
  const textWidth = layout.maxX - layout.minX;
  const textHeight = layout.maxY - layout.minY;

  const plateWidth = textWidth + paddingX * 2;
  const plateHeight = textHeight + paddingY * 2;

  const hw = plateWidth * 0.5;
  const hh = plateHeight * 0.5;

  // Counter-clockwise outer rectangle
  const plateShape = new THREE.Shape();
  plateShape.moveTo(-hw, -hh);
  plateShape.lineTo(hw, -hh);
  plateShape.lineTo(hw, hh);
  plateShape.lineTo(-hw, hh);
  plateShape.closePath();

  const offsetX = -(layout.minX + layout.maxX) * 0.5;
  const offsetY = -(layout.minY + layout.maxY) * 0.5;

  const islandShapes = [];
  const cutoutOutlines = [];

  for (const item of layout.glyphs) {
    const { outers, holes } = classifyGlyphContours(item.path, 16);

    // Each outer glyph contour becomes a CW hole in the metal plate
    for (const outer of outers) {
      const cwHole = ensureWinding(outer, false);
      const pts = sampleCleanPoints(cwHole, 16).map((p) => new THREE.Vector2(p.x + offsetX, p.y + offsetY));
      const holePath = new THREE.Path(pts);
      plateShape.holes.push(holePath);
      cutoutOutlines.push(holePath);
    }

    // Each internal contour (island inside A, P, etc.) becomes a solid CCW shape
    for (const hole of holes) {
      const ccwIsland = ensureWinding(hole, true);
      const pts = sampleCleanPoints(ccwIsland, 16).map((p) => new THREE.Vector2(p.x + offsetX, p.y + offsetY));
      islandShapes.push(new THREE.Shape(pts));
    }
  }

  validateNoPolygonIntersections(
    cutoutOutlines.map((p) => sampleCleanPoints(p, 12)),
    text
  );

  return {
    plateShape,
    islandShapes,
    cutoutOutlines,
    width: plateWidth,
    height: plateHeight,
  };
}

/**
 * Shortest distance from point (px, py) to 2D line segment (ax, ay)-(bx, by).
 */
function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-10) return Math.hypot(px - ax, py - ay);
  let t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/**
 * Compute minimum 2D distance from (x, y) to all cutout and island polygon boundaries.
 * @param {number} x
 * @param {number} y
 * @param {THREE.Vector2[][]} cutoutPolys
 * @param {THREE.Vector2[][]} islandPolys
 * @returns {number}
 */
export function computeMinWallClearance(x, y, cutoutPolys, islandPolys) {
  let minDist = Infinity;
  const checkPoly = (pts) => {
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const d = distToSegment(x, y, a.x, a.y, b.x, b.y);
      if (d < minDist) minDist = d;
    }
  };
  for (const poly of cutoutPolys) checkPoly(poly);
  for (const poly of islandPolys) checkPoly(poly);
  return minDist;
}

/**
 * Find the (x, y) point inside the hollow KALPESH cutouts with maximum wall clearance.
 * @param {THREE.Path[]} cutoutOutlines
 * @param {THREE.Shape[]} islandShapes
 * @param {number} plateWidth
 * @param {number} plateHeight
 * @returns {{ x: number, y: number, clearance: number, cutoutPolys: THREE.Vector2[][], islandPolys: THREE.Vector2[][] }}
 */
export function findBestCorridorPoint(cutoutOutlines, islandShapes, plateWidth, plateHeight) {
  const cutoutPolys = cutoutOutlines.map((p) => p.getPoints(16));
  const islandPolys = islandShapes.map((s) => s.getPoints(16));

  let bestX = 0;
  let bestY = 0;
  let bestClearance = 0;

  const cols = 120;
  const rows = 48;
  const pt = new THREE.Vector2();

  for (let ix = 1; ix < cols; ix++) {
    const x = -plateWidth * 0.45 + (ix / cols) * (plateWidth * 0.9);
    for (let iy = 1; iy < rows; iy++) {
      const y = -plateHeight * 0.42 + (iy / rows) * (plateHeight * 0.84);
      pt.set(x, y);

      let insideCutout = false;
      for (const poly of cutoutPolys) {
        if (pointInPolygon(pt, poly)) {
          insideCutout = true;
          break;
        }
      }
      if (!insideCutout) continue;

      let insideIsland = false;
      for (const poly of islandPolys) {
        if (pointInPolygon(pt, poly)) {
          insideIsland = true;
          break;
        }
      }
      if (insideIsland) continue;

      const clearance = computeMinWallClearance(x, y, cutoutPolys, islandPolys);
      if (clearance > bestClearance) {
        bestClearance = clearance;
        bestX = x;
        bestY = y;
      }
    }
  }

  return { x: bestX, y: bestY, clearance: bestClearance, cutoutPolys, islandPolys };
}

/**
 * Re-assign material groups on an extruded cutout plate so:
 * - Material 0: front/back caps + outer rectangular plate rim (brushed steel)
 * - Material 1: interior hollow letter cutout walls (corridor image shader)
 * Also computes aspect-preserving UVs on interior walls so images never stretch or distort.
 *
 * @param {THREE.BufferGeometry} geo - Non-indexed ExtrudeGeometry (extruded 0..depth)
 * @param {number} plateWidth
 * @param {number} plateHeight
 * @param {number} depth
 */
export function prepareCutoutPlateGeometry(geo, plateWidth, plateHeight, depth) {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const count = pos.count;

  const hw = plateWidth * 0.5;
  const hh = plateHeight * 0.5;
  const eps = 0.03;

  // ExtrudeGeometry creates non-indexed triangles: [0..capVerts) = caps, [capVerts..count) = side walls
  const wallGroup = geo.groups[1];
  const wallStart = wallGroup ? wallGroup.start : 0;
  const wallEnd = wallGroup ? wallGroup.start + wallGroup.count : count;

  const capVerts = [];
  const outerWallVerts = [];
  const innerWallVerts = [];

  // Re-order triangles into contiguous groups: group 0 (steel), group 1 (interior walls)
  const attrNames = Object.keys(geo.attributes);
  const copyTri = (targetArr, i0) => {
    for (let k = 0; k < 3; k++) {
      targetArr.push(i0 + k);
    }
  };

  for (let i = 0; i < count; i += 3) {
    if (i < wallStart || i >= wallEnd) {
      copyTri(capVerts, i);
      continue;
    }

    // Check if triangle lies on the outer rectangular plate boundary
    const x0 = pos.getX(i), y0 = pos.getY(i);
    const x1 = pos.getX(i + 1), y1 = pos.getY(i + 1);
    const x2 = pos.getX(i + 2), y2 = pos.getY(i + 2);

    const onOuterX =
      (Math.abs(Math.abs(x0) - hw) < eps && Math.abs(Math.abs(x1) - hw) < eps && Math.abs(Math.abs(x2) - hw) < eps);
    const onOuterY =
      (Math.abs(Math.abs(y0) - hh) < eps && Math.abs(Math.abs(y1) - hh) < eps && Math.abs(Math.abs(y2) - hh) < eps);

    if (onOuterX || onOuterY) {
      copyTri(outerWallVerts, i);
    } else {
      copyTri(innerWallVerts, i);
    }
  }

  const steelIndices = [...capVerts, ...outerWallVerts];
  const allOrder = [...steelIndices, ...innerWallVerts];

  // Rebuild attribute arrays in grouped order
  for (const name of attrNames) {
    const attr = geo.attributes[name];
    const itemSize = attr.itemSize;
    const newArr = new attr.array.constructor(allOrder.length * itemSize);
    for (let dst = 0; dst < allOrder.length; dst++) {
      const src = allOrder[dst];
      for (let c = 0; c < itemSize; c++) {
        newArr[dst * itemSize + c] = attr.array[src * itemSize + c];
      }
    }
    geo.setAttribute(name, new THREE.BufferAttribute(newArr, itemSize));
  }

  // Compute aspect-preserving planar/depth UVs for interior walls
  const newPos = geo.attributes.position;
  const newUv = geo.attributes.uv;
  const innerStart = steelIndices.length;

  for (let i = innerStart; i < allOrder.length; i++) {
    const x = newPos.getX(i);
    const y = newPos.getY(i);
    const z = newPos.getZ(i);

    // Map wall coordinate (x + y) and depth z to 1:1 physical aspect ratio
    // Each tile spans `depth` units in Z and `depth` units along (x + y)
    const u = ((x + y) / depth) * 0.65 + 0.5;
    const v = Math.max(0, Math.min(1, z / depth));
    newUv.setXY(i, u, v);
  }
  newUv.needsUpdate = true;

  geo.clearGroups();
  geo.addGroup(0, steelIndices.length, 0);
  geo.addGroup(innerStart, innerWallVerts.length, 1);
}

