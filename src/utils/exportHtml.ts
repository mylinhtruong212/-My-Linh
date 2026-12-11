const SEED_KEYS = [
  'hanngu_custom_vocab_v1',
  'hanngu_custom_sentences_v1',
  'hanngu_edited_vocab_v1',
  'hanngu_edited_sentences_v1',
  'hanngu_deleted_ids_v1',
  'hanngu_mastery_v1',
  'hanngu_stats_v1',
  'hanngu_show_pinyin_v1',
] as const;

export async function buildStandaloneHtml(): Promise<{
  ok: boolean;
  html?: string;
  error?: string;
}> {
  try {
    let html = '';

    try {
      const res = await fetch('/hanngu-master.html', { cache: 'no-store' });
      if (res.ok) {
        const text = await res.text();
        if (text.includes('data-standalone="true"')) {
          html = text;
        }
      }
    } catch {
      // Fallback to cloning current standalone document below
    }

    if (!html) {
      const isStandalone = Boolean(document.querySelector('script[data-standalone="true"]'));
      if (isStandalone) {
        const clone = document.documentElement.cloneNode(true) as HTMLElement;
        const clonedRoot = clone.querySelector('#root');
        if (clonedRoot) {
          clonedRoot.innerHTML = '';
        }
        const oldSeed = clone.querySelector('#hanngu-seed');
        if (oldSeed) {
          oldSeed.remove();
        }
        html = `<!doctype html>\n${clone.outerHTML}`;
      }
    }

    if (!html) {
      return { ok: false, error: 'Không tải được bản đóng gói HTML.' };
    }

    // Snapshot current LocalStorage customization so the exported HTML carries user's edits
    const seedData: Record<string, string> = {};
    for (const key of SEED_KEYS) {
      const val = localStorage.getItem(key);
      if (val !== null) {
        seedData[key] = val;
      }
    }

    // Remove any existing seed before injecting fresh snapshot
    html = html.replace(/<script id="hanngu-seed">[\s\S]*?<\/script>/g, '');

    if (Object.keys(seedData).length > 0) {
      // Escape '<' inside JSON so embedded HTML parser never breaks
      const safeJson = JSON.stringify(seedData).replace(/</g, '\\u003c');
      const closeTag = '<' + '/script>';
      const seedScript = `<script id="hanngu-seed">(function(){try{var s=${safeJson};Object.keys(s).forEach(function(k){if(localStorage.getItem(k)===null){localStorage.setItem(k,s[k]);}});}catch(e){}})();${closeTag}`;
      if (html.includes('</head>')) {
        html = html.replace('</head>', () => `${seedScript}</head>`);
      } else {
        html = `${seedScript}${html}`;
      }
    }

    return { ok: true, html };
  } catch {
    return { ok: false, error: 'Có lỗi khi xuất file HTML.' };
  }
}

export async function downloadStandaloneHtml(): Promise<{
  ok: boolean;
  html?: string;
  error?: string;
}> {
  const built = await buildStandaloneHtml();
  if (!built.ok || !built.html) {
    return built;
  }

  try {
    const blob = new Blob([built.html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'HanNgu-Master.html';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return built;
  } catch {
    return built;
  }
}
