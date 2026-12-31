"use strict";
const fs = require("node:fs"),
  path = require("node:path"),
  esbuild = require("esbuild");
process.chdir(path.resolve(__dirname, ".."));
async function build() {
  if (!fs.existsSync("src/db/migrations/002.sql"))
    throw Error("Missing migrations");
  fs.rmSync("dist", { recursive: true, force: true });
  fs.mkdirSync("dist/public/assets", { recursive: true });
  for (const f of [
    "src",
    "app-runtime.js",
    "app.js",
    "server.js",
    "index.js",
    "package.json",
    "package-lock.json",
  ])
    fs.cpSync(f, path.join("dist", f), { recursive: true });
  const result = await esbuild.build({
    entryPoints: ["frontend/index.jsx"],
    bundle: true,
    minify: true,
    splitting: true,
    format: "esm",
    jsx: "automatic",
    target: "es2022",
    charset: "utf8",
    metafile: true,
    entryNames: "[name]-[hash]",
    chunkNames: "[name]-[hash]",
    assetNames: "[name]-[hash]",
    outdir: "dist/public/assets",
    loader: { ".woff2": "file" },
    define: { "process.env.NODE_ENV": '"production"' },
    logLevel: "info",
  });
  const [js, { cssBundle }] = Object.entries(result.metafile.outputs).find(
    ([k, v]) => v.entryPoint === "frontend/index.jsx" && k.endsWith(".js"),
  );
  fs.writeFileSync(
    "dist/public/index.html",
    fs
      .readFileSync("frontend/index.html", "utf8")
      .replace("__JS__", js.slice(11))
      .replace("__CSS__", cssBundle.slice(11)),
  );
  fs.copyFileSync("frontend/logo.svg", "dist/public/logo.svg");
  for (const font of ["inter", "manrope"])
    fs.copyFileSync(
      "node_modules/@fontsource-variable/" + font + "/LICENSE",
      "dist/public/" + font + "-license.txt",
    );
}
build().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
