import { useState, type ReactElement } from 'react';
import { History } from './History.tsx';
import { Icon } from './icons.tsx';

const TABS = [
  { id: 'home', label: 'Accueil', icon: 'home' },
  { id: 'charges', label: 'Recharges', icon: 'plug' },
  { id: 'history', label: 'Historique', icon: 'chart' },
  { id: 'contract', label: 'Contrat', icon: 'doc' },
] as const;
type Tab = (typeof TABS)[number]['id'];

export function App(): ReactElement {
  // L'Historique est le premier écran construit ; les autres arrivent avec la voiture et la borne.
  const [tab, setTab] = useState<Tab>('history');
  return (
    <div className="app">
      <header className="top">
        <h1>Recharge et énergie</h1>
      </header>
      <nav className="tabs" aria-label="Onglets">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-current={tab === t.id ? 'page' : undefined}
            onClick={() => setTab(t.id)}
          >
            <Icon name={t.icon} />
            {t.label}
          </button>
        ))}
      </nav>
      <main>
        {tab === 'history' ? (
          <History />
        ) : (
          <section className="screen on">
            <div className="card empty">
              <p>Cet onglet arrivera avec la voiture et la borne.</p>
              <p className="soon">Pour l'instant, l'Historique est disponible.</p>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
