// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  blob: vi.fn(),
}));
vi.mock("html-to-image", () => ({ toBlob: mocks.blob }));
import { createCardImage } from "../src/lib/card-image";
const result = {
  typeId: "01",
  level: 1 as const,
  tags: ["T1"],
  contentVersion: "2.0",
};
beforeEach(() => {
  vi.clearAllMocks();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
describe("card PNG", () => {
  it("waits for artwork decoding and preserves the card ratio at 1080px without private metadata", async () => {
    const node = document.createElement("article"),
      img = document.createElement("img");
    let decoded = false;
    img.decode = vi.fn(async () => {
      decoded = true;
    });
    Object.defineProperty(img, "naturalWidth", { value: 128 });
    node.append(img);
    vi.spyOn(node, "getBoundingClientRect").mockReturnValue({
      width: 360,
      height: 500,
    } as DOMRect);
    mocks.blob.mockImplementation(async () => {
      expect(decoded).toBe(true);
      return new Blob(["png"], { type: "image/png" });
    });
    const image = await createCardImage(node, result);
    expect(mocks.blob).toHaveBeenCalledWith(
      node,
      expect.objectContaining({
        canvasWidth: 1080,
        canvasHeight: 1500,
        pixelRatio: 1,
        skipFonts: false,
      }),
    );
    expect(image.file.name).toBe("사자성격-웃음택배-Level1.png");
    expect(image.file.type).toBe("image/png");
    expect(image.dataUrl).toBe("data:image/png;base64,cG5n");
    expect(image.file.name).not.toMatch(/T1|tags|hash/);
  });
  it("rejects missing art and empty canvas output instead of saving a blank card", async () => {
    const node = document.createElement("article"),
      img = document.createElement("img");
    img.decode = vi.fn().mockRejectedValue(Error("broken"));
    node.append(img);
    await expect(createCardImage(node, result)).rejects.toThrow("broken");
    expect(mocks.blob).not.toHaveBeenCalled();
    img.remove();
    vi.spyOn(node, "getBoundingClientRect").mockReturnValue({
      width: 360,
      height: 500,
    } as DOMRect);
    mocks.blob.mockResolvedValue(null);
    await expect(createCardImage(node, result)).rejects.toThrow(
      "카드 이미지를 만들지 못했어요.",
    );
  });
  it("times out a stalled image decode", async () => {
    vi.useFakeTimers();
    const node = document.createElement("article"),
      img = document.createElement("img");
    img.decode = () => new Promise(() => {});
    node.append(img);
    const failure = expect(createCardImage(node, result)).rejects.toThrow(
      "이미지 생성 시간이 길어졌어요.",
    );
    await vi.advanceTimersByTimeAsync(15000);
    await failure;
  });
});
