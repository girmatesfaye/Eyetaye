// Shared HTML5 canvas generator for Eyetaye's 9:16 Story and 1:1 Square shareable milestone and creator cards.

export type ShareCardFormat = "story" | "square";
export type ShareCardTheme = "teal" | "obsidian" | "terracotta" | "cream";

export interface MilestoneCardData {
  badgeText: string;
  headline: string;
  subheadline: string;
  metaLine: string;
  footerNote: string;
}

export interface CreatorCardStat {
  label: string;
  value: string;
  highlight?: boolean;
}

export interface CreatorCardData {
  theme?: ShareCardTheme;
  badgeText: string;
  initials: string;
  displayName: string;
  handle: string;
  headline: string;
  tagline: string;
  stats: CreatorCardStat[];
  platforms: string[];
  footerLeft: string;
  footerRight: string;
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

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      if (lines.length === maxLines - 1) {
        let rest = words.slice(i).join(" ");
        while (rest.length > 1 && ctx.measureText(`${rest}…`).width > maxWidth) {
          rest = rest.slice(0, -1).trimEnd();
        }
        if (ctx.measureText(rest).width > maxWidth) {
          lines.push(`${rest}…`);
        } else {
          lines.push(rest);
        }
        return lines;
      }
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

interface ThemePalette {
  bgStops: [string, string, string];
  glowA: string;
  glowB: string;
  frameFill: string;
  frameStroke: string;
  divider: string;
  textPrimary: string;
  textMuted: string;
  badgeBg: string;
  badgeStroke: string;
  badgeText: string;
  tileFill: string;
  tileStroke: string;
  highlightStart: string;
  highlightEnd: string;
  highlightStroke: string;
  pillBg: string;
  pillStroke: string;
  pillText: string;
  ctaBg: string;
  ctaText: string;
}

const THEME_PALETTES: Record<ShareCardTheme, ThemePalette> = {
  teal: {
    bgStops: ["#0A0F14", "#0F3D3E", "#0A1C1E"],
    glowA: "rgba(198, 96, 31, 0.34)",
    glowB: "rgba(6, 214, 160, 0.2)",
    frameFill: "rgba(10, 15, 20, 0.44)",
    frameStroke: "rgba(234, 220, 200, 0.2)",
    divider: "rgba(234, 220, 200, 0.16)",
    textPrimary: "#FFFFFF",
    textMuted: "rgba(234, 220, 200, 0.8)",
    badgeBg: "rgba(6, 214, 160, 0.14)",
    badgeStroke: "rgba(6, 214, 160, 0.55)",
    badgeText: "#06D6A0",
    tileFill: "rgba(255, 255, 255, 0.08)",
    tileStroke: "rgba(255, 255, 255, 0.16)",
    highlightStart: "rgba(198, 96, 31, 0.42)",
    highlightEnd: "rgba(198, 96, 31, 0.16)",
    highlightStroke: "rgba(234, 220, 200, 0.46)",
    pillBg: "rgba(255, 255, 255, 0.1)",
    pillStroke: "rgba(255, 255, 255, 0.2)",
    pillText: "#EADCC8",
    ctaBg: "#FFFFFF",
    ctaText: "#0F3D3E",
  },
  obsidian: {
    bgStops: ["#050608", "#11161D", "#080A0D"],
    glowA: "rgba(6, 214, 160, 0.22)",
    glowB: "rgba(198, 96, 31, 0.16)",
    frameFill: "rgba(255, 255, 255, 0.04)",
    frameStroke: "rgba(255, 255, 255, 0.14)",
    divider: "rgba(255, 255, 255, 0.12)",
    textPrimary: "#FFFFFF",
    textMuted: "rgba(229, 231, 235, 0.72)",
    badgeBg: "rgba(6, 214, 160, 0.14)",
    badgeStroke: "rgba(6, 214, 160, 0.5)",
    badgeText: "#06D6A0",
    tileFill: "rgba(255, 255, 255, 0.06)",
    tileStroke: "rgba(255, 255, 255, 0.12)",
    highlightStart: "rgba(6, 214, 160, 0.28)",
    highlightEnd: "rgba(6, 214, 160, 0.08)",
    highlightStroke: "rgba(6, 214, 160, 0.48)",
    pillBg: "rgba(255, 255, 255, 0.08)",
    pillStroke: "rgba(255, 255, 255, 0.16)",
    pillText: "#E5E7EB",
    ctaBg: "#FFFFFF",
    ctaText: "#0A0F14",
  },
  terracotta: {
    bgStops: ["#3B1908", "#8C3F11", "#230E05"],
    glowA: "rgba(234, 220, 200, 0.22)",
    glowB: "rgba(198, 96, 31, 0.34)",
    frameFill: "rgba(20, 8, 3, 0.42)",
    frameStroke: "rgba(234, 220, 200, 0.22)",
    divider: "rgba(234, 220, 200, 0.16)",
    textPrimary: "#FFFFFF",
    textMuted: "rgba(246, 241, 233, 0.82)",
    badgeBg: "rgba(234, 220, 200, 0.14)",
    badgeStroke: "rgba(234, 220, 200, 0.5)",
    badgeText: "#F6F1E9",
    tileFill: "rgba(255, 255, 255, 0.09)",
    tileStroke: "rgba(255, 255, 255, 0.18)",
    highlightStart: "rgba(234, 220, 200, 0.28)",
    highlightEnd: "rgba(234, 220, 200, 0.1)",
    highlightStroke: "rgba(255, 255, 255, 0.45)",
    pillBg: "rgba(255, 255, 255, 0.12)",
    pillStroke: "rgba(255, 255, 255, 0.22)",
    pillText: "#F6F1E9",
    ctaBg: "#F6F1E9",
    ctaText: "#6E2E0B",
  },
  cream: {
    bgStops: ["#FBF8F3", "#F1E8DA", "#E6D9C5"],
    glowA: "rgba(198, 96, 31, 0.16)",
    glowB: "rgba(15, 61, 62, 0.12)",
    frameFill: "rgba(255, 255, 255, 0.72)",
    frameStroke: "rgba(15, 61, 62, 0.14)",
    divider: "rgba(15, 61, 62, 0.12)",
    textPrimary: "#0A0F14",
    textMuted: "#4A5A5C",
    badgeBg: "rgba(15, 61, 62, 0.1)",
    badgeStroke: "rgba(15, 61, 62, 0.3)",
    badgeText: "#0F3D3E",
    tileFill: "rgba(15, 61, 62, 0.05)",
    tileStroke: "rgba(15, 61, 62, 0.12)",
    highlightStart: "rgba(198, 96, 31, 0.16)",
    highlightEnd: "rgba(198, 96, 31, 0.06)",
    highlightStroke: "rgba(198, 96, 31, 0.38)",
    pillBg: "rgba(15, 61, 62, 0.08)",
    pillStroke: "rgba(15, 61, 62, 0.16)",
    pillText: "#0F3D3E",
    ctaBg: "#0F3D3E",
    ctaText: "#FFFFFF",
  },
};

function drawBrandBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: ThemePalette = THEME_PALETTES.teal,
) {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, palette.bgStops[0]);
  bg.addColorStop(0.55, palette.bgStops[1]);
  bg.addColorStop(1, palette.bgStops[2]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const glowTop = ctx.createRadialGradient(
    width * 0.86,
    height * 0.14,
    40,
    width * 0.86,
    height * 0.14,
    width * 0.72,
  );
  glowTop.addColorStop(0, palette.glowA);
  glowTop.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = glowTop;
  ctx.fillRect(0, 0, width, height);

  const glowBottom = ctx.createRadialGradient(
    width * 0.14,
    height * 0.88,
    40,
    width * 0.14,
    height * 0.88,
    width * 0.65,
  );
  glowBottom.addColorStop(0, palette.glowB);
  glowBottom.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = glowBottom;
  ctx.fillRect(0, 0, width, height);
}

