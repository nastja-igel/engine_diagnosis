const fs = require("node:fs");
const path = require("node:path");
const esbuild = require("esbuild");
const read = (name) => fs.readFileSync(path.join(__dirname, name), "utf8");
function bundle(entry, tests = false) {
  const js = esbuild.buildSync({
    absWorkingDir: __dirname,
    entryPoints: [entry],
    bundle: true,
    write: false,
    format: "iife",
    globalName: tests ? "testExports" : undefined,
    target: "es2022",
    charset: "utf8",
  }).outputFiles[0].text;
  // Keep the pinned Three.js build and its licenses byte-for-byte intact.
  return (
    read("vendor/runtime.js") +
    "\nconst TAKT_VENDOR={T,RoomEnvironment,RoundedBoxGeometry,icons};\n" +
    js
  );
}
function testModule(entry) {
  return new Function(bundle(entry, true) + "\nreturn testExports;")();
}
function build() {
  const script = "(()=>{\n" + bundle("src/app.ts") + "\n})();";
  new Function(script);
  const page = read("src/index.html")
    .replace("<!--DIAGNOSTICS-->", () => read("src/diagnostics.html"))
    .replace("/*CSS*/", () =>
      ["style", "diagnostics", "studio"]
        .map((n) => read("src/" + n + ".css"))
        .join("\n"),
    )
    .replace("/*APP*/", () => script.replace(/<\/script/gi, "<\\/script"));
  const out = path.join(__dirname, "docs");
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, "index.html"), page);
  fs.writeFileSync(path.join(out, ".nojekyll"), "");
}
if (require.main === module) build();
module.exports = { testModule, build };
