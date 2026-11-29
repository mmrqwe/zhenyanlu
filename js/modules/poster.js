const NO_BREAK_START = new Set([
  '，', '。', '、', '；', '：', '？', '！', '”', '’', '》', '）', '】',
  ',', '.', ';', ':', '?', '!', ')', ']', '}', '"', "'", '…',
]);

function drawCornerOrnaments(ctx, x, y, w, h, color) {
  const len = 28;
  const inset = 46;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;

  const corners = [
    [x + inset, y + inset, 1, 1],
    [x + w - inset, y + inset, -1, 1],
    [x + inset, y + h - inset, 1, -1],
    [x + w - inset, y + h - inset, -1, -1],
  ];

  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + sy * len);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + sx * len, cy);
    ctx.moveTo(cx + sx * 12, cy + sy * 20);
    ctx.lineTo(cx + sx * 12, cy + sy * 12);
    ctx.lineTo(cx + sx * 20, cy + sy * 12);
    ctx.stroke();
  }
  ctx.restore();
}

function wrapMixedText(ctx, text, maxWidth) {
  const lines = [];
  const paragraphs = String(text || '').split('\n');

  for (const paragraph of paragraphs) {
    if (!paragraph.trim()) {
      lines.push('');
      continue;
    }

    // Tokenize into words + whitespace or single CJK characters
    const tokens = paragraph.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]|[^\s\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]+|\s+/g) || [paragraph];
    let current = '';

    for (const token of tokens) {
      const candidate = current + token;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else if (NO_BREAK_START.has(token.trim()) && current) {
        current += token;
      } else {
        if (current.trim()) {
          lines.push(current.trimEnd());
        }
        current = token.trimStart();
      }
    }

    if (current.trim()) {
      lines.push(current.trimEnd());
    }
  }

  return lines;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Render and download a high-resolution (1080x1620) collector card PNG poster.
 *
 * @param {{
 *   quoteData: { q: string, s: string },
 *   meta: { index: number, tier: string, year: string, cardNo: string },
 *   tierLabel: string,
 *   sourceText: string,
 *   sealText: string,
 *   watermarkText: string
 * }} params
 */