function drawTopBar(
  ctx: CanvasRenderingContext2D,
  width: number,
  leftX: number,
  topY: number,
  badgeText: string,
  palette: ThemePalette = THEME_PALETTES.teal,
) {
  // Brand logo tile
  drawRoundedRect(ctx, leftX, topY, 76, 76, 20);
  ctx.fillStyle = "#C6601F";
  ctx.fill();

  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.moveTo(leftX + 30, topY + 23);
  ctx.lineTo(leftX + 54, topY + 38);
  ctx.lineTo(leftX + 30, topY + 53);
  ctx.closePath();
  ctx.fill();

  ctx.textAlign = "left";
  ctx.font = "800 38px Manrope, Inter, system-ui, sans-serif";
  ctx.fillStyle = palette.textPrimary;
  ctx.fillText("Eyetaye", leftX + 98, topY + 51);

  // Right status pill
  ctx.font = "700 22px Manrope, Inter, system-ui, sans-serif";
  const badgeWidth = Math.min(400, ctx.measureText(badgeText).width + 52);
  const badgeX = width - leftX - badgeWidth;
  drawRoundedRect(ctx, badgeX, topY + 12, badgeWidth, 52, 26);
  ctx.fillStyle = palette.badgeBg;
  ctx.fill();
  ctx.strokeStyle = palette.badgeStroke;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = palette.badgeText;
  ctx.textAlign = "center";
  ctx.fillText(badgeText, badgeX + badgeWidth / 2, topY + 46);
  ctx.textAlign = "left";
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

  drawBrandBackdrop(ctx, width, height);

  const pad = 56;
  drawRoundedRect(ctx, pad, pad, width - pad * 2, height - pad * 2, 44);
  ctx.fillStyle = "rgba(10, 15, 20, 0.52)";
  ctx.fill();
  ctx.strokeStyle = "rgba(234, 220, 200, 0.18)";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const topY = format === "story" ? 140 : 116;
  const leftX = 112;
  drawTopBar(ctx, width, leftX, topY, data.badgeText);

  const centerY = format === "story" ? 880 : 520;
  ctx.textAlign = "center";
  ctx.font = "700 28px Manrope, Inter, system-ui, sans-serif";
  ctx.fillStyle = "#EADCC8";
  ctx.fillText(data.subheadline.toUpperCase(), width / 2, centerY - 110);

  ctx.font = "800 104px Manrope, Inter, system-ui, sans-serif";
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(data.headline, width / 2, centerY + 12);

  ctx.font = "600 32px Manrope, Inter, system-ui, sans-serif";
  ctx.fillStyle = "rgba(234, 220, 200, 0.85)";
  const metaLines = wrapText(ctx, data.metaLine, width - 220, 2);
  metaLines.forEach((line, idx) => {
    ctx.fillText(line, width / 2, centerY + 95 + idx * 42);
  });

  const bottomY = height - 130;
  ctx.font = "600 24px Manrope, Inter, system-ui, sans-serif";
  ctx.fillStyle = "rgba(234, 220, 200, 0.65)";
  ctx.fillText(data.footerNote, width / 2, bottomY);
  ctx.textAlign = "left";
}

