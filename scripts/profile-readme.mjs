// Prints the GitHub profile README (robfold/robfold) generated from skills.json.
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { profileReadme, validate, loadNotes } from "./build.mjs";

const data = JSON.parse(await readFile(new URL("../skills.json", import.meta.url), "utf8"));
validate(data);
process.stdout.write(profileReadme(data, await loadNotes(fileURLToPath(new URL("../notes", import.meta.url)))));
