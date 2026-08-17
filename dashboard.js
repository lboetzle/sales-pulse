/* Sales Pulse — tableau de bord des ventes, 100 % côté navigateur.
 * Le fichier CSV est lu localement (FileReader) : rien n'est envoyé sur le réseau.
 */
const el = id => document.getElementById(id);
let rows = [];              // transactions normalisées
let metric = 'revenue';     // revenue | deals | avg
let month = 'all';

/* ------------------------------ chargement ------------------------------ */

/** Analyse un CSV simple : entête obligatoire, séparateur virgule ou point-virgule. */
function parseCSV(text) {
  const lines = text.replace(/^﻿/, '').trim().split(/\r?\n/);
  const sep = (lines[0].match(/;/g) || []).length > (lines[0].match(/,/g) || []).length ? ';' : ',';
  const head = lines.shift().split(sep).map(h => h.trim().toLowerCase());
  return lines.filter(Boolean).map(line => {
    const cells = line.split(sep);
    const o = {};
    head.forEach((h, i) => o[h] = (cells[i] || '').trim());
    return o;
  });
}

/** Normalise les colonnes attendues et ignore les lignes inexploitables. */
function normalise(raw) {
  const out = [];
  for (const r of raw) {
    const montant = Number(String(r.montant ?? r.amount ?? '').replace(/[^\d.,-]/g, '').replace(',', '.'));
    if (!isFinite(montant)) continue;
    const date = (r.date || '').slice(0, 7);           // AAAA-MM
    out.push({
      date,
      region: r.region || r['région'] || 'inconnue',
      rep: r.commercial || r.rep || 'inconnu',
      product: r.produit || r.product || 'inconnu',
      amount: montant,
      won: /gagn|won/i.test(r.statut || r.status || 'gagnée')
    });
  }
  return out;
}

function load(text, label) {
  rows = normalise(parseCSV(text));
  el('status').textContent = `${rows.length} transactions chargées (${label}).`;
  const months = [...new Set(rows.map(r => r.date).filter(Boolean))].sort();
  el('month').innerHTML = '<option value="all">tous</option>' +
    months.map(m => `<option value="${m}">${m}</option>`).join('');
  el('summary').hidden = false;
  el('panels').hidden = false;
  render();
}

/* ------------------------------- agrégats ------------------------------- */

const current = () => rows.filter(r => month === 'all' || r.date === month);

/** Agrège par dimension et renvoie une liste triée décroissante selon la métrique. */
function aggregate(key) {
  const map = new Map();
  for (const r of current()) {
    if (!r.won) continue;
    const k = r[key];
    const e = map.get(k) || { key: k, revenue: 0, deals: 0 };
    e.revenue += r.amount; e.deals += 1;
    map.set(k, e);
  }
  const list = [...map.values()].map(e => ({ ...e, avg: e.deals ? e.revenue / e.deals : 0 }));
  return list.sort((a, b) => b[metric] - a[metric]);
}

const fmt = n => metric === 'deals'
  ? String(Math.round(n))
  : new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);

/* ------------------------------- rendu ---------------------------------- */

function bars(container, list) {
  const max = Math.max(...list.map(x => x[metric]), 1);
  container.innerHTML = list.map((x, i) => {
    const cls = i === 0 ? 'bar top' : (i === list.length - 1 && list.length > 2 ? 'bar low' : 'bar');
    const pct = Math.round(x[metric] / max * 100);
    return `<div class="${cls}"><span>${x.key}</span><span class="track"><span class="fill" style="width:${pct}%"></span></span><span class="val">${fmt(x[metric])}</span></div>`;
  }).join('');
}

/** Synthèse en langage simple, prête à coller dans un rapport mensuel. */
function narrative(regions, reps, products) {
  const data = current().filter(r => r.won);
  const total = data.reduce((s, r) => s + r.amount, 0);
  const deals = data.length;
  const lost = current().filter(r => !r.won).length;
  const winRate = deals + lost ? Math.round(deals / (deals + lost) * 100) : 0;
  const periode = month === 'all' ? 'sur l\'ensemble de la période' : `en ${month}`;

  const lines = [];
  lines.push(`${periode.charAt(0).toUpperCase() + periode.slice(1)}, l'équipe a conclu ${deals} affaires pour ${fmtEUR(total)}, soit un taux de réussite de ${winRate} %.`);
  if (regions[0]) lines.push(`La région ${regions[0].key} arrive en tête (${fmtEUR(regions[0].revenue)}, ${regions[0].deals} affaires).`);
  if (regions.length > 1) { const last = regions[regions.length - 1];
    lines.push(`La région ${last.key} ferme la marche avec ${fmtEUR(last.revenue)} : c'est là que se joue la marge de progression.`); }
  if (reps[0]) lines.push(`Meilleur commercial : ${reps[0].key} (${fmtEUR(reps[0].revenue)} sur ${reps[0].deals} affaires, panier moyen ${fmtEUR(reps[0].avg)}).`);
  if (products[0]) lines.push(`Le produit ${products[0].key} génère le plus de revenus (${fmtEUR(products[0].revenue)}).`);
  return lines.join('\n');
}

