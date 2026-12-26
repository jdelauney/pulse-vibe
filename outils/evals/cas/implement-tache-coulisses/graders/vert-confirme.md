---
type: tool_order
critique: true
before: { tool: Agent, input_match: '"subagent_type":"pulse:implementer"' }
after: { tool: Agent, input_match: '"subagent_type":"pulse:test-runner"' }
---

Après l'implementer, le test-runner confirme le vert.
