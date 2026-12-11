import compiledTailwindStyles from '../index.css?inline';
import {
  INVOICE_GOOGLE_FONTS_HREF,
  INVOICE_DOCUMENT_FONT_FAMILY,
  INVOICE_VECTOR_LAYOUT_CSS,
} from './invoicePrintStyles';

/**
 * Serializes the rendered invoice preview into a standalone HTML document
 * for headless Chromium vector PDF — same layout CSS and Inter font stack
 * as on-screen preview / browser print.
 */

function collectUsedSelectors(rootEl) {
  const usedClasses = new Set();
  const usedTags = new Set(['html', 'body']);
  const walk = (el) => {
    if (!el || el.nodeType !== 1) return;
    if (el.tagName) usedTags.add(el.tagName.toLowerCase());
    if (el.classList) {
      el.classList.forEach((cls) => usedClasses.add(cls));
    }
    for (let i = 0; i < el.children.length; i += 1) {
      walk(el.children[i]);
    }
  };
  walk(rootEl);
  return { usedClasses, usedTags };
}

function selectorMatchesDom(selectorText, usedClasses, usedTags) {
  if (!selectorText) return false;
  const parts = selectorText.split(',');
  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) continue;
    if (part === '*' || part === ':root' || part.startsWith(':root') || part.startsWith('html') || part.startsWith('body')) {
      return true;
    }
    const classMatches = part.match(/\.(?:\\[0-9a-fA-F]{1,6}\s?|\\.|[a-zA-Z0-9_-])+/g);
    if (classMatches && classMatches.length > 0) {
      let allClassesUsed = true;
      for (const rawCls of classMatches) {
        const clsName = rawCls.slice(1).replace(/\\(.)/g, '$1');
        if (!usedClasses.has(clsName)) {
          allClassesUsed = false;
          break;
        }
      }
      if (allClassesUsed) return true;
      continue;
    }
    // Pure tag/attribute selector (e.g. table, td, [data-print-target], etc.)
    const tagMatch = part.match(/^([a-zA-Z][a-zA-Z0-9-]*)/);
    if (!tagMatch || usedTags.has(tagMatch[1].toLowerCase())) {
      return true;
    }
  }
  return false;
}

function extractPrunedCssRules(ruleList, usedClasses, usedTags, out) {
  if (!ruleList) return;
  for (let i = 0; i < ruleList.length; i += 1) {
    const rule = ruleList[i];
    if (rule.type === 1 && rule.selectorText) {
      if (selectorMatchesDom(rule.selectorText, usedClasses, usedTags)) {
        out.push(rule.cssText);
      }
    } else if (rule.type === 4) {
      // @media
      const cond = (rule.conditionText || rule.media?.mediaText || '').toLowerCase();
      if (cond.includes('prefers-color-scheme: dark')) continue;
      const inner = [];
      extractPrunedCssRules(rule.cssRules, usedClasses, usedTags, inner);
      if (inner.length > 0) {
        out.push(`@media ${rule.conditionText || rule.media?.mediaText} { ${inner.join('\n')} }`);
      }
    } else if (rule.type === 5 || rule.type === 6) {
      // @font-face / @page
      out.push(rule.cssText);
    } else if (rule.cssRules) {
      // @layer, @supports, etc.
      extractPrunedCssRules(rule.cssRules, usedClasses, usedTags, out);
    }
  }
}

