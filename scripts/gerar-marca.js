'use strict';
/* Gera apps-script/js_marca.html a partir do kit de marca FluxPlus (01-logos, versoes solido-light).
   Uso: node scripts/gerar-marca.js <pasta-do-kit>/01-logos   — o app não busca imagens: o SVG vai embutido no JS. */
const fs = require('fs'), path = require('path');
const dir = process.argv[2]; if (!dir) { console.error('Informe a pasta 01-logos do kit.'); process.exit(1); }
const lê = (p, n) => fs.readFileSync(path.join(dir, p, 'svg', `fluxplus-${n}-solido-light.svg`), 'utf8');
const CLS = { '#4A42E6': 'p', '#0FC6D3': 'b', '#171B36': 't', '#4A4F68': 's' };
const miolo = s => s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
const grupos = s => {   // [{tr, inner}] dos grupos de 1º nível
  const out = []; const re = /<g transform="([^"]+)"( fill="#[0-9A-F]+")?>/g; let m;
  const m0 = miolo(s); let i = 0;
  while ((m = re.exec(m0))) { if (m.index < i) continue; let d = 1, j = re.lastIndex; while (d) { const a = m0.indexOf('<g', j), b = m0.indexOf('</g>', j); if (a !== -1 && a < b) { d++; j = a + 2; } else { d--; j = b + 4; } } out.push({ tr: m[1], fill: m[2] && m[2].match(/#[0-9A-F]+/)[0], inner: m0.slice(re.lastIndex, j - 4) }); i = j; re.lastIndex = j; }
  return out;
};
const cl = (html, padrao) => html.replace(/ fill="(#[0-9A-F]+)"/g, (_, c) => ` class="fp-${CLS[c] === 'p' && padrao ? padrao : CLS[c]}"`);
const sim = grupos(lê('simbolo', 'simbolo'))[0];
const hs = grupos(lê('horizontal-sem-assinatura', 'horizontal-sem-assinatura')), hc = grupos(lê('horizontal', 'horizontal'));
const sg = g => `<g transform="${g.tr}">${cl(g.inner.replace(/ fill="#4A42E6"/g, (x, o, s) => x))}</g>`;
// símbolo: 3 caminhos índigo (classe a) + 1 turquesa (b)
const simbolo = g => { let n = 0; return `<g transform="${g.tr}">${g.inner.replace(/ fill="(#[0-9A-F]+)"/g, (_, c) => ` class="${c === '#0FC6D3' ? 'fp-b' : 'fp-a'}"`)}</g>`; };
// palavra: 1º <g fill=#171B36> (Flux, classe t) e 2º (Plus, classe p)
const palavra = g => { const [f, p] = [...g.inner.matchAll(/<g fill="(#[0-9A-F]+)">([\s\S]*?)<\/g>/g)]; return `<g transform="${g.tr}"><g class="fp-t">${f[2]}</g><g class="fp-p">${p[2]}</g></g>`; };
const assinatura = g => `<g transform="${g.tr}" class="fp-s">${g.inner}</g>`;
const vb = s => s.match(/viewBox="([^"]+)"/)[1];
const partes = {
  sim: { vb: vb(lê('simbolo', 'simbolo')), corpo: simbolo(sim) },
  hsem: { vb: vb(lê('horizontal-sem-assinatura', 'horizontal-sem-assinatura')), corpo: simbolo(hs[0]) + palavra(hs[1]) },
  hcom: { vb: vb(lê('horizontal', 'horizontal')), corpo: simbolo(hc[0]) + palavra(hc[1]) + assinatura(hc[2]) }
};
const js = `<!-- GERADO por scripts/gerar-marca.js a partir do kit FluxPlus v2 (solido-light). Não edite os SVGs à mão. -->
<script>
/* ===== Marca da plataforma: assinatura "FluxPlus by DevDias" (padrão obrigatório; remover = serviço sob medida) =====
   Cores originais do kit; só a VERSÃO muda: claro/escuro pelo tema, branco/preto (WCAG) sobre a cor da empresa. */
const Marca = {
  NOME: 'FluxPlus by DevDias Tech Solutions',
  SVG: ${JSON.stringify(partes, null, 2).replace(/\n/g, '\n  ')},
  /** Luminância relativa (WCAG 2.x) de #rgb / #rrggbb. */
  lum(hex) {
    let h = String(hex || '').replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&');
    if (!/^[0-9a-f]{6}$/i.test(h)) return 0;
    const c = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  },
  /** Razão de contraste (1 a 21) entre duas cores. */
  contraste(a, b) { const x = this.lum(a), y = this.lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); },
  /** Mistura \`cor\` com preto (pct% da cor) — o mesmo degradê escuro da tela do PIN. */
  escurecer(hex, pct) {
    let h = String(hex || '').replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); if (!/^[0-9a-f]{6}$/i.test(h)) h = '4F46E5';
    return '#' + [0, 2, 4].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * pct / 100).toString(16).padStart(2, '0')).join('');
  },
  /** 'branco' ou 'preto': a versão monocromática que mais contrasta com o fundo (empate técnico → branco). */
  tomSobre(fundo) { return this.contraste('#ffffff', fundo) >= this.contraste('#000000', fundo) ? 'branco' : 'preto'; },
  /** Tom para a tela do PIN: o que tem o melhor pior-caso de contraste na cor da empresa e no fim do degradê (55%). */
  tomPin(primary) {
    const fim = this.escurecer(primary, 55), pior = c => Math.min(this.contraste(c, primary), this.contraste(c, fim));
    return pior('#ffffff') >= pior('#000000') ? 'branco' : 'preto';
  },
  /** SVG inline. tipo: 'sim' (símbolo) | 'hsem' (horizontal sem assinatura) | 'hcom' (com assinatura). tom: 'branco' | 'preto' | omitido (cores do kit). */
  svg(tipo, tom, cls) {
    const p = this.SVG[tipo] || this.SVG.hsem;
    return \`<svg class="fp-svg\${tom ? ' fp-' + tom : ''}\${cls ? ' ' + cls : ''}" xmlns="http://www.w3.org/2000/svg" viewBox="\${p.vb}" role="img" aria-label="\${this.NOME}" focusable="false">\${p.corpo}</svg>\`;
  }
};
</script>
`;
fs.writeFileSync(path.join(__dirname, '..', 'apps-script', 'js_marca.html'), js);
console.log('js_marca.html gerado:', (js.length / 1024).toFixed(1), 'KB');
