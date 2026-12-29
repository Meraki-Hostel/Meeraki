import { useState } from 'react';
import { Alert } from 'react-native';
import { toApiError } from '@/api/errors';
import { shareTextFile } from '@/api/files';
import { complaints, documents, feedback, leave, students, visitors } from '@/api/services';
import { Button } from '@/components/ui';
import { todayISO } from '@/lib/format';
import { buildMyData } from '@/lib/myData';

/** One file with the resident's own records. Each call is limited to the signed-in resident by the API. */
export function MyDataButton() {
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      const [me, c, l, v, f, d] = await Promise.all([students.me(), complaints.list(), leave.list(), visitors.list(), feedback.mine(), documents.mine()]);
      const data = buildMyData({ me, complaints: c, leave: l, visitors: v, feedback: f, documents: d }, new Date().toISOString());
      await shareTextFile(`my-staypookie-data-${todayISO()}.json`, JSON.stringify(data, null, 2), 'json');
    } catch (e) { Alert.alert('Download my data', toApiError(e).message); }
    finally { setBusy(false); }
  }
  return <Button title="Download my data" icon="download-outline" variant="secondary" onPress={() => { void save(); }} loading={busy} />;
}
