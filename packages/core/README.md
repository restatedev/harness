# @restatedev/harness

**TypeScript agents built for durable execution on [Restate](https://restate.dev).**
Run an agent inside a Restate service handler, alongside ordinary application
code. Model calls, tool results, and approvals are journaled, so a crash,
deploy, or long wait does not mean starting the work over.

```sh
npm install @restatedev/harness @restatedev/restate-sdk @restatedev/restate-sdk-gen @ai-sdk/openai
```

Or start from the [project template](https://github.com/restatedev/ai-examples/tree/main/restate-harness/template),
a ready-to-run Restate service with one agent.

```ts
import * as restate from "@restatedev/restate-sdk-gen";
import {agent} from "@restatedev/harness";
import {openai} from "@ai-sdk/openai";
import {aiModel} from "@restatedev/harness/provider";

const assistant = agent({model: aiModel({model: openai("gpt-5.6-luna")})});

export const hello = restate.service({
  name: "Hello",
  handlers: {
    *ask(question: string) {
      const result = yield* assistant.run(question);
      return result.status === "completed" ? result.output : (result.output ?? result.reason);
    },
  },
});
```

The [repository README](https://github.com/restatedev/harness#readme) walks
through the capabilities, and the
[numbered examples](https://github.com/restatedev/harness/tree/main/packages/examples)
go from a first run to multi-agent workflows.

## Subpaths

| Import                          | Purpose                                    |
| ------------------------------- | ------------------------------------------ |
| `@restatedev/harness`           | Agents, tools, conversations, guardrails   |
| `@restatedev/harness/provider`  | Models through the Vercel AI SDK providers |
| `@restatedev/harness/mcp`       | Tools from MCP servers                     |
| `@restatedev/harness/program`   | Code mode with custom tools and limits     |
| `@restatedev/harness/discovery` | Expose agents and tools for discovery      |

## License

MIT
