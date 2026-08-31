import { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, Alert, FlatList, RefreshControl, ActivityIndicator, Keyboard, TouchableWithoutFeedback } from 'react-native';
import { supabase } from '../../lib/supabase';
import type { Session } from '@supabase/supabase-js';

type LedgerEntry = {
  id: string;
  amount_cents: number;
  type: string;
  created_at: string;
};

function generateIdempotencyKey() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export default function HomeScreen() {
  const [session, setSession] = useState<Session | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [purchaseAmount, setPurchaseAmount] = useState('');
  const [balanceCents, setBalanceCents] = useState(0);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [logging, setLogging] = useState(false);
  const [initialLoad, setInitialLoad] = useState(true);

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
      setInitialLoad(false);
      return;
    }

    setEntries(data ?? []);
    setBalanceCents((data ?? []).reduce((sum, e) => sum + e.amount_cents, 0));
    setInitialLoad(false);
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
    setAuthLoading(true);
    const { error } = await supabase.auth.signUp({ email, password });
    setAuthLoading(false);
    if (error) Alert.alert('Sign up error', error.message);
  }

  async function signIn() {
    setAuthLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setAuthLoading(false);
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
    setLogging(true);
    const amount_cents = Math.round(dollars * 100);
    const idempotency_key = generateIdempotencyKey();
    const { data: { session: currentSession } } = await supabase.auth.getSession();

    const response = await fetch(
      'https://xlxxraqfenwxmypbxfmr.supabase.co/functions/v1/log-purchase',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${currentSession?.access_token}`,
        },
        body: JSON.stringify({ amount_cents, idempotency_key }),
      }
    );

    const result = await response.json();
    setLogging(false);
    if (!response.ok) {
      Alert.alert('Error', result.error || 'Something went wrong');
      return;
    }

    setPurchaseAmount('');
    await loadLedger();
  }

  if (session) {
    return (
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <View style={styles.container}>
          <Text style={styles.balanceLabel}>LOOSECHAIN BALANCE</Text>
          {initialLoad ? (
            <ActivityIndicator style={{ marginVertical: 20 }} />
          ) : (
            <Text style={styles.balance}>${(balanceCents / 100).toFixed(2)}</Text>
          )}

          <View style={styles.card}>
            <TextInput
              style={styles.input}
              placeholder="Purchase amount (e.g. 19.37)"
              placeholderTextColor="#999"
              keyboardType="decimal-pad"
              value={purchaseAmount}
              onChangeText={setPurchaseAmount}
            />
            <Pressable
              style={[styles.button, logging && styles.buttonDisabled]}
              onPress={logPurchase}
              disabled={logging}
            >
              {logging ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Log Purchase</Text>}
            </Pressable>
          </View>

          <Text style={styles.historyTitle}>Transaction History</Text>
          <FlatList
            data={entries}
            keyExtractor={(item) => item.id}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            renderItem={({ item }) => (
              <View style={styles.row}>
                <Text style={styles.rowDate}>{new Date(item.created_at).toLocaleDateString()}</Text>
                <Text style={styles.rowAmount}>+${(item.amount_cents / 100).toFixed(2)}</Text>
              </View>
            )}
            ListEmptyComponent={
              !initialLoad ? (
                <Text style={styles.emptyText}>No transactions yet — log your first purchase above.</Text>
              ) : null
            }
          />

          <Pressable onPress={signOut} style={styles.signOutButton}>
            <Text style={styles.signOutText}>Sign Out</Text>
          </Pressable>
        </View>
      </TouchableWithoutFeedback>
    );
  }

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <View style={styles.container}>
        <Text style={styles.title}>LooseChain</Text>
        <Text style={styles.subtitle}>Your loose change, accumulated digitally.</Text>
        <View style={styles.card}>
          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor="#999"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />
          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor="#999"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />
          <Pressable style={[styles.button, authLoading && styles.buttonDisabled]} onPress={signIn} disabled={authLoading}>
            {authLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Sign In</Text>}
          </Pressable>
          <Pressable style={styles.buttonSecondary} onPress={signUp} disabled={authLoading}>
            <Text style={styles.buttonSecondaryText}>Create Account</Text>
          </Pressable>
        </View>
      </View>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, paddingTop: 60, backgroundColor: '#fafafa' },
  title: { fontSize: 28, fontWeight: '700', textAlign: 'center', marginBottom: 4 },
  subtitle: { fontSize: 14, color: '#777', textAlign: 'center', marginBottom: 24 },
  balanceLabel: { fontSize: 12, fontWeight: '600', color: '#888', textAlign: 'center', letterSpacing: 1 },
  balance: { fontSize: 46, fontWeight: '700', textAlign: 'center', marginBottom: 20, color: '#1a1a1a' },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 20, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  input: { borderWidth: 1, borderColor: '#e0e0e0', borderRadius: 8, padding: 12, marginBottom: 12, fontSize: 15 },
  button: { backgroundColor: '#1a1a1a', borderRadius: 8, padding: 14, alignItems: 'center' },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  buttonSecondary: { padding: 14, alignItems: 'center' },
  buttonSecondaryText: { color: '#1a1a1a', fontWeight: '500', fontSize: 14 },
  historyTitle: { fontSize: 15, fontWeight: '600', marginBottom: 10, color: '#333' },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#eee' },
  rowDate: { color: '#666', fontSize: 14 },
  rowAmount: { fontWeight: '600', color: '#1a7a2e', fontSize: 14 },
  emptyText: { color: '#999', textAlign: 'center', marginTop: 20, fontSize: 14 },
  signOutButton: { marginTop: 16, alignItems: 'center' },
  signOutText: { color: '#999', fontSize: 13 },
});