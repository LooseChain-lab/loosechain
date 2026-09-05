import { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, Alert, Keyboard, TouchableWithoutFeedback, ActivityIndicator, FlatList, KeyboardAvoidingView, Platform } from 'react-native';
import { supabase } from '../../lib/supabase';
import { Brand } from '../../constants/theme';

type Merchant = { id: string; name: string };

function generateIdempotencyKey() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export default function MerchantScreen() {
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [selectedMerchant, setSelectedMerchant] = useState<Merchant | null>(null);
  const [newMerchantName, setNewMerchantName] = useState('');
  const [creatingMerchant, setCreatingMerchant] = useState(false);

  const [mode, setMode] = useState<'earn' | 'redeem'>('earn');
  const [purchaseAmount, setPurchaseAmount] = useState('');
  const [redeemAmount, setRedeemAmount] = useState('');
  const [processing, setProcessing] = useState(false);
  const [lastResult, setLastResult] = useState<string | null>(null);
  const [availableAtMerchant, setAvailableAtMerchant] = useState(0);

  const loadMerchants = useCallback(async () => {
    const { data } = await supabase.from('merchants').select('id, name').order('created_at', { ascending: false });
    setMerchants(data ?? []);
  }, []);

  useEffect(() => {
    loadMerchants();
  }, [loadMerchants]);

  const loadBalanceAtMerchant = useCallback(async () => {
    if (!selectedMerchant) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from('ledger_entries')
      .select('amount_cents')
      .eq('account_id', user.id)
      .eq('merchant_id', selectedMerchant.id);

    const total = (data ?? []).reduce((sum, e) => sum + e.amount_cents, 0);
    setAvailableAtMerchant(total);
  }, [selectedMerchant]);

  useEffect(() => {
    loadBalanceAtMerchant();
  }, [loadBalanceAtMerchant]);

  async function createMerchant() {
    if (!newMerchantName.trim()) {
      Alert.alert('Enter a merchant name');
      return;
    }
    setCreatingMerchant(true);
    const { data, error } = await supabase
      .from('merchants')
      .insert({ name: newMerchantName.trim() })
      .select()
      .single();
    setCreatingMerchant(false);
    if (error || !data) {
      Alert.alert('Error creating merchant', error?.message);
      return;
    }
    setNewMerchantName('');
    await loadMerchants();
    setSelectedMerchant(data);
  }

  async function checkSignedIn() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      Alert.alert('No signed-in customer', 'Sign in or use "Try Demo" on the Home tab first, then come back here.');
      return null;
    }
    return session;
  }

  async function logPurchase() {
    if (!selectedMerchant) return;
    const dollars = parseFloat(purchaseAmount);
    if (isNaN(dollars) || dollars <= 0) {
      Alert.alert('Enter a valid purchase amount');
      return;
    }
    const session = await checkSignedIn();
    if (!session) return;

    setProcessing(true);
    const amount_cents = Math.round(dollars * 100);
    const idempotency_key = generateIdempotencyKey();

    const response = await fetch(
      'https://xlxxraqfenwxmypbxfmr.supabase.co/functions/v1/log-purchase',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ amount_cents, idempotency_key, merchant_id: selectedMerchant.id }),
      }
    );

    const result = await response.json();
    setProcessing(false);
    if (!response.ok) {
      Alert.alert('Error', result.error || 'Something went wrong');
      return;
    }

    setLastResult(`Customer paid $${(amount_cents / 100 + result.roundUpAmount / 100).toFixed(2)} — $${(result.roundUpAmount / 100).toFixed(2)} added to their LooseChain balance at ${selectedMerchant.name}`);
    setPurchaseAmount('');
    await loadBalanceAtMerchant();
  }

  async function redeemBalance() {
    if (!selectedMerchant) return;
    const dollars = parseFloat(redeemAmount);
    if (isNaN(dollars) || dollars <= 0) {
      Alert.alert('Enter a valid redemption amount');
      return;
    }
    const session = await checkSignedIn();
    if (!session) return;

    setProcessing(true);
    const amount_cents = Math.round(dollars * 100);

    const response = await fetch(
      'https://xlxxraqfenwxmypbxfmr.supabase.co/functions/v1/redeem-balance',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ amount_cents, merchant_id: selectedMerchant.id }),
      }
    );

    const result = await response.json();
    setProcessing(false);
    if (!response.ok) {
      Alert.alert('Error', result.error || 'Something went wrong');
      return;
    }

    setLastResult(`Customer redeemed $${(amount_cents / 100).toFixed(2)} at ${selectedMerchant.name}`);
    setRedeemAmount('');
    await loadBalanceAtMerchant();
  }

  // No merchant selected yet: pick one or create one
  if (!selectedMerchant) {
    return (
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={styles.container}>
            <Text style={styles.title}>Merchant Demo</Text>
            <Text style={styles.subtitle}>Select a merchant to simulate their checkout, or create a new one.</Text>

            <FlatList
              data={merchants}
              keyExtractor={(item) => item.id}
              style={{ marginBottom: 16 }}
              renderItem={({ item }) => (
                <Pressable style={styles.merchantRow} onPress={() => setSelectedMerchant(item)}>
                  <Text style={styles.merchantRowText}>{item.name}</Text>
                </Pressable>
              )}
              ListEmptyComponent={<Text style={styles.emptyText}>No merchants yet — create one below.</Text>}
            />

            <View style={styles.card}>
              <TextInput
                style={styles.input}
                placeholder="New merchant name (e.g. ABC Supermarket)"
                placeholderTextColor="#999"
                value={newMerchantName}
                onChangeText={setNewMerchantName}
              />
              <Pressable style={styles.button} onPress={createMerchant} disabled={creatingMerchant}>
                {creatingMerchant ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Create Merchant</Text>}
              </Pressable>
            </View>
          </View>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    );
  }

  // A merchant is selected: checkout terminal
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <View style={styles.container}>
          <Text style={styles.title}>{selectedMerchant.name}</Text>
          <Text style={styles.subtitle}>Simulating this merchant's checkout terminal.</Text>

          <View style={styles.statsCard}>
            <Text style={styles.statsLabel}>CUSTOMER'S BALANCE HERE</Text>
            <Text style={styles.statsValue}>${(availableAtMerchant / 100).toFixed(2)}</Text>
            <Text style={styles.statsSubtext}>Only redeemable at {selectedMerchant.name}</Text>
          </View>

          <View style={styles.tabRow}>
            <Pressable style={[styles.tab, mode === 'earn' && styles.tabActive]} onPress={() => setMode('earn')}>
              <Text style={[styles.tabText, mode === 'earn' && styles.tabTextActive]}>Log Purchase</Text>
            </Pressable>
            <Pressable style={[styles.tab, mode === 'redeem' && styles.tabActive]} onPress={() => setMode('redeem')}>
              <Text style={[styles.tabText, mode === 'redeem' && styles.tabTextActive]}>Redeem Balance</Text>
            </Pressable>
          </View>

          {mode === 'earn' ? (
            <View style={styles.card}>
              <TextInput
                style={styles.input}
                placeholder="Purchase amount (e.g. 19.37)"
                placeholderTextColor="#999"
                keyboardType="decimal-pad"
                value={purchaseAmount}
                onChangeText={setPurchaseAmount}
              />
              <Pressable style={[styles.button, processing && styles.buttonDisabled]} onPress={logPurchase} disabled={processing}>
                {processing ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Log Purchase</Text>}
              </Pressable>
            </View>
          ) : (
            <View style={styles.card}>
              <TextInput
                style={styles.input}
                placeholder="Amount to redeem"
                placeholderTextColor="#999"
                keyboardType="decimal-pad"
                value={redeemAmount}
                onChangeText={setRedeemAmount}
              />
              <Pressable style={[styles.button, processing && styles.buttonDisabled]} onPress={redeemBalance} disabled={processing}>
                {processing ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Redeem</Text>}
              </Pressable>
            </View>
          )}

          {lastResult && <Text style={styles.lastResult}>{lastResult}</Text>}

          <Pressable onPress={() => { setSelectedMerchant(null); setLastResult(null); }} style={styles.resetButton}>
            <Text style={styles.resetText}>← Switch Merchant</Text>
          </Pressable>
        </View>
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, paddingTop: 60, backgroundColor: Brand.background },
  title: { fontSize: 22, fontWeight: '700', marginBottom: 4, color: Brand.dark },
  subtitle: { fontSize: 13, color: Brand.muted, marginBottom: 16 },
  card: { backgroundColor: Brand.surface, borderRadius: 12, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: Brand.border },
  input: { borderWidth: 1, borderColor: Brand.border, borderRadius: 8, padding: 12, marginBottom: 12, fontSize: 15, color: Brand.dark },
  button: { backgroundColor: Brand.accent, borderRadius: 8, padding: 14, alignItems: 'center' },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  lastResult: { textAlign: 'center', color: Brand.success, fontWeight: '600', marginBottom: 16, fontSize: 13 },
  statsCard: { backgroundColor: Brand.dark, borderRadius: 16, padding: 24, alignItems: 'center', marginBottom: 16 },
  statsLabel: { color: Brand.accent, fontSize: 12, fontWeight: '700', letterSpacing: 1.5, marginBottom: 8 },
  statsValue: { color: '#fff', fontSize: 36, fontWeight: '800', marginBottom: 4 },
  statsSubtext: { color: '#aaa', fontSize: 13, textAlign: 'center' },
  tabRow: { flexDirection: 'row', backgroundColor: Brand.surface, borderRadius: 10, padding: 4, marginBottom: 16, borderWidth: 1, borderColor: Brand.border },
  tab: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 8 },
  tabActive: { backgroundColor: Brand.accent },
  tabText: { color: Brand.muted, fontWeight: '600', fontSize: 13 },
  tabTextActive: { color: '#fff' },
  merchantRow: { backgroundColor: Brand.surface, borderRadius: 10, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: Brand.border },
  merchantRowText: { color: Brand.dark, fontWeight: '600', fontSize: 15 },
  emptyText: { color: '#999', textAlign: 'center', marginTop: 12, fontSize: 14 },
  resetButton: { alignItems: 'center' },
  resetText: { color: '#999', fontSize: 13 },
});