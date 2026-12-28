import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { matchesText } from '@/lib/list';
import { color, space } from './theme';
import { Empty, s } from './ui';

export interface SelectOption<T extends string> { value: T; label: string; hint?: string }

const SEARCH_FROM = 8;

/** Pick one from a list. Long lists (residents, beds, staff) open with a search box. */
export function Select<T extends string>({ label, options, value, onChange, error, hint, placeholder = 'Choose', disabled }: {
  label: string; options: SelectOption<T>[]; value: T | undefined; onChange: (v: T) => void;
  error?: string; hint?: string; placeholder?: string; disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const chosen = options.find((o) => o.value === value);
  const shown = options.filter((o) => matchesText(search, o.label, o.hint));
  const close = () => { setOpen(false); setSearch(''); };

  return (
    <View style={{ marginBottom: space.md }}>
      <Text style={s.label}>{label}</Text>
      <Pressable onPress={() => setOpen(true)} disabled={disabled} accessibilityRole="button"
        accessibilityLabel={`${label}: ${chosen?.label ?? placeholder}`} accessibilityState={{ disabled: !!disabled }}
        style={[s.input, { flexDirection: 'row', alignItems: 'center' }, disabled && { opacity: 0.5 }, !!error && { borderColor: color.brick }]}>
        <Text style={{ flex: 1, fontSize: 16, color: chosen ? color.ink : color.mute }} numberOfLines={1}>{chosen?.label ?? placeholder}</Text>
        <Ionicons name="chevron-down" size={18} color={color.dust} />
      </Pressable>
      {error ? <Text style={s.error}>{error}</Text> : hint ? <Text style={s.hint}>{hint}</Text> : null}

      <Modal visible={open} animationType="slide" onRequestClose={close}>
        <SafeAreaView style={{ flex: 1, backgroundColor: color.bg }}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', padding: space.lg }}>
              <Text style={[s.strong, { flex: 1 }]} accessibilityRole="header">{label}</Text>
              <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Close" hitSlop={12}>
                <Ionicons name="close" size={24} color={color.ink} />
              </Pressable>
            </View>
            {options.length > SEARCH_FROM && (
              <TextInput value={search} onChangeText={setSearch} placeholder="Search" placeholderTextColor={color.mute} autoCorrect={false}
                accessibilityLabel={`Search ${label}`} style={[s.input, { marginHorizontal: space.lg, marginBottom: space.sm }]} />
            )}
            <FlatList
              data={shown}
              keyExtractor={(o) => o.value}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xl }}
              ListEmptyComponent={<Empty title={options.length ? 'Nothing matches' : 'Nothing to choose from'} icon="search-outline" />}
              renderItem={({ item }) => (
                <Pressable onPress={() => { onChange(item.value); close(); }} accessibilityRole="button" accessibilityLabel={item.label}
                  accessibilityState={{ selected: item.value === value }} style={({ pressed }) => [s.row, pressed && { opacity: 0.6 }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.rowTitle}>{item.label}</Text>
                    {!!item.hint && <Text style={s.rowSub}>{item.hint}</Text>}
                  </View>
                  {item.value === value && <Ionicons name="checkmark" size={20} color={color.primary} />}
                </Pressable>
              )}
            />
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </View>
  );
}
