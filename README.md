[![Documentation](https://img.shields.io/badge/doc-reference-blue)](https://docs.restate.dev/harness)
[![Examples](https://img.shields.io/badge/view-examples-blue)](https://github.com/restatedev/ai-examples/tree/main/restate-harness)
[![NPM Version](https://img.shields.io/npm/v/%40restatedev%2Fharness)](https://www.npmjs.com/package/@restatedev/harness)
[![Discord](https://img.shields.io/discord/1128210118216007792?logo=discord)](https://discord.gg/skW3AZ6uGd)
[![Slack](https://img.shields.io/badge/Slack-4A154B?logo=slack&logoColor=fff)](https://join.slack.com/t/restatecommunity/shared_invite/zt-2v9gl005c-WBpr167o5XJZI1l7HWKImA)
[![Twitter](https://img.shields.io/twitter/follow/restatedev.svg?style=social&label=Follow)](https://x.com/intent/follow?screen_name=restatedev)

# Restate Harness

**An adaptable, durable agent harness for reactive agents, built on [Restate](https://restate.dev).**

Restate Harness is a TypeScript library for running AI agents in Restate
handlers. Restate journals every step of the agent loop, so a crash or a deploy
doesn't lose work. It also runs the sessions, queues and workflows around the
agent.

![Calls arrive at Restate over HTTP, from SDK clients, webhooks and schedules, and Restate routes them to four handlers: ask starts a run, and steer, approve and interrupt send signals into the running loop. Restate Harness runs the agent loop in your Restate handler: a model call, then the tool calls in its response, then the next model call, and keeps the conversation in key-value state. Each completed step adds an entry to the durable execution journal in Restate. The loop calls LLMs, APIs and sandboxes, and MCP servers, and calls other agents, workflows and your services over durable RPC.](.github/images/hero.svg)

- **Durable execution.** Every model call and tool call is journaled. After a
  crash, a run continues from its last completed step.
- **Fine-grained recovery.** Tools and guardrails can journal each step they
  take, and parallel tool calls recover per branch: Restate retries only the
  step that failed.
- **Durable code mode.** The model combines tool calls in one JavaScript
  program, and each tool call in it is journaled.
- **Sessions and context.** Each session is a Virtual Object that keeps its
  conversation in state and queues its requests. Compaction, tool search and
  skills keep the context small.
- **Steering, interrupts and approvals.** Durable signals steer or interrupt a
  running agent. Restate suspends a run that only waits for an approval, a
  timer or another service.
- **Durable messaging.** Sub-agents, workflows and services can be called
  over durable RPC. Interrupting the parent cancels all of them.
- **Build your custom harness.** The harness is small because it builds on Restate's
  [durable coroutines](https://docs.restate.dev/develop/ts/concurrent-tasks#durable-coroutines),
  signals and state. Adapt it, or reuse its patterns in your custom harness.
- **Observability.** The Restate UI shows each run's journal and lets you
  [cancel, pause, resume or restart](https://docs.restate.dev/services/invocation/managing-invocations)
  it.

Use it for agents that run longer than a request, wait for people or events, or
run alongside many others: coding agents, research agents, software factories,
agent platforms, chat assistants, and always-on agents that wake up on
schedules and webhooks.

## Get started

<details>
<summary>Quickstart prompt</summary>

```text
Set up the Restate Harness template and run it on a local Restate Server:

1. Download the template with `npx @restatedev/restate example typescript-restate-harness-template --out typescript-restate-harness-template`, and install its dependencies with `npm install` in `./typescript-restate-harness-template`.
2. In `./typescript-restate-harness-template`, install the Restate skills with `npx skills add restatedev/skills --yes`. Read the skills before you change any code.
3. Start a local Restate Server in the background with `npx @restatedev/restate-server`.
4. Start the service in the background with `npm run dev`. The service needs the `OPENAI_API_KEY` environment variable. If it isn't set, ask me to set it.
5. Register the service with `npx @restatedev/restate deployments register http://localhost:9080 --yes`.
6. Send a test request with `curl localhost:8080/restate/call/agent/session-1/run --json '{"prompt": "What is the weather in San Francisco?"}'`.

Then explain how `src/agent.ts` works, and tell me where to find the invocation in the Restate UI at `http://localhost:9070`.
```

</details>

- **With a coding agent:** paste the quickstart prompt above into Claude Code,
  Codex or another coding agent. It downloads the template, installs the
  [Restate skills](https://github.com/restatedev/skills), starts a local
  Restate Server and runs a weather agent.
- **By hand:** start from the
  [template](https://github.com/restatedev/ai-examples/tree/main/restate-harness/template),
  or follow the [numbered tutorial](#run-the-tutorial).
- **From a complete application:** the
  [agent reference architecture](https://github.com/restatedev/ai-examples/tree/main/restate-harness/reference-architecture)
  runs agents behind a web UI, with a message queue, approvals, schedules,
  sandboxes and child agents. Run it, extend it, or take it apart to build your
  own harness.

The [documentation](https://docs.restate.dev/harness) covers each feature.
Before you deploy, review the
[production checklist](https://docs.restate.dev/harness/production-checklist).

## Write your first agent

Install the harness and the Restate SDKs it builds on, then run an agent in a
handler of Restate's generator SDK:

```sh
npm install @restatedev/harness @restatedev/restate-sdk @restatedev/restate-sdk-gen @ai-sdk/openai
```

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
      // A stopped or interrupted run may still carry a summary in output.
      return result.status === "completed" ? result.output : (result.output ?? result.reason);
    },
  },
});
```

Your handler decides when the agent runs and what happens before and after.
Add a [conversation](packages/examples/src/lessons/03_conversation.ts) to
remember earlier requests, or [tools](packages/examples/src/lessons/02_tools.ts)
to act.

## Run the tutorial

The [numbered tutorial](packages/examples/README.md) goes from this agent to
approvals, parallel research workers, a coding agent in a
[Modal](https://modal.com) sandbox, and a support session with live controls.
You need Node.js 24 or later, pnpm 12, and a Restate server, for example
`pnpm dlx @restatedev/restate-server`:

```sh
pnpm install --frozen-lockfile
export OPENAI_API_KEY=...   # lessons that need other keys say so
pnpm dev
```

In another terminal, register the endpoint and call the first lesson:

```sh
pnpm dlx @restatedev/restate deployments register http://localhost:9080
curl localhost:8080/Hello/ask --json '{"message":"Say hello in one sentence."}'
```

### Restart the service while a run waits for approval

[Lesson 06](packages/examples/src/lessons/06_human_approval.ts) holds a tool
call until a person approves it:

1. Start a request. It waits for your approval:

   ```sh
   curl localhost:8080/TicketApproval/bob/ask --json '{"message":"Close ticket T-42 after I approve it."}'
   ```

2. Stop `pnpm dev` and start it again. The request keeps waiting, because
   Restate holds it, not your service.

3. In another terminal, copy `invocationId` and `signalName` from the pending
   approval request, and approve the call:

   ```sh
   curl --request POST localhost:8080/TicketApproval/bob/status
   curl localhost:8080/TicketApproval/bob/approve --json '{
     "invocationId": "<copy from status>",
     "signalName": "<copy from the same request>",
     "approved": true
   }'
   ```

The run continues from the approval without repeating its model call, and the
first request returns the agent's reply. The Restate UI at
[http://localhost:9070](http://localhost:9070) shows the run's journal.

## What's included

| Capability                                                                       | What you can do                                                                                                                                                                 | API                                                                                         |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| [Tools](packages/examples/src/lessons/02_tools.ts)                               | Call APIs and Restate operations from tools. `asyncTool` journals one async function as one step, and `tool` journals each Restate operation it runs.                           | `asyncTool`, `tool`                                                                         |
| [Conversations](packages/examples/src/lessons/03_conversation.ts)                | Keep history between requests in object state, or pass the messages yourself.                                                                                                   | `run(input, {conversation})`, `run(input, {messages})`                                      |
| [Saved progress](packages/examples/src/lessons/09_support_session.ts)            | Read a running agent's messages from a shared handler, and keep the history of a failed run.                                                                                    | `{conversation}` saves as the run goes; `messagesOf(error)`                                 |
| [Typed output](packages/examples/src/lessons/04_structured_output.ts)            | Validate the final answer against a schema.                                                                                                                                     | `agent({output})`                                                                           |
| [Human approval](packages/examples/src/lessons/06_human_approval.ts)             | Hold a tool call until a person approves it, minutes or weeks later. While the run only waits, no process runs it.                                                              | `needsApproval`, `onApproval`, `humanApprovalTool`                                          |
| [Steering and interruption](packages/examples/src/lessons/09_support_session.ts) | Add a message to a running agent, or stop it with a summary of what it completed. An interrupt also stops sub-agents and forks, and cancels calls to other handlers.            | `run(input, {steeringSignal, interruptSignal})` or `{controls}`                             |
| [Guardrails](packages/examples/src/lessons/13_tool_guardrail.ts)                 | Check a run's input, model requests, tool calls and answer in code, and reject or rewrite them.                                                                                 | `beforeRun`, `beforeStep`, `beforeTool`, `afterTool`, `afterRun`, `before`                  |
| [Progress events](packages/examples/src/lessons/16_progress_feed.ts)             | Follow an agent's steps and tool calls while it works.                                                                                                                          | `run(input, {onProgress})`, `context.progress`                                              |
| [Planning](packages/examples/src/lessons/21_planning.ts)                         | Let the model write its plan as steps with a status and keep it current. Each version reaches `onProgress`, and `onPlan` can save it for a status handler.                      | `planTool`, `onPlan`                                                                        |
| Streamed model text                                                              | Stream model output to a client. Chunks are not journaled.                                                                                                                      | `aiModel({onChunk})` (`/provider`)                                                          |
| [Restate services as tools](packages/examples/src/lessons/10_service_tool.ts)    | Call other agents, workflows and services over durable RPC. Restate records each call and its result, so a crash on either side doesn't lose the call or send it twice.         | `serviceTool`, `handlerTool`, `restateTools` (`/discovery`)                                 |
| Sub-agents                                                                       | Delegate a task to another agent as one tool call. The sub-agent runs in the same invocation and shares its journal.                                                            | `agentTool`                                                                                 |
| [Forks](packages/examples/src/lessons/20_forked_agents.ts)                       | Start copies of the running agent for side tasks, with the conversation so far.                                                                                                 | `forkAgentTool`                                                                             |
| Handoffs                                                                         | Transfer the run to a specialist agent, with its history.                                                                                                                       | `handoff`                                                                                   |
| Background tools                                                                 | Run sleeps and slow operations while the model keeps working, and cancel them.                                                                                                  | `background: true`, `sleepTool`, `cancelOperationTool`                                      |
| Code mode                                                                        | Let the model write one JavaScript program that combines tool calls. Each call in it is journaled and passes the same guardrails and approvals as a direct call. On by default. | `agent({codeMode})`, in QuickJS; `programTool` (`/program`)                                 |
| Tool search                                                                      | Keep a large tool catalog out of every request; the model loads schemas it needs. On by default.                                                                                | `deferred: true`; `agent({toolSearch})`                                                     |
| [MCP](packages/examples/src/lessons/17_mcp_tools.ts)                             | Use tools from MCP servers.                                                                                                                                                     | `mcpTools` (`/mcp`), passed as `run(input, {tools})`                                        |
| [Skills](packages/examples/src/lessons/19_skills.ts)                             | Load task-specific instructions when a task needs them.                                                                                                                         | `agent({skills})` with any `SkillSource`, `skills([...])`                                   |
| [AG-UI clients](packages/examples/src/lessons/18_ag_ui.ts)                       | Serve AG-UI frontends such as CopilotKit, including approvals and client-run tools.                                                                                             | `onProgress`, `onApproval` and client-run tools as AG-UI events                             |
| [Web search](packages/examples/src/lessons/14_web_search.ts)                     | Answer with public sources through an example tool that calls Tavily.                                                                                                           | Example-local `asyncTool`                                                                   |
| Large tool results                                                               | Show the model a preview of a large result; the model reads the rest when it needs it.                                                                                          | `agent({toolResults})`, `read_tool_result`                                                  |
| [Long runs](packages/examples/src/lessons/09_support_session.ts)                 | Summarize older messages when the context grows. On by default.                                                                                                                 | `agent({compaction, contextWindow})`                                                        |
| Limits                                                                           | Bound steps, tool calls, nesting depth and answer length, and summarize a run that a limit stops.                                                                               | `maxSteps`, `maxToolCalls`, `maxToolDepth`, `maxOutputChars`, `maxOutputTokens`, `finalize` |
| [Flow control](https://docs.restate.dev/services/flow-control)                   | Limit how many sessions run at once, for example per tenant.                                                                                                                    | Restate scopes and limit keys                                                               |
| Usage totals                                                                     | Read token usage, including for a failed run.                                                                                                                                   | `result.usage`, `usageOf(error)`                                                            |
| [Models](packages/examples/src/lessons/01_hello.ts)                              | Use any AI SDK model, route model calls through a Restate handler, or write your own adapter.                                                                                   | `aiModel`, `modelGateway` (`/provider`), `journaledModel`                                   |

Subpaths are imports from `@restatedev/harness`, such as
`@restatedev/harness/mcp`. `aiModel` accepts an OpenTelemetry `tracer`, and
marks prompt-cache points for Anthropic and Bedrock unless `caching: false`.

## Skills for coding agents

The [Restate plugin](https://github.com/restatedev/skills) adds the
`restate-harness`, `restate-gen-sdk` and `building-restate-services` skills
and connects the Restate docs MCP server. Install it in Claude Code:

```text
/plugin marketplace add restatedev/skills
/plugin install restatedev@restatedev-plugin
```

For Codex, Cursor and other coding agents, see the
[install instructions](https://github.com/restatedev/skills#install-plugin).
The harness skills are written in
[`plugins/restate-harness`](plugins/restate-harness), and `restatedev/skills`
syncs them from each release. To try local changes, run
`claude --plugin-dir plugins/restate-harness`.

## Workspace

| Package                                             | Purpose                                                              |
| --------------------------------------------------- | -------------------------------------------------------------------- |
| [`@restatedev/harness`](packages/core)              | The harness, published to npm, plus the optional subpaths above      |
| [`@restatedev/harness-examples`](packages/examples) | Numbered tutorials, from a first run to multi-agent workflows        |
| [`@restatedev/harness-tests`](packages/tests)       | Unit, replay, and type tests, plus integration tests against Restate |

The [domain glossary](CONTEXT.md) defines runs, steps, sessions, conversations,
and lifecycle controls.

## Development

Requires Node.js 24+ and pnpm 12. Integration tests also need Docker.

```sh
pnpm build             # compile, TypeScript 7 type check, type-aware Oxlint, Oxfmt check
pnpm test              # unit and journal-replay tests
pnpm test:integration  # a real Restate server with forced replay, via Testcontainers
```

`pnpm check` runs all three. `pnpm lint:fix` and `pnpm format:fix` apply fixes.
[CI](.github/workflows/ci.yml) runs the same checks on every pull request and
push to `main`. Provider and MCP fixtures need no paid credentials.

`pnpm dev` compiles `packages/core` once at startup. After changing it, restart
`pnpm dev` and register the endpoint again so Restate sees changed services.

## Release

To cut a release of `@restatedev/harness`, bump the version, commit, and tag
with one command, then push both:

```sh
./scripts/prepare-release.sh 0.1.0        # or 0.2.0-rc.1 for a pre-release
git push --atomic origin HEAD:main v0.1.0
```

The [release workflow](.github/workflows/release.yml) runs CI on the tagged
commit, publishes the package to npm, and creates the GitHub release.
Pre-releases are published under their identifier as dist-tag (`rc`, `beta`),
never as `latest`.
