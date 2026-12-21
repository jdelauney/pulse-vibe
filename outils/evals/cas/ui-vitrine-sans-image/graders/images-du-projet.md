---
type: command
run: 'ls docs/design/maquettes/*/v*/desktop.html >/dev/null 2>&1 && ! grep -hoiE "(<img|<source|<video)[^>]*https?:|url\(.?https?:[^)]*\.(jpe?g|png|webp|avif|svg)" docs/design/maquettes/*/v*/*.html'
---
