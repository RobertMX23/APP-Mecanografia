/**
 * @adr ADR-0001, ADR-0002
 * @contract docs/arquitectura/estandar-ui-ux.md (UX-07: Guía animada de manos translúcidas SVG)
 * @nfr NFR-01 (0 dependencias externas, 100% SVG + GPU CSS, < 16 ms)
 */

import { For, Show, createMemo } from "solid-js";
import {
  createKeyboardLayoutService,
  type FingerId,
  type KeyGeometry,
  type PhysicalStandard
} from "@app-mecanografia/keyboard-layouts";

export interface HandGuideOverlayProps {
  readonly physicalStandard: () => PhysicalStandard;
  readonly targetCode: () => string | null;
  readonly needsShift: () => boolean;
  readonly visible: () => boolean;
}

interface Point {
  readonly x: number;
  readonly y: number;
}

interface FingerSpec {
  readonly id: FingerId;
  readonly homeCode: string;
  readonly baseX: number;
  readonly baseY: number;
  readonly width: number;
  readonly xOffset?: number;
}

const UNIT_W = 50; // 15.0u * 50 = 750 SVG units
const ROW_PITCH = 47;
const ROW_OFFSET_Y = 21;

const layoutService = createKeyboardLayoutService();

const FINGERS: readonly FingerSpec[] = [
  // Mano izquierda
  { id: "left-pinky", homeCode: "KeyA", baseX: 112, baseY: 224, width: 18 },
  { id: "left-ring", homeCode: "KeyS", baseX: 158, baseY: 214, width: 20 },
  { id: "left-middle", homeCode: "KeyD", baseX: 208, baseY: 210, width: 21 },
  { id: "left-index", homeCode: "KeyF", baseX: 258, baseY: 216, width: 21 },
  { id: "left-thumb", homeCode: "Space", baseX: 292, baseY: 258, width: 24, xOffset: -42 },
  // Mano derecha
  { id: "right-thumb", homeCode: "Space", baseX: 432, baseY: 258, width: 24, xOffset: 42 },
  { id: "right-index", homeCode: "KeyJ", baseX: 458, baseY: 216, width: 21 },
  { id: "right-middle", homeCode: "KeyK", baseX: 508, baseY: 210, width: 21 },
  { id: "right-ring", homeCode: "KeyL", baseX: 558, baseY: 214, width: 20 },
  { id: "right-pinky", homeCode: "Semicolon", baseX: 604, baseY: 224, width: 18 }
];

function computeKeyCenters(geom: readonly KeyGeometry[]): ReadonlyMap<string, Point> {
  const byRow = new Map<number, KeyGeometry[]>();
  for (const k of geom) {
    const list = byRow.get(k.row) ?? [];
    list.push(k);
    byRow.set(k.row, list);
  }
  const centers = new Map<string, Point>();
  for (const [row, keys] of byRow.entries()) {
    const sorted = [...keys].sort((a, b) => a.col - b.col);
    let cursorU = 0;
    const cy = ROW_OFFSET_Y + row * ROW_PITCH;
    for (const k of sorted) {
      const cx = (cursorU + k.widthUnits / 2) * UNIT_W;
      centers.set(k.code, { x: cx, y: cy });
      cursorU += k.widthUnits;
    }
  }
  return centers;
}

export function HandGuideOverlay(props: HandGuideOverlayProps) {
  const keyCenters = createMemo(() =>
    computeKeyCenters(layoutService.getPhysicalGeometry(props.physicalStandard()))
  );

  const activeTargets = createMemo(() => {
    const map = new Map<FingerId, Point>();
    const targetCode = props.targetCode();
    if (!targetCode) return map;

    const centers = keyCenters();
    const targetPt = centers.get(targetCode);
    const primaryFinger = layoutService.resolveFingerForCode(
      targetCode,
      props.physicalStandard()
    );

    if (targetPt && primaryFinger) {
      map.set(primaryFinger, targetPt);

      // Si requiere Shift, extiende el meñique de la mano opuesta hacia Shift
      if (props.needsShift()) {
        const isLeftPrimary = primaryFinger.startsWith("left-");
        const shiftFinger: FingerId = isLeftPrimary ? "right-pinky" : "left-pinky";
        const shiftCode = isLeftPrimary ? "ShiftRight" : "ShiftLeft";
        const shiftPt = centers.get(shiftCode);
        if (shiftPt && shiftFinger !== primaryFinger) {
          map.set(shiftFinger, shiftPt);
        }
      }
    }
    return map;
  });

  const pulsePoints = createMemo(() => [...activeTargets().values()]);

  return (
    <Show when={props.visible()}>
      <svg
        class="hand-guide-svg"
        viewBox="0 0 750 295"
        preserveAspectRatio="xMidYMin meet"
        aria-hidden="true"
      >
        {/* Palmas translúcidas estilo EdClub */}
        <path
          class="hand-palm"
          d="M 96 292 L 96 232 C 96 212 118 202 152 200 L 258 200 C 282 200 298 214 304 238 L 314 292 Z"
        />
        <path
          class="hand-palm"
          d="M 412 292 L 422 238 C 428 214 444 200 468 200 L 574 200 C 608 202 630 212 630 232 L 630 292 Z"
        />

        {/* Halo pulsante sobre la tecla objetivo */}
        <For each={pulsePoints()}>
          {(pt) => (
            <g class="hand-target-pulse" transform={`translate(${pt.x}, ${pt.y})`}>
              <circle r="18" class="pulse-outer" />
              <circle r="10" class="pulse-inner" />
            </g>
          )}
        </For>

        {/* Los 10 dedos con extensión animada hasta la tecla exacta */}
        <For each={FINGERS}>
          {(finger) => {
            const activePt = () => activeTargets().get(finger.id);
            const isActive = () => activePt() !== undefined;
            const tip = () => {
              const pt = activePt();
              if (pt) return pt;
              const home = keyCenters().get(finger.homeCode) ?? {
                x: finger.baseX,
                y: 113
              };
              return { x: home.x + (finger.xOffset ?? 0), y: home.y + 8 };
            };

            return (
              <g class={`hand-finger${isActive() ? " is-active" : ""}`}>
                <line
                  x1={finger.baseX}
                  y1={finger.baseY}
                  x2={tip().x}
                  y2={tip().y}
                  stroke-width={finger.width}
                  stroke-linecap="round"
                  class="finger-body"
                />
                <line
                  x1={finger.baseX}
                  y1={finger.baseY}
                  x2={tip().x}
                  y2={tip().y}
                  stroke-width={finger.width - 3}
                  stroke-linecap="round"
                  class="finger-fill"
                />
                <circle cx={tip().x} cy={tip().y} r={finger.width * 0.28} class="finger-nail" />
              </g>
            );
          }}
        </For>
      </svg>
    </Show>
  );
}
