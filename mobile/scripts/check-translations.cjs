const ts = require("typescript"),
  fs = require("node:fs"),
  path = require("node:path");
const catalog = {
  ...require("../src/shared/catalog.json"),
  ...require("../src/lib/translations.json"),
};
const missing = new Set();
let count = 0;
function keys(expr) {
  if (ts.isStringLiteral(expr)) return [expr.text];
  if (ts.isConditionalExpression(expr)) return [...keys(expr.whenTrue), ...keys(expr.whenFalse)];
  return [];
}
function walk(dir) {
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, d.name);
    if (d.isDirectory()) walk(file);
    else if (/\.tsx?$/.test(file)) {
      const ast = ts.createSourceFile(
        file,
        fs.readFileSync(file, "utf8"),
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TSX,
      );
      function visit(n) {
        if (
          ts.isCallExpression(n) &&
          ts.isIdentifier(n.expression) &&
          n.expression.text === "t" &&
          n.arguments[0]
        )
          for (const k of keys(n.arguments[0])) {
            count++;
            if (!catalog[k]) missing.add(k);
          }
        ts.forEachChild(n, visit);
      }
      visit(ast);
    }
  }
}
walk(path.join(__dirname, "../src"));
for (const [key, langs] of Object.entries(catalog)) {
  const params = key.match(/\{\d+\}/g) || [];
  for (const l of ["ca", "en"]) {
    if (!langs[l]) throw Error("Missing " + l + ": " + key);
    for (const p of params)
      if (!langs[l].includes(p)) throw Error("Missing placeholder " + p + ": " + key);
  }
}
if (missing.size) {
  console.error([...missing].join("\n"));
  process.exit(1);
}
console.log(`Verified ${count} native translation calls and both translation catalogs.`);
