import { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, Alert, Pressable } from 'react-native';
import { supabase } from '../../lib/supabase';

const ROUND_UP_OPTIONS = [
  { label: 'Nearest $1', cents: 100 },
  { label: 'Nearest $5', cents: 500 },
  { label: 'Nearest $10', cents: 1000 },
];

export default function SettingsScreen() {
  const [roundUpUnit, setRoundUpUnit] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  const loadAccount = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data, error } = await supabase
      .from('accounts')
      .select('round_up_unit')
      .eq('id', user.id)
      .single();

    if (error) {
      Alert.alert('Error loading settings', error.message);
      return;
    }
    setRoundUpUnit(data.round_up_unit);
  }, []);

  useEffect(() => {
    loadAccount();
  }, [loadAccount]);

  async function updateRoundUp(cents: number) {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    }

    const { error } = await supabase
      .from('accounts')
      .update({ round_up_unit: cents })
      .eq('id', user.id);

    setLoading(false);
    if (error) {
      Alert.alert('Error updating', error.message);
      return;
    }
    setRoundUpUnit(cents);
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Settings</Text>
      <Text style={styles.label}>Round-up amount</Text>
      {ROUND_UP_OPTIONS.map((option) => (
        <Pressable
          key={option.cents}
          style={[styles.option, roundUpUnit === option.cents && styles.optionSelected]}
          onPress={() => updateRoundUp(option.cents)}
          disabled={loading}
        >
          <Text style={roundUpUnit === option.cents ? styles.optionTextSelected : styles.optionText}>
            {option.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, paddingTop: 60 },
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: 20 },
  label: { fontSize: 14, color: '#666', marginBottom: 12 },
  option: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 14, marginBottom: 10 },
  optionSelected: { borderColor: '#333', backgroundColor: '#f0f0f0' },
  optionText: { fontSize: 16 },
  optionTextSelected: { fontSize: 16, fontWeight: '600' },
});