export async function downloadQuotePoster({
  quoteData,
  meta,
  tierLabel,
  sourceText,
  sealText,
  watermarkText,
}) {
  const W = 1080;
  const H = 1620;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Background Obsidian & Cinnabar Gradient
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, '#1c1215');
  bgGrad.addColorStop(0.5, '#0f0a0c');
  bgGrad.addColorStop(1, '#1a0c0d');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  const glowColor = meta.tier === 'poem' ? 'rgba(232, 195, 107, 0.18)' : 'rgba(168, 28, 32, 0.22)';
  const radial = ctx.createRadialGradient(W * 0.5, H * 0.26, 20, W * 0.5, H * 0.26, 560);
  radial.addColorStop(0, glowColor);
  radial.addColorStop(1, 'transparent');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, W, H);

  // Gold Borders
  const goldGrad = ctx.createLinearGradient(0, 0, W, H);
  goldGrad.addColorStop(0, '#fff3c9');
  goldGrad.addColorStop(0.5, '#e8c36b');
  goldGrad.addColorStop(1, '#9d7122');

  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 44, 44, W - 88, H - 88, 36);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(232, 195, 107, 0.32)';
  ctx.lineWidth = 1.6;
  drawRoundedRect(ctx, 64, 64, W - 128, H - 128, 24);
  ctx.stroke();

  drawCornerOrnaments(ctx, 44, 44, W - 88, H - 88, 'rgba(232, 195, 107, 0.65)');

  // Header Badge & Card Meta
  const serifFont = "'Noto Serif SC', 'Songti SC', 'STSong', Georgia, serif";
  const sansFont = "'PingFang SC', 'Noto Sans SC', sans-serif";

  ctx.font = `600 28px ${sansFont}`;
  const badgeW = ctx.measureText(tierLabel).width + 52;
  ctx.fillStyle = 'rgba(232, 195, 107, 0.14)';
  ctx.strokeStyle = 'rgba(232, 195, 107, 0.55)';
  ctx.lineWidth = 1.8;
  drawRoundedRect(ctx, 114, 128, badgeW, 52, 26);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffeaa8';
  ctx.textBaseline = 'middle';
  ctx.fillText(tierLabel, 140, 154);

  ctx.fillStyle = 'rgba(241, 230, 210, 0.54)';
  ctx.font = `500 28px ${sansFont}`;
  ctx.textAlign = 'right';
  const metaRight = meta.year ? `${meta.cardNo} · ${meta.year}` : meta.cardNo;
  ctx.fillText(metaRight, W - 114, 154);
  ctx.textAlign = 'left';

  // Header Divider
  ctx.strokeStyle = 'rgba(232, 195, 107, 0.2)';
  ctx.beginPath();
  ctx.moveTo(114, 212);
  ctx.lineTo(W - 114, 212);
  ctx.stroke();

  // Opening Quote Mark
  ctx.fillStyle = 'rgba(232, 195, 107, 0.24)';
  ctx.font = `700 120px ${serifFont}`;
  ctx.fillText('❝', 106, 315);

  // Adaptive Quote Typography
  const maxTextW = W - 240;
  let fontSize = 54;
  let lines = [];
  while (fontSize >= 30) {
    ctx.font = `600 ${fontSize}px ${serifFont}`;
    lines = wrapMixedText(ctx, quoteData.q, maxTextW);
    const totalTextHeight = lines.length * (fontSize * 1.65);
    if (totalTextHeight <= 720) {
      break;
    }
    fontSize -= 3;
  }

  const lineHeight = fontSize * 1.65;
  const blockHeight = lines.length * lineHeight;
  let startY = 740 - blockHeight / 2;
  startY = Math.max(390, startY);

  ctx.fillStyle = '#f5ead6';
  ctx.font = `600 ${fontSize}px ${serifFont}`;
  lines.forEach((line, idx) => {
    ctx.fillText(line, 120, startY + idx * lineHeight);
  });

  // Closing Quote Mark
  ctx.fillStyle = 'rgba(232, 195, 107, 0.24)';
  ctx.font = `700 120px ${serifFont}`;
  ctx.textAlign = 'right';
  ctx.fillText('❞', W - 106, Math.min(1190, startY + blockHeight + 48));
  ctx.textAlign = 'left';

  // Footer Divider
  ctx.strokeStyle = 'rgba(232, 195, 107, 0.22)';
  ctx.beginPath();
  ctx.moveTo(114, 1265);
  ctx.lineTo(W - 114, 1265);
  ctx.stroke();

  // Source Citation
  ctx.font = `400 30px ${sansFont}`;
  ctx.fillStyle = '#e8c36b';
  const sourceLines = wrapMixedText(ctx, sourceText, W - 360).slice(0, 3);
  sourceLines.forEach((line, idx) => {
    ctx.fillText(line, 114, 1326 + idx * 44);
  });

  // Cinnabar Seal Stamp
  ctx.save();
  ctx.translate(W - 164, 1365);
  ctx.rotate(-0.06);
  ctx.fillStyle = 'rgba(143, 22, 25, 0.28)';
  ctx.strokeStyle = '#c43b35';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, -46, -46, 92, 92, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#eb675c';
  ctx.font = `700 28px ${serifFont}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(sealText, 0, 2);
  ctx.restore();

  // Watermark
  ctx.fillStyle = 'rgba(241, 230, 210, 0.36)';
  ctx.font = `400 24px ${sansFont}`;
  ctx.textAlign = 'center';
  ctx.fillText(watermarkText, W / 2, H - 104);

  // Trigger Download
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) {
    throw new Error('Failed to encode poster PNG.');
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `zhenyanlu-${String(meta.index + 1).padStart(3, '0')}.png`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