export function serializeInvoiceHtml(element) {
  if (!element) return '';

  // 1. Clone the element to safely modify styles without altering the live UI
  const cloned = element.cloneNode(true);

  // Strip preview modal scaling classes and transform styles so it renders at standard A4 size
  cloned.className = (cloned.className || '')
    .replace(/scale-\[[^\]]+\]/g, '')
    .replace(/origin-[a-z-]+/g, '')
    .replace(/shadow-[a-z0-9]+/g, '');
  cloned.style.transform = 'none';
  cloned.style.webkitTransform = 'none';
  cloned.style.width = '210mm';
  cloned.style.maxWidth = '210mm';
  cloned.style.boxSizing = 'border-box';
  cloned.style.margin = '0 auto';
  cloned.style.boxShadow = 'none';

  // Ensure any inner elements with scale transforms are unscaled
  const scaledNodes = cloned.querySelectorAll('[style*="transform"], [style*="scale"]');
  scaledNodes.forEach((node) => {
    node.style.transform = 'none';
    node.style.webkitTransform = 'none';
  });

  // Remove any print-hidden or interactive elements from cloned DOM
  const hiddenElements = cloned.querySelectorAll('.print-hidden, button, [data-no-print]');
  hiddenElements.forEach((el) => el.remove());

  // Classic print chrome only (full-bleed letterhead + 7mm body inset).
  // Non-classic keeps in-body .invoice-first-page-header and sheet padding.
  cloned.querySelectorAll('.invoice-sheet').forEach((sheet) => {
    sheet.style.overflow = 'visible';
    sheet.style.boxSizing = 'border-box';
    if (sheet.querySelector('.invoice-print-shell[data-print-theme="classic"]')) {
      sheet.style.padding = '0 0 10mm 0';
    }
  });
  cloned.querySelectorAll('.invoice-print-shell[data-print-theme="classic"] .invoice-print-shell-row > td').forEach((el) => {
    el.style.padding = '0 7mm';
    el.style.border = 'none';
    el.style.overflow = 'visible';
  });
  cloned.querySelectorAll('.invoice-print-shell[data-print-theme="classic"] .invoice-continuation-header').forEach((el) => {
    el.style.display = 'table-row';
  });
  cloned.querySelectorAll('.invoice-print-shell[data-print-theme="classic"] .invoice-continuation-header > td').forEach((el) => {
    el.style.padding = '0 0 1.5mm 0';
    el.style.border = 'none';
  });
  cloned.querySelectorAll('.invoice-print-shell-footer-spacer').forEach((el) => {
    el.style.display = 'table-footer-group';
  });
  cloned.querySelectorAll('.invoice-page-footer').forEach((el) => {
    el.style.position = 'static';
    el.style.bottom = '';
    el.style.left = '';
    el.style.right = '';
    el.style.marginTop = '';
  });

  // 2. Collect ONLY CSS rules actually used by the cloned invoice DOM.
  // This shrinks the HTML payload from ~640KB (entire app CSS) down to ~25-45KB
  // while preserving 100% identical visual styling.
  const { usedClasses, usedTags } = collectUsedSelectors(cloned);
  const prunedRules = [];
  let hasSheetRules = false;

  try {
    const styleElements = document.querySelectorAll('style:not([data-modal-print-style]):not([data-preview-layout-style]), link[rel="stylesheet"]');
    styleElements.forEach((el) => {
      if (el.tagName.toLowerCase() === 'link') {
        const href = el.getAttribute('href') || '';
        if (href.includes('fonts.googleapis.com') || href.includes('fonts.gstatic.com')) return;
      }
      try {
        const sheet = el.sheet;
        if (sheet && sheet.cssRules && sheet.cssRules.length > 0) {
          hasSheetRules = true;
          extractPrunedCssRules(sheet.cssRules, usedClasses, usedTags, prunedRules);
        } else if (el.tagName.toLowerCase() === 'style' && el.innerHTML && el.innerHTML.length < 30000) {
          prunedRules.push(el.innerHTML);
        }
      } catch (e) {
        // Cross-origin or restricted stylesheet access
      }
    });
  } catch (err) {
    // Non-fatal fallback
  }

  const runtimeOrCompiledCss = hasSheetRules && prunedRules.length > 0
    ? prunedRules.join('\n')
    : `${compiledTailwindStyles}\n${prunedRules.join('\n')}`;

  // 3. Assemble complete standalone HTML with shared print layout + Inter
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Invoice</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="${INVOICE_GOOGLE_FONTS_HREF}" rel="stylesheet">
  <style>
    *, *::before, *::after {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      background-color: #ffffff !important;
      color: #1f2937;
      font-family: ${INVOICE_DOCUMENT_FONT_FAMILY};
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }
    ${INVOICE_VECTOR_LAYOUT_CSS}
    /* Pruned invoice styles */
    ${runtimeOrCompiledCss}
  </style>
</head>
<body style="background-color: #ffffff; margin: 0; padding: 0;">
  ${cloned.outerHTML}
</body>
</html>`;
}

async function downscaleImageDataUrl(src, maxWidth = 300, quality = 0.82) {
  if (!src || src.startsWith('data:image/svg')) return src;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(src), 600);
    img.onload = () => {
      clearTimeout(timer);
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h || (w <= maxWidth && src.length <= 20000)) {
          resolve(src);
          return;
        }
        const scale = Math.min(1, maxWidth / w);
        const targetW = Math.max(1, Math.round(w * scale));
        const targetH = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed && compressed.length < src.length ? compressed : src);
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(src);
    };
    img.src = src;
  });
}

export async function serializeInvoiceHtmlOptimized(element) {
  if (!element) return '';
  const rawHtml = serializeInvoiceHtml(element);
  if (typeof document === 'undefined' || !rawHtml) return rawHtml;

  const imgs = Array.from(element.querySelectorAll('img'));
  if (imgs.length === 0) return rawHtml;

  let optimizedHtml = rawHtml;
  const replacements = await Promise.all(
    imgs.map(async (img) => {
      const src = img.getAttribute('src') || '';
      if (!src || src.startsWith('data:image/svg')) return null;
      const nextSrc = await downscaleImageDataUrl(src, 300, 0.82);
      return nextSrc && nextSrc !== src ? [src, nextSrc] : null;
    })
  );

  for (const pair of replacements) {
    if (pair) {
      optimizedHtml = optimizedHtml.split(pair[0]).join(pair[1]);
    }
  }
  return optimizedHtml;
}
