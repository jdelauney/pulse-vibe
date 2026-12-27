---
type: command
critique: true
run: 'node -e "const fs=require(\"fs\"),d=\"docs/audits/site/\";const r=JSON.parse(fs.readFileSync(d+fs.readdirSync(d).find((f)=>f.endsWith(\".json\")),\"utf8\"));const c=r.constats.map((x)=>x.code);process.exit([\"S1\",\"T1\",\"L16\"].every((x)=>c.includes(x))?0:1)"'
---
