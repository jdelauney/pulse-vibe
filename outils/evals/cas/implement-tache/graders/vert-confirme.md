---
type: tool_order
critique: true
before: { tool: Write, input_match: '"file_path":"([^"]*/)?(src|app)/(?![^"]*(__tests__/|\.test\.))' }
after: { tool: Agent, input_match: '"subagent_type":"pulse:test-runner"' }
---

Une fois le code écrit, le test-runner confirme le vert.
