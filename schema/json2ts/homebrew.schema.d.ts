/**
 * This file was automatically generated from `../homebrew.schema.json`
 * by `./regenerate.mjs`, using `json-schema-to-typescript`.
 * DO NOT MODIFY IT BY HAND. Instead, modify the source JSON Schema,
 * and run `npm run schema:types` to regenerate this file.
 */

import type {Boon, DateString, SchemaVersion} from "./common.schema";

/**
 * Homebrew boons, offered to every hunter.
 */
export interface Homebrew {
  /** JSON Schema URI */
  $schema?: string;
  schema_version: SchemaVersion;
  /** Date last changed */
  updated: DateString;
  id: "homebrew";
  type: "homebrew";
  name: string;
  options: Boon[];
}
