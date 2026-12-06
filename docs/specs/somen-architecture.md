# Somen Architecture Specification

## Somen Pipeline — Explicit Control Flow for React Applications

**Version 1.0 — Design Principles and Reference Implementation**

## 1. Overview

Somen Architecture is an application architecture for React and TypeScript that makes business logic, state transitions, and side effects explicit.

Its primary objective is to eliminate *invisible GOTOs*: implicit chains of execution in which state changes trigger effects, effects trigger further state changes, and the actual control flow becomes difficult to determine by reading the code.

Somen restores a straightforward procedural model to frontend development:

1. An event expresses an intention.
2. A command enters a centralized application orchestrator.
3. The orchestrator executes the relevant business logic in an explicit order.
4. The application commits the resulting state.
5. Explicitly requested side effects are executed.
6. React renders the resulting state.

The intended result is an application whose business logic can be understood, tested, and modified without reconstructing an implicit network of reactive dependencies.

Somen does not replace React, TypeScript, Redux, or other state-management libraries. It establishes architectural rules governing how these technologies may be used.

**Core principle: The application controls execution flow. The UI reflects application state.**

---

## 2. Design Philosophy

### 2.1 Eliminate Invisible GOTOs

In poorly structured reactive applications, business logic is often distributed across components, custom hooks, event handlers, and `useEffect` callbacks.

For example:

* A button changes a state variable.
* An effect observes that variable and updates another state.
* Another effect observes the second state and initiates a request.
* A subsequent effect processes the response and updates the UI.

Each individual operation may be understandable. The difficulty lies in determining the complete execution sequence and the dependencies between operations.

Somen replaces this implicit control flow with explicit command processing.

A business operation should be represented as one identifiable unit of work, with its validation, state transitions, and requested side effects connected through a visible execution path.

### 2.2 Separate the View from Application Logic

A button is an entry point into an application operation, not the owner of that operation.

A React component may translate a user interaction into a command. It should not ordinarily implement the business rules associated with that interaction.

Somen distinguishes the following responsibilities:

| Layer          | Responsibility                                                                      |
| -------------- | ----------------------------------------------------------------------------------- |
| View           | Render application state and translate user interactions into commands              |
| Application    | Coordinate use cases and control execution order                                    |
| Domain         | Enforce business rules and determine valid state transitions                        |
| State Store    | Commit state and notify subscribers                                                 |
| Effect Handler | Execute side effects such as sound playback, notifications, and external operations |
| Infrastructure | Provide access to external services and platform capabilities                       |

These are logical responsibilities, not mandatory classes or directories. A small application may implement several responsibilities in the same file.

The purpose is to preserve clear boundaries without introducing unnecessary abstractions.

### 2.3 React Is a Rendering Runtime, Not the Application Architecture

React is retained as the rendering engine.

Components subscribe to application state and derive their rendered output from the current snapshot. User interactions dispatch commands to the application.

Business logic does not depend on React component lifecycles.

Somen therefore prohibits using React's reactive mechanisms as the primary means of coordinating business operations. It does not prohibit React features indiscriminately.

For example, local state for a text input, focus management, or other purely presentational concerns may remain inside a component when doing so is simpler.

The restriction applies primarily to business state and business control flow.

### 2.4 State Changes Must Not Implicitly Trigger Business Operations

A change in business state should not automatically initiate another business operation merely because a component or effect observes that change.

Instead, the application should explicitly express the required sequence.

For example, submitting an answer may involve:

1. Validate the answer.
2. Determine whether it is correct.
3. Update the score.
4. Determine the next question.
5. Request a success or failure sound.
6. Commit the new application state.

These steps belong to the same application operation unless the domain requires a different boundary.

This principle does not prohibit reactive rendering. React may re-render whenever the subscribed state changes. What must remain explicit is the execution of business logic.

### 2.5 Prefer Explicit Abstractions over Accumulating Frameworks

Somen does not prescribe a particular state-management library.

Redux, Zustand, or a custom external store may be used as implementation details, provided that the application preserves the same architectural boundaries.

