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

![Callers reach the agent through Restate over HTTP, an SDK client or a webhook. The Agent is a Virtual Object with three entry points: ask, whose calls wait in a per-key queue in Restate, and steer and approve, which send signals into the running loop. Inside the Agent, the conversation lives in key-value state, split into message keys, and Restate Harness runs the agent loop between model calls and tool calls. Each completed step adds an entry to the journal in Restate, and the harness saves new messages to the conversation. The loop calls LLMs, sandboxes and MCP servers, and other Restate services such as workflows, sub-agents and gateways over durable RPC.](.github/images/hero.svg)

- **Durable execution.** Every model call and tool call is journaled, including
  parallel tool calls and the tool calls of code-mode programs. After a crash,
  a run continues from its last completed step. Each step adds only around 2.5
  milliseconds.
- **Steering, interrupts and approvals.** Send a running agent new
  instructions, stop it, or make a tool call wait for a person's approval.
- **Suspension.** While a run waits for a person, a timer or another service,
  no process runs it.
- **Sessions and workflows on the same runtime.** A session is a Virtual
  Object: Restate queues its requests per key, and the harness stores its
  conversation in the object's state. The agent calls workflows, other agents
  and your services over durable RPC, and
  [flow control](https://docs.restate.dev/services/flow-control) limits how
  many run at once, for example per tenant.
- **Easy to adapt.** The harness is small because it builds on Restate's
  [durable coroutines](https://docs.restate.dev/develop/ts/concurrent-tasks#durable-coroutines),
  signals and state. Change it, or reuse its patterns in your own agent loop.
- **Observability.** The Restate UI shows the journal of every run, and
  let's you cancel, pause, or restart a run, when needed.

Use it for agents that run longer than a request, wait for people or events, or
run alongside many others: coding agents, research agents, software factories,
agent platforms, chat assistants, and always-on agents that wake up on
schedules and webhooks. The harness is based on how teams such as
[Replit](https://restate.dev/use-cases/replit) build agents on Restate.

## Get started

- **With a coding agent:** paste the quickstart prompt below into Claude Code,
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

| Capability                                                                       | What you can do                                                                                   | API                                                                                         |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| [Tools](packages/examples/src/lessons/02_tools.ts)                               | Call APIs and Restate operations from tools. Restate journals each result.                        | `asyncTool`, `tool`                                                                         |
| [Conversations](packages/examples/src/lessons/03_conversation.ts)                | Keep history between requests in object state, or pass the messages yourself.                     | `run(input, {conversation})`, `run(input, {messages})`                                      |
| [Saved progress](packages/examples/src/lessons/09_support_session.ts)            | Read a running agent's messages from a shared handler, and keep the history of a failed run.      | `{conversation}` saves as the run goes; `messagesOf(error)`                                 |
| [Typed output](packages/examples/src/lessons/04_structured_output.ts)            | Validate the final answer against a schema.                                                       | `agent({output})`                                                                           |
| [Human approval](packages/examples/src/lessons/06_human_approval.ts)             | Hold a tool call until a person approves it, minutes or weeks later.                              | `needsApproval`, `onApproval`, `humanApprovalTool`                                          |
| [Steering and interruption](packages/examples/src/lessons/09_support_session.ts) | Add a message to a running agent, or stop it with a summary of what it completed.                 | `run(input, {steeringSignal, interruptSignal})` or `{controls}`                             |
| [Guardrails](packages/examples/src/lessons/13_tool_guardrail.ts)                 | Check a run's input, model requests, tool calls and answer in code, and reject or rewrite them.   | `beforeRun`, `beforeStep`, `beforeTool`, `afterTool`, `afterRun`, `before`                  |
| [Progress events](packages/examples/src/lessons/16_progress_feed.ts)             | Follow an agent's steps and tool calls while it works.                                            | `run(input, {onProgress})`, `context.progress`                                              |
| Streamed model text                                                              | Stream model output to a client. Chunks are not journaled.                                        | `aiModel({onChunk})` (`/provider`)                                                          |
| [Restate services as tools](packages/examples/src/lessons/10_service_tool.ts)    | Offer handlers of your Restate services as tools, each call with its own journal and retries.     | `serviceTool`, `handlerTool`, `restateTools` (`/discovery`)                                 |
| Sub-agents                                                                       | Delegate a task to another agent as one tool call.                                                | `agentTool`                                                                                 |
| [Forks](packages/examples/src/lessons/20_forked_agents.ts)                       | Start copies of the running agent for side tasks, with the conversation so far.                   | `forkAgentTool`                                                                             |
| Handoffs                                                                         | Transfer the run to a specialist agent, with its history.                                         | `handoff`                                                                                   |
| Background tools                                                                 | Run sleeps and slow operations while the model keeps working, and cancel them.                    | `background: true`, `sleepTool`, `cancelOperationTool`                                      |
| Code mode                                                                        | Let the model write one JavaScript program that combines tool calls. On by default.               | `agent({codeMode})`, in QuickJS; `programTool` (`/program`)                                 |
| Tool search                                                                      | Keep a large tool catalog out of every request; the model loads schemas it needs. On by default.  | `deferred: true`; `agent({toolSearch})`                                                     |
| [MCP](packages/examples/src/lessons/17_mcp_tools.ts)                             | Use tools from MCP servers.                                                                       | `mcpTools` (`/mcp`), passed as `run(input, {tools})`                                        |
| [Skills](packages/examples/src/lessons/19_skills.ts)                             | Load task-specific instructions when a task needs them.                                           | `agent({skills})` with any `SkillSource`, `skills([...])`                                   |
| [AG-UI clients](packages/examples/src/lessons/18_ag_ui.ts)                       | Serve AG-UI frontends such as CopilotKit, including approvals and client-run tools.               | `onProgress`, `onApproval` and client-run tools as AG-UI events                             |
| [Web search](packages/examples/src/lessons/14_web_search.ts)                     | Answer with public sources through an example tool that calls Tavily.                             | Example-local `asyncTool`                                                                   |
| Large tool results                                                               | Show the model a preview of a large result; the model reads the rest when it needs it.            | `agent({toolResults})`, `read_tool_result`                                                  |
| [Long runs](packages/examples/src/lessons/09_support_session.ts)                 | Summarize older messages when the context grows. On by default.                                   | `agent({compaction, contextWindow})`                                                        |
| Limits                                                                           | Bound steps, tool calls, nesting depth and answer length, and summarize a run that a limit stops. | `maxSteps`, `maxToolCalls`, `maxToolDepth`, `maxOutputChars`, `maxOutputTokens`, `finalize` |
| Usage totals                                                                     | Read token usage, including for a failed run.                                                     | `result.usage`, `usageOf(error)`                                                            |
| [Models](packages/examples/src/lessons/01_hello.ts)                              | Use any AI SDK model, route model calls through a Restate handler, or write your own adapter.     | `aiModel`, `modelGateway` (`/provider`), `journaledModel`                                   |

Subpaths are imports from `@restatedev/harness`, such as
`@restatedev/harness/mcp`. `aiModel` accepts an OpenTelemetry `tracer`, and
marks prompt-cache points for Anthropic and Bedrock unless `caching: false`.

## How it works

The harness runs the agent loop inside your handler: it asks the model for the
next step, runs the tool calls in the response, and repeats until the model
answers. Restate makes each part of the loop durable.

### Recover a run from its journal

The harness records every model response and tool result in the handler's
journal. After a crash, Restate invokes the handler again: completed steps
return their recorded results, and the run continues with the step that hadn't
finished.

![A run completes a model call, getWeather and webSearch, and each result is recorded in the journal. The process crashes during executeCommand. After the restart, the run takes the recorded results from the journal, runs executeCommand again, and continues.](.github/images/durable-turn.svg)

You set retry policies on model calls and tools. A terminal error in a tool or
hook goes to the model, which decides what to do next. An
`AgentTerminalError` stops the run.

### Retry each parallel tool call on its own

The harness runs the tool calls of one model response concurrently, and each
call records its own steps. When one step fails, Restate retries only that
step.

![A model call returns three tool calls that run at the same time. getWeather and webSearch complete and keep their results. readFile fails twice and Restate retries it until it succeeds. All three results go to the next model call.](.github/images/parallel-tool-calls.svg)

Background tools return a pending result immediately, so the model keeps
working while they run. The run doesn't complete until their results arrive.

### Steer and interrupt a run with durable signals

Pass two Restate signal names to `run`, and any handler can resolve them:

- **Steering** adds a message to the next model call. Running tool calls
  finish first; a model call in progress is discarded and asked again.
- **Interruption** cancels unfinished tool calls, including sub-agents and
  calls to other handlers. The model then summarizes what the run completed.

Restate keeps each signal until the run reads it, also across restarts.
[Lesson 09](packages/examples/src/lessons/09_support_session.ts) sends both
from shared handlers of a Virtual Object.

![A caller starts a run. A steering message arrives while webSearch runs; webSearch finishes, and the message is added to the next model call. An interrupt cancels the second webSearch, and the model summarizes what the run completed.](.github/images/steer-interrupt.svg)

### Suspend a run while it waits for approval

A tool with `needsApproval: true` passes the request to your `onApproval`
handler and waits on a Restate signal. When nothing else in the run is in
progress, Restate suspends the invocation: no process holds it, and Restate
keeps only its journal and state.
When the decision arrives, the run resumes on the deployment that started it,
even if you deployed a new version in the meantime. Durable sleeps and calls to
other handlers wait the same way.

![On Monday the run waits for a person to approve a deploy. The run suspends and no process runs it, while version v2 of the service is deployed. When the approval arrives on Tuesday, the run resumes on v1, the deployment that started it, and runs the deploy.](.github/images/durable-wait.svg)

### Replay code-mode programs from the journal

In code mode, the model writes one JavaScript program that calls several tools
through the `run_program` tool, and only the program's result enters the
context. The program runs in QuickJS without network, filesystem, timers,
`Date` or `Math.random`. Each tool call it makes goes through the same
guardrails, approvals and journal as a direct call. After a crash, the program
runs again with the recorded results and continues where it stopped.

![The model calls run_program with a JavaScript program that calls getWeather twice and then executeCommand. Each tool call is recorded in the journal. The process crashes during executeCommand. After the restart, the program runs again: both getWeather results come from the journal, executeCommand runs again, and the program's result goes to the model.](.github/images/code-mode.svg)

### Keep the conversation in Virtual Object state

A Virtual Object is a set of handlers with key-value state, addressed by a key.
A `Conversation` keeps the agent's messages in that state, so you need no
database. Restate runs one exclusive handler per key at a time, so only one run
writes a conversation, without locks. Shared handlers read the state alongside
it, also while a run is in progress.

Messages are stored 8 per key. When the context grows past a limit, the harness
summarizes older messages, and later runs read the summary and the messages
after it. In [lesson 09](packages/examples/src/lessons/09_support_session.ts),
`doTurn` runs the agent and `history` reads the messages. The object preloads
only the conversation's metadata and summary, so Restate sends the message keys
when a handler reads them; by default it sends all of an object's state to each
invocation.

![Inside Restate, the AiSession Virtual Object with key bob keeps the conversation in its key-value state: messages in keys of 8 each, and a summary of messages 0 to 31 in a key of its own. The exclusive doTurn handler reads the summary and the newer keys, does not load the summarized ones, and writes a new key. The shared history handler runs alongside it and reads a page of older keys.](.github/images/state.svg)

## What Restate, the harness and your application each provide

| Layer                        | What it provides                                                                                                                                                                                                                                                   |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Restate**, the runtime     | Durable execution with retries, Virtual Objects with their own state and a queue per key, durable calls and delayed calls, signals and awakeables, suspension while waiting, flow control, an HTTP ingress with idempotency, and a UI to inspect every invocation. |
| **Restate Harness**, the run | The agent loop inside one handler: model calls, parallel and background tool calls, conversations and their compaction, steering and interruption, approvals, guardrails, MCP, Restate services as tools, sub-agents and forks, code mode and tool search.         |
| **Your application**         | Everything around the run: which handler runs which agent and which events start it, who can steer, interrupt or approve, where approval requests go, users and authentication, and the UI.                                                                        |

The
[agent reference architecture](https://github.com/restatedev/ai-examples/tree/main/restate-harness/reference-architecture)
is one way to build the application layer. Before you deploy, review the
[production checklist](https://docs.restate.dev/harness/production-checklist).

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
