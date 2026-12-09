// Shared HTML5 canvas generator for EYETAYE's 9:16 Story and 1:1 Square shareable milestone cards.

export type ShareCardFormat = "story" | "square";

export interface MilestoneCardData {
  badgeText: string;
  headline: string;
  subheadline: string;
  metaLine: string;
  footerNote: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function drawMilestoneShareCard(
  canvas: HTMLCanvasElement,
  format: ShareCardFormat,
  data: MilestoneCardData,
): void {
  const width = 1080;
  const height = format === "story" ? 1920 : 1080;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = "#0A0A0C";
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(
    width * 0.5,
    height * 0.36,
    60,
    width * 0.5,
    height * 0.36,
    width * 0.85,
  );
  glow.addColorStop(0, "rgba(8, 217, 214, 0.2)");
  glow.addColorStop(0.55, "rgba(255, 46, 99, 0.12)");
  glow.addColorStop(1, "rgba(10, 10, 12, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  const pad = 64;
  drawRoundedRect(ctx, pad, pad, width - pad * 2, height - pad * 2, 48);
  ctx.fillStyle = "rgba(37, 42, 52, 0.94)";
  ctx.fill();
  ctx.strokeStyle = "#252A34";
  ctx.lineWidth = 3;
  ctx.stroke();

  const topY = format === "story" ? 156 : 132;
  const leftX = 128;

  drawRoundedRect(ctx, leftX, topY, 84, 84, 22);
  ctx.fillStyle = "#FF2E63";
  ctx.fill();

  ctx.fillStyle = "#08D9D6";
  ctx.beginPath();
  ctx.moveTo(leftX + 33, topY + 25);
  ctx.lineTo(leftX + 59, topY + 42);
  ctx.lineTo(leftX + 33, topY + 59);
  ctx.closePath();
  ctx.fill();

  ctx.font = '700 40px "Space Grotesk", Inter, system-ui, sans-serif';
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText("EYETAYE", leftX + 108, topY + 55);

  ctx.font = "700 26px Inter, system-ui, sans-serif";
  const badgeWidth = Math.min(420, ctx.measureText(data.badgeText).width + 52);
  const badgeX = width - 128 - badgeWidth;
  drawRoundedRect(ctx, badgeX, topY + 14, badgeWidth, 56, 28);
  ctx.fillStyle = "rgba(8, 217, 214, 0.16)";
  ctx.fill();
  ctx.strokeStyle = "#08D9D6";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#08D9D6";
  ctx.textAlign = "center";
  ctx.fillText(data.badgeText, badgeX + badgeWidth / 2, topY + 51);

  const centerY = format === "story" ? 860 : 510;
  ctx.textAlign = "center";
  ctx.font = "700 30px Inter, system-ui, sans-serif";
  ctx.fillStyle = "#08D9D6";
  ctx.fillText(data.subheadline.toUpperCase(), width / 2, centerY - 110);

  ctx.font = '800 96px "Space Grotesk", Inter, system-ui, sans-serif';
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(data.headline, width / 2, centerY + 10);

  ctx.font = "600 32px Inter, system-ui, sans-serif";
  ctx.fillStyle = "#EAEAEA";
  ctx.fillText(data.metaLine, width / 2, centerY + 95);

  const bottomY = height - 150;
  ctx.font = "500 26px Inter, system-ui, sans-serif";
  ctx.fillStyle = "#9CA3B0";
  ctx.fillText(data.footerNote, width / 2, bottomY);
  ctx.textAlign = "left";
}

