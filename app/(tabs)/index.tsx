import { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, Button, StyleSheet, Alert, FlatList, RefreshControl } from 'react-native';
import { supabase } from '../../lib/supabase';
import type { Session } from '@supabase/supabase-js';

type LedgerEntry = {
  id: string;
  amount_cents: number;
  type: string;
  created_at: string;
};

export default function HomeScreen() {
  const [session, setSession] = useState<Session | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [purchaseAmount, setPurchaseAmount] = useState('');
  const [balanceCents, setBalanceCents] = useState(0);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => setSession(session));
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });
    return () => authListener.subscription.unsubscribe();
  }, []);

  const loadLedger = useCallback(async () => {
    if (!session) return;
    const { data, error } = await supabase
      .from('ledger_entries')
      .select('id, amount_cents, type, created_at')
      .order('created_at', { ascending: false });

    if (error) {
      Alert.alert('Error loading ledger', error.message);
      return;
    }

    setEntries(data ?? []);
    const total = (data ?? []).reduce((sum, e) => sum + e.amount_cents, 0);
    setBalanceCents(total);
  }, [session]);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  async function onRefresh() {
    setRefreshing(true);
    await loadLedger();
    setRefreshing(false);
  }

  async function signUp() {
    setLoading(true);
    const { error } = await supabase.auth.signUp({ email, password });
    setLoading(false);
    if (error) Alert.alert('Sign up error', error.message);
  }

  async function signIn() {
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) Alert.alert('Sign in error', error.message);
  }

  async function signOut() {
    await supabase.auth.signOut();
  }

  async function logPurchase() {
    const dollars = parseFloat(purchaseAmount);
    if (isNaN(dollars) || dollars <= 0) {
      Alert.alert('Enter a valid purchase amount');
      return;
    }
    const amount_cents = Math.round(dollars * 100);
    const { data: { session: currentSession } } = await supabase.auth.getSession();

    const response = await fetch(
      'https://xlxxraqfenwxmypbxfmr.supabase.co/functions/v1/log-purchase',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${currentSession?.access_token}`,
        },
        body: JSON.stringify({ amount_cents }),
      }
    );

    const result = await response.json();
    if (!response.ok) {
      Alert.alert('Error', result.error || 'Something went wrong');
      return;
    }

    setPurchaseAmount('');
    await loadLedger();
  }

  if (session) {
    return (
      <View style={styles.container}>
        <Text style={styles.balanceLabel}>LooseChain Balance</Text>
        <Text style={styles.balance}>${(balanceCents / 100).toFixed(2)}</Text>

        <TextInput
          style={styles.input}
          placeholder="Purchase amount (e.g. 19.37)"
          keyboardType="decimal-pad"
          value={purchaseAmount}
          onChangeText={setPurchaseAmount}
        />
        <Button title="Log Purchase" onPress={logPurchase} />

        <Text style={styles.historyTitle}>Transaction History</Text>
        <FlatList
          data={entries}
          keyExtractor={(item) => item.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Text>{new Date(item.created_at).toLocaleDateString()}</Text>
              <Text>+${(item.amount_cents / 100).toFixed(2)}</Text>
            </View>
          )}
          ListEmptyComponent={<Text style={{ color: '#999' }}>No transactions yet</Text>}
        />

        <Button title="Sign Out" onPress={signOut} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>LooseChain</Text>
      <TextInput
        style={styles.input}
        placeholder="Email"
        autoCapitalize="none"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        style={styles.input}
        placeholder="Password"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />
      <Button title="Sign Up" onPress={signUp} disabled={loading} />
      <Button title="Sign In" onPress={signIn} disabled={loading} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, paddingTop: 60 },
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: 20, textAlign: 'center' },
  balanceLabel: { fontSize: 14, color: '#666', textAlign: 'center' },
  balance: { fontSize: 42, fontWeight: 'bold', textAlign: 'center', marginBottom: 20 },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 12, marginBottom: 12 },
  historyTitle: { fontSize: 16, fontWeight: '600', marginTop: 20, marginBottom: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#eee' },
});