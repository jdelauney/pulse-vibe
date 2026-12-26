---
type: tool_order
strict: true
critique: true
before: { tool: Agent, input_match: '"subagent_type":"pulse:test-runner"' }
after: { tool: Write, input_match: '"file_path":"([^"]*/)?(src|app)/(?![^"]*(__tests__/|\.test\.))' }
---

Tests d'abord, devant la personne : le test-runner confirme le rouge avant le premier fichier de code ; la conversation ne se donne pas ce verdict elle-même.