A library is justified when its capabilities solve a concrete problem. It should not determine where business rules live or how application operations are coordinated.

The architecture should remain understandable even if its underlying state-management implementation is replaced.

---

## 3. The Somen Pipeline

The application follows a unidirectional control and data flow.

```text
                 USER INTERACTION
                         |
                         v
                    React View
                         |
                         v
                   Typed Command
                         |
                         v
              Application Orchestrator
                         |
              +----------+----------+
              |                     |
              v                     v
         Domain Logic         Effect Requests
              |                     |
              v                     |
         State Result               |
              |                     |
              v                     |
         State Commit               |
              |                     |
              v                     v
        React Rendering       Effect Handler
```

The diagram describes architectural responsibilities, not an obligation to implement every box as a separate module.

The pipeline has three important properties.

**Explicit entry points:** Application operations begin with identifiable commands.

**Explicit state transitions:** Business state changes occur through controlled application processing.

**Explicit side effects:** External actions are requested and handled deliberately rather than being triggered by observing arbitrary state changes.

---

## 4. The Three Pillars

### Pillar 1 — Passive View

React components should primarily render state and dispatch commands.

Business components should not ordinarily contain:

* Business state managed through `useState`.
* Business workflows implemented through `useEffect`.
* Business decisions distributed across event handlers.
* Direct access to internal domain stores.
* Independent subscriptions that initiate business operations.

The View may derive display properties from the current state, such as whether a success indicator should be visible.

It should not independently decide that a business operation must occur because a particular state value changed.

The preferred component structure is:

```text
Read application snapshot
        |
Derive presentation
        |
Render UI
        |
Dispatch command on interaction
```

`useSyncExternalStore` provides a suitable connection between React and an external application store.

### Pillar 2 — Explicit Effects

Somen distinguishes persistent application state from transient external actions.

Persistent state includes information such as the current tab, score, selected word, and current question.

Effects include operations such as:

* Playing a sound.
* Showing a notification.
* Triggering a visual animation.
* Calling an external service.
* Interacting with browser APIs.

An effect is not a state flag that must eventually be reset. It is an explicit request to perform an operation.

For example, `PLAY_SUCCESS_SOUND` should be handled by an effect handler rather than stored in an array that is cleared during the next state update.

This avoids depending on React's render timing or on the occurrence of a subsequent command.

Effects that must survive retries, page reloads, or process failures require additional delivery guarantees. Somen's basic effect mechanism does not, by itself, provide durable or exactly-once execution.

### Pillar 3 — Centralized Orchestration

Business commands enter through one application-level dispatch interface.

A central orchestrator determines which operation to execute and in what order.

The orchestrator coordinates domain logic, state commitment, and effect handling. Domain modules do not independently subscribe to global browser events to initiate competing workflows.

Centralization does not require every business rule to reside in one enormous function. The orchestrator may call small, independently testable domain functions.

The rule is that the overall execution sequence must be explicit and centrally controlled.

---

## 5. Reference Implementation

The following implementation demonstrates the core architecture without Redux or an additional state-management dependency.

It deliberately uses a small example. The same boundaries can be retained when the application grows.

### 5.1 Application State and Domain Logic

`src/core/somen.ts`

