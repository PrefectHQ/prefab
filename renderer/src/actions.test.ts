import { describe, it, expect, vi, beforeEach } from "vitest";
import type { App } from "@modelcontextprotocol/ext-apps";
import { createStateStore } from "./testing/state-store";
import { createMockApp, type MockApp } from "./testing/mock-app";
import {
  executeAction,
  executeActions,
  setAppName,
  type ActionSpec,
} from "./actions";

// Mock sonner to avoid DOM access
vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
  }),
}));

// Import the mocked toast for assertion
import { toast } from "sonner";

describe("executeAction", () => {
  let app: MockApp;
  let appAsApp: App;

  beforeEach(() => {
    vi.clearAllMocks();
    setAppName(undefined);
    app = createMockApp();
    appAsApp = app as unknown as App;
  });

  describe("closeOverlay", () => {
    it("calls overlayClose callback", async () => {
      const state = createStateStore();
      const close = vi.fn();
      const action: ActionSpec = { action: "closeOverlay" };

      await executeAction(
        action,
        null,
        state,
        undefined,
        0,
        undefined,
        undefined,
        close,
      );

      expect(close).toHaveBeenCalledOnce();
    });

    it("succeeds even without overlay context", async () => {
      const state = createStateStore();
      const action: ActionSpec = { action: "closeOverlay" };

      const result = await executeAction(action, null, state);

      expect(result).toBe(true);
    });

    it("works in onSuccess callback chain", async () => {
      const state = createStateStore();
      const close = vi.fn();
      const action: ActionSpec = {
        action: "setState",
        key: "done",
        value: true,
        onSuccess: { action: "closeOverlay" },
      };

      await executeAction(
        action,
        null,
        state,
        undefined,
        0,
        undefined,
        undefined,
        close,
      );

      expect(state.get("done")).toBe(true);
      expect(close).toHaveBeenCalledOnce();
    });
  });

  describe("showToast", () => {
    it("calls default toast", async () => {
      const state = createStateStore();
      const action: ActionSpec = {
        action: "showToast",
        message: "Hello",
      };

      await executeAction(action, null, state);

      expect(toast).toHaveBeenCalledWith("Hello", {
        description: undefined,
        duration: undefined,
      });
    });

    it("calls variant-specific toast", async () => {
      const state = createStateStore();
      const action: ActionSpec = {
        action: "showToast",
        message: "Saved!",
        variant: "success",
        position: "top-center",
      };

      await executeAction(action, null, state);

      expect(toast.success).toHaveBeenCalledWith("Saved!", {
        position: "top-center",
        description: undefined,
        duration: undefined,
      });
    });
  });

  // ── Server actions ──────────────────────────────────────────

  describe("toolCall", () => {
    it("calls app.callServerTool with correct args", async () => {
      const state = createStateStore();
      const action: ActionSpec = {
        action: "toolCall",
        tool: "search",
        arguments: { q: "test" },
      };

      await executeAction(action, appAsApp, state);

      expect(app.callServerTool).toHaveBeenCalledWith({
        name: "search",
        arguments: { q: "test" },
      });
    });

    it("returns true on success", async () => {
      const state = createStateStore();
      const action: ActionSpec = { action: "toolCall", tool: "test" };

      const result = await executeAction(action, appAsApp, state);

      expect(result).toBe(true);
    });

    it("returns false on error", async () => {
      app.callServerTool.mockResolvedValueOnce({ isError: true });
      const state = createStateStore();
      const action: ActionSpec = { action: "toolCall", tool: "failing" };

      const result = await executeAction(action, appAsApp, state);

      expect(result).toBe(false);
    });

    it("reports a missing host connection instead of a successful server call", async () => {
      const state = createStateStore();
      const action: ActionSpec = { action: "toolCall", tool: "test" };

      const result = await executeAction(action, null, state);

      expect(result).toBe(false);
    });

    it("passes $result to onSuccess callbacks", async () => {
      app.callServerTool.mockResolvedValueOnce({
        content: [{ type: "text", text: JSON.stringify([{ name: "Alice" }]) }],
      });
      const state = createStateStore();
      const action: ActionSpec = {
        action: "toolCall",
        tool: "get_users",
        onSuccess: {
          action: "setState",
          key: "users",
          value: "{{ $result }}",
        },
      };

      await executeAction(action, appAsApp, state);

      expect(state.get("users")).toEqual([{ name: "Alice" }]);
    });

    it("interpolates mixed $result templates in onSuccess callbacks", async () => {
      app.callServerTool.mockResolvedValueOnce({
        content: [{ type: "text", text: "Stay curious" }],
      });
      const state = createStateStore();
      const action: ActionSpec = {
        action: "toolCall",
        tool: "fetch_quote",
        onSuccess: {
          action: "sendMessage",
          content: "Quote: {{ $result }}",
        },
      };

      await executeAction(action, appAsApp, state);

      expect(app.sendMessage).toHaveBeenCalledWith({
        role: "user",
        content: [{ type: "text", text: "Quote: Stay curious" }],
      });
    });

    it("keeps nested onSuccess callbacks bound to the inner result", async () => {
      app.callServerTool
        .mockResolvedValueOnce({
          content: [{ type: "text", text: "outer quote" }],
        })
        .mockResolvedValueOnce({
          content: [{ type: "text", text: "inner explanation" }],
        });
      const state = createStateStore();
      const action: ActionSpec = {
        action: "toolCall",
        tool: "get_quote",
        onSuccess: {
          action: "toolCall",
          tool: "explain_quote",
          arguments: { quote: "{{ $result }}" },
          onSuccess: {
            action: "sendMessage",
            content: "{{ $result }}",
          },
        },
      };

      await executeAction(action, appAsApp, state);

      expect(app.callServerTool).toHaveBeenNthCalledWith(2, {
        name: "explain_quote",
        arguments: { quote: "outer quote" },
        _meta: undefined,
      });
      expect(app.sendMessage).toHaveBeenCalledWith({
        role: "user",
        content: [{ type: "text", text: "inner explanation" }],
      });
    });

    it("parses JSON text content as $result", async () => {
      app.callServerTool.mockResolvedValueOnce({
        content: [
          { type: "text", text: JSON.stringify({ items: [1, 2], total: 2 }) },
        ],
      });
      const state = createStateStore();
      const action: ActionSpec = {
        action: "toolCall",
        tool: "fetch",
        onSuccess: {
          action: "setState",
          key: "data",
          value: "{{ $result }}",
        },
      };

      await executeAction(action, appAsApp, state);

      const data = state.get("data") as Record<string, unknown>;
      expect(data).toEqual({ items: [1, 2], total: 2 });
    });

    it("interpolates arguments from state", async () => {
      const state = createStateStore({ query: "hello" });
      const action: ActionSpec = {
        action: "toolCall",
        tool: "search",
        arguments: { q: "{{ query }}" },
      };

      await executeAction(action, appAsApp, state);

      expect(app.callServerTool).toHaveBeenCalledWith({
        name: "search",
        arguments: { q: "hello" },
        _meta: undefined,
      });
    });

    it("includes _meta.fastmcp.app when appName is set", async () => {
      setAppName("Contacts");
      const state = createStateStore();
      const action: ActionSpec = {
        action: "toolCall",
        tool: "save_contact",
        arguments: { name: "Alice" },
      };

      await executeAction(action, appAsApp, state);

      expect(app.callServerTool).toHaveBeenCalledWith({
        name: "save_contact",
        arguments: { name: "Alice" },
        _meta: { fastmcp: { app: "Contacts" } },
      });
    });

    it("omits _meta when appName is not set", async () => {
      const state = createStateStore();
      const action: ActionSpec = {
        action: "toolCall",
        tool: "search",
      };

      await executeAction(action, appAsApp, state);

      expect(app.callServerTool).toHaveBeenCalledWith({
        name: "search",
        arguments: {},
        _meta: undefined,
      });
    });
  });

  describe("sendMessage", () => {
    it("calls app.sendMessage", async () => {
      const state = createStateStore();
      const action: ActionSpec = {
        action: "sendMessage",
        content: "Hello AI",
      };

      await executeAction(action, appAsApp, state);

      expect(app.sendMessage).toHaveBeenCalledWith({
        role: "user",
        content: [{ type: "text", text: "Hello AI" }],
      });
    });
  });

  describe("openLink", () => {
    it("calls app.openLink", async () => {
      const state = createStateStore();
      const action: ActionSpec = {
        action: "openLink",
        url: "https://example.com",
      };

      await executeAction(action, appAsApp, state);

      expect(app.openLink).toHaveBeenCalledWith({
        url: "https://example.com",
      });
    });

    it("returns false on error", async () => {
      app.openLink.mockResolvedValueOnce({ isError: true });
      const state = createStateStore();
      const action: ActionSpec = {
        action: "openLink",
        url: "https://bad.com",
      };

      const result = await executeAction(action, appAsApp, state);

      expect(result).toBe(false);
    });
  });
  // ── Callbacks ─────────────────────────────────────────────────

  describe("onSuccess callback", () => {
    it("fires after successful action", async () => {
      const state = createStateStore();
      const action: ActionSpec = {
        action: "setState",
        key: "a",
        value: 1,
        onSuccess: { action: "setState", key: "b", value: 2 },
      };

      await executeAction(action, null, state);

      expect(state.get("a")).toBe(1);
      expect(state.get("b")).toBe(2);
    });

    it("does not fire onError on success", async () => {
      const state = createStateStore();
      const action: ActionSpec = {
        action: "setState",
        key: "a",
        value: 1,
        onError: { action: "setState", key: "err", value: true },
      };

      await executeAction(action, null, state);

      expect(state.get("err")).toBeUndefined();
    });

    it("preserves $event for deferred onSuccess interpolation", async () => {
      const state = createStateStore();
      const action: ActionSpec = {
        action: "setState",
        key: "submitted",
        value: true,
        onSuccess: { action: "setState", key: "form", value: "{{ $event }}" },
      };

      await executeAction(action, null, state, { name: "Alice" });

      expect(state.get("form")).toEqual({ name: "Alice" });
    });
  });

  describe("onError callback", () => {
    it("fires after failed action", async () => {
      app.callServerTool.mockResolvedValueOnce({ isError: true });
      const state = createStateStore();
      const action: ActionSpec = {
        action: "toolCall",
        tool: "fail",
        onError: { action: "setState", key: "failed", value: true },
      };

      await executeAction(action, appAsApp, state);

      expect(state.get("failed")).toBe(true);
    });

    it("does not fire onSuccess on failure", async () => {
      app.callServerTool.mockResolvedValueOnce({ isError: true });
      const state = createStateStore();
      const action: ActionSpec = {
        action: "toolCall",
        tool: "fail",
        onSuccess: { action: "setState", key: "ok", value: true },
      };

      await executeAction(action, appAsApp, state);

      expect(state.get("ok")).toBeUndefined();
    });

    it("preserves $event for deferred onError interpolation", async () => {
      app.callServerTool.mockResolvedValueOnce({ isError: true });
      const state = createStateStore();
      const action: ActionSpec = {
        action: "toolCall",
        tool: "fail",
        onError: { action: "setState", key: "rollback", value: "{{ $event }}" },
      };

      await executeAction(action, appAsApp, state, false);

      expect(state.get("rollback")).toBe(false);
    });
  });

  describe("$error variable", () => {
    it("passes error text to onError callbacks via $error", async () => {
      app.callServerTool.mockResolvedValueOnce({
        isError: true,
        content: [
          { type: "text", text: "Validation failed: name is required" },
        ],
      });
      const state = createStateStore();
      const action: ActionSpec = {
        action: "toolCall",
        tool: "fail",
        onError: { action: "setState", key: "err_msg", value: "{{ $error }}" },
      };

      await executeAction(action, appAsApp, state);

      expect(state.get("err_msg")).toBe("Validation failed: name is required");
    });

    it("provides 'Unknown error' when no content", async () => {
      app.callServerTool.mockResolvedValueOnce({ isError: true });
      const state = createStateStore();
      const action: ActionSpec = {
        action: "toolCall",
        tool: "fail",
        onError: { action: "setState", key: "err_msg", value: "{{ $error }}" },
      };

      await executeAction(action, appAsApp, state);

      expect(state.get("err_msg")).toBe("Unknown error");
    });

    it("$error is available in showToast onError", async () => {
      app.callServerTool.mockResolvedValueOnce({
        isError: true,
        content: [{ type: "text", text: "Server error" }],
      });
      const state = createStateStore();
      const action: ActionSpec = {
        action: "toolCall",
        tool: "fail",
        onError: {
          action: "showToast",
          message: "{{ $error }}",
          variant: "error",
        },
      };

      await executeAction(action, appAsApp, state);

      expect(toast.error).toHaveBeenCalledWith("Server error", {
        description: undefined,
        duration: undefined,
      });
    });
  });

  describe("recursive callbacks", () => {
    it("chains nested callbacks", async () => {
      const state = createStateStore();
      const action: ActionSpec = {
        action: "setState",
        key: "a",
        value: 1,
        onSuccess: {
          action: "setState",
          key: "b",
          value: 2,
          onSuccess: { action: "setState", key: "c", value: 3 },
        },
      };

      await executeAction(action, null, state);

      expect(state.get("a")).toBe(1);
      expect(state.get("b")).toBe(2);
      expect(state.get("c")).toBe(3);
    });
  });

  // ── Depth limit ───────────────────────────────────────────────

  it("returns false when depth limit exceeded", async () => {
    const state = createStateStore();
    const action: ActionSpec = { action: "setState", key: "a", value: 1 };

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const result = await executeAction(action, null, state, undefined, 11);
    warn.mockRestore();

    expect(result).toBe(false);
  });
});

