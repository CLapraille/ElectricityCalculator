import { Fragment, useMemo, useState, type ReactElement } from 'react';
import {
  byMonth,
  byYear,
  consumptionKwh,
  marginalUnitPrice,
  mergeDays,
  monthToDate,
  totals,
  weeksOfMonth,
  type DayEnergy,
} from '@ec/domain';
import { myComfortFixeDec2026OresLux } from '@ec/domain/fixtures';
import { Actor } from './icons.tsx';
import { readOresFile, readZcsFile } from './importers.ts';
import { clear, load, save, upsert, type Stored } from './storage.ts';
import { dateFr, dayLabel, kwh, monthLabel, monthShort, todayLocal } from './format.ts';

// Prix d'un kWh au tarif actuel (myComfort Fixe 2027, D25), pour chiffrer la consommation de nuit.
const KWH_PRICE_CT = marginalUnitPrice(myComfortFixeDec2026OresLux, { BELPEX_M_RLP: 0 }).ctTvac;

export function History(): ReactElement {
  const [data, setData] = useState<Stored>(load);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const days = useMemo(() => mergeDays(data.production, data.grid), [data]);

  const update = (next: Stored, text: string) => {
    setData(next);
    save(next);
    setStatus({ ok: true, text });
  };

  async function importFiles(kind: 'zcs' | 'ores', files: FileList | null) {
    if (!files?.length) return;
    try {
      if (kind === 'zcs') {
        const parsed = (await Promise.all([...files].map(readZcsFile))).flat();
        update(
          { ...data, production: upsert(data.production, parsed) },
          `${parsed.length} jours de production importés.`,
        );
      } else {
        const parsed = (await Promise.all([...files].map(readOresFile))).flat();
        update({ ...data, grid: upsert(data.grid, parsed) }, `${parsed.length} jours du compteur importés.`);
      }
    } catch (e) {
      setStatus({ ok: false, text: e instanceof Error ? e.message : String(e) });
    }
  }

  const empty = days.length === 0;
  return (
    <section className="screen on">
      <div className="cards">
        {empty ? null : <Progress days={days} />}
        {empty ? null : <Years days={days} />}
        {empty ? null : <Night days={days} />}
        {empty ? null : <Columns days={days} />}
        {empty ? null : <Monthly days={days} />}
        <Import
          data={data}
          status={status}
          onImport={importFiles}
          onClear={() => {
            setData(clear());
            setStatus({ ok: true, text: 'Données effacées de ce navigateur.' });
          }}
        />
      </div>
    </section>
  );
}

