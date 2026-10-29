import ts from "typescript";
import fs from "node:fs";
import path from "node:path";
const root = path.resolve("src"),
  catalog = JSON.parse(fs.readFileSync(path.join(root, "i18n/catalog.json"), "utf8"));
let count = 0;
const failures = [];
const norm = (s) => s.replace(/\s+/g, " ").trim();
function scan(dir) {
  for (const item of fs.readdirSync(dir)) {
    const p = path.join(dir, item);
    if (fs.statSync(p).isDirectory()) {
      scan(p);
      continue;
    }
    if (!/\.tsx?$/.test(p) || p.includes(".test.") || p.includes("routeTree.gen")) continue;
    const sf = ts.createSourceFile(
      p,
      fs.readFileSync(p, "utf8"),
      ts.ScriptTarget.Latest,
      true,
      p.endsWith("tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    );
    function visit(n) {
      if (
        ts.isCallExpression(n) &&
        n.expression.getText(sf) === "t" &&
        n.arguments[0] &&
        ts.isStringLiteral(n.arguments[0])
      ) {
        count++;
        const value = norm(n.arguments[0].text);
        if (!catalog[value]) failures.push(`${p}: ${value}`);
      }
      ts.forEachChild(n, visit);
    }
    visit(sf);
  }
}
scan(root);
if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log(
  `Verified ${count} static translation calls and ${Object.keys(catalog).length} catalogue entries.`,
);
