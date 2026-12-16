import { readdir, mkdir, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Run from any directory. Originals are never modified or removed.
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const outputDirectory = join(root, "public", "cards");
const sourceDirectories = [join(root, "artwork", "originals"), outputDirectory];

async function entries(directory) {
  try {
    return await readdir(directory);
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

async function loadSharp() {
  try {
    return require("sharp");
  } catch (error) {
    if (error.code !== "MODULE_NOT_FOUND") throw error;
  }
  // pnpm may install sharp only as a transitive dependency of the Site tools.
  const store = join(root, "node_modules", ".pnpm");
  const candidates = (await entries(store))
    .filter((name) => /^sharp@\d/.test(name))
    .sort((a, b) => b.localeCompare(a, "en", { numeric: true }));
  for (const candidate of candidates) {
    try {
      return require(join(store, candidate, "node_modules", "sharp"));
    } catch (error) {
      if (error.code !== "MODULE_NOT_FOUND") throw error;
    }
  }
  throw new Error("sharp is unavailable. Install the Site dependencies before preparing cards.");
}

const sharp = await loadSharp();
const sources = new Map();
for (const directory of sourceDirectories) {
  for (const name of await entries(directory)) {
    if (/^card-\d{2}\.png$/.test(name) && !sources.has(name)) {
      sources.set(name, join(directory, name));
    }
  }
}
if (!sources.size) throw new Error("No card-NN.png originals were found.");
await mkdir(outputDirectory, { recursive: true });

const pending = [...sources.entries()].sort(([a], [b]) => a.localeCompare(b));
const results = [];
let next = 0;
async function prepareNext() {
  while (next < pending.length) {
    const [name, source] = pending[next++];
    const number = name.match(/^card-(\d{2})\.png$/)[1];
    const imageName = `card-${number}.webp`;
    const thumbnailName = `thumb-${number}.webp`;
    const original = await stat(source);
    const image = await sharp(source)
      .webp({ quality: 82 })
      .toFile(join(outputDirectory, imageName));
    const thumbnail = await sharp(source)
      .resize({ width: 384, withoutEnlargement: true })
      .webp({ quality: 78 })
      .toFile(join(outputDirectory, thumbnailName));
    results.push({
      originalBytes: original.size,
      imageName,
      thumbnailName,
      width: image.width,
      height: image.height,
      thumbnailWidth: thumbnail.width,
      thumbnailHeight: thumbnail.height,
      imageBytes: image.size,
      thumbnailBytes: thumbnail.size,
    });
  }
}
await Promise.all(Array.from({ length: Math.min(4, pending.length) }, prepareNext));

const sum = (key) => results.reduce((total, result) => total + result[key], 0);
const originalBytes = sum("originalBytes");
const imageBytes = sum("imageBytes");
const thumbnailBytes = sum("thumbnailBytes");
console.log(JSON.stringify({
  prepared: results.length,
  sharpVersion: sharp.versions.sharp,
  originalsPreserved: true,
  originalBytes,
  imageBytes,
  thumbnailBytes,
  fullSizeReductionPercent: Number((100 * (1 - imageBytes / originalBytes)).toFixed(1)),
  imageDimensions: [...new Set(results.map(({ width, height }) => `${width}x${height}`))],
  thumbnailDimensions: [...new Set(results.map(({ thumbnailWidth: width, thumbnailHeight: height }) => `${width}x${height}`))],
  firstImage: results.map(({ imageName }) => imageName).sort()[0],
  lastImage: results.map(({ imageName }) => imageName).sort().at(-1),
  thumbnailNames: "thumb-NN.webp",
}, null, 2));
