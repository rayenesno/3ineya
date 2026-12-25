import type { AppState } from './types';
import type { T } from './i18n';

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function buildExportHtml(state: AppState, t: T): string {
  const dir = state.lang === 'ar' ? 'rtl' : 'ltr';
  const locale = state.lang === 'ar' ? 'ar-TN' : 'fr-TN';
  const cur = state.lang === 'ar' ? 'د.ت' : 'DT';
  const m = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });

  const blocks = state.projects
    .map((p) => {
      const done = p.steps.filter((s) => s.done).length;
      const pct = p.steps.length ? Math.round((done / p.steps.length) * 100) : 0;
      const left = p.budget - p.transferred;
      const steps = p.steps
        .map(
          (s) =>
            `<li class="${s.done ? 'done' : ''}">${esc(s.label)}${s.done ? ' ✓' : ''}</li>`,
        )
        .join('');
      return `<section>
        <h2>${esc(p.name)}</h2>
        <table><tbody>
          <tr><td>${t('budget')}</td><td>${m(p.budget)} ${cur}</td></tr>
          <tr><td>${t('budgetSpent')}</td><td>${m(p.transferred)} ${cur}</td></tr>
          <tr><td>${t('budgetLeft')}</td><td>${m(left)} ${cur}</td></tr>
          <tr><td>${t('progress')}</td><td>${pct}% (${done}/${p.steps.length})</td></tr>
        </tbody></table>
        ${p.steps.length ? `<h3>${t('keySteps')}</h3><ul>${steps}</ul>` : ''}
      </section>`;
    })
    .join('');

  const totalBudget = state.projects.reduce((a, p) => a + p.budget, 0);
  const totalSpent = state.projects.reduce((a, p) => a + p.transferred, 0);

  return `<!doctype html><html dir="${dir}" lang="${state.lang}"><head><meta charset="utf-8">
<title>3ineya — ${t('exportTitle')}</title>
<style>
  body{font-family:system-ui,-apple-system,sans-serif;max-width:700px;margin:2rem auto;padding:0 1rem;color:#12294d;line-height:1.5}
  h1{font-size:1.5rem;border-bottom:3px solid #12294d;padding-bottom:.5rem}
  h1 span{color:#16a34a}
  h2{font-size:1.15rem;margin-top:1.5rem}
  h3{font-size:1rem;margin-bottom:.25rem}
  section{border:1px solid #dbe6f3;border-radius:12px;padding:1rem;margin:1rem 0}
  table{width:100%;border-collapse:collapse}
  td{padding:.35rem 0;border-bottom:1px solid #eef2f8}
  td:last-child{text-align:end;font-weight:700}
  ul{margin:.25rem 0;padding-inline-start:1.25rem}
  li.done{color:#16a34a}
  .totals{background:#f0f4fa;border-radius:12px;padding:1rem;margin-top:1.5rem;font-weight:700}
  .meta{color:#5b6b82;font-size:.9rem}
</style></head><body>
<h1>3ineya <span>|</span> عينيّا — ${t('exportTitle')}</h1>
<p class="meta">${t('createdBy')} ${new Date().toLocaleString(locale)}</p>
${blocks || `<p>${t('noProjects')}</p>`}
<div class="totals">
  <p>${t('totalBudget')} : ${m(totalBudget)} ${cur}</p>
  <p>${t('totalSpent')} : ${m(totalSpent)} ${cur}</p>
  <p>${t('totalLeft')} : ${m(totalBudget - totalSpent)} ${cur}</p>
</div>
</body></html>`;
}

export function downloadHtml(html: string, filename: string): void {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function printHtml(html: string): boolean {
  const w = window.open('', '_blank');
  if (!w) return false;
  w.document.write(html);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 400);
  return true;
}
