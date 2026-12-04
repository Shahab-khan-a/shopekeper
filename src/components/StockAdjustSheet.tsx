import { Colors } from '@/constants/theme';
import { useShop } from '@/context/ShopContext';
import { Product } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

type Reason = 'received' | 'damage' | 'countfix';

/**
 * Stock adjust sheet (Concept C — locked by user 2026-12-04, built exactly
 * to the approved design image): big stepper (tap the number to type,
 * long-press to repeat), a live preview line ("Stock: 2 becomes 22"), one-tap
 * reason chips that are preselected and never typed, and an explicit Done —
 * nothing is ever committed silently. The reason picks the maths:
 * Received adds, Damage subtracts, Count Fix sets the exact count.
 * In Urdu the stepper mirrors (+ on the left), per NN/g RTL guidance.
 */
interface Props {
  product: Product | null;
  onClose: () => void;
}

const EMERALD = '#059669';

export const StockAdjustSheet: React.FC<Props> = ({ product, onClose }) => {
  const { settings, language, updateProduct } = useShop();
  const isDark = settings.darkMode;
  const theme = isDark ? Colors.dark : Colors.light;
  const isUrdu = language === 'ur';
  const cardBg = isDark ? theme.card : '#FFFFFF';

  const [reason, setReason] = useState<Reason>('received');
  const [qtyText, setQtyText] = useState('10');
  const [editing, setEditing] = useState(false);
  const repeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const qtyRef = useRef(10);
  qtyRef.current = parseInt(qtyText || '0', 10) || 0;

  useEffect(() => {
    if (product) {
      setReason('received');
      setQtyText('10');
      setEditing(false);
    }
  }, [product?.id]);

  if (!product) return null;
  const cur = product.stock || 0;
  const qty = Math.max(0, parseInt(qtyText || '0', 10) || 0);
  const newTotal =
    reason === 'received' ? cur + qty : reason === 'damage' ? Math.max(0, cur - qty) : qty;
  const valid = reason === 'countfix' ? qtyText.trim() !== '' : qty > 0;

  const titles: Record<Reason, string> = {
    received: isUrdu ? 'اسٹاک شامل کریں' : 'Add Stock',
    damage: isUrdu ? 'اسٹاک کم کریں' : 'Remove Stock',
    countfix: isUrdu ? 'گنتی درست کریں' : 'Set Stock Count',
  };
  const reasonLabels: Record<Reason, string> = {
    received: isUrdu ? 'موصول ہوا' : 'Received',
    damage: isUrdu ? 'نقصان' : 'Damage',
    countfix: isUrdu ? 'گنتی درست' : 'Count Fix',
  };
  const preview =
    reason === 'countfix'
      ? isUrdu
        ? `اسٹاک: ${newTotal} ہو جائے گا`
        : `Stock becomes ${newTotal}`
      : isUrdu
        ? `اسٹاک: ${cur} سے ${newTotal}`
        : `Stock: ${cur} becomes ${newTotal}`;

  const pickReason = (r: Reason) => {
    setReason(r);
    setEditing(false);
    setQtyText(r === 'received' ? '10' : r === 'damage' ? '1' : String(cur));
  };

  const step = (delta: number) => {
    const next = Math.min(999999, Math.max(0, qtyRef.current + delta));
    setQtyText(String(next));
  };
  const startRepeat = (delta: number) => {
    step(delta);
    stopRepeat();
    repeatRef.current = setInterval(() => step(delta), 110);
  };
  const stopRepeat = () => {
    if (repeatRef.current) clearInterval(repeatRef.current);
    repeatRef.current = null;
  };

  const commit = async () => {
    if (!valid) return;
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch {}
    await updateProduct(product.id, { stock: newTotal });
    onClose();
  };

  const stepperBtn = (delta: number, filled: boolean) => (
    <Pressable
      onPress={() => step(delta)}
      onLongPress={() => startRepeat(delta)}
      onPressOut={stopRepeat}
      delayLongPress={380}
      accessibilityRole="button"
      accessibilityLabel={delta > 0 ? 'Increase quantity' : 'Decrease quantity'}
      style={({ pressed }) => [
        styles.stepBtn,
        filled
          ? { backgroundColor: EMERALD }
          : { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : '#ECEEF0' },
        pressed && { opacity: 0.85, transform: [{ scale: 0.95 }] },
      ]}>
      <Ionicons
        name={delta > 0 ? 'add' : 'remove'}
        size={40}
        color={filled ? '#FFFFFF' : EMERALD}
      />
    </Pressable>
  );

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable
            style={[styles.sheet, { backgroundColor: cardBg }]}
            onPress={(e) => e.stopPropagation?.()}>
            <View style={styles.handle} />
            <View style={styles.titleRow}>
              <Text style={[styles.title, { color: theme.text }]}>{titles[reason]}</Text>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Close"
                style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.6 }]}>
                <Ionicons name="close" size={26} color={theme.textMuted} />
              </Pressable>
            </View>
            <Text style={[styles.productName, { color: theme.textMuted }]} numberOfLines={1}>
              {isUrdu && product.nameUrdu ? product.nameUrdu : product.name}
            </Text>

            <Text style={[styles.qtyLabel, { color: theme.textMuted }]}>
              {isUrdu ? 'مقدار' : 'Quantity'}
            </Text>
            <View
              style={[
                styles.stepperRow,
                { flexDirection: isUrdu ? 'row-reverse' : 'row' },
              ]}>
              {stepperBtn(-1, false)}
              {editing ? (
                <TextInput
                  value={qtyText}
                  onChangeText={(tx) => setQtyText(tx.replace(/[^0-9]/g, '').slice(0, 6))}
                  onBlur={() => setEditing(false)}
                  onSubmitEditing={() => setEditing(false)}
                  autoFocus
                  selectTextOnFocus
                  keyboardType="number-pad"
                  style={[styles.qtyNumber, { color: theme.text }]}
                />
              ) : (
                <Pressable onPress={() => setEditing(true)} accessibilityRole="button">
                  <Text style={[styles.qtyNumber, { color: theme.text }]}>{qty}</Text>
                </Pressable>
              )}
              {stepperBtn(1, true)}
            </View>

            <Text style={styles.preview}>{preview}</Text>

            <View style={styles.chipsRow}>
              {(Object.keys(reasonLabels) as Reason[]).map((r) => {
                const active = reason === r;
                return (
                  <Pressable
                    key={r}
                    onPress={() => pickReason(r)}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.chip,
                      active
                        ? { backgroundColor: EMERALD, borderColor: EMERALD }
                        : {
                            backgroundColor: 'transparent',
                            borderColor: isDark ? 'rgba(255,255,255,0.25)' : '#C9CDC9',
                          },
                      pressed && { opacity: 0.85 },
                    ]}>
                    {active && <Ionicons name="checkmark-circle" size={17} color="#FFFFFF" />}
                    <Text
                      style={[
                        styles.chipText,
                        { color: active ? '#FFFFFF' : theme.text },
                      ]}>
                      {reasonLabels[r]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              onPress={commit}
              disabled={!valid}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.doneBtn,
                { backgroundColor: valid ? EMERALD : isDark ? '#334155' : '#CBD5C0' },
                pressed && valid && { opacity: 0.88 },
              ]}>
              <Text style={styles.doneText}>{isUrdu ? 'مکمل' : 'Done'}</Text>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(16,24,20,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 26,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  handle: {
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#C9CDC9',
    alignSelf: 'center',
    marginBottom: 14,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 26, fontWeight: '800', letterSpacing: -0.3 },
  closeBtn: { padding: 4 },
  productName: { fontSize: 16, fontWeight: '600', marginTop: 2 },
  qtyLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 20,
    marginBottom: 6,
  },
  stepperRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
  },
  stepBtn: {
    width: 78,
    height: 78,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyNumber: {
    fontSize: 66,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    minWidth: 130,
    textAlign: 'center',
    padding: 0,
  },
  preview: {
    color: EMERALD,
    fontSize: 16.5,
    fontWeight: '800',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
    marginTop: 14,
  },
  chipsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 9,
    marginTop: 18,
    flexWrap: 'wrap',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1.4,
    borderRadius: 999,
    paddingHorizontal: 15,
    paddingVertical: 9,
  },
  chipText: { fontSize: 14.5, fontWeight: '700' },
  doneBtn: {
    borderRadius: 16,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  doneText: { color: '#FFFFFF', fontSize: 18.5, fontWeight: '800' },
});
