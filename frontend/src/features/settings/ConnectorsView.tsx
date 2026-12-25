import React, { useState } from 'react';
import type { ConnectorItem, RepositorySource } from '../../types/netra';
import { ConnectorCard, type ConnectorActions } from './ConnectorCard';

export const ConnectorsView: React.FC<
  { connectors: ConnectorItem[]; repositories: RepositorySource[]; scanning: boolean } & ConnectorActions
> = ({ connectors, repositories, scanning, ...actions }) => {
  const [category, setCategory] = useState<string>('All');
  const categories = ['All', ...new Set(connectors.map((c) => c.category))];
  const visible = category === 'All' ? connectors : connectors.filter((c) => c.category === category);

  return (
    <div className="space-y-6 pb-10">
      <div className="border-b border-line pb-5">
        <h1 className="page-title">
          Integrations
        </h1>
        <p className="text-xs text-ink-2 mt-1">
          Services NETRA can check or send alerts to. Each one gets only the access listed.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              category === cat
                ? 'bg-ink text-canvas'
                : 'bg-surface border border-line text-ink-2'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {visible.map((c) => (
          <ConnectorCard
            key={c.id}
            connector={c}
            repositories={repositories.filter((r) => r.source?.connectorId === c.id)}
            scanning={scanning}
            {...actions}
          />
        ))}
      </div>
    </div>
  );
};
