import type { interpret } from "./reading";
import type { CardImage } from "./card-image";

// Only these public strings can reach the renderer. Never capture the results page.
export type PublicFortune = {
  period: string;
  title: string;
  label: string;
  summary: string;
  advice: string;
};

export function publicFortune(
  reading: ReturnType<typeof interpret>,
  index?: number,
): PublicFortune {
  if (index === undefined)
    return {
      period: "2027년 나의 운세",
      title: reading.annualTitle,
      label: "나의 강점 · " + reading.axis,
      summary: reading.focus,
      advice: reading.year,
    };
  const m = reading.calendar[index];
  return {
    period: "2027년 " + m.month + "월 운세",
    title: m.title,
    label: "이달의 키워드 · " + m.keyword,
    summary: m.lead.split(". ")[0].replace(/\.$/, "") + ".",
    advice: m.action,
  };
}

export const fortuneFilename = "사자팔자-2027-운세.png";

export async function createFortuneCard(
  card: PublicFortune,
): Promise<CardImage> {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("canvas");
  const family = '"Pretendard Variable", sans-serif';
  // Limit waiting for remote font files on slow mobile networks.
  await Promise.race([
    document.fonts?.ready,
    new Promise((resolve) => setTimeout(resolve, 1500)),
  ]);
  ctx.scale(3, 3);
  const monthly = card.period.includes("월");
  const ink = "#262044",
    accent = monthly ? "#26568a" : "#6543c5";
  const sky = ctx.createLinearGradient(0, 0, 0, 450);
  sky.addColorStop(0, monthly ? "#c9e0ff" : "#d9ceff");
  sky.addColorStop(0.45, monthly ? "#d8f7f4" : "#ffe3d5");
  sky.addColorStop(1, monthly ? "#a1c8f5" : "#bdacff");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 360, 450);
  function rect(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    color: string,
  ) {
    ctx!.fillStyle = color;
    ctx!.beginPath();
    ctx!.roundRect(x, y, w, h, r);
    ctx!.fill();
  }
  function circle(x: number, y: number, r: number, color: string) {
    ctx!.fillStyle = color;
    ctx!.beginPath();
    ctx!.arc(x, y, r, 0, Math.PI * 2);
    ctx!.fill();
  }
  function star(x: number, y: number, r: number, color: string) {
    ctx!.save();
    ctx!.translate(x, y);
    ctx!.scale(r, r);
    ctx!.fillStyle = color;
    ctx!.fill(
      new Path2D(
        "M0 -1 Q.12 -.13 .83 0 Q.12 .13 0 1 Q-.12 .13 -.83 0 Q-.12 -.13 0 -1",
      ),
    );
    ctx!.restore();
  }
  function label(
    text: string,
    x: number,
    y: number,
    size: number,
    weight: number,
    color: string,
    align: CanvasTextAlign = "center",
    max = 310,
  ) {
    ctx!.fillStyle = color;
    ctx!.textAlign = align;
    ctx!.font = weight + " " + size + "px " + family;
    ctx!.fillText(text, x, y, max);
  }
  const white = "#fffdfb";
  // Floating star, rings, little clouds and the four-petal Sajapalja mark.
  ctx.save();
  ctx.translate(28, 26);
  ctx.rotate(-0.15);
  for (const x of [-4, 4]) for (const y of [-4, 4]) circle(x, y, 5.5, accent);
  circle(-2.8, -1, 1, white);
  circle(2.8, -1, 1, white);
  ctx.strokeStyle = white;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0.5, 2.6);
  ctx.stroke();
  ctx.restore();
  label("사자팔자", 43, 31, 14, 700, ink, "left");
  label(monthly ? "MONTHLY" : "YEARLY", 340, 30, 11, 700, accent, "right");
  for (const [x, y, r] of [
    [47, 99, 10],
    [100, 55, 6],
    [231, 41, 5],
    [288, 70, 12],
    [311, 117, 5],
    [114, 123, 4],
  ])
    star(x, y, r, white);
  for (const [x, y, r] of [
    [72, 62, 3],
    [109, 94, 2],
    [262, 92, 3],
    [298, 46, 2],
    [64, 128, 2],
  ])
    circle(x, y, r, accent);
  for (const [x, y, scale] of [
    [10, 140, 1],
    [345, 135, 1.12],
  ]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    circle(-28, 0, 19, "#ffffff80");
    circle(0, -5, 26, "#ffffff80");
    circle(28, 3, 16, "#ffffff80");
    ctx.restore();
  }
  ctx.save();
  ctx.translate(180, 88);
  ctx.rotate(-0.19);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 76, 20, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  const shape = new Path2D(
    "M-7 -42 Q0 -55 8 -42 L18 -23 L41 -19 Q55 -16 45 -5 L29 12 L32 34 Q34 47 22 42 L0 31 L-21 42 Q-34 48 -32 33 L-29 11 L-45 -5 Q-55 -16 -41 -19 L-18 -23 Z",
  );
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = ink;
  ctx.fillStyle = "#ffcb52";
  ctx.fill(shape);
  ctx.stroke(shape);
  ctx.save();
  ctx.translate(0, -3);
  ctx.fillStyle = "#ffea89";
  ctx.fill(shape);
  ctx.stroke(shape);
  ctx.restore();
  circle(-10, -5, 2.6, ink);
  circle(10, -5, 2.6, ink);
  circle(-18, 3, 4.4, "#ffaf83");
  circle(18, 3, 4.4, "#ffaf83");
  ctx.beginPath();
  ctx.arc(0, -1, 7, 0.25, Math.PI - 0.25);
  ctx.stroke();
  star(1, -30, 5, white);
  ctx.beginPath();
  ctx.ellipse(0, 0, 76, 20, 0, 0, Math.PI);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  circle(55, 14, 4.5, accent);
  circle(-65, -10, 3, white);
  ctx.restore();
  label(card.period, 180, 159, 15, 700, accent);
  label(card.title, 180, 191, 24, 700, ink, "center", 322);
  rect(16, 210, 328, 205, 20, "#fffefaef");
  const top = monthly ? 246 : 237;
  label(card.label, 35, top, 14, 700, accent, "left");
  function paragraph(text: string, y: number, rows: number) {
    let lines: string[] = [];
    for (let size = 15; size >= 12; size -= 0.25) {
      ctx!.font = "500 " + size + "px " + family;
      lines = [""];
      for (const word of text.split(" ")) {
        const last = lines.length - 1;
        const next = lines[last] ? lines[last] + " " + word : word;
        if (ctx!.measureText(next).width <= 290) lines[last] = next;
        else lines.push(word);
      }
      if (lines.length <= rows) break;
    }
    // Keep the full message even when a fallback font is wider than Pretendard.
    if (lines.length > rows) {
      const chars = Array.from(text);
      const perLine = Math.ceil(chars.length / rows);
      lines = [];
      for (let i = 0; i < chars.length; i += perLine)
        lines.push(chars.slice(i, i + perLine).join(""));
    }
    ctx!.fillStyle = ink;
    ctx!.textAlign = "left";
    const step = lines.length > 3 ? 19 : 21;
    lines.forEach((line, i) => ctx!.fillText(line, 35, y + step * i, 290));
    return y + (lines.length - 1) * step;
  }
  const bottom = paragraph(card.summary, top + 23, 2);
  const divider = monthly ? 311 : bottom + 15;
  rect(35, divider, 290, 1, 0, "#e8e3f4");
  label(
    monthly ? "이번 달 해 볼 일" : "올해의 한 걸음",
    35,
    divider + 23,
    14,
    700,
    accent,
    "left",
  );
  paragraph(card.advice, divider + 45, monthly ? 2 : 4);
  label("사자팔자  ·  나의 운세 한 장", 180, 435, 12, 650, ink);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(Error("PNG"))), "image/png"),
  );
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(Error("PNG"));
    reader.readAsDataURL(blob);
  });
  return {
    dataUrl,
    file: new File([blob], fortuneFilename, { type: "image/png" }),
    width: canvas.width,
    height: canvas.height,
  };
}
