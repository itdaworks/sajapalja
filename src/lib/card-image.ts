import { zodiacNames } from "./zodiac";
import type { PublicResult } from "./model";
import { types } from "./model";

export interface CardImage {
  file: File;
  dataUrl: string;
  width: number;
  height: number;
}

export async function createCardImage(
  node: HTMLElement,
  result: PublicResult,
): Promise<CardImage> {
  let timer: ReturnType<typeof setTimeout>;
  const work = async () => {
    await document.fonts?.ready;
    await Promise.all(
      Array.from(node.querySelectorAll("img")).map(async (img) => {
        // decode also waits for an in-progress image request and rejects broken assets.
        await img.decode();
        if (!img.naturalWidth)
          throw new Error("카드 그림을 불러오지 못했어요.");
      }),
    );
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => resolve()),
    );
    const rect = node.getBoundingClientRect();
    if (!rect.width || !rect.height)
      throw new Error("카드 크기를 확인하지 못했어요.");
    const width = 1080,
      height = Math.round((rect.height * width) / rect.width);
    const { toBlob } = await import("html-to-image");
    const blob = await toBlob(node, {
      canvasWidth: width,
      canvasHeight: height,
      pixelRatio: 1,
      skipFonts: false,
      backgroundColor: "#faf9f4",
    });
    if (!blob || blob.type !== "image/png")
      throw new Error("카드 이미지를 만들지 못했어요.");
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("이미지를 읽지 못했어요."));
      reader.readAsDataURL(blob);
    });
    const name = types.find((t) => t.id === result.typeId)!.name;
    return {
      file: new File(
        [blob],
        "사자성격-" +
          (result.zodiac ? zodiacNames[result.zodiac] + "-" : "") +
          name +
          "-Level" +
          result.level +
          ".png",
        { type: "image/png" },
      ),
      dataUrl,
      width,
      height,
    };
  };
  try {
    return await Promise.race([
      work(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("이미지 생성 시간이 길어졌어요.")),
          15000,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer!);
  }
}