export function drawCreatorShareCard(
  canvas: HTMLCanvasElement,
  format: ShareCardFormat,
  data: CreatorCardData,
): void {
  const width = 1080;
  const height = format === "story" ? 1920 : 1080;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const palette = THEME_PALETTES[data.theme ?? "teal"];
  drawBrandBackdrop(ctx, width, height, palette);

  const pad = 52;
  const innerW = width - pad * 2;
  drawRoundedRect(ctx, pad, pad, innerW, height - pad * 2, 48);
  ctx.fillStyle = palette.frameFill;
  ctx.fill();
  ctx.strokeStyle = palette.frameStroke;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const leftX = 112;
  const contentW = width - leftX * 2;
  const isStory = format === "story";

  drawTopBar(ctx, width, leftX, isStory ? 136 : 112, data.badgeText, palette);

  // Subtle divider under header
  ctx.strokeStyle = palette.divider;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(leftX, isStory ? 256 : 224);
  ctx.lineTo(width - leftX, isStory ? 256 : 224);
  ctx.stroke();

  // Creator identity row
  const avatarY = isStory ? 350 : 272;
  const avatarSize = isStory ? 132 : 104;
  const avatarGrad = ctx.createLinearGradient(leftX, avatarY, leftX + avatarSize, avatarY + avatarSize);
  avatarGrad.addColorStop(0, "#C6601F");
  avatarGrad.addColorStop(1, "#2E6F73");
  drawRoundedRect(ctx, leftX, avatarY, avatarSize, avatarSize, isStory ? 36 : 28);
  ctx.fillStyle = avatarGrad;
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `800 ${isStory ? 52 : 42}px Manrope, Inter, system-ui, sans-serif`;
  ctx.fillText(
    data.initials.slice(0, 2).toUpperCase(),
    leftX + avatarSize / 2,
    avatarY + avatarSize / 2 + (isStory ? 18 : 14),
  );

  ctx.textAlign = "left";
  const textX = leftX + avatarSize + 30;
  ctx.fillStyle = palette.textPrimary;
  ctx.font = `800 ${isStory ? 50 : 42}px Manrope, Inter, system-ui, sans-serif`;
  const nameLine = wrapText(ctx, data.displayName, contentW - avatarSize - 30, 1)[0] ?? data.displayName;
  ctx.fillText(nameLine, textX, avatarY + (isStory ? 56 : 44));

  ctx.fillStyle = palette.textMuted;
  ctx.font = `600 ${isStory ? 30 : 25}px Manrope, Inter, system-ui, sans-serif`;
  ctx.fillText(data.handle, textX, avatarY + (isStory ? 102 : 82));

  // Engaging hero headline (small label) + big spotlight amount/views
  const headlineY = isStory ? 660 : 478;
  ctx.fillStyle = palette.textMuted;
  ctx.font = `700 ${isStory ? 36 : 28}px Manrope, Inter, system-ui, sans-serif`;
  const headlineLines = wrapText(ctx, data.headline, contentW, 2);
  const lineH = isStory ? 46 : 36;
  headlineLines.forEach((line, idx) => {
    ctx.fillText(line, leftX, headlineY + idx * lineH);
  });

  const spotlightY = headlineY + headlineLines.length * lineH + (isStory ? 96 : 74);
  ctx.fillStyle = palette.textPrimary;
  ctx.font = `800 ${isStory ? 108 : 84}px Manrope, Inter, system-ui, sans-serif`;
  const fittedTagline = wrapText(ctx, data.tagline, contentW, 1)[0] ?? data.tagline;
  ctx.fillText(fittedTagline, leftX, spotlightY);

  // Stat tiles row
  const statCount = Math.max(1, data.stats.length);
  const tileGap = 20;
  const tileW = (contentW - tileGap * (statCount - 1)) / statCount;
  const tileH = isStory ? 206 : 168;
  const statsY = isStory ? 1140 : 654;

  data.stats.forEach((stat, idx) => {
    const tx = leftX + idx * (tileW + tileGap);
    drawRoundedRect(ctx, tx, statsY, tileW, tileH, 28);
    if (stat.highlight) {
      const hGrad = ctx.createLinearGradient(tx, statsY, tx + tileW, statsY + tileH);
      hGrad.addColorStop(0, palette.highlightStart);
      hGrad.addColorStop(1, palette.highlightEnd);
      ctx.fillStyle = hGrad;
      ctx.fill();
      ctx.strokeStyle = palette.highlightStroke;
    } else {
      ctx.fillStyle = palette.tileFill;
      ctx.fill();
      ctx.strokeStyle = palette.tileStroke;
    }
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = palette.textMuted;
    ctx.font = `700 ${isStory ? 22 : 19}px Manrope, Inter, system-ui, sans-serif`;
    ctx.fillText(stat.label.toUpperCase(), tx + 28, statsY + (isStory ? 62 : 52));

    ctx.fillStyle = palette.textPrimary;
    const valueFontSize = statCount >= 3 ? (isStory ? 44 : 36) : (isStory ? 58 : 48);
    ctx.font = `800 ${valueFontSize}px Manrope, Inter, system-ui, sans-serif`;
    const fitted = wrapText(ctx, stat.value, tileW - 44, 1)[0] ?? stat.value;
    ctx.fillText(fitted, tx + 28, statsY + (isStory ? 138 : 118));
  });

  // Platform pills
  if (data.platforms.length > 0) {
    const pillY = isStory ? 1406 : 860;
    let px = leftX;
    ctx.font = "700 22px Manrope, Inter, system-ui, sans-serif";
    data.platforms.slice(0, 3).forEach((platform) => {
      const pillW = ctx.measureText(platform).width + 44;
      if (px + pillW > width - leftX) return;
      drawRoundedRect(ctx, px, pillY, pillW, 50, 25);
      ctx.fillStyle = palette.pillBg;
      ctx.fill();
      ctx.strokeStyle = palette.pillStroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = palette.pillText;
      ctx.textAlign = "center";
      ctx.fillText(platform, px + pillW / 2, pillY + 33);
      ctx.textAlign = "left";
      px += pillW + 14;
    });
  }

  // Footer divider & CTA bar
  const footerLineY = height - (isStory ? 210 : 150);
  ctx.strokeStyle = palette.divider;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(leftX, footerLineY);
  ctx.lineTo(width - leftX, footerLineY);
  ctx.stroke();

  const footerTextY = footerLineY + (isStory ? 74 : 58);
  ctx.fillStyle = palette.textMuted;
  ctx.font = `600 ${isStory ? 26 : 22}px Manrope, Inter, system-ui, sans-serif`;
  ctx.fillText(data.footerLeft, leftX, footerTextY);

  ctx.font = `800 ${isStory ? 26 : 22}px Manrope, Inter, system-ui, sans-serif`;
  const domainW = ctx.measureText(data.footerRight).width + 44;
  drawRoundedRect(ctx, width - leftX - domainW, footerTextY - 34, domainW, 48, 24);
  ctx.fillStyle = palette.ctaBg;
  ctx.fill();
  ctx.fillStyle = palette.ctaText;
  ctx.textAlign = "center";
  ctx.fillText(data.footerRight, width - leftX - domainW / 2, footerTextY - 2);
  ctx.textAlign = "left";
}