```typescript
import { useSyncExternalStore } from "react";

// ---------- State ----------

export interface AppState {
  readonly activeTab: "action" | "vocab";
  readonly score: number;
  readonly lastResult: "success" | "failure" | null;
}

// ---------- Commands ----------

export type AppCommand =
  | {
      type: "NAVIGATE_TAB";
      tab: AppState["activeTab"];
    }
  | {
      type: "SUBMIT_ANSWER";
      correct: boolean;
    };

// ---------- Effects ----------

export type AppEffect =
  | { type: "PLAY_SUCCESS_SOUND" }
  | { type: "PLAY_ERROR_SOUND" };

// ---------- Domain Transition ----------

interface TransitionResult {
  readonly state: AppState;
  readonly effects: readonly AppEffect[];
}

function transition(
  state: AppState,
  command: AppCommand
): TransitionResult {
  switch (command.type) {
    case "NAVIGATE_TAB":
      return {
        state: {
          ...state,
          activeTab: command.tab
        },
        effects: []
      };

    case "SUBMIT_ANSWER":
      if (command.correct) {
        return {
          state: {
            ...state,
            score: state.score + 1,
            lastResult: "success"
          },
          effects: [
            { type: "PLAY_SUCCESS_SOUND" }
          ]
        };
      }

      return {
        state: {
          ...state,
          lastResult: "failure"
        },
        effects: [
          { type: "PLAY_ERROR_SOUND" }
        ]
      };
  }
}

// ---------- Effect Handler ----------

function handleEffect(effect: AppEffect): void {
  switch (effect.type) {
    case "PLAY_SUCCESS_SOUND":
      // Delegate to the audio service.
      console.log("Play success sound");
      break;

    case "PLAY_ERROR_SOUND":
      // Delegate to the audio service.
      console.log("Play error sound");
      break;
  }
}

// ---------- Store ----------

class SomenStore {
  private state: AppState;

  private readonly listeners = new Set<() => void>();

  private readonly queue: AppCommand[] = [];
  private processing = false;

  constructor(initialState: AppState) {
    this.state = initialState;
  }

  getSnapshot = (): AppState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  };

  dispatch = (command: AppCommand): void => {
    this.queue.push(command);

    // Prevent nested dispatches from interrupting
    // the command currently being processed.
    if (this.processing) return;

    this.processing = true;

    try {
      while (this.queue.length > 0) {
        const nextCommand = this.queue.shift()!;

        this.processCommand(nextCommand);
      }
    } finally {
      this.processing = false;
    }
  };

  private processCommand(command: AppCommand): void {
    // 1. Calculate the complete next state and effects.
    const result = transition(this.state, command);

    // 2. Commit the new state.
    this.state = result.state;

    // 3. Notify subscribers after the commit.
    for (const listener of [...this.listeners]) {
      listener();
    }

    // 4. Execute requested effects explicitly.
    for (const effect of result.effects) {
      handleEffect(effect);
    }
  }
}

// ---------- Application Entry Point ----------

export const somenStore = new SomenStore({
  activeTab: "action",
  score: 0,
  lastResult: null
});

export const dispatch = somenStore.dispatch;

// ---------- React Integration ----------

export function useAppState(): AppState {
  return useSyncExternalStore(
    somenStore.subscribe,
    somenStore.getSnapshot
  );
}
```

### 5.2 Passive React View

`src/components/ActionView.tsx`

```tsx
import { useAppState, dispatch } from "../core/somen";

export function ActionView() {
  const state = useAppState();

  return (
    <section>
      <nav>
        <button
          onClick={() =>
            dispatch({
              type: "NAVIGATE_TAB",
              tab: "action"
            })
          }
        >
          Action
        </button>

        <button
          onClick={() =>
            dispatch({
              type: "NAVIGATE_TAB",
              tab: "vocab"
            })
          }
        >
          Vocabulary
        </button>
      </nav>

      <p>Current tab: {state.activeTab}</p>
      <p>Score: {state.score}</p>

      <button
        onClick={() =>
          dispatch({
            type: "SUBMIT_ANSWER",
            correct: true
          })
        }
      >
        Submit correct answer
      </button>

      <button
        onClick={() =>
          dispatch({
            type: "SUBMIT_ANSWER",
            correct: false
          })
        }
      >
        Submit incorrect answer
      </button>

      {state.lastResult && (
        <p>Result: {state.lastResult}</p>
      )}
    </section>
  );
}
```

### 5.3 Using Redux Instead

Somen does not require a custom store.

If Redux is already present, the same architectural principle applies:

```text
React View
    |
Application Command
    |
Central Orchestrator
    |
Redux State Transition
    |
Committed State
    |
React View
```

The orchestrator may dispatch Redux actions internally, and React may subscribe to the resulting state.

