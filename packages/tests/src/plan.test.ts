import assert from "node:assert/strict";
import {test} from "node:test";
import * as r from "@restatedev/restate-sdk-gen";
import {
  agent,
  planTool,
  type ModelResponse,
  type PlanItem,
  type ProgressEvent,
} from "@restatedev/harness";
import {testContext} from "./helpers.js";
const ctx = () => testContext("plan");
const done: ModelResponse = {type: "final", text: "done"};
const call = (name: string, id = name, input = {}) => ({id, name, input});
const batch = (...calls: ReturnType<typeof call>[]): ModelResponse => ({type: "tool_calls", calls});

const first: PlanItem[] = [
  {content: "Read the invoice", status: "in_progress"},
  {content: "Check the totals", status: "pending"},
];
const second: PlanItem[] = [
  {content: "Read the invoice", status: "completed"},
  {content: "Check the totals", status: "in_progress"},
];

void test("each plan reaches onProgress as tool progress, and the model gets the counts", async () => {
  const plans: unknown[] = [];
  const results: unknown[] = [];
  const a = agent({
    tools: {plan: planTool()},
    *model(request) {
      if (request.step === 1) return batch(call("plan", "p1", {items: first}));
      if (request.step === 2) return batch(call("plan", "p2", {items: second}));
      return done;
    },
  });
  const result = await r.execute(
    ctx(),
    a.run("go", {
      *onProgress(event: ProgressEvent) {
        if (event.type === "tool-progress") plans.push(event.value);
        if (event.type === "tool-end") results.push(event.result);
      },
    }),
  );
  assert.equal(result.status, "completed");
  assert.deepEqual(plans, [{plan: first}, {plan: second}]);
  assert.deepEqual(results, [
    {status: "success", output: {steps: 2, completed: 0}},
    {status: "success", output: {steps: 2, completed: 1}},
  ]);
});

void test("onPlan gets each plan and the tool context, before the progress event", async () => {
  const order: string[] = [];
  const kept: PlanItem[][] = [];
  const a = agent<{session: string}>({
    tools: {
      plan: planTool<{session: string}>({
        *onPlan(items, context) {
          order.push(`kept for ${context.context.session}`);
          kept.push(items);
        },
      }),
    },
    *model(request) {
      return request.step === 1 ? batch(call("plan", "p", {items: first})) : done;
    },
  });
  await r.execute(
    ctx(),
    a.run("go", {
      context: {session: "s1"},
      *onProgress(event: ProgressEvent) {
        if (event.type === "tool-progress") order.push("progress");
      },
    }),
  );
  assert.deepEqual(kept, [first]);
  assert.deepEqual(order, ["kept for s1", "progress"]);
});

void test("a plan with an unknown status or too many steps goes back to the model as invalid input", async () => {
  const results = new Map<string, unknown>();
  const a = agent({
    tools: {plan: planTool({maxItems: 1})},
    *model(request) {
      if (request.step === 1)
        return batch(
          call("plan", "bad", {items: [{content: "Do it", status: "maybe"}]}),
          call("plan", "long", {items: first}),
        );
      return done;
    },
  });
  const result = await r.execute(
    ctx(),
    a.run("go", {
      *onProgress(event: ProgressEvent) {
        if (event.type === "tool-end") results.set(event.callId, event.result);
      },
    }),
  );
  assert.equal(result.status, "completed");
  const bad = results.get("bad") as {code: string; message: string};
  const long = results.get("long") as {code: string; message: string};
  assert.equal(bad.code, "invalid_input");
  assert.match(bad.message, /"path": \[\s*"items",\s*0,\s*"status"\s*\]/);
  assert.equal(long.code, "invalid_input");
  assert.match(long.message, /expected array to have <=1 items/);
});
