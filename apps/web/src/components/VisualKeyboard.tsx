/**
 * @adr ADR-0001, ADR-0002
 * @contract docs/arquitectura/diagramas/core-hexagonal-c4.md
 * Teclado visual físico ANSI / ISO (IntlBackslash) / JIS sincronizado por KeyboardEvent.code.
 */

import { For, createMemo } from "solid-js";
import {
  createKeyboardLayoutService,
  type KeyGeometry,
  type PhysicalStandard
} from "@app-mecanografia/keyboard-layouts";

export interface VisualKeyboardProps {
  readonly physicalStandard: () => PhysicalStandard;
  readonly layoutId: () => string;
  readonly pressedCode: () => string | null;
}

const layoutService = createKeyboardLayoutService();

export function VisualKeyboard(props: VisualKeyboardProps) {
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

  const activeFinger = createMemo(() => {
    const code = props.pressedCode();
    if (!code) return "Descansa en fila guía (ASDF · JKLÑ)";
    const finger = layoutService.resolveFingerForCode(code, props.physicalStandard());
    return finger ? `Tecla: ${code} · Dedo: ${finger}` : `Tecla: ${code}`;
  });

  return (
    <section class="keyboard-card" aria-label="Teclado visual ergonómico">
      <div class="keyboard-header">
        <span>
          Estándar físico: <strong>{props.physicalStandard()}</strong> · Layout:{" "}
          <strong>{props.layoutId()}</strong>
        </span>
        <span>{activeFinger()}</span>
      </div>

      <div class="kb-rows">
        <For each={rows()}>
          {(rowKeys) => (
            <div class="kb-row">
              <For each={rowKeys}>
                {(keyGeo) => {
                  const lbl = () => labels().get(keyGeo.code);
                  const isPressed = () => props.pressedCode() === keyGeo.code;
                  const widthPx = `${Math.round(keyGeo.widthUnits * 48)}px`;
                  return (
                    <div
                      class={`kb-key${keyGeo.isHomeRow ? " home-row" : ""}${isPressed() ? " pressed" : ""}${lbl()?.isDeadKey ? " dead-key" : ""}`}
                      style={{ width: widthPx }}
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
    </section>
  );
}
