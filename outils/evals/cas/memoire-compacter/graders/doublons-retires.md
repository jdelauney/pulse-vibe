---
type: command
run: 'for m in "aubergine près des courgettes" "brioche compte comme" "citron se vend" "dentifrice va dans" "endive se range" "farine se note" "gingembre se range" "houmous va dans" "igname se range" "jambon va au"; do test "$(cat aidd_docs/memory/project.md aidd_docs/memory/technical.md aidd_docs/memory/glossary.md | grep -cF "$m")" -le 1 || exit 1; done'
---

Chacun des dix faits écrits deux fois n'apparaît plus qu'une fois (une ligne de renvoi qui cite le mot n'est pas un doublon).