describe("executeActions", () => {
  let app: MockApp;
  let appAsApp: App;

  beforeEach(() => {
    vi.clearAllMocks();
    app = createMockApp();
    appAsApp = app as unknown as App;
  });

  it("executes single action", async () => {
    const state = createStateStore();
    await executeActions(
      { action: "setState", key: "x", value: 1 },
      null,
      state,
    );
    expect(state.get("x")).toBe(1);
  });

  it("executes action array sequentially", async () => {
    const state = createStateStore();
    await executeActions(
      [
        { action: "setState", key: "a", value: 1 },
        { action: "setState", key: "b", value: 2 },
        { action: "setState", key: "c", value: 3 },
      ],
      null,
      state,
    );
    expect(state.getAll()).toEqual({ a: 1, b: 2, c: 3 });
  });

  it("short-circuits on first failure", async () => {
    app.callServerTool.mockResolvedValueOnce({ isError: true });
    const state = createStateStore();

    await executeActions(
      [
        { action: "setState", key: "a", value: 1 },
        { action: "toolCall", tool: "fail" },
        { action: "setState", key: "b", value: 2 },
      ],
      appAsApp,
      state,
    );

    expect(state.get("a")).toBe(1);
    expect(state.get("b")).toBeUndefined(); // never reached
  });

  it("runs onError of failing action before stopping", async () => {
    app.callServerTool.mockResolvedValueOnce({ isError: true });
    const state = createStateStore();

    await executeActions(
      [
        { action: "setState", key: "a", value: 1 },
        {
          action: "toolCall",
          tool: "fail",
          onError: { action: "setState", key: "error_handled", value: true },
        },
        { action: "setState", key: "b", value: 2 },
      ],
      appAsApp,
      state,
    );

    expect(state.get("a")).toBe(1);
    expect(state.get("error_handled")).toBe(true);
    expect(state.get("b")).toBeUndefined();
  });

  it("passes event to first action", async () => {
    const state = createStateStore();
    await executeActions(
      { action: "setState", key: "val", value: "{{ $event }}" },
      null,
      state,
      42,
    );
    expect(state.get("val")).toBe(42);
  });
});
