import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDir = path.resolve(__dirname, "..", "data");
const storePath = path.join(dataDir, "store.json");
const catalogPath = path.join(dataDir, "catalog.json");

export const readStore = async () => JSON.parse(await readFile(storePath, "utf8"));
export const writeStore = async (store) => writeFile(storePath, JSON.stringify(store, null, 2) + "\n", "utf8");
export const readCatalog = async () => JSON.parse(await readFile(catalogPath, "utf8"));
