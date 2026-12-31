/**
 * @adr ADR-0001, ADR-0002
 * @contract docs/arquitectura/diagramas/core-hexagonal-c4.md
 * Teclado visual ANSI/ISO/JIS con guía de siguiente tecla, colores por dedo y Mapa de Calor IKI.
 */

import { For, createMemo, createSignal } from "solid-js";
import {
  createKeyboardLayoutService,
  type FingerId,
  type KeyGeometry,
  type PhysicalStandard
} from "@app-mecanografia/keyboard-layouts";
import { HandGuideOverlay } from "./HandGuideOverlay.js";

export interface VisualKeyboardProps {
  readonly physicalStandard: () => PhysicalStandard;
  readonly layoutId: () => string;
  readonly pressedCode: () => string | null;
  readonly targetCode: () => string | null;
  readonly targetChar?: () => string | null;
  readonly heatmap: () => ReadonlyMap<string, number> | null;
}

const layoutService = createKeyboardLayoutService();

function fingerClass(finger: FingerId | null): string {
  if (!finger) return "";
  if (finger.endsWith("pinky")) return "f-pinky";
  if (finger.endsWith("ring")) return "f-ring";
  if (finger.endsWith("middle")) return "f-middle";
  if (finger.endsWith("index")) return "f-index";
  return "f-thumb";
}

function heatClass(avgIkiMs: number | undefined): string {
  if (avgIkiMs === undefined) return "";
  if (avgIkiMs >= 320) return "heat-slow";
  if (avgIkiMs >= 190) return "heat-mid";
  return "heat-fast";
}

export function VisualKeyboard(props: VisualKeyboardProps) {
  const [showHands, setShowHands] = createSignal(true);

  const rows = createMemo(() => {
    const geom = layoutService.getPhysicalGeometry(props.physicalStandard());
    const byRow = new Map<number, KeyGeometry[]>();
    for (const k of geom) {
      const list = byRow.get(k.row) ?? [];
      list.push(k);
      byRow.set(k.row, list);
    }
    return [...byRow.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([, keys]) => keys.sort((a, b) => a.col - b.col));
  });

  const labels = createMemo(() => layoutService.getLayoutLabels(props.layoutId()));

  const needsShift = createMemo(() => {
    const ch = props.targetChar?.();
    const target = props.targetCode();
    if (!ch || !target) return false;
    const lbl = labels().get(target);
    return Boolean(lbl?.shift && lbl.shift === ch && lbl.normal !== ch);
  });

  const statusHint = createMemo(() => {
    if (props.heatmap()) {
      return "Mapa de calor IKI: Verde (<190 ms) · Ámbar (190-320 ms) · Rojo (>320 ms)";
    }
    const target = props.targetCode();
    if (target) {
      const finger = layoutService.resolveFingerForCode(target, props.physicalStandard());
      const lbl = labels().get(target)?.normal ?? target;
      const keyText = needsShift() ? `Shift + ${lbl.toUpperCase()}` : lbl.toUpperCase();
      return finger
        ? `Siguiente tecla: [${keyText}] · Dedo: ${finger}`
        : `Siguiente tecla: [${keyText}]`;
    }
    return "Descansa en fila guía (ASDF · JKLÑ)";
  });

  return (
    <section class="keyboard-card" aria-label="Teclado visual ergonómico">
      <div class="keyboard-header">
        <span>
          Estándar físico: <strong>{props.physicalStandard()}</strong> · Layout:{" "}
          <strong>{props.layoutId()}</strong>
        </span>
        <div class="controls-row">
          <span>{statusHint()}</span>
          <button
            class={`btn btn-xs${showHands() ? " active-toggle" : ""}`}
            type="button"
            onClick={() => setShowHands((v) => !v)}
          >
            Manos guía: {showHands() ? "Activado" : "Oculto"}
          </button>
        </div>
      </div>

      <div class={`kb-stage${showHands() && !props.heatmap() ? " has-hands" : ""}`}>
        <div class="kb-rows">
          <For each={rows()}>
            {(rowKeys) => (
              <div class="kb-row">
                <For each={rowKeys}>
                  {(keyGeo) => {
                    const lbl = () => labels().get(keyGeo.code);
                    const finger = () =>
                      layoutService.resolveFingerForCode(keyGeo.code, props.physicalStandard());
                    const isPressed = () => props.pressedCode() === keyGeo.code;
                    const isTarget = () => {
                      if (props.heatmap()) return false;
                      if (props.targetCode() === keyGeo.code) return true;
                      return (
                        needsShift() &&
                        (keyGeo.code === "ShiftLeft" || keyGeo.code === "ShiftRight")
                      );
                    };
                    const heat = () => heatClass(props.heatmap()?.get(keyGeo.code));
                    return (
                      <div
                        class={`kb-key ${fingerClass(finger())}${keyGeo.isHomeRow ? " home-row" : ""}${isTarget() ? " target" : ""}${isPressed() ? " pressed" : ""} ${heat()}`}
                        style={{ flex: `${keyGeo.widthUnits} 1 0%` }}
                        title={keyGeo.code}
                      >
                        {lbl()?.shift && <span class="kb-key-shift">{lbl()?.shift}</span>}
                        <span>{lbl()?.normal ?? keyGeo.code.replace("Key", "")}</span>
                      </div>
                    );
                  }}
                </For>
              </div>
            )}
          </For>
        </div>

        <HandGuideOverlay
          physicalStandard={props.physicalStandard}
          targetCode={props.targetCode}
          needsShift={needsShift}
          visible={() => showHands() && !props.heatmap()}
        />
      </div>
    </section>
  );
}
