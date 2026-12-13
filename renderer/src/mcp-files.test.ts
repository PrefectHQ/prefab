// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { App } from "@modelcontextprotocol/ext-apps";
import { AppBridge } from "@modelcontextprotocol/ext-apps/app-bridge";
import { InMemoryTransport } from "@modelcontextprotocol/client";
import { executeAction } from "./actions";
import { createStateStore } from "./testing/state-store";

let host: AppBridge;
let app: App;
beforeEach(async () => {
  host = new AppBridge(
    null,
    { name: "Files", version: "1" },
    { serverResources: {}, downloadFile: {} },
  );
  app = new App({ name: "Files", version: "1" }, {}, { autoResize: false });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await host.connect(b);
  await app.connect(a);
});
afterEach(async () => {
  await app.close();
  await host.close();
});

it("reads resource blocks and passes a blob to the host without losing its MIME type", async () => {
  const state = createStateStore({ id: "42" });
  const uri = "report://sales/42";
  const contents = [
    { uri, text: "Summary" },
    { uri, blob: "YWJj", mimeType: "application/pdf" },
  ];
  const read = vi.fn(async () => ({ contents }));
  const save = vi.fn(async () => ({}));
  host.onreadresource = read;
  host.ondownloadfile = save;
  await executeAction(
    {
      action: "readResource",
      uri: "report://sales/{{ id }}",
      onSuccess: [
        { action: "setState", key: "blocks", value: "{{ $result }}" },
        {
          action: "downloadFile",
          filename: "Report {{ id }}.pdf",
          data: "{{ $result.1.blob }}",
          mimeType: "{{ $result.1.mimeType }}",
        },
      ],
    },
    app,
    state,
  );
  expect(read.mock.calls[0]).toEqual(
    expect.arrayContaining([expect.objectContaining({ uri })]),
  );
  expect(state.get("blocks")).toEqual(contents);
  expect(save.mock.calls[0]).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        contents: [
          {
            type: "resource",
            resource: {
              uri: "file:///Report%2042.pdf",
              blob: "YWJj",
              mimeType: "application/pdf",
            },
          },
        ],
      }),
    ]),
  );
});

it("passes an HTTPS link once and runs onError if the user declines", async () => {
  const state = createStateStore();
  const save = vi.fn(async () => ({ isError: true }));
  host.ondownloadfile = save;
  const ok = await executeAction(
    {
      action: "downloadFile",
      filename: "a.txt",
      url: "https://example.com/a.txt",
      onError: { action: "setState", key: "message", value: "{{ $error }}" },
    },
    app,
    state,
  );
  expect(ok).toBe(false);
  expect(save).toHaveBeenCalledTimes(1);
  expect(save.mock.calls[0]).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        contents: [
          {
            type: "resource_link",
            name: "a.txt",
            uri: "https://example.com/a.txt",
          },
        ],
      }),
    ]),
  );
  expect(state.get("message")).toMatch(/declined/);
});

it.each([
  { url: "http://example.com" },
  { url: "https://example.com", data: "YWJj" },
  { data: "YWJj", filename: "a/b" },
  {},
])("rejects an invalid download %o", async (source) => {
  const save = vi.fn(async () => ({}));
  host.ondownloadfile = save;
  expect(
    await executeAction(
      { action: "downloadFile", filename: "a.txt", ...source },
      app,
      createStateStore(),
    ),
  ).toBe(false);
  expect(save).not.toHaveBeenCalled();
});

it.each([
  { action: "readResource", uri: "doc://file" },
  { action: "downloadFile", filename: "a.txt", data: "YWJj" },
])("reports missing host capabilities for $action", async (action) => {
  const state = createStateStore();
  const unsupported = { getHostCapabilities: () => ({}) } as App;
  expect(
    await executeAction(
      {
        ...action,
        onError: { action: "setState", key: "message", value: "{{ $error }}" },
      },
      unsupported,
      state,
    ),
  ).toBe(false);
  expect(state.get("message")).toMatch(/host does not support/);
});
