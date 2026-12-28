import { useState } from 'react';
import { Alert } from 'react-native';
import { toApiError } from '@/api/errors';
import { shareTextFile } from '@/api/files';
import { Button } from '@/components/ui';
import { space } from '@/components/theme';
import { toCsv, type CsvColumn } from '@/lib/csv';

/** Shares the rows on screen as a CSV file. */
export function ExportButton<T>({ name, rows, columns }: { name: string; rows: readonly T[]; columns: readonly CsvColumn<T>[] }) {
  const [busy, setBusy] = useState(false);
  async function share() {
    setBusy(true);
    try { await shareTextFile(`${name}.csv`, toCsv(rows, columns), 'csv'); }
    catch (e) { Alert.alert('Export', toApiError(e).message); }
    finally { setBusy(false); }
  }
  return <Button title="Export CSV" icon="download-outline" variant="ghost" onPress={() => { void share(); }} loading={busy} disabled={!rows.length} style={{ marginBottom: space.sm }} />;
}
