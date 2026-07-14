"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Byok,
  PROVIDERS,
  ProviderId,
  clearByok,
  readByok,
  writeByok,
} from "@/lib/llm";

const PROVIDER_IDS = Object.keys(PROVIDERS) as ProviderId[];

export default function SettingsPage() {
  const [provider, setProvider] = useState<ProviderId>("anthropic");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState<string>(PROVIDERS.anthropic.models[0]);
  const [saved, setSaved] = useState(false);

  // Hydrate from any previously saved config.
  useEffect(() => {
    const existing = readByok();
    if (existing && (PROVIDERS as Record<string, unknown>)[existing.provider]) {
      const p = existing.provider as ProviderId;
      setProvider(p);
      setApiKey(existing.apiKey ?? "");
      setModel(
        PROVIDERS[p].models.includes(existing.model as never)
          ? existing.model
          : PROVIDERS[p].models[0]
      );
    }
  }, []);

  function onProviderChange(next: ProviderId) {
    setProvider(next);
    setModel(PROVIDERS[next].models[0]);
    setSaved(false);
  }

  function onSave() {
    const byok: Byok = { provider, apiKey, model };
    writeByok(byok);
    setSaved(true);
  }

  function onClear() {
    clearByok();
    setApiKey("");
    setSaved(false);
  }

  const conf = PROVIDERS[provider];

  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Settings</h1>
        <Link
          href="/"
          data-testid="back-link"
          className="text-sm font-medium text-nimbus-600 hover:underline"
        >
          ← Back to chat
        </Link>
      </div>

      <p className="mb-6 text-sm text-slate-600">
        Bring your own key (BYOK). Your key is stored only in this browser
        (localStorage) and is sent directly from your browser to the provider —
        it never touches our servers. Leave this blank to use the mock demo.
      </p>

      <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6">
        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="provider">
            Provider
          </label>
          <select
            id="provider"
            data-testid="provider"
            value={provider}
            onChange={(e) => onProviderChange(e.target.value as ProviderId)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {PROVIDER_IDS.map((id) => (
              <option key={id} value={id}>
                {PROVIDERS[id].label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            className="mb-1 block text-sm font-medium"
            data-testid="api-key-label"
            htmlFor="api-key"
          >
            {conf.keyLabel}
          </label>
          <input
            id="api-key"
            data-testid="api-key"
            type="password"
            value={apiKey}
            onChange={(e) => {
              setApiKey(e.target.value);
              setSaved(false);
            }}
            placeholder="Paste your key…"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="model">
            Model
          </label>
          <select
            id="model"
            data-testid="model"
            value={model}
            onChange={(e) => {
              setModel(e.target.value);
              setSaved(false);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {conf.models.map((m, i) => (
              <option key={m} value={m}>
                {m}
                {i === 0 ? " (default)" : ""}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="button"
            data-testid="save"
            onClick={onSave}
            className="rounded-lg bg-nimbus-500 px-4 py-2 text-sm font-medium text-white hover:bg-nimbus-600"
          >
            Save
          </button>
          <button
            type="button"
            data-testid="clear"
            onClick={onClear}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Clear
          </button>
          {saved && (
            <span data-testid="saved" className="text-sm text-green-600">
              Saved ✓
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