function Import(props: {
  data: Stored;
  status: { ok: boolean; text: string } | null;
  onImport: (kind: 'zcs' | 'ores', files: FileList | null) => void;
  onClear: () => void;
}): ReactElement {
  const { data, status } = props;
  const range = (xs: { date: string }[]) =>
    xs.length ? `${dateFr(xs[0]!.date)} → ${dateFr(xs.at(-1)!.date)} (${xs.length} jours)` : 'aucune donnée';
  return (
    <div className="card wide import">
      <div className="cardhead">
        <Actor kind="grid" icon="doc" small />
        <span className="ttl">Importer mes données</span>
      </div>
      <div className="btns">
        <label className="btn filebtn">
          Rapports de l'onduleur (.xlsx)
          <input
            type="file"
            accept=".xlsx"
            multiple
            onChange={(e) => props.onImport('zcs', e.currentTarget.files)}
          />
        </label>
        <label className="btn filebtn">
          Export du compteur ORES (.csv)
          <input
            type="file"
            accept=".csv,text/csv"
            multiple
            onChange={(e) => props.onImport('ores', e.currentTarget.files)}
          />
        </label>
      </div>
      {status ? <div className={`status ${status.ok ? 'ok' : 'err'}`}>{status.text}</div> : null}
      <div className="coverage">
        <span>Production (onduleur) : {range(data.production)}</span>
        <span>Compteur (prélèvement et injection) : {range(data.grid)}</span>
      </div>
      <div className="info">
        Les fichiers sont lus dans ce navigateur et gardés ici seulement : rien n'est envoyé. Un nouvel import
        remplace les jours déjà connus.
      </div>
      {data.production.length + data.grid.length > 0 ? (
        <div className="btns">
          <button className="btn" type="button" onClick={props.onClear}>
            Effacer les données
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** Barre de progression du mois en cours comparé à l'an passé à la même date (D20). */
function Progress({ days }: { days: DayEnergy[] }): ReactElement {
  const today = todayLocal();
  const rows = [
    { label: 'Production', kind: 'sun', icon: 'sun', value: (d: DayEnergy) => d.productionKwh },
    { label: 'Prélèvement', kind: 'grid', icon: 'grid', value: (d: DayEnergy) => d.offtakeKwh },
  ];
  const month = monthLabel(today.slice(0, 7));
  const day = Number(today.slice(8, 10));
  return (
    <div className="card prog wide">
      <div className="head">
        <span className="ttl">
          {month[0]!.toUpperCase() + month.slice(1)}, au {day}
        </span>
      </div>
      {rows.map((r) => {
        const m = monthToDate(days, today, r.value);
        if (!m) {
          return (
            <div key={r.label} className="bar-row">
              <Actor kind={r.kind} icon={r.icon} small />
              <span className="note">
                {r.label} : comparaison possible quand l'an passé et ce mois-ci sont importés.
              </span>
              <span />
            </div>
          );
        }
        const full = Math.max(m.previousFullMonth, m.current, 1);
        return (
          <Fragment key={r.label}>
            <div className="cardhead">
              <Actor kind={r.kind} icon={r.icon} small />
              <span className="ttl">{r.label}</span>
              <span className={`delta ${m.change >= 0 ? 'up' : 'down'}`}>
                {m.change >= 0 ? '+' : ''}
                {Math.round(m.change * 100)} %
              </span>
            </div>
            <div className={`bar-row ${r.kind}`}>
              <span className="yr num">{Number(m.month.slice(0, 4)) - 1}</span>
              <div className="bar">
                <span className="fill past" style={{ width: `${(m.previousToDate / full) * 100}%` }} />
              </div>
              <span className="num">
                {kwh(m.previousToDate)} / {kwh(m.previousFullMonth)}
              </span>
            </div>
            <div className={`bar-row ${r.kind}`}>
              <span className="yr num">{m.month.slice(0, 4)}</span>
              <div className="bar">
                <span className="fill" style={{ width: `${(m.current / full) * 100}%` }} />
                <span className="mark" style={{ left: `${(m.previousToDate / full) * 100}%` }} />
              </div>
              <span className="num">{kwh(m.current)} kWh</span>
            </div>
          </Fragment>
        );
      })}
      <div className="info">
        Barre entière = le même mois complet de l'an passé. Trait = l'an passé au même jour.
      </div>
    </div>
  );
}

function Years({ days }: { days: DayEnergy[] }): ReactElement {
  const years = byYear(days).map((y) => ({ year: y.key, t: totals(y.days) }));
  return (
    <div className="card wide">
      <div className="cardhead">
        <Actor kind="sun" icon="cal" small />
        <span className="ttl">Par année</span>
      </div>
      <div className="scroll">
        <table className="t">
          <thead>
            <tr>
              <th>Année</th>
              <th>
                <Actor kind="sun" icon="sun" small />
                <br />
                Produit
              </th>
              <th>
                <Actor kind="grid" icon="grid" small />
                <br />
                Prélevé
              </th>
              <th>
                <Actor kind="grid" icon="grid" small />
                <br />
                Injecté
              </th>
              <th>
                <Actor kind="house" icon="house" small />
                <br />
                Maison
              </th>
            </tr>
          </thead>
          <tbody>
            {years.map(({ year, t }) => (
              <tr key={year}>
                <td>
                  {year} <span className="note">{t.days} j</span>
                </td>
                <td>{kwh(t.productionKwh)}</td>
                <td>{kwh(t.offtakeKwh)}</td>
                <td>{kwh(t.injectionKwh)}</td>
                <td>{kwh(t.consumptionKwh)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="info">
        kWh. « Maison » = produit + prélevé − injecté, seulement les jours où l'onduleur et le compteur sont
        tous deux importés.
      </div>
    </div>
  );
}

function Night({ days }: { days: DayEnergy[] }): ReactElement | null {
  const nights = days.filter((d) => d.nightKw !== undefined).slice(-14);
  if (nights.length === 0) return null;
  const sorted = nights.map((d) => d.nightKw!).sort((a, b) => a - b);
  const kw = sorted[Math.floor(sorted.length / 2)]!;
  const perYear = kw * 8760;
  return (
    <div className="card house wide">
      <div className="cardhead">
        <Actor kind="house" icon="house" small />
        <span className="ttl">Consommation de nuit</span>
        <b className="num">≈ {Math.round(kw * 1000)} W</b>
      </div>
      <div className="note">
        Médiane de 1 h à 6 h sur les {nights.length} dernières nuits · ≈ {kwh(perYear)} kWh par an, soit ≈{' '}
        {kwh((perYear * KWH_PRICE_CT) / 100)} € au prix actuel du kWh ({kwh(KWH_PRICE_CT, 2)} c€).
      </div>
      <div className="info">
        Ce sont les appareils toujours allumés. 100 W de moins en permanence = ≈ 876 kWh par an.
      </div>
    </div>
  );
}

function Columns({ days }: { days: DayEnergy[] }): ReactElement | null {
  const months = byMonth(days)
    .map((m) => ({ key: m.key, t: totals(m.days) }))
    .filter((m) => m.t.productionKwh !== undefined)
    .slice(-12);
  if (months.length === 0) return null;
  const max = Math.max(...months.map((m) => m.t.productionKwh!));
  const sum = months.reduce((s, m) => s + m.t.productionKwh!, 0);
  return (
    <div className="card sun wide">
      <div className="cardhead">
        <Actor kind="sun" icon="sun" small />
        <span className="ttl">Production par mois</span>
        <b className="num">{kwh(sum)} kWh</b>
      </div>
      <div className="cols" style={{ gridTemplateColumns: `repeat(${months.length}, 1fr)` }}>
        {months.map((m) => (
          <div key={m.key}>
            <em>{kwh(m.t.productionKwh)}</em>
            <span style={{ height: `${(m.t.productionKwh! / max) * 115}px` }} />
          </div>
        ))}
      </div>
      <div className="colaxis" style={{ gridTemplateColumns: `repeat(${months.length}, 1fr)` }}>
        {months.map((m) => (
          <span key={m.key}>{monthShort(m.key)[0]!.toUpperCase()}</span>
        ))}
      </div>
      <div className="info">
        {monthLabel(months[0]!.key)} → {monthLabel(months.at(-1)!.key)}, rapports de l'onduleur.
      </div>
    </div>
  );
}

const cells = (t: ReturnType<typeof totals>, digits = 0) => (
  <>
    <td>{kwh(t.productionKwh, digits)}</td>
    <td>{kwh(t.offtakeKwh, digits)}</td>
    <td>{kwh(t.injectionKwh, digits)}</td>
    <td>{kwh(t.consumptionKwh, digits)}</td>
  </>
);

/** Bilan mensuel dépliable : mois → semaines de 7 jours depuis le 1er → jours (D20). */
function Monthly({ days }: { days: DayEnergy[] }): ReactElement {
  const months = byMonth(days).reverse();
  const [open, setOpen] = useState<Set<string>>(new Set());
  const toggle = (k: string) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(k)) {
        for (const x of [...n]) if (x.startsWith(k)) n.delete(x);
      } else n.add(k);
      return n;
    });
  const onKey = (k: string) => (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggle(k);
    }
  };
  return (
    <div className="card wide">
      <div className="cardhead">
        <Actor kind="house" icon="house" small />
        <span className="ttl">Bilan mensuel</span>
      </div>
      <div className="scroll">
        <table className="t">
          <thead>
            <tr>
              <th>Mois</th>
              <th>
                <Actor kind="sun" icon="sun" small />
                <br />
                Produit
              </th>
              <th>
                <Actor kind="grid" icon="grid" small />
                <br />
                Prélevé
              </th>
              <th>
                <Actor kind="grid" icon="grid" small />
                <br />
                Injecté
              </th>
              <th>
                <Actor kind="house" icon="house" small />
                <br />
                Maison
              </th>
            </tr>
          </thead>
          <tbody>
            {months.map((m) => {
              const mo = open.has(m.key);
              return (
                <Fragment key={m.key}>
                  <tr
                    className="mrow"
                    tabIndex={0}
                    aria-expanded={mo}
                    onClick={() => toggle(m.key)}
                    onKeyDown={onKey(m.key)}
                  >
                    <td>
                      <span className="chev">›</span>
                      {monthLabel(m.key)}
                    </td>
                    {cells(totals(m.days))}
                  </tr>
                  {mo
                    ? weeksOfMonth(m.days).map((w) => {
                        const wk = `${m.key}/w${w.week}`;
                        const wo = open.has(wk);
                        return (
                          <Fragment key={wk}>
                            <tr
                              className="wrow"
                              tabIndex={0}
                              aria-expanded={wo}
                              onClick={() => toggle(wk)}
                              onKeyDown={onKey(wk)}
                            >
                              <td>
                                <span className="chev">›</span>Sem. {w.week}{' '}
                                <small>
                                  {w.from}–{w.to} {monthShort(m.key)}
                                </small>
                              </td>
                              {cells(totals(w.days))}
                            </tr>
                            {wo
                              ? w.days.map((d) => (
                                  <tr key={d.date} className="drow">
                                    <td>{dayLabel(d.date)}</td>
                                    <td>{kwh(d.productionKwh, 1)}</td>
                                    <td>{kwh(d.offtakeKwh, 1)}</td>
                                    <td>{kwh(d.injectionKwh, 1)}</td>
                                    <td>{kwh(consumptionKwh(d), 1)}</td>
                                  </tr>
                                ))
                              : null}
                          </Fragment>
                        );
                      })
                    : null}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="info">Touche un mois pour voir ses semaines, puis une semaine pour voir ses jours.</div>
    </div>
  );
}