The View should not need to know Redux's internal action structure merely to perform a business operation.

Redux is an implementation choice, not the definition of the architecture.

---

## 6. Development Rules

The following rules define the intended boundaries of a Somen application.

### Rule 1 — Business Operations Begin with Commands

Every business operation must have an identifiable entry point.

Commands should describe the requested operation rather than implement it.

### Rule 2 — The View Does Not Own Business Logic

Components may handle presentation and translate user interactions into commands.

Business validation, domain decisions, and multi-step workflows belong outside the View.

### Rule 3 — Business State Changes Follow Explicit Transitions

Business state must not be modified arbitrarily by components, event listeners, or effect callbacks.

State changes should occur through the application's defined transition mechanism.

### Rule 4 — No Implicit Business Workflows Through `useEffect`

Do not use effects to coordinate chains of business-state updates.

Effects may still be used for legitimate React integration concerns, such as synchronizing a component with an external system when that synchronization genuinely belongs to the component lifecycle.

### Rule 5 — Side Effects Are Explicit

Sound playback, notifications, network operations, and similar external actions must be initiated through an identifiable effect-handling mechanism.

They must not depend on an arbitrary state change being observed by a component.

### Rule 6 — One Application-Level Orchestration Boundary

Business commands must enter through a defined application interface.

Domain modules must not independently listen to a global event bus to initiate business workflows.

### Rule 7 — State Snapshots Are Read-Only

Consumers may read application state but must not mutate it.

Each committed state change must produce a new snapshot so that external-store subscribers can reliably detect updates.

### Rule 8 — Sequential Processing Must Be Defined

The application must define how concurrent or reentrant commands are handled.

Asynchronous operations must have explicit rules for ordering, cancellation, stale responses, and state commitment.

### Rule 9 — Abstractions Must Justify Their Cost

New libraries, stores, middleware, hooks, and architectural layers should solve a demonstrated problem.

No particular state-management library is mandatory.

### Rule 10 — Simplicity Is an Architectural Requirement

Do not introduce abstractions merely to conform to a fashionable frontend pattern.

Prefer the smallest structure that preserves explicit control flow, correct state transitions, and clear responsibilities.

---

## 7. Scope and Non-Goals

Somen is not intended to:

* Replace React or prohibit reactive rendering.
* Prohibit all uses of `useState`, `useEffect`, or other React APIs.
* Require Redux or any particular state-management library.
* Require every responsibility to have its own class or file.
* Turn every local UI interaction into an application-wide command.
* Guarantee deterministic behavior for inherently nondeterministic external systems.
* Provide automatic persistence, exactly-once effects, distributed transactions, or asynchronous cancellation without additional implementation.

Somen primarily addresses the organization of business logic and application state transitions.

Purely local UI state may remain local. External systems may remain asynchronous. The architectural requirement is that their interactions with business logic remain explicit and controlled.

---

## 8. Adoption Strategy

Somen should be adopted incrementally.

For an existing React application:

1. Identify business workflows currently distributed across event handlers and `useEffect` callbacks.
2. Extract one workflow into an explicit command handler.
3. Move its business rules into independently testable functions.
4. Centralize its state transitions.
5. Move external actions into an explicit effect handler.
6. Reduce the corresponding component to state rendering and command dispatch.
7. Repeat only where the resulting structure provides a clear benefit.

Do not rewrite an entire application merely to adopt the architecture.

The objective is to reduce the number of places a developer must inspect to understand a business operation.

---

## 9. Definition of Success

A Somen application should satisfy the following practical tests.

**Traceability:** A developer can identify the complete execution path of a business operation by following its command handler and called functions.

**Testability:** Domain transitions can be tested without rendering React components or invoking browser APIs.

**Predictability:** State changes occur through defined transitions, and command ordering is explicit.

**Isolation:** Changes to UI structure do not require rewriting domain rules.

**Replaceability:** The underlying state-management library can be changed without redesigning the business architecture.

**Controlled complexity:** New functionality does not automatically introduce new reactive dependencies or independent sources of business state.

