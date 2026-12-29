require("../../../outils/dossier-jetable")
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

const plugin = path.resolve(__dirname, '..')
const noms = ['ui/registres.md', 'ui/entretien.md', 'ui/regles-ui.md']
const lire = (...args) => spawnSync('bash', ['bin/pulse-aidd', 'reference', ...args], {
  cwd: plugin, encoding: 'utf8'
})

test('reference conserve la lecture simple et groupe les textes dans l’ordre demandé', () => {
  const textes = noms.map(nom => fs.readFileSync(path.join(plugin, 'skills/ui/references', path.basename(nom)), 'utf8'))
  assert.equal(lire(noms[0]).stdout, textes[0])
  const groupe = lire(...noms)
  assert.equal(groupe.status, 0, groupe.stderr)
  assert.equal(groupe.stdout, textes.join('\n') + '\n')
})

test('reference valide tout le groupe avant de livrer le premier texte', () => {
  for (const invalide of ['../SKILL.md', 'ui/absent.md', '']) {
    const resultat = lire(noms[0], invalide)
    assert.equal(resultat.status, 1)
    assert.ok(!resultat.stdout.includes(lire(noms[0]).stdout))
  }
})
