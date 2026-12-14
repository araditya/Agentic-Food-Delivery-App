// Builds Tiffin Relay and the three restaurant sites for one environment.
//
//   node tools/build_all.mjs --env local        (default)
//   node tools/build_all.mjs --env production
//
// It reads origins.json, then:
// 1. points the platform at the restaurant sites: platform/js/config.js, the partner URLs
//    in platform/tiffin_relay.hocon and allowed_peers in platform/agent-manifest.json;
// 2. generates restaurants/<id>/ from restaurants/source/template, with the shared data,
//    the kitchen notes, the runtime and the test stand-ins;
// 3. runs the agentify-website build on all four networks;
// 4. writes each site's _headers file for Cloudflare Pages or Netlify.
// Generated restaurant folders are overwritten: edit restaurants/source instead.
import { cpSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SKILL = path.join(ROOT, "tools", "agentify");
const PLATFORM = path.join(ROOT, "platform");

/**
 * The restaurant sites and the words that differ between them.
 */
const RESTAURANT_SITES = {
  udupi_tiffin_corner: {
    NAME: "Udupi Tiffin Corner",
    CUISINE: "South Indian, Tiffin",
    Q_INGREDIENTS: "What is in the onion rava dosa, and does it have gluten?",
    Q_ALLERGEN: "coconut",
  },
  malabar_spice_kitchen: {
    NAME: "Malabar Spice Kitchen",
    CUISINE: "Kerala, Seafood",
    Q_INGREDIENTS: "Does the fish curry have coconut or mustard in it?",
    Q_ALLERGEN: "dairy",
  },
  momo_mountain: {
    NAME: "Momo Mountain",
    CUISINE: "Tibetan, Momos",
    Q_INGREDIENTS: "How spicy are the veg momos, and what is in the red chutney?",
    Q_ALLERGEN: "sesame",
  },
};

/**
 * Read the --env argument.
 *
 * :return: "local", "local_ipv4" or "production".
 */
function environment() {
  const index = process.argv.indexOf("--env");
  const env = index > 0 ? process.argv[index + 1] : "local";
  if (!["local", "local_ipv4", "production"].includes(env)) {
    throw new Error(`Unknown --env ${env}: use local, local_ipv4 or production.`);
  }
  return env;
}

/**
 * Replace {{KEY}} placeholders in text.
 *
 * :param text: The template text.
 * :param values: KEY to value.
 * :return: The filled text.
 */
function fill(text, values) {
  return text.replace(/\{\{([A-Z_]+)\}\}/g, (match, key) => {
    if (!Object.hasOwn(values, key)) {
      throw new Error(`No value for ${match}.`);
    }
    return values[key];
  });
}

/**
 * List every file under a folder.
 *
 * :param folder: The folder.
 * :return: Absolute paths.
 */
function walk(folder) {
  const files = [];
  for (const name of readdirSync(folder)) {
    const full = path.join(folder, name);
    if (statSync(full).isDirectory()) {
      files.push(...walk(full));
    } else {
      files.push(full);
    }
  }
  return files;
}

/**
 * Point the platform at the restaurant sites of this environment.
 *
 * :param origins: Site id to origin.
 */
function configurePlatform(origins) {
  const partners = Object.keys(RESTAURANT_SITES);
  const config = [
    "// Where Tiffin Relay and the restaurant sites it calls are published.",
    "// Written by tools/build_all.mjs from origins.json: do not edit by hand.",
    "",
    "/**",
    " * The restaurants that publish their own agent site, with the page a visitor can open.",
    " */",
    "export const PARTNER_SITES = {",
    ...partners.map((id) => `  ${id}: { restaurant: ${JSON.stringify(RESTAURANT_SITES[id].NAME)}, page: ${JSON.stringify(`${origins[id]}/`)} },`),
    "};",
    "",
  ].join("\n");
  writeFileSync(path.join(PLATFORM, "js", "config.js"), config);
  const hoconPath = path.join(PLATFORM, "tiffin_relay.hocon");
  let hocon = readFileSync(hoconPath, "utf8");
  for (const id of partners) {
    hocon = hocon.replace(new RegExp(`"https?://[^"\\s]*?/${id}"`, "g"), JSON.stringify(`${origins[id]}/${id}`));
  }
  writeFileSync(hoconPath, hocon);
  const manifestPath = path.join(PLATFORM, "agent-manifest.json");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  manifest.allowed_peers = partners.map((id) => origins[id]);
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
}

/**
 * Generate one restaurant site from the template.
 *
 * :param id: The restaurant id.
 * :param origins: Site id to origin.
 */
async function generateRestaurant(id, origins) {
  const { KITCHENS } = await import(path.join(ROOT, "restaurants", "source", "kitchen.js"));
  const { RESTAURANTS } = await import(path.join(PLATFORM, "js", "data.js"));
  const restaurant = RESTAURANTS.find((candidate) => candidate.id === id);
  const values = { ...RESTAURANT_SITES[id], ID: id, THEME: KITCHENS[id].theme, TAGLINE: KITCHENS[id].tagline };
  const out = path.join(ROOT, "restaurants", id);
  rmSync(out, { recursive: true, force: true });
  const template = path.join(ROOT, "restaurants", "source", "template");
  cpSync(template, out, { recursive: true });
  for (const file of walk(out)) {
    if (/\.(html|hocon|json|js|mjs|css)$/.test(file)) {
      writeFileSync(file, fill(readFileSync(file, "utf8"), values));
    }
  }
  // The network file takes the network's name.
  const hocon = path.join(out, `${id}.hocon`);
  cpSync(path.join(out, "network.hocon"), hocon);
  rmSync(path.join(out, "network.hocon"));
  // The manifest lists the same sample queries as the network.
  const manifestPath = path.join(out, "agent-manifest.json");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const queries = [...readFileSync(hocon, "utf8").matchAll(/^\s{12}"([^"]+)",?$/gm)].map((match) => match[1]);
  manifest.networks[0].sample_queries = queries;
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  writeFileSync(path.join(out, "js", "site-config.js"), [
    "// Written by tools/build_all.mjs: do not edit by hand.",
    `export const RESTAURANT_ID = ${JSON.stringify(id)};`,
    `export const PLATFORM_PAGE = ${JSON.stringify(`${origins.tiffin_relay}/`)};`,
    "",
  ].join("\n"));
  cpSync(path.join(PLATFORM, "js", "data.js"), path.join(out, "js", "data.js"));
  cpSync(path.join(ROOT, "restaurants", "source", "kitchen.js"), path.join(out, "js", "kitchen.js"));
  cpSync(path.join(SKILL, "runtime"), path.join(out, "runtime"), { recursive: true });
  for (const stub of ["stub_document.mjs", "stub_element.mjs", "stub_dialog.mjs", "stub_option.mjs", "scripted_model.mjs"]) {
    cpSync(path.join(SKILL, "templates", "tests", stub), path.join(out, "tests", stub));
  }
  if (!restaurant) {
    throw new Error(`No restaurant ${id} in platform/js/data.js.`);
  }
}

/**
 * Write a site's _headers file: CORS on the public agent files, and the sandbox's
 * Content-Security-Policy ("Static hosting" in the skill's bundle_and_hosting.md).
 *
 * :param folder: The site folder.
 * :param network: The network name.
 */
function writeHeaders(folder, network) {
  const cors = ["/agent-manifest.json", `/${network}.network.json`, "/links.json", "/agent-mcp.json", "/.well-known/nsdeploy.json", "/.well-known/nsdeploy-agent.json"];
  const lines = [];
  for (const file of cors) {
    lines.push(file, "  Access-Control-Allow-Origin: *");
  }
  lines.push("/runtime/sandbox-worker.js", "  Content-Security-Policy: default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'", "");
  writeFileSync(path.join(folder, "_headers"), lines.join("\n"));
}

/**
 * Run the agentify-website build on one network.
 *
 * :param folder: The site folder.
 * :param network: The network name.
 */
function build(folder, network) {
  const result = spawnSync(process.execPath, [path.join(SKILL, "scripts", "build_network.mjs"), path.join(folder, `${network}.hocon`), "--manifest", path.join(folder, "agent-manifest.json")], { encoding: "utf8" });
  const lines = `${result.stdout}${result.stderr}`.split("\n").filter((line) => /^(OK|WARNING|ERROR)/.test(line));
  console.log(`${network}: ${lines.join(" | ")}`);
  if (result.status !== 0) {
    console.log(result.stdout, result.stderr);
    process.exit(result.status);
  }
}

const env = environment();
const origins = JSON.parse(readFileSync(path.join(ROOT, "origins.json"), "utf8"))[env];
configurePlatform(origins);
for (const id of Object.keys(RESTAURANT_SITES)) {
  await generateRestaurant(id, origins);
}
build(PLATFORM, "tiffin_relay");
writeHeaders(PLATFORM, "tiffin_relay");
for (const id of Object.keys(RESTAURANT_SITES)) {
  const folder = path.join(ROOT, "restaurants", id);
  build(folder, id);
  writeHeaders(folder, id);
}
console.log(`Built all sites for ${env}.`);