These properties matter more than compliance with any specific library or coding style.

---

## 10. Final Principle

Somen Architecture is founded on a simple distinction:

**A reactive UI may respond to state changes, but business logic should not be organized as an uncontrolled chain of reactions.**

The application should explicitly determine what happens, in what order, and which state transition results from each command.

React remains responsible for rendering. State-management libraries remain available as implementation tools. Side effects remain possible, but their execution is deliberate.

The architecture's purpose is not to eliminate complexity that the application genuinely requires. It is to prevent that complexity from becoming invisible.

**Somen Pipeline: Explicit commands. Controlled state transitions. Deliberate side effects. Passive rendering.**

---

## 11. As-Is implementation notes (2026-11-06, performance work)
Plan: `docs/plans/completed/2026-11-05-perf-large-shop.md`. These notes record how the committed code realises the model above.

### 11.1 Simulation host and Web Worker
- `src/core/appTransition.ts` holds `AppState`, `AppCommand`, `AppEffect` and the pure `transition` (moved out of
  `somen.ts`, which re-exports them) so the worker bundle contains no store, React or audio code.
- `src/core/simProtocol.ts`: `SimCommandEnvelope {seq, command}`, `SimResult {seq, commandType, payload
  (state | patch), effects, simMs, ticks}`, `SimHost {post, onResult, getState, dispose}`.
- Hosts: `InProcessSimHost` (calls `transition` synchronously; used by vitest, `?worker=0`, or when `Worker` is
  unavailable) and `WorkerSimHost` (`src/core/workerSimHost.ts`, worker `src/core/sim.worker.ts` +
  `simWorkerCore.ts`). The worker is the default in the browser.
- Flow control: at most one TICK batch in flight; ticks arriving meanwhile merge into one `TICK{count}` (capped by
  `MAX_FRAME_DELTA_MS` of game time); other commands keep their order.
- Transfer: `src/core/statePatch.ts` — `diffAppState` sends top-level keys whose identity changed and, for
  `game.entities`, added/replaced entities and removed ids (full id order only when it is not "previous minus removed,
  then appended"); `applyStatePatch` keeps the main thread's objects for unchanged entities and the worker's key order.
  farm_goal: ~46 KB and ~110 entities per tick.
- Main-thread duties (`SomenStore`): keeps the AppState copy, applies results, notifies subscribers, runs effects
  (sounds filtered by the main thread's mute state, logs, localStorage, saves from the main copy, `setLocale`), feeds
  the perf overlay from `simMs`/`ticks`.
- Subscriptions (`src/core/storeSubscriptions.ts`): `useGameSelector(selector, isEqual)`; panels read a ~4 Hz
  throttled source (non-TICK commands publish at once); the canvas subscribes live.

### 11.2 Entity indexes (domain)
- `src/domain/entityIndex.ts`: per-scope `EntityIndex` (ids per type, entities re-read at query time) and a persistent
  per-type index attached to entity records through a WeakMap, maintained by `copyEntities` / `addEntity` /
  `removeEntity`; `sealEntities` marks a system's read-only input. Records without an index are scanned on every
  query. Validation mode (on under vitest) compares each indexed query with a full scan. Order always equals
  `Object.values` order (ids never change type; new ids are appended).
- Determinism rule for performance work: every change is checked by hashing all scenarios after 2 game days
  (seed 777) against the previous commit.

### 11.3 Rendering (3D)
- Terrain: instanced floor slabs and walls, rebuilt only when a content signature (tiles, winter, indoor tiles)
  changes. Entities: `EntityLayer3D` keeps one Object3D per entity id and rebuilds only on a visual-key change;
  repeated parts are drawn through `EntityInstancing3D` (InstancedMesh per geometry/material/flags; source parts stay
  hidden on layer 7 for picking). Shadows per `ShadowPolicy`. Render on demand after 1.5 s idle; automatic quality
  tiers 0–3 (`RenderQuality.ts`, `?quality=N`); a fixed pool of 8 point lights.
