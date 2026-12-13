import type { App } from "@modelcontextprotocol/ext-apps";
import type { DownloadFileWire } from "./schemas/actions";

/** The host owns file transfers and user consent, including for remote links. */
export async function downloadFile(
  app: App | null,
  { filename, mimeType, data, url }: DownloadFileWire,
  signal?: AbortSignal,
): Promise<void> {
  if (!app?.getHostCapabilities()?.downloadFile) {
    throw new Error("The host does not support file downloads");
  }
  if (
    !filename.trim() ||
    /[/\\]/.test(filename) ||
    filename === "." ||
    filename === ".."
  ) {
    throw new Error("Expected a filename without a directory");
  }

  let content: Parameters<App["downloadFile"]>[0]["contents"][number];
  if (url !== undefined && data === undefined) {
    const link = new URL(url);
    if (link.protocol !== "https:" || link.username || link.password) {
      throw new Error("Expected an HTTPS download URL without credentials");
    }
    content = {
      type: "resource_link",
      name: filename,
      uri: link.href,
      mimeType,
    };
  } else if (data !== undefined && url === undefined) {
    // The URI names the embedded resource. It does not point to a local file.
    content = {
      type: "resource",
      resource: {
        uri: `file:///${encodeURIComponent(filename)}`,
        mimeType: mimeType ?? "application/octet-stream",
        blob: data,
      },
    };
  } else {
    throw new Error("Pass exactly one of data or url");
  }
  const response = await app.downloadFile({ contents: [content] }, { signal });
  if (response.isError) throw new Error("Download declined by host");
}