const fmtEUR = n => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);

/** Points d'attention : sous-performance nette, panier moyen faible, produit en retrait. */
function alerts(regions, reps, products) {
  const out = [];
  const avgRegion = regions.reduce((s, r) => s + r.revenue, 0) / (regions.length || 1);
  regions.filter(r => r.revenue < avgRegion * 0.6).forEach(r =>
    out.push(`Région ${r.key} : ${fmtEUR(r.revenue)}, soit moins de 60 % de la moyenne des régions.`));

  const avgDeal = reps.reduce((s, r) => s + r.avg, 0) / (reps.length || 1);
  reps.filter(r => r.avg < avgDeal * 0.7).forEach(r =>
    out.push(`${r.key} : panier moyen ${fmtEUR(r.avg)} contre ${fmtEUR(avgDeal)} pour l'équipe.`));

  // Taux de perte : on ne signale que ceux qui dépassent nettement la moyenne de l'équipe.
  const per = {};
  current().forEach(r => {
    const e = per[r.rep] || (per[r.rep] = { won: 0, lost: 0 });
    r.won ? e.won++ : e.lost++;
  });
  const totals = Object.values(per).reduce((s, e) => ({ won: s.won + e.won, lost: s.lost + e.lost }), { won: 0, lost: 0 });
  const teamLossRate = totals.won + totals.lost ? totals.lost / (totals.won + totals.lost) : 0;
  Object.entries(per)
    .map(([rep, e]) => ({ rep, n: e.won + e.lost, rate: (e.won + e.lost) ? e.lost / (e.won + e.lost) : 0, lost: e.lost }))
    .filter(x => x.n >= 5 && x.rate > teamLossRate + 0.10)
    .sort((a, b) => b.rate - a.rate)
    .forEach(x => out.push(
      `${x.rep} : ${Math.round(x.rate * 100)} % d'affaires perdues (${x.lost} sur ${x.n}) contre ${Math.round(teamLossRate * 100)} % pour l'équipe.`));

  if (products.length > 1) { const last = products[products.length - 1];
    out.push(`Produit ${last.key} : ${fmtEUR(last.revenue)}, le plus faible du catalogue.`); }

  return out.length ? out.slice(0, 5) : ['Aucun signal faible détecté sur cette période.'];
}

function render() {
  const regions = aggregate('region'), reps = aggregate('rep'), products = aggregate('product');
  bars(el('by-region'), regions);
  bars(el('by-rep'), reps);
  bars(el('by-product'), products);
  el('narrative').textContent = narrative(regions, reps, products);
  el('alerts').innerHTML = alerts(regions, reps, products).map(a => `<li>${a}</li>`).join('');
}

/* ------------------------------ interactions ---------------------------- */

el('file').addEventListener('change', e => {
  const f = e.target.files[0];
  if (!f) return;
  const reader = new FileReader();
  reader.onload = () => load(String(reader.result), f.name);
  reader.readAsText(f, 'utf-8');
});

el('demo').addEventListener('click', async () => {
  const res = await fetch('sample-sales.csv');
  load(await res.text(), 'jeu de démonstration');
});

document.querySelectorAll('.metric').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.metric').forEach(x => x.classList.remove('is-on'));
  b.classList.add('is-on');
  metric = b.dataset.metric;
  if (rows.length) render();
}));

el('month').addEventListener('change', e => { month = e.target.value; if (rows.length) render(); });

el('copy').addEventListener('click', async () => {
  await navigator.clipboard.writeText(el('narrative').textContent);
  el('copy').textContent = 'Copié';
  setTimeout(() => el('copy').textContent = 'Copier la synthèse', 1500);
});
