import { useQueryClient } from '@tanstack/react-query';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { ActionSheetIOS, Alert, Platform, View } from 'react-native';
import { pickImage, pickPdf } from '@/api/files';
import { toApiError } from '@/api/errors';
import { documents } from '@/api/services';
import { Badge, Bar, Body, Button, Card, Empty, ErrorState, Loading, Notice, Screen, Strong } from '@/components/ui';
import { space } from '@/components/theme';
import type { DocumentRecord } from '@/contract/domain';
import type { AppConfig } from '@/contract/mobile';
import { useAction, useApi } from '@/hooks/api';
import { date } from '@/lib/format';
import { DOCUMENT_LABELS } from '@/lib/labels';

export default function StudentDocuments() {
  const list = useApi(['documents', 'mine'], documents.mine);
  const upload = useAction(documents.upload);
  const remove = useAction(documents.remove);
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);

  async function add(doc: DocumentRecord, source: 'camera' | 'library' | 'pdf') {
    try {
      // The size limit comes with the app config; without it the server decides.
      const file = source === 'pdf' ? await pickPdf(queryClient.getQueryData<AppConfig>(['app-config'])?.uploadMaxMb) : await pickImage(source);
      if (!file) return;
      setBusy(doc.id);
      await upload.run(doc.id, file);
    } catch (e) {
      Alert.alert('Upload', toApiError(e).message);
    } finally {
      setBusy(null);
    }
  }

  function choose(doc: DocumentRecord) {
    const title = DOCUMENT_LABELS[doc.type];
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions({ title, options: ['Take photo', 'Choose from gallery', 'Choose a PDF', 'Cancel'], cancelButtonIndex: 3 }, (i) => {
        const source = (['camera', 'library', 'pdf'] as const)[i];
        if (source) void add(doc, source);
      });
      return;
    }
    // Android shows at most three buttons; tapping outside cancels.
    Alert.alert(title, 'Add a clear photo or a PDF.', [
      { text: 'PDF', onPress: () => { void add(doc, 'pdf'); } },
      { text: 'Gallery', onPress: () => { void add(doc, 'library'); } },
      { text: 'Camera', onPress: () => { void add(doc, 'camera'); } },
    ], { cancelable: true });
  }

  async function view(doc: DocumentRecord) {
    try { await WebBrowser.openBrowserAsync(await documents.fileUrl(doc.id)); }
    catch (e) { Alert.alert('Document', toApiError(e).message); }
  }

  if (list.loading) return <Loading />;
  if (list.error) return <Screen><ErrorState error={list.error} onRetry={list.refetch} /></Screen>;
  const rows = list.data ?? [];
  const verified = rows.filter((d) => d.status === 'verified').length;

  return (
    <Screen onRefresh={list.refetch} refreshing={list.refreshing}>
      <Notice error={remove.error} />
      <Notice error={upload.error ?? (upload.fieldErrors.file ? new Error(upload.fieldErrors.file) : undefined)} />
      {rows.length === 0 && <Empty title="No documents requested" body="Your hostel hasn't asked for any documents." />}
      {rows.length > 0 && (
        <View style={{ marginBottom: space.lg }}>
          <Body muted style={{ marginBottom: space.sm }}>{verified} of {rows.length} verified. Only you and the hostel office can open these files.</Body>
          <Bar pct={(verified / rows.length) * 100} tone="good" label={`${verified} of ${rows.length} documents verified`} />
        </View>
      )}
      {rows.map((d) => (
        <Card key={d.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Strong>{DOCUMENT_LABELS[d.type] ?? d.type}</Strong>
            <Badge label={d.status} />
          </View>
          {d.fileName && <Body muted>{d.fileName}{d.uploadedAt ? ` · ${date(d.uploadedAt)}` : ''}</Body>}
          {d.status === 'rejected' && !!d.note && <Body>Office: {d.note}</Body>}
          <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
            {d.status !== 'missing' && <Button title="View" variant="secondary" icon="eye-outline" onPress={() => { void view(d); }} style={{ flex: 1 }} />}
            {d.status !== 'verified' && (
              <Button title={d.status === 'missing' ? 'Upload' : 'Replace'} icon="cloud-upload-outline" onPress={() => choose(d)}
                loading={busy === d.id} style={{ flex: 1 }} />
            )}
          </View>
          {d.status === 'uploaded' && (
            <Button title="Remove this file" variant="ghost" disabled={remove.busy}
              onPress={() => Alert.alert('Remove this file?', 'You will need to upload it again for the hostel to verify it.', [
                { text: 'Keep it', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => { void remove.run(d.id); } },
              ])} />
          )}
        </Card>
      ))}
    </Screen>
  );
}
