// 21: Let an agent keep a plan you can read while it works.
import * as restate from "@restatedev/restate-sdk-gen";
import {agent, asyncTool, planTool, type PlanItem} from "@restatedev/harness";
import {z} from "zod";
import {openai} from "@ai-sdk/openai";
import {aiModel} from "@restatedev/harness/provider";

const model = aiModel({model: openai("gpt-5.6-luna")});

const onboarding = agent({
  model,
  instructions:
    "Onboard the new customer. First write your plan with the plan tool, then work through it, " +
    "updating the plan each time a step starts or finishes.",
  tools: {
    // Each call replaces the plan. onPlan runs inside the journaled tool call, so the
    // saved plan and the run's history agree after a retry.
    plan: planTool({
      *onPlan(items) {
        restate.state().set("plan", items);
      },
    }),
    checkCompany: asyncTool({
      description: "Look up a company in the demo register.",
      input: z.object({name: z.string()}),
      async execute({name}) {
        return {name, registered: true, country: "CH"};
      },
    }),
    openAccount: asyncTool({
      description: "Open a demo account for a company.",
      input: z.object({name: z.string()}),
      async execute({name}) {
        return {account: `ACC-${name.length * 1000}`};
      },
    }),
  },
});

/** One onboarding per key. `plan` answers while `onboard` runs. */
export const plannedOnboarding = restate.object({
  name: "PlannedOnboarding",
  handlers: {
    onboard: restate.schemas(
      {
        input: z.object({request: z.string().default("Onboard Acme AG.")}),
        output: z.string(),
      },
      function* ({request}) {
        const result = yield* onboarding.run(request);
        if (result.status !== "completed") return result.output ?? result.reason;
        return result.output;
      },
    ),
    // The current plan, including while the run is still working through it.
    *plan() {
      return (yield* restate.sharedState().get<PlanItem[]>("plan")) ?? [];
    },
  },
  options: {handlers: {plan: {shared: true}}},
});
