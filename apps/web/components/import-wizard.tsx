'use client';

import { useState, type ChangeEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api-client';
import {
  guessMapping,
  IMPORTABLE_FIELD_LABELS,
  IMPORTABLE_FIELDS,
  type ImportableField,
} from '@/lib/import-mapping';
import { detectDelimiter, splitCsvLine } from '@/lib/custom-fields';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';

interface PreviewRow {
  line: number;
  status: 'new' | 'duplicate' | 'invalid';
  reason?: string;
  data: Record<string, unknown>;
}

interface Preview {
  rows: PreviewRow[];
  summary: { total: number; new: number; duplicates: number; invalid: number };
}

interface CommitReport {
  created: number;
  skippedDuplicates: number;
  invalid: number;
}

const ROW_COLORS: Record<PreviewRow['status'], string> = {
  new: 'bg-green-50 text-green-700',
  duplicate: 'bg-amber-50 text-amber-700',
  invalid: 'bg-red-50 text-red-700',
};

const ROW_LABELS: Record<PreviewRow['status'], string> = {
  new: 'Nouveau',
  duplicate: 'Doublon',
  invalid: 'Invalide',
};

export function ImportWizard({ orgId }: { orgId: string }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<Preview | null>(null);
  const [report, setReport] = useState<CommitReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function onFileChosen(event: ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0] ?? null;
    setFile(chosen);
    setPreview(null);
    setReport(null);
    setError('');
    setHeaders([]);
    setMapping({});
    if (!chosen) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const firstLine = text.split(/\r?\n/)[0] ?? '';
      const csvHeaders = splitCsvLine(firstLine, detectDelimiter(firstLine)).filter(Boolean);
      setHeaders(csvHeaders);
      setMapping(guessMapping(csvHeaders));
    };
    reader.readAsText(chosen);
  }

  async function runPreview() {
    if (!file) {
      return;
    }
    setBusy(true);
    setError('');
    const body = new FormData();
    body.set('file', file);
    body.set('mapping', JSON.stringify(mapping));
    const response = await apiFetch('/organizations/current/assets/import/preview', {
      orgId,
      method: 'POST',
      body,
    });
    setBusy(false);
    if (!response.ok) {
      const problem = (await response.json().catch(() => null)) as { message?: string } | null;
      setError(problem?.message ?? 'Aperçu impossible.');
      return;
    }
    setPreview((await response.json()) as Preview);
  }

  async function runCommit() {
    if (!file || !preview) {
      return;
    }
    setBusy(true);
    setError('');
    const body = new FormData();
    body.set('file', file);
    body.set('mapping', JSON.stringify(mapping));
    const response = await apiFetch('/organizations/current/assets/import/commit', {
      orgId,
      method: 'POST',
      body,
    });
    setBusy(false);
    if (!response.ok) {
      const problem = (await response.json().catch(() => null)) as { message?: string } | null;
      setError(problem?.message ?? 'Import impossible.');
      return;
    }
    setReport((await response.json()) as CommitReport);
    router.refresh();
  }

  if (report) {
    return (
      <div className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Import terminé</h2>
        <ul className="flex flex-col gap-1 text-sm">
          <li>
            <span className="font-medium text-green-700">{report.created}</span> actif
            {report.created > 1 ? 's' : ''} créé{report.created > 1 ? 's' : ''}
          </li>
          <li>
            <span className="font-medium text-amber-700">{report.skippedDuplicates}</span>{' '}
            doublon{report.skippedDuplicates > 1 ? 's' : ''} ignoré
            {report.skippedDuplicates > 1 ? 's' : ''}
          </li>
          <li>
            <span className="font-medium text-red-700">{report.invalid}</span> ligne
            {report.invalid > 1 ? 's' : ''} invalide{report.invalid > 1 ? 's' : ''}
          </li>
        </ul>
        <div>
          <Link href="/assets" className="text-sm underline">
            Voir la liste des actifs
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Fichier CSV</span>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={onFileChosen}
            className="text-sm"
          />
        </label>
      </div>

      {headers.length > 0 ? (
        <div className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Correspondance des colonnes</h2>
          <table className="text-sm">
            <tbody>
              {headers.map((header) => (
                <tr key={header} className="border-b border-neutral-100">
                  <td className="py-1 pr-4 font-medium">{header}</td>
                  <td className="py-1">
                    <Select
                      value={mapping[header] ?? ''}
                      onChange={(event) =>
                        setMapping((current) => {
                          const next = { ...current };
                          if (event.target.value) {
                            next[header] = event.target.value;
                          } else {
                            delete next[header];
                          }
                          return next;
                        })
                      }
                    >
                      <option value="">Ignorer</option>
                      {IMPORTABLE_FIELDS.map((field: ImportableField) => (
                        <option key={field} value={field}>
                          {IMPORTABLE_FIELD_LABELS[field]}
                        </option>
                      ))}
                    </Select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div>
            <Button type="button" onClick={runPreview} disabled={busy}>
              {busy ? 'Analyse…' : 'Analyser le fichier'}
            </Button>
          </div>
        </div>
      ) : null}

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      {preview ? (
        <div className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Aperçu</h2>
          <p className="text-sm text-neutral-600">
            {preview.summary.total} ligne{preview.summary.total > 1 ? 's' : ''} —{' '}
            <span className="text-green-700">{preview.summary.new} nouveau</span>,{' '}
            <span className="text-amber-700">{preview.summary.duplicates} doublon</span>,{' '}
            <span className="text-red-700">{preview.summary.invalid} invalide</span>
          </p>
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-neutral-500">
                  <th className="py-1 pr-3">Ligne</th>
                  <th className="py-1 pr-3">Statut</th>
                  <th className="py-1 pr-3">Données</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((row) => (
                  <tr key={row.line} className="border-b border-neutral-100 align-top">
                    <td className="py-1 pr-3">{row.line}</td>
                    <td className="py-1 pr-3">
                      <span className={`rounded px-1.5 py-0.5 text-xs ${ROW_COLORS[row.status]}`}>
                        {ROW_LABELS[row.status]}
                      </span>
                      {row.reason ? (
                        <span className="block text-xs text-neutral-500">{row.reason}</span>
                      ) : null}
                    </td>
                    <td className="py-1 text-neutral-600">{JSON.stringify(row.data)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <Button type="button" onClick={runCommit} disabled={busy || preview.summary.new === 0}>
              {busy
                ? 'Import…'
                : `Importer ${preview.summary.new} actif${preview.summary.new > 1 ? 's' : ''}`}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
