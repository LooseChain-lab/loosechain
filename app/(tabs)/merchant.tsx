import { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { Keyboard, TouchableWithoutFeedback } from 'react-native';
export default function MerchantScreen() {
  const [purchaseAmount, setPurchaseAmount] = useState('');
  const [lastRoundUp, setLastRoundUp] = useState<number | null>(null);
  const [totalContributed, setTotalContributed] = useState(0);
  const [transactionCount, setTransactionCount] = useState(0);
  const roundUpUnit = 100; // demo fixed at nearest $1 for simplicity

  function calculateRoundUp() {
    const dollars = parseFloat(purchaseAmount);
    if (isNaN(dollars) || dollars <= 0) return;

    const amountCents = Math.round(dollars * 100);
    const remainder = amountCents % roundUpUnit;
    const roundUp = remainder === 0 ? 0 : roundUpUnit - remainder;

    setLastRoundUp(roundUp);
    setTotalContributed((prev) => prev + roundUp);
    setTransactionCount((prev) => prev + 1);
    setPurchaseAmount('');
  }

  function resetDemo() {
    setTotalContributed(0);
    setTransactionCount(0);
    setLastRoundUp(null);
  }

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <View style={styles.container}>
        <Text style={styles.title}>Merchant Demo</Text>
        <Text style={styles.subtitle}>See what sponsoring customer round-ups could look like.</Text>

        <View style={styles.card}>
          <TextInput
            style={styles.input}
            placeholder="Customer purchase amount"
            placeholderTextColor="#999"
            keyboardType="decimal-pad"
            value={purchaseAmount}
            onChangeText={setPurchaseAmount}
          />
          <Pressable style={styles.button} onPress={calculateRoundUp}>
            <Text style={styles.buttonText}>Calculate Round-Up</Text>
          </Pressable>
        </View>

        {lastRoundUp !== null && (
          <Text style={styles.lastRoundUp}>Last round-up: ${(lastRoundUp / 100).toFixed(2)}</Text>
        )}

        <View style={styles.statsCard}>
          <Text style={styles.statsLabel}>TOTAL CONTRIBUTED TODAY</Text>
          <Text style={styles.statsValue}>${(totalContributed / 100).toFixed(2)}</Text>
          <Text style={styles.statsSubtext}>{transactionCount} transactions</Text>
        </View>

        <Pressable onPress={resetDemo} style={styles.resetButton}>
          <Text style={styles.resetText}>Reset Demo</Text>
        </Pressable>
      </View>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, paddingTop: 60, backgroundColor: '#fafafa' },
  title: { fontSize: 24, fontWeight: '700', marginBottom: 4 },
  subtitle: { fontSize: 14, color: '#777', marginBottom: 20 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 16, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  input: { borderWidth: 1, borderColor: '#e0e0e0', borderRadius: 8, padding: 12, marginBottom: 12, fontSize: 15 },
  button: { backgroundColor: '#1a1a1a', borderRadius: 8, padding: 14, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  lastRoundUp: { textAlign: 'center', color: '#1a7a2e', fontWeight: '600', marginBottom: 20 },
  statsCard: { backgroundColor: '#1a1a1a', borderRadius: 12, padding: 24, alignItems: 'center', marginBottom: 20 },
  statsLabel: { color: '#aaa', fontSize: 12, fontWeight: '600', letterSpacing: 1, marginBottom: 8 },
  statsValue: { color: '#fff', fontSize: 36, fontWeight: '700', marginBottom: 4 },
  statsSubtext: { color: '#aaa', fontSize: 13 },
  resetButton: { alignItems: 'center' },
  resetText: { color: '#999', fontSize: 13 },
});