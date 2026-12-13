// @vitest-environment jsdom
import { it, expect } from "vitest";
import type { App } from "@modelcontextprotocol/ext-apps";
import { executeAction } from "./actions";
import { createStateStore } from "./testing/state-store";
import { createMockApp } from "./testing/mock-app";

it("sends the nested gateway call once even when the dispatcher reports a missing tool", async () => {
  const state = createStateStore({ name: "Ada" });
  const app = createMockApp();
  app.callServerTool.mockResolvedValueOnce({
    isError: true,
    content: [{ type: "text", text: "Unknown tool" }],
  });
  const ok = await executeAction(
    {
      action: "toolCall",
      tool: "execute",
      arguments: {
        tool_id: "contacts/save",
        arguments: { name: "{{ name }}" },
      },
      onError: { action: "setState", key: "message", value: "{{ $error }}" },
    },
    app as unknown as App,
    state,
  );
  expect(ok).toBe(false);
  expect(app.callServerTool).toHaveBeenCalledTimes(1);
  expect(app.callServerTool).toHaveBeenCalledWith({
    name: "execute",
    arguments: { tool_id: "contacts/save", arguments: { name: "Ada" } },
  });
  expect(state.get("message")).toContain("Unknown tool");
});
