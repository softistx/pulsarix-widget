import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { fetchThumbnail } from "../../../core/api/api";
import { thumbnailPreview } from "./thread-files";

const originalCreate = URL.createObjectURL;
let urls: string[];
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
  requests = [];
  status = 200;
  URL.createObjectURL = () => {
    const url = `blob:t${urls.length}`;
    urls.push(url);
    return url;
  };
});
afterEach(() => {
  URL.createObjectURL = originalCreate;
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

describe("thumbnailPreview", () => {
  const detail = {
    files: [image, { id: "f2", name: "notes.pdf", thumbnailUrl: null }],
    thread: [],
  };

  test("an image's thumbnail is fetched with the identity header and handed over as an object URL", async () => {
    const resolve = thumbnailPreview(source, detail);
    expect(await resolve({ id: "f1", name: "screen.png" })).toBe("blob:t0");
    expect(requests).toHaveLength(1);
  });

  test("a file with no thumbnail fetches nothing and rejects", async () => {
    const resolve = thumbnailPreview(source, detail);
    await expect(resolve({ id: "f2", name: "notes.pdf" })).rejects.toThrow();
    expect(requests).toHaveLength(0);
  });

  test("a failed read rejects, so the name chip stays", async () => {
    status = 500;
    const resolve = thumbnailPreview(source, detail);
    await expect(resolve({ id: "f1", name: "screen.png" })).rejects.toThrow();
  });
});
