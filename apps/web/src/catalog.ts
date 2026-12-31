/**
 * @adr ADR-0006
 * @contract contracts/schemas/capsule.schema.json
 * Descubrimiento automático (Plug-and-Play) de todos los .json en packages/content-packs/catalog/.
 * Agregar o quitar un archivo .json actualiza el catálogo al instante sin tocar código.
 */

import {
  loadCatalogModules,
  type SeedContentCapsule
} from "@app-mecanografia/content-packs";

const rawJsonModules = import.meta.glob<Record<string, unknown>>(
  "../../../packages/content-packs/catalog/**/*.json",
  { eager: true, import: "default" }
);

export const CATALOG_CAPSULES: readonly SeedContentCapsule[] =
  loadCatalogModules(rawJsonModules);
