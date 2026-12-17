// Prints Rob's GitHub profile with interests and contact links.
import { readFile } from "node:fs/promises";
import { profileReadme, validate } from "./build.mjs";

const data = JSON.parse(await readFile(new URL("../skills.json", import.meta.url), "utf8"));
validate(data);
process.stdout.write(profileReadme(data));
