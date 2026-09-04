import { useState, useCallback } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, Alert, Keyboard, TouchableWithoutFeedback, ActivityIndicator } from 'react-native';
import { supabase } from '../../lib/supabase';
import { Brand } from '../../constants/theme';

type Campaign = {
  id: string;
  name: string;
  budget_cents: number;
  amount_used_cents: number;
  status: string;
};

export default function MerchantScreen() {
  const [merchantName, setMerchantName] = useState('');
  const [campaignName, setCampaignName] = useState('');
  const [budgetInput, setBudgetInput] = useState('');
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [creating, setCreating] = useState(false);

  const [purchaseAmount, setPurchaseAmount] = useState('');
  const [sponsoring, setSponsoring] = useState(false);
  const [lastResult, setLastResult] = useState<string | null>(null);

  async function createCampaign() {
    if (!merchantName.trim() || !campaignName.trim()) {
      Alert.alert('Enter a merchant name and campaign name');
      return;
    }
    const budget = parseFloat(budgetInput);
    if (isNaN(budget) || budget <= 0) {
      Alert.alert('Enter a valid budget amount');
      return;
    }

    setCreating(true);
    const { data: merchant, error: merchantError } = await supabase
      .from('merchants')
      .insert({ name: merchantName.trim() })
      .select()
      .single();

    if (merchantError || !merchant) {
      setCreating(false);
      Alert.alert('Error creating merchant', merchantError?.message);
      return;
    }

    const { data: newCampaign, error: campaignError } = await supabase
      .from('campaigns')
      .insert({
        merchant_id: merchant.id,
        name: campaignName.trim(),
        budget_cents: Math.round(budget * 100),
      })
      .select()
      .single();

    setCreating(false);
    if (campaignError || !newCampaign) {
      Alert.alert('Error creating campaign', campaignError?.message);
      return;
    }
    setCampaign(newCampaign);
  }

  const refreshCampaign = useCallback(async () => {
    if (!campaign) return;
    const { data } = await supabase.from('campaigns').select('*').eq('id', campaign.id).single();
    if (data) setCampaign(data);
  }, [campaign]);

  async function sponsorPurchase() {
    if (!campaign) return;
    const dollars = parseFloat(purchaseAmount);
    if (isNaN(dollars) || dollars <= 0) {
      Alert.alert('Enter a valid purchase amount');
      return;
    }

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      Alert.alert('No signed-in customer', 'Sign in or use "Try Demo" on the Home tab first, then come back here.');
      return;
    }

    setSponsoring(true);
    const amount_cents = Math.round(dollars * 100);

    const response = await fetch(
      'https://xlxxraqfenwxmypbxfmr.supabase.co/functions/v1/sponsor-roundup',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ amount_cents, campaign_id: campaign.id }),
      }
    );

    const result = await response.json();
    setSponsoring(false);

    if (!response.ok) {
      Alert.alert('Error', result.error || 'Something went wrong');
      return;
    }

    setLastResult(`Sponsored $${(result.roundUpAmount / 100).toFixed(2)} round-up`);
    setPurchaseAmount('');
    await refreshCampaign();
  }

  if (!campaign) {
    return (
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <View style={styles.container}>
          <Text style={styles.title}>Merchant Demo</Text>
          <Text style={styles.subtitle}>Set up a sample campaign to show a merchant what LooseChain looks like for them.</Text>

          <View style={styles.card}>
            <TextInput
              style={styles.input}
              placeholder="Merchant name (e.g. ABC Supermarket)"
              placeholderTextColor="#999"
              value={merchantName}
              onChangeText={setMerchantName}
            />
            <TextInput
              style={styles.input}
              placeholder="Campaign name (e.g. September Savings)"
              placeholderTextColor="#999"
              value={campaignName}
              onChangeText={setCampaignName}
            />
            <TextInput
              style={styles.input}
              placeholder="Sponsorship budget (e.g. 100.00)"
              placeholderTextColor="#999"
              keyboardType="decimal-pad"
              value={budgetInput}
              onChangeText={setBudgetInput}
            />
            <Pressable style={styles.button} onPress={createCampaign} disabled={creating}>
              {creating ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Create Campaign</Text>}
            </Pressable>
          </View>
        </View>
      </TouchableWithoutFeedback>
    );
  }

  const remaining = campaign.budget_cents - campaign.amount_used_cents;

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <View style={styles.container}>
        <Text style={styles.title}>{campaign.name}</Text>
        <Text style={styles.subtitle}>Live campaign — sponsoring real customer round-ups.</Text>

        <View style={styles.statsCard}>
          <Text style={styles.statsLabel}>BUDGET REMAINING</Text>
          <Text style={styles.statsValue}>${(remaining / 100).toFixed(2)}</Text>
          <Text style={styles.statsSubtext}>of ${(campaign.budget_cents / 100).toFixed(2)} total · ${(campaign.amount_used_cents / 100).toFixed(2)} sponsored so far</Text>
        </View>

        <View style={styles.card}>
          <TextInput
            style={styles.input}
            placeholder="Customer purchase amount"
            placeholderTextColor="#999"
            keyboardType="decimal-pad"
            value={purchaseAmount}
            onChangeText={setPurchaseAmount}
          />
          <Pressable style={[styles.button, sponsoring && styles.buttonDisabled]} onPress={sponsorPurchase} disabled={sponsoring}>
            {sponsoring ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Sponsor This Round-Up</Text>}
          </Pressable>
        </View>

        {lastResult && <Text style={styles.lastResult}>{lastResult}</Text>}

        <Pressable onPress={() => setCampaign(null)} style={styles.resetButton}>
          <Text style={styles.resetText}>Start a New Demo Campaign</Text>
        </Pressable>
      </View>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, paddingTop: 60, backgroundColor: Brand.background },
  title: { fontSize: 22, fontWeight: '700', marginBottom: 4, color: Brand.dark },
  subtitle: { fontSize: 13, color: Brand.muted, marginBottom: 20 },
  card: { backgroundColor: Brand.surface, borderRadius: 12, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: Brand.border },
  input: { borderWidth: 1, borderColor: Brand.border, borderRadius: 8, padding: 12, marginBottom: 12, fontSize: 15, color: Brand.dark },
  button: { backgroundColor: Brand.accent, borderRadius: 8, padding: 14, alignItems: 'center' },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  lastResult: { textAlign: 'center', color: Brand.success, fontWeight: '700', marginBottom: 16 },
  statsCard: { backgroundColor: Brand.dark, borderRadius: 16, padding: 24, alignItems: 'center', marginBottom: 20 },
  statsLabel: { color: Brand.accent, fontSize: 12, fontWeight: '700', letterSpacing: 1.5, marginBottom: 8 },
  statsValue: { color: '#fff', fontSize: 36, fontWeight: '800', marginBottom: 4 },
  statsSubtext: { color: '#aaa', fontSize: 13, textAlign: 'center' },
  resetButton: { alignItems: 'center' },
  resetText: { color: '#999', fontSize: 13 },
});