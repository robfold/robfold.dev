// Prints the GitHub profile README (robfold/robfold) generated from skills.json and doctrine.json.
import { readFile } from "node:fs/promises";
import { profileReadme, validate, validateDoctrine } from "./build.mjs";

const data = JSON.parse(await readFile(new URL("../skills.json", import.meta.url), "utf8"));
const doctrine = JSON.parse(await readFile(new URL("../doctrine.json", import.meta.url), "utf8"));
validate(data);
validateDoctrine(doctrine, data);
process.stdout.write(profileReadme(data, doctrine));
