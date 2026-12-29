import { Ionicons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';
import { Body } from './ui';
import { color, space } from './theme';

type Rating = 1 | 2 | 3 | 4 | 5;

export function StarPicker({ value, onChange, error }: { value: Rating | 0; onChange: (v: Rating) => void; error?: string }) {
  return (
    <>
      <Body muted>Rating</Body>
      <View style={{ flexDirection: 'row', gap: space.sm, marginVertical: space.sm }} accessibilityRole="adjustable" accessibilityLabel={`Rating ${value} of 5`}>
        {([1, 2, 3, 4, 5] as const).map((n) => (
          <Pressable key={n} onPress={() => onChange(n)} accessibilityLabel={`${n} star${n > 1 ? 's' : ''}`} hitSlop={6}>
            <Ionicons name={n <= value ? 'star' : 'star-outline'} size={36} color={n <= value ? color.amber : color.mute} />
          </Pressable>
        ))}
      </View>
      {!!error && <Body style={{ color: color.brick } as object}>{error}</Body>}
    </>
  );
}
