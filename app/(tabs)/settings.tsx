import { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, Alert, Pressable } from 'react-native';
import { supabase } from '../../lib/supabase';
import { Brand } from '../../constants/theme';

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
          {roundUpUnit === option.cents && <View style={styles.checkDot} />}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, paddingTop: 60, backgroundColor: Brand.background },
  title: { fontSize: 24, fontWeight: '700', marginBottom: 20, color: Brand.dark },
  label: { fontSize: 13, fontWeight: '600', color: Brand.muted, marginBottom: 12, letterSpacing: 0.5 },
  option: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: Brand.border, borderRadius: 10, padding: 16, marginBottom: 10, backgroundColor: Brand.surface },
  optionSelected: { borderColor: Brand.accent, borderWidth: 2 },
  optionText: { fontSize: 16, color: Brand.dark },
  optionTextSelected: { fontSize: 16, fontWeight: '700', color: Brand.dark },
  checkDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: Brand.accent },
});