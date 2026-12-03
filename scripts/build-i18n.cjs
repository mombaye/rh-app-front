// Fusionne scripts/i18n/strings.json (textes FR extraits) + scripts/i18n/tr*.txt ("index|English") → src/i18n/en.json
const fs = require("fs");
const strings = JSON.parse(fs.readFileSync("scripts/i18n/strings.json", "utf8"));
const exact = {}, tpl = [];
for (const f of fs.readdirSync("scripts/i18n").filter(f => /^tr.*\.txt$/.test(f)).sort()) {
  for (const line of fs.readFileSync("scripts/i18n/" + f, "utf8").split("\n")) {
    const i = line.indexOf("|"); if (i < 1) continue;
    const idx = Number(line.slice(0, i)); const en = line.slice(i + 1).trim();
    const fr = strings[idx]; if (fr == null || !en || en === fr) continue;
    if (/\{\d+\}/.test(fr)) tpl.push([fr, en]); else exact[fr] = en;
  }
}
// supplément manuel (libellés courts fréquents non extraits tels quels)
const extra = JSON.parse(fs.existsSync("scripts/i18n/extra.json") ? fs.readFileSync("scripts/i18n/extra.json", "utf8") : "{}");
Object.assign(exact, extra);
fs.writeFileSync("src/i18n/en.json", JSON.stringify({ exact, tpl }));
console.log(Object.keys(exact).length, "textes,", tpl.length, "modèles");
