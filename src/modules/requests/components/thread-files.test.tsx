import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { fetchThumbnail } from "../../../core/api/api";
import { clearThumbnails, FileChip } from "./thread-files";

const originalCreate = URL.createObjectURL;
const originalRevoke = URL.revokeObjectURL;
let urls: string[];
let revoked: string[];
let requests: { url: string; init: RequestInit }[];
let status: number;

const fakeFetch = (async (url: string, init: RequestInit) => {
  requests.push({ url, init });
  return status === 200
    ? new Response(new Blob(["png"], { type: "image/png" }))
    : new Response("no", { status });
}) as unknown as typeof fetch;

const source = {
  apiBase: "https://pulsarix.test/",
  projectKey: "pk_live_abc",
  identity: "a.b",
  locale: "en",
  fetch: fakeFetch,
};
const image = {
  id: "f1",
  name: "screen.png",
  thumbnailUrl: "/public/requests/files/f1",
};

beforeEach(() => {
  urls = [];
  revoked = [];
  requests = [];
  status = 200;
  clearThumbnails();
  URL.createObjectURL = () => {
    const url = `blob:t${urls.length}`;
    urls.push(url);
    return url;
  };
  URL.revokeObjectURL = (url: string) => {
    revoked.push(url);
  };
});
afterEach(() => {
  cleanup();
  URL.createObjectURL = originalCreate;
  URL.revokeObjectURL = originalRevoke;
});

describe("fetchThumbnail", () => {
  test("sends the key in the query and the identity in a header, without credentials", async () => {
    const blob = await fetchThumbnail({
      ...source,
      thumbnailUrl: image.thumbnailUrl,
    });
    expect(blob.size).toBe(3);
    expect(requests[0]?.url).toBe(
      "https://pulsarix.test/public/requests/files/f1?key=pk_live_abc",
    );
    const init = requests[0]?.init as RequestInit;
    expect(init.credentials).toBe("omit");
    expect(init.headers).toEqual({
      "accept-language": "en",
      "x-pulsarix-identity": "a.b",
    });
  });

  test("throws on a refused read", async () => {
    status = 404;
    await expect(
      fetchThumbnail({ ...source, thumbnailUrl: image.thumbnailUrl }),
    ).rejects.toThrow();
  });
});

describe("FileChip", () => {
  test("an image shows its thumbnail, fetched once per file, and revokes on unmount", async () => {
    const { unmount } = render(<FileChip file={image} source={source} />);
    const img = await screen.findByRole("img", { name: "screen.png" });
    expect(img.getAttribute("src")).toBe("blob:t0");
    unmount();
    expect(revoked).toEqual(["blob:t0"]);
    render(<FileChip file={image} source={source} />);
    await screen.findByRole("img", { name: "screen.png" });
    expect(requests).toHaveLength(1);
  });

  test("a file with no thumbnail keeps its name badge and fetches nothing", () => {
    render(
      <FileChip
        file={{ id: "f2", name: "notes.pdf", thumbnailUrl: null }}
        source={source}
      />,
    );
    expect(screen.getByText("notes.pdf")).toBeTruthy();
    expect(requests).toHaveLength(0);
  });

  test("a failed read keeps the name badge", async () => {
    status = 500;
    render(<FileChip file={image} source={source} />);
    await waitFor(() => expect(requests).toHaveLength(1));
    expect(screen.getByText("screen.png")).toBeTruthy();
    expect(screen.queryByRole("img")).toBeNull();
  });
});
