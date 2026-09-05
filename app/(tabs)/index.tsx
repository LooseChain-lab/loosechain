import { useState, useCallback } from 'react';
import { View, Text, Pressable, StyleSheet, Alert, FlatList, RefreshControl, ActivityIndicator, TextInput, Keyboard, TouchableWithoutFeedback } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { Brand } from '../../constants/theme';
import type { Session } from '@supabase/supabase-js';

type LedgerEntry = {
  id: string;
  amount_cents: number;
  type: string;
  created_at: string;
  merchant_id: string | null;
  merchants: { name: string } | null;
};

export default function HomeScreen() {
  const [session, setSession] = useState<Session | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [balanceCents, setBalanceCents] = useState(0);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [initialLoad, setInitialLoad] = useState(true);

  const loadLedger = useCallback(async () => {
    const { data: { session: currentSession } } = await supabase.auth.getSession();
    setSession(currentSession);
    if (!currentSession) {
      setInitialLoad(false);
      return;
    }

    const { data, error } = await supabase
      .from('ledger_entries')
      .select('id, amount_cents, type, created_at, merchant_id, merchants(name)')
      .order('created_at', { ascending: false });

    if (error) {
      Alert.alert('Error loading ledger', error.message);
      setInitialLoad(false);
      return;
    }

    setEntries(data ?? []);
    setBalanceCents((data ?? []).reduce((sum, e) => sum + e.amount_cents, 0));
    setInitialLoad(false);
  }, []);

  // Refresh every time this tab gains focus — not just on first app launch —
  // so balance/history stay current after earning or redeeming on the
  // Merchant Demo tab.
  useFocusEffect(
    useCallback(() => {
      loadLedger();
    }, [loadLedger])
  );

  async function onRefresh() {
    setRefreshing(true);
    await loadLedger();
    setRefreshing(false);
  }

  async function tryDemo() {
    setAuthLoading(true);
    const { error } = await supabase.auth.signInAnonymously();
    setAuthLoading(false);
    if (error) Alert.alert('Error starting demo', error.message);
    else await loadLedger();
  }

  async function signUp() {
    setAuthLoading(true);
    const { error } = await supabase.auth.signUp({ email, password });
    setAuthLoading(false);
    if (error) Alert.alert('Sign up error', error.message);
    else await loadLedger();
  }

  async function signIn() {
    setAuthLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setAuthLoading(false);
    if (error) Alert.alert('Sign in error', error.message);
    else await loadLedger();
  }

  async function signOut() {
    await supabase.auth.signOut();
    setSession(null);
    setEntries([]);
    setBalanceCents(0);
    setShowOnboarding(true);
  }

  // Logged in: balance + history only, read-only
  if (session) {
    return (
      <View style={styles.container}>
        <View style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>LOOSECHAIN BALANCE</Text>
          {initialLoad ? (
            <ActivityIndicator color={Brand.accent} style={{ marginVertical: 20 }} />
          ) : (
            <Text style={styles.balance}>${(balanceCents / 100).toFixed(2)}</Text>
          )}
        </View>

        <Text style={styles.historyTitle}>Transaction History</Text>
        <FlatList
          data={entries}
          keyExtractor={(item) => item.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Brand.accent} />}
          renderItem={({ item }) => {
            const isRedemption = item.type === 'redemption';
            return (
              <View style={styles.row}>
                <View style={[styles.rowDot, isRedemption && styles.rowDotRedeemed]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowDate}>{new Date(item.created_at).toLocaleDateString()}</Text>
                  {item.merchants && (
                    <Text style={isRedemption ? styles.redeemLabel : styles.sponsorLabel}>
                      {isRedemption ? 'Redeemed at' : 'Earned at'} {item.merchants.name}
                    </Text>
                  )}
                </View>
                <Text style={[styles.rowAmount, isRedemption && styles.rowAmountNegative]}>
                  {isRedemption ? '−' : '+'}${(Math.abs(item.amount_cents) / 100).toFixed(2)}
                </Text>
              </View>
            );
          }}
          ListEmptyComponent={
            !initialLoad ? (
              <Text style={styles.emptyText}>No transactions yet — visit a merchant to start earning.</Text>
            ) : null
          }
        />

        <Pressable onPress={signOut} style={styles.signOutButton}>
          <Text style={styles.signOutText}>Sign Out</Text>
        </Pressable>
      </View>
    );
  }

  // Logged out, onboarding not yet dismissed: explain the concept
  if (showOnboarding) {
    return (
      <View style={styles.container}>
        <View style={styles.brandMark}>
          <Text style={styles.brandMarkText}>LC</Text>
        </View>
        <Text style={styles.title}>LooseChain</Text>
        <Text style={styles.subtitle}>Your loose change, accumulated digitally.</Text>

        <View style={styles.stepsCard}>
          <View style={styles.stepRow}>
            <View style={styles.stepNumber}><Text style={styles.stepNumberText}>1</Text></View>
            <View style={styles.stepTextWrap}>
              <Text style={styles.stepTitle}>You make a purchase</Text>
              <Text style={styles.stepDesc}>Pay the rounded-up amount at a participating merchant.</Text>
            </View>
          </View>
          <View style={styles.stepRow}>
            <View style={styles.stepNumber}><Text style={styles.stepNumberText}>2</Text></View>
            <View style={styles.stepTextWrap}>
              <Text style={styles.stepTitle}>The change accumulates</Text>
              <Text style={styles.stepDesc}>Your round-up builds a balance at that merchant.</Text>
            </View>
          </View>
          <View style={styles.stepRow}>
            <View style={styles.stepNumber}><Text style={styles.stepNumberText}>3</Text></View>
            <View style={styles.stepTextWrap}>
              <Text style={styles.stepTitle}>You use it back there</Text>
              <Text style={styles.stepDesc}>Redeem your balance on a future visit to that merchant.</Text>
            </View>
          </View>
        </View>

        <Pressable style={styles.button} onPress={tryDemo} disabled={authLoading}>
          {authLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Try Demo (No Sign Up)</Text>}
        </Pressable>
        <Pressable style={styles.buttonSecondary} onPress={() => setShowOnboarding(false)}>
          <Text style={styles.buttonSecondaryText}>Create a Real Account Instead</Text>
        </Pressable>
      </View>
    );
  }

  // Logged out, onboarding dismissed: sign in / sign up
  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <View style={styles.container}>
        <View style={styles.brandMark}>
          <Text style={styles.brandMarkText}>LC</Text>
        </View>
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
        <Pressable onPress={() => setShowOnboarding(true)} style={styles.signOutButton}>
          <Text style={styles.signOutText}>← Back</Text>
        </Pressable>
      </View>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, paddingTop: 60, backgroundColor: Brand.background },
  brandMark: { width: 56, height: 56, borderRadius: 16, backgroundColor: Brand.dark, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 16 },
  brandMarkText: { color: Brand.accent, fontSize: 22, fontWeight: '800', letterSpacing: 0.5 },
  title: { fontSize: 28, fontWeight: '700', textAlign: 'center', marginBottom: 4, color: Brand.dark },
  subtitle: { fontSize: 14, color: Brand.muted, textAlign: 'center', marginBottom: 24 },
  stepsCard: { backgroundColor: Brand.surface, borderRadius: 12, padding: 16, marginBottom: 24, borderWidth: 1, borderColor: Brand.border },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 16 },
  stepNumber: { width: 28, height: 28, borderRadius: 14, backgroundColor: Brand.accent, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  stepNumberText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  stepTextWrap: { flex: 1 },
  stepTitle: { fontSize: 15, fontWeight: '700', color: Brand.dark, marginBottom: 2 },
  stepDesc: { fontSize: 13, color: Brand.muted },
  balanceCard: { backgroundColor: Brand.dark, borderRadius: 16, paddingVertical: 28, alignItems: 'center', marginBottom: 20 },
  balanceLabel: { fontSize: 12, fontWeight: '700', color: Brand.accent, letterSpacing: 1.5 },
  balance: { fontSize: 48, fontWeight: '800', color: '#fff', marginTop: 8 },
  card: { backgroundColor: Brand.surface, borderRadius: 12, padding: 16, marginBottom: 20, borderWidth: 1, borderColor: Brand.border },
  input: { borderWidth: 1, borderColor: Brand.border, borderRadius: 8, padding: 12, marginBottom: 12, fontSize: 15, color: Brand.dark },
  button: { backgroundColor: Brand.accent, borderRadius: 8, padding: 14, alignItems: 'center' },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  buttonSecondary: { padding: 14, alignItems: 'center' },
  buttonSecondaryText: { color: Brand.dark, fontWeight: '500', fontSize: 14 },
  historyTitle: { fontSize: 15, fontWeight: '700', marginBottom: 10, color: Brand.dark },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Brand.border },
  rowDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Brand.accent, marginRight: 10 },
  rowDotRedeemed: { backgroundColor: '#c0392b' },
  sponsorLabel: { fontSize: 11, color: Brand.success, fontWeight: '600', marginTop: 2 },
  redeemLabel: { fontSize: 11, color: '#c0392b', fontWeight: '600', marginTop: 2 },
  rowDate: { color: Brand.muted, fontSize: 14, flex: 1 },
  rowAmount: { fontWeight: '700', color: Brand.success, fontSize: 14 },
  rowAmountNegative: { color: '#c0392b' },
  emptyText: { color: '#999', textAlign: 'center', marginTop: 20, fontSize: 14 },
  signOutButton: { marginTop: 16, alignItems: 'center' },
  signOutText: { color: '#999', fontSize: 13 },
});