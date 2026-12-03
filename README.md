# Restate Harness

Restate Harness is a TypeScript agent harness built natively on durable
execution. It journals every step of the agent loop, from each model call and
tool call to each guardrail check, on [Restate](https://restate.dev)'s durable
execution runtime, which adds a few milliseconds per step. When the service
crashes or you deploy a new version, a run continues from its last completed
step instead of starting over.

Restate's event-driven execution model makes the harness a good fit for
always-on agents that react to events, wait for people, and serve many
concurrent sessions. The same runtime runs the agent loop, the workflows the
agent starts, and the control plane around it. The harness distills the
patterns that developers use to build agents on Restate, at companies such as
[Replit](https://restate.dev/use-cases/replit).

Use it in one of three ways:

- **As a library.** Install `@restatedev/harness` and run agents inside your
  Restate services. Start with the
  [quickstart prompt](#start-with-your-coding-agent), the
  [template](https://github.com/restatedev/ai-examples/tree/main/restate-harness/template)
  or the [numbered tutorial](packages/examples/README.md), and read the
  [documentation](https://docs.restate.dev/harness).
- **As a blueprint.** Restate provides the durability, so the harness's own
  code stays small. Apply its patterns in your own agent loop instead of
  forking and maintaining a harness library.
- **As a complete application.** The
  [agent reference architecture](https://github.com/restatedev/ai-examples/tree/main/restate-harness/reference-architecture)
  runs agents behind a web UI, with a message queue, approvals, schedules,
  sandboxes and child agents. Run it, extend it, or take it apart to build your
  own harness on Restate.

## Why build agents on durable execution

Agents in production run for minutes, sometimes for days. They wait on models,
tools and people, and they receive new instructions while they work. When a
process stops halfway through, the agent shouldn't lose its work or repeat a
tool call that already had side effects. Durable execution solves this, but it
has often been too slow to journal every model call and tool call. Restate adds
a few milliseconds per step, so the harness journals the agent loop step by
step.

- **Fine-grained durability.** The harness journals each model call, tool call,
  guardrail check and parallel branch separately, down to the tool calls inside
  a code-mode program. After a failure, the run replays its journal and
  continues with the next step, so completed calls don't run again.
- **Simple to adapt.** Restate provides durability, concurrency, queueing and
  flow control, some of the hardest parts of an agent harness. The harness builds
  features such as steering within a run, code mode, background tools and
  compaction from a few Restate primitives:
  [durable coroutines](https://docs.restate.dev/develop/ts/concurrent-tasks#durable-coroutines),
  signals and Virtual Object state.
- **One runtime for the agent and everything around it.** The control plane
  (sessions, prompt queues, sandbox lifecycles, routing to sub-agents), the
  agent loop, and the workflows the agent starts all run as Restate handlers.
  Calls between them go through Restate, so they're reliable by default, follow
  [flow control](https://docs.restate.dev/services/flow-control) such as
  per-tenant concurrency limits, and let the caller suspend while it waits.
- **Always-on and reactive.** Agents start on messages, webhooks and schedules.
  A run that waits for an approval, a timer, a workflow or another agent
  suspends: no process holds it, so on a serverless platform no function runs
  until the wait ends. Other handlers steer or interrupt a running agent
  through durable signals that survive restarts.
- **Observable.** The Restate UI shows each run's journal, with every model
  call, tool call and signal. A call to another agent or workflow expands into
  that handler's own journal.

## What you can build

- **Coding agents** that build an app with a user in a long-running session
  with its own sandbox, while the user approves actions and steers or stops
  the work.
- **Software factories**, in which a GitHub or Linear webhook starts a pipeline:
  one agent triages the issue, another writes the change, and a third reviews
  it.
- **Research agents** that run for hours and fan out to sub-agents.
- **Agent platforms** that connect agents, MCP servers, model gateways and
  internal APIs through durable RPC, with concurrency limits per team or
  tenant.
- **Chat assistants** with many concurrent conversations, each with its own
  history, in which users steer or interrupt the agent while it runs.
- **Always-on agents** that wake up on schedules, webhooks and messages, and
  hold no process while they wait for hours or days in between.

## Start with your coding agent

Paste the quickstart prompt into a coding agent such as Claude Code or Codex.
The agent downloads the template, installs the
[Restate skills](https://github.com/restatedev/skills), starts a local Restate
Server, and runs a weather agent. The same prompt is on the
[quickstart page](https://docs.restate.dev/ai-quickstart).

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

Install the harness next to the Restate SDKs it builds on:

```sh
npm install @restatedev/harness @restatedev/restate-sdk @restatedev/restate-sdk-gen @ai-sdk/openai
```

Then run an agent in a handler of Restate's generator SDK:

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
This is lesson 01 without its input schema, on a fixed OpenAI model. Each
request starts with no conversation history. Add a
[conversation](packages/examples/src/lessons/03_conversation.ts) when the agent
needs to remember earlier requests, or add
[tools](packages/examples/src/lessons/02_tools.ts) when it needs to act.

## Run the tutorial

The [numbered tutorial](packages/examples/README.md) starts with this smallest
agent and builds toward approvals, a research report from parallel workers, a
coding agent in a [Modal](https://modal.com) sandbox, and a support session
with live controls. You need Node.js 24 or later and pnpm 12. Start a Restate
server, for example with `pnpm dlx @restatedev/restate-server`, then run the
example endpoint:

```sh
pnpm install --frozen-lockfile
export OPENAI_API_KEY=...
# Each lesson defines its model locally; edit that definition to change providers.
# Lessons that need other keys say so.
pnpm dev
```

In another terminal:

```sh
pnpm dlx @restatedev/restate deployments register http://localhost:9080
curl localhost:8080/Hello/ask --json '{"message":"Say hello in one sentence."}'
```

TypeScript callers can use Restate's typed client instead, as the
[example integration tests](packages/tests/src/examples.integration.ts) do:

```ts
import {connect} from "@restatedev/restate-sdk-clients";
import {hello} from "@restatedev/harness-examples/hello";

const answer = await connect({url: "http://localhost:8080"})
  .client(hello)
  .ask({message: "Say hello in one sentence."});
console.log(answer);
```

`pnpm dev` compiles `packages/core` once at startup. After changing it, restart
`pnpm dev` and run the `register` command again so Restate sees changed services.

### Restart the service while a run waits for approval

[Lesson 06](packages/examples/src/lessons/06_human_approval.ts) pauses a tool
call until a person approves it. Restart the service while the run waits, then
approve the call:

1. Start a request. It waits for your approval:

   ```sh
   curl localhost:8080/TicketApproval/bob/ask --json '{"message":"Close ticket T-42 after I approve it."}'
   ```

2. Stop `pnpm dev` and start it again. The first request keeps waiting, because
   Restate holds it, not your service.

3. In another terminal, read the pending approval request and copy its
   `invocationId` and `signalName`:

   ```sh
   curl --request POST localhost:8080/TicketApproval/bob/status
   ```

4. Approve the call:

   ```sh
   curl localhost:8080/TicketApproval/bob/approve --json '{
     "invocationId": "<copy from status>",
     "signalName": "<copy from the same request>",
     "approved": true
   }'
   ```

The run continues from the approval without repeating the model call that
requested the tool, and the first request returns the agent's reply. The
Restate UI at [http://localhost:9070](http://localhost:9070) shows the run's
journal: the model calls, the approval and the tool call.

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
next step, runs the tool calls in the model's response, and repeats until the
model answers. Restate makes each part of that loop durable.

### Recover a run from its journal

The harness records every model response and tool result in the handler's
journal. After a crash, Restate invokes the handler again with its journal.
Completed model calls and tool calls return their recorded results instead of
running again, so the run continues with the step that hadn't finished. A run
that resumes after a long wait replays its journal the same way.

![A run completes a model call, getWeather and webSearch, and each result is recorded in the journal. The process crashes during executeCommand. After the restart, the run takes the recorded results from the journal, runs executeCommand again, and continues.](.github/images/durable-turn.svg)

You set retry policies on model calls and tools. A terminal failure in a tool
or a hook goes to the model, which decides what to do next, and an
`AgentTerminalError` stops the run.

### Retry each parallel tool call on its own

When a model response contains several tool calls, the harness runs them
concurrently in the same invocation. Each call records its own steps in the
journal. When one step fails, Restate retries that step, while the other calls
keep their results. The next model call receives all results.

![A model call returns three tool calls that run at the same time. getWeather and webSearch complete and keep their results. readFile fails twice and Restate retries it until it succeeds. All three results go to the next model call.](.github/images/parallel-tool-calls.svg)

Background tools, such as `sleepTool` or a tool with `background: true`, return
a pending result immediately, so the model keeps working while they run. The
run doesn't complete while background work is pending: when the model answers
first, the harness waits for the pending results and asks the model again.

### Steer and interrupt a run with durable signals

Pass the names of two Restate signals to `run`, and any handler can control the
running agent by resolving them:

- **Steering** adds a message to the run's history. Tool calls that are already
  running finish first. When the message arrives during a model call, the
  harness discards that call's response and asks the model again with the new
  message.
- **Interruption** cancels the run's unfinished tool calls, including sub-agents
  and calls to other handlers. The model then summarizes what the run
  completed, and the run returns with status `interrupted`.

Restate stores each signal until the run reads it, so a signal survives a
restart of the run's process.
[Lesson 09](packages/examples/src/lessons/09_support_session.ts) sends both
from shared handlers of a Virtual Object.

![A caller starts a run. A steering message arrives while webSearch runs; webSearch finishes, and the message is added to the next model call. An interrupt cancels the second webSearch, and the model summarizes what the run completed.](.github/images/steer-interrupt.svg)

### Suspend a run while it waits for approval

A tool with `needsApproval: true` passes the approval request to your
`onApproval` handler, then waits on a Restate signal for the decision. When
nothing else in the run is in progress, Restate suspends the invocation: until
the decision arrives, no process runs the agent, and Restate keeps only its
journal and state. The approval can take weeks. You can deploy new versions of
the service in the meantime, because Restate resumes the invocation on the
deployment that started it. Durable sleeps and calls to other Restate handlers
wait the same way.

![On Monday the run waits for a person to approve a deploy. The run suspends and no process runs it, while version v2 of the service is deployed. When the approval arrives on Tuesday, the run resumes on v1, the deployment that started it, and runs the deploy.](.github/images/durable-wait.svg)

### Replay code-mode programs from the journal

In code mode, the model writes one JavaScript program that calls several
tools, and only the program's return value enters the model's context. The
harness adds a `run_program` tool for this by default. The program runs in a
QuickJS sandbox inside the invocation, without access to the network, the
filesystem, timers, `Date` or `Math.random`. Each tool call the program makes
is a regular tool call: it goes through the same guardrails and approvals, and
its steps are recorded in the journal.

That makes the program replayable. After a crash, the harness runs the program
again in a fresh sandbox and gives it the recorded tool results, in the order
they first completed. Because the program can't read anything else, it reaches
the same point as before and continues with the calls that hadn't finished.

![The model calls run_program with a JavaScript program that calls getWeather twice and then executeCommand. Each tool call is recorded in the journal. The process crashes during executeCommand. After the restart, the program runs again: both getWeather results come from the journal, executeCommand runs again, and the program's result goes to the model.](.github/images/code-mode.svg)

### Keep the conversation in Virtual Object state

A Virtual Object is a set of handlers with key-value state, addressed by a key.
A `Conversation` stores the agent's messages in the state of the Virtual Object
that runs it, so your application needs no database for them. Restate runs a
Virtual Object's exclusive handlers one at a time per key, so only one run at a
time writes a conversation, without locks. Shared handlers only read state and
run alongside the exclusive ones. The run saves its messages after each model
call that returns tool calls, so a shared handler can read the messages of a
running agent.

The conversation is stored in keys of 8 messages each, and a run loads only the
keys it needs. When the context grows past a limit, the harness summarizes the
older messages before the next model call. From then on, a run loads the
summary and the messages after it.

[Lesson 09](packages/examples/src/lessons/09_support_session.ts) keeps one
conversation per key in the `AiSession` Virtual Object. Its exclusive `doTurn`
handler runs the agent, and its shared `history` handler reads the messages,
also while a run is in progress.

![Inside Restate, the AiSession Virtual Object with key bob keeps the conversation in its key-value state: messages in keys of 8 each, and a summary of messages 0 to 31 in a key of its own. The exclusive doTurn handler reads the summary and the newer keys, does not load the summarized ones, and writes a new key. The shared history handler runs alongside it and reads a page of older keys.](.github/images/state.svg)

## What Restate, the harness and your application each provide

| Layer                        | What it provides                                                                                                                                                                                                                                           |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Restate**, the runtime     | Durable execution with retries, Virtual Objects with their own state, durable calls and delayed calls, signals and awakeables, suspension while waiting, an HTTP ingress with idempotency, and a UI to inspect every invocation.                           |
| **Restate Harness**, the run | The agent loop inside one handler: model calls, parallel and background tool calls, conversations and their compaction, steering and interruption, approvals, guardrails, MCP, Restate services as tools, sub-agents and forks, code mode and tool search. |
| **Your application**         | Everything around the run: which handler runs which agent, who can steer, interrupt or approve, where approval requests go, a queue for incoming messages, users and authentication, and the UI.                                                           |

The [agent reference architecture](https://github.com/restatedev/ai-examples/tree/main/restate-harness/reference-architecture)
builds the application layer for a chat agent: a controller with a message
queue, approvals, memories, schedules, child agents, sandboxes and a web UI.
Before you deploy your own, review the harness
[production checklist](https://docs.restate.dev/harness/production-checklist)
for model calls, limits, tools and sessions.

## Skills for coding agents

The [Restate plugin](https://github.com/restatedev/skills) teaches coding agents
to build with Restate and the harness. It connects the Restate docs MCP server
and adds three skills:

- **`restate-harness`** covers the harness: tools, conversations, approvals,
  guardrails, live controls, and multi-agent workflows.
- **`restate-gen-sdk`** covers Restate's generator SDK: services, objects,
  workflows, durable RPC, fan-out, signals, and patterns for composing small
  handlers into larger applications.
- **`building-restate-services`** covers Restate services in general, from
  design to debugging and the Restate CLI.

Install it in Claude Code:

```text
/plugin marketplace add restatedev/skills
/plugin install restatedev@restatedev-plugin
```

For Codex and Cursor, see the
[plugin's install instructions](https://github.com/restatedev/skills#install-plugin).
For other coding agents, `npx skills add restatedev/skills` installs the same
skills without the MCP server.

The `restate-harness` and `restate-gen-sdk` skills come from this repository:
their source is in [`plugins/restate-harness`](plugins/restate-harness), and
`restatedev/skills` syncs them from each harness release, so they match the
version you install from npm. To try local changes in Claude Code, run
`claude --plugin-dir plugins/restate-harness`.

Describe the agent in terms of your application and let the coding agent find
the APIs, for example:

- "Add an agent to the `Orders` service that answers questions about an order,
  with a tool that calls our orders API."
- "Require a person's approval before the `refund` tool runs for amounts over
  100 euros."
- "Keep one conversation per customer, and add shared handlers that steer or
  interrupt the running agent."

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
