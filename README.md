<p align="center">
  <img src="assets/ai-agents-guide-hero.svg?v=3" alt="AI Agents Guide: four coding agents, Codex, Claude Code, Hermes and Freebuff, working around an orchestrator terminal" width="100%">
</p>

# AI Agents Guide

A practical guide to understanding AI agents, working with coding agents, writing better prompts, and getting more reliable results.

[Open the guide](https://mugdhoai.github.io/ai-agents-guide/)

## What this is

AI agents combine a model with instructions, context, tools, and an execution loop. Instead of only generating text, an agent can inspect information, choose actions, use tools, observe results, and continue until a task is complete.

This repository explains those ideas through practical examples and focused guides. The goal is to understand what is happening under the hood, not just learn another framework.

The live guide currently includes:

* Freebuff
* OpenAI Codex
* Claude Code
* Hermes
* Gemini CLI

Freebuff is a free option covered by the guide. The other sections document separate agents and their own setup, including any required accounts, plans, or providers.

## Which guide should you choose?

| Guide | Cost and access | Where it runs | Start here if |
| --- | --- | --- | --- |
| [Freebuff](https://mugdhoai.github.io/ai-agents-guide/freebuff.html) | Ad-supported daily allowance with no subscription or API key required. Optional plans raise the allowance | CLI, desktop, web, iPhone, and Android | You want to start coding with an agent today at no cost |
| [OpenAI Codex](https://mugdhoai.github.io/ai-agents-guide/codex.html) | All ChatGPT plans, including Free and Go, or separately billed API access. Codex Cloud requires an eligible paid plan | CLI, desktop app, IDE extension, and web | You already have a ChatGPT plan and want approval and sandbox controls |
| [Claude Code](https://mugdhoai.github.io/ai-agents-guide/claude-code.html) | Claude Pro, Max, Ultra, eligible Team or Enterprise access, Claude Console, or a supported cloud provider. Claude Free excludes Claude Code | Terminal on macOS, Windows, Linux, and WSL. Desktop on macOS, Windows, and Linux (beta) | You want a terminal agent with project context files and permission controls |
| [Hermes Agent](https://mugdhoai.github.io/ai-agents-guide/hermes.html) | Local model, supported provider, or Nous Portal subscription. Interactive setup may offer a one-time free start per OS user. Minimum context is 64K tokens | CLI and desktop, locally or on remote infrastructure | You want one agent that can switch model providers and add skills, memory, and gateways |
| [Gemini CLI](https://mugdhoai.github.io/ai-agents-guide/gemini-cli.html) | Unpaid Gemini API key free tier (250 Flash requests/day), paid Gemini API key, Vertex AI, or Gemini Code Assist Standard/Enterprise | Terminal on Windows, macOS, and Linux (Node.js 20+), plus Cloud Shell and Cloud Workstations | You want an open-source terminal agent with Google Search grounding, MCP support, and `GEMINI.md` context |

Limits and plan details change over time, so confirm the current terms on the official source linked from each guide before you rely on them.

## Start here

If you want a free way to start using AI for coding, begin with the Freebuff guide on the live site. If you already use another agent, choose its guide and follow its own installation and account requirements.

## Core concepts

[Read the Core Concepts guide](https://mugdhoai.github.io/ai-agents-guide/concepts.html)

### Agent fundamentals

The guide covers the building blocks behind agent systems:

* Models and reasoning
* Instructions and context
* Tool use
* Memory
* Planning
* State and execution
* Agent and environment interaction

### The agent loop

A simple agent can be understood as a loop:

```text
Goal
  ↓
Understand the task
  ↓
Choose the next action
  ↓
Use a tool when needed
  ↓
Observe the result
  ↓
Continue or finish
```

Real systems can be much more sophisticated, but the basic idea remains useful.

### A worked example

The loop is easier to judge with a real task. Here is one pass through it for a common job: fixing a failing test in a small project.

| Step | What the agent does | What you can observe |
| --- | --- | --- |
| Goal | Takes the task: make the failing test pass without changing its intent | The exact test name and the rule that the test itself is not edited |
| Understand | Reads the test and the code it covers before touching anything | Which files it opened, and whether it opened the right ones |
| Choose | Forms one hypothesis about the cause instead of editing at random | A stated cause you can agree or disagree with |
| Act | Runs the failing test to reproduce the failure | The command it ran and the actual error output |
| Observe | Compares the error with its hypothesis | Whether the evidence supports the cause it named |
| Act | Makes the smallest edit that addresses that cause | A diff limited to the implicated code |
| Observe | Reruns the failing test, then the surrounding test suite | Passing results, or a new failure it must explain |
| Finish | Stops and reports what changed and what was verified | A summary that matches the diff and the test output |

Two habits make this loop trustworthy. First, the agent reproduces the failure before it edits, so the fix is measured against a known broken state. Second, it stops when the goal is met instead of continuing into unrelated cleanup. If either habit is missing, the same loop can produce confident changes that nobody actually verified.

### Tools

Tools let an agent interact with systems outside the model. Common examples include:

* Web search
* File operations
* APIs
* Databases
* Code execution
* External services

A good agent uses a tool when the tool provides information or an action that the model cannot reliably provide on its own.

### Memory and context

Memory can preserve information across model calls. Context provides the information needed for the current decision.

Both need boundaries. More context is not automatically better, and storing everything does not create useful memory.

### Planning and execution

Some tasks need several actions. Planning helps an agent break a larger goal into manageable steps and execute them in a controlled order.

The amount of planning should match the problem. Simple tasks should stay simple.

## Building an agent

A practical development process is:

1. Define the task.
2. Identify what the model can handle directly.
3. Add only the tools the task actually needs.
4. Define the state the agent must maintain.
5. Build the smallest useful execution loop.
6. Test normal and failure cases.
7. Measure the results.
8. Add complexity only when the evidence justifies it.

## Reliable agent systems

Agents can fail in ways that ordinary software does not. Common failures include incorrect tool selection, invalid arguments, incomplete plans, unexpected tool responses, and wrong assumptions about external state.

Reliable systems need:

* Validation
* Clear tool contracts
* Error handling
* Logging
* Bounded execution
* Failure tests
* Useful observability

The important question is not only whether an agent can complete a task. It is whether you can understand why it succeeded or failed.

## Working with coding agents

The live guide focuses on practical workflows for coding agents:

1. Give the agent the relevant context.
2. State the goal and constraints clearly.
3. Ask for a plan before large changes.
4. Keep the requested change scoped.
5. Review the generated work.
6. Run tests and verify the result.

Small tasks with clear instructions are usually easier to review and safer to execute.

## Learning approach

The goal is to understand the engineering behind agent systems rather than become dependent on a particular framework.

Examples should make it possible to see what the model is doing, why a tool is being called, how state changes, and how the system handles failure.

## Run it locally

The guide is a static site with no build step. Serve the folder and open it in a browser:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. The page script has a test suite (Node.js 18 or newer):

```bash
node test/script.test.js
```

The theme toggle remembers your choice. With no saved choice, the site follows your system dark or light preference, including live changes. Guide pages highlight the current section in the table of contents, link to the previous and next guide, and print cleanly.

## Status

This repository is an evolving guide. New material will be added as the tools and practices covered here change.

## Contributing

Contributions are welcome, including Winter of Code Social (WOCS) contributions. Start with the [labelled issues](https://github.com/MugdhoAI/ai-agents-guide/issues?q=is%3Aissue+is%3Aopen+label%3Awocs), star this repository, follow [@MugdhoAI](https://github.com/MugdhoAI), and wait for assignment before starting work. Read [CONTRIBUTING.md](CONTRIBUTING.md) for claiming rules, setup, tests, and the AI assistance policy.

## License

MIT
