import { Colors, Typography } from '@/constants/theme';
import { useShop } from '@/context/ShopContext';
import { CustomerKhata } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

export interface CustomerKhataCardProps {
  customer: CustomerKhata;
  onPress: (customer: CustomerKhata) => void;
}

const AVATAR_PALETTES = [
  { bg: '#DBEAFE', text: '#1D4ED8' },
  { bg: '#FEF3C7', text: '#B45309' },
  { bg: '#DCFCE7', text: '#15803D' },
  { bg: '#FCE7F3', text: '#BE185D' },
  { bg: '#EDE9FE', text: '#6D28D9' },
  { bg: '#E0F2FE', text: '#0369A1' },
];

function getAvatarPalette(id: string, name: string) {
  let hash = 0;
  const str = (id || '') + (name || '');
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_PALETTES[Math.abs(hash) % AVATAR_PALETTES.length];
}

export const CustomerKhataCard: React.FC<CustomerKhataCardProps> = ({
  customer,
  onPress,
}) => {
  const { settings, language } = useShop();
  const theme = settings.darkMode ? Colors.dark : Colors.light;

  const rawBalance = customer.balance ?? customer.totalDebt ?? 0;
  const hasAdvance = rawBalance < 0;
  const advanceAmount = hasAdvance ? Math.abs(rawBalance) : 0;
  const isSettled = customer.totalDebt <= 0 && !hasAdvance;
  const isUrdu = language === 'ur';

  // Ambient soft border
  const softBorder = settings.darkMode
    ? 'rgba(255,255,255,0.07)'
    : 'rgba(148, 163, 184, 0.22)';

  const primaryName = isUrdu && customer.nameUrdu ? customer.nameUrdu : customer.name;
  const secondaryName = isUrdu && customer.nameUrdu ? customer.name : customer.nameUrdu;

  const avatarPalette = getAvatarPalette(customer.id, customer.name);

  // ── Recovery & Settlement Ratio Calculation ──
  const totalPaid = (customer.transactions || [])
    .filter((t) => t.type === 'payment' || t.type === 'payment_received')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalCredit = (customer.transactions || [])
    .filter((t) => t.type === 'credit' || t.type === 'credit_sale')
    .reduce((sum, t) => sum + t.amount, 0);

  const isZeroDebt = customer.totalDebt <= 0 && !hasAdvance;
  const recoveryPercent = isZeroDebt
    ? 100
    : hasAdvance
      ? 100
      : totalCredit + totalPaid > 0 && totalPaid > 0
        ? Math.min(95, Math.max(10, Math.round((totalPaid / (totalCredit + totalPaid)) * 100)))
        : 0;

  const progressLabel = isZeroDebt
    ? (isUrdu ? 'حساب صاف ✓ (100% مکمل)' : 'Settled ✓ (100% Clear)')
    : hasAdvance
      ? (isUrdu ? 'پیشگی رقم ✓' : 'Advance ✓')
      : recoveryPercent > 0
        ? (isUrdu ? `${recoveryPercent}% وصول شدہ` : `${recoveryPercent}% Recovered`)
        : (isUrdu ? 'غیر وصول شدہ (کل ادھار)' : '0% Paid (Full Due)');

  const billCount = customer.transactions?.filter(
    (tx) => tx.type === 'credit_sale' || tx.type === 'credit'
  ).length || 0;

  const subtitle = customer.phone
    ? `${customer.phone}${billCount > 0 ? ` · ${billCount} ${isUrdu ? 'بلز' : 'bills'}` : ''}`
    : billCount > 0
      ? `${billCount} ${isUrdu ? 'بلز' : 'bills'}`
      : (isUrdu ? 'کھاتہ فعال' : 'Active Account');

  return (
    <Pressable
      onPress={() => onPress(customer)}
      accessibilityRole="button"
      accessibilityLabel={`${primaryName}, ${customer.totalDebt} rupees. Tap for actions.`}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: theme.card,
          borderColor: softBorder,
        },
        pressed && { opacity: 0.92, transform: [{ scale: 0.995 }] },
      ]}>
      {/* Circular Persona Avatar */}
      <View style={[styles.avatar, { backgroundColor: avatarPalette.bg }]}>
        <Ionicons name="person" size={20} color={avatarPalette.text} />
        {isSettled ? (
          <View style={styles.avatarCheckBadge}>
            <Ionicons name="checkmark" size={9} color="#FFFFFF" />
          </View>
        ) : null}
      </View>

      {/* Center: Identity & Visual Progress Bar */}
      <View style={styles.nameBlock}>
        <View style={styles.nameRow}>
          <Text
            style={[
              styles.primaryName,
              {
                color: theme.text,
                fontFamily: isUrdu && customer.nameUrdu ? Typography.urduFontFamily : undefined,
              },
            ]}
            numberOfLines={1}>
            {primaryName}
          </Text>
          {secondaryName ? (
            <Text style={[styles.secondaryName, { color: theme.textMuted }]} numberOfLines={1}>
              ({secondaryName})
            </Text>
          ) : null}
        </View>

        <Text style={[styles.metaLine, { color: theme.textMuted }]} numberOfLines={1}>
          {subtitle}
        </Text>

        {/* Visual Recovery Status Bar with Clear Meaningful Label */}
        <View style={styles.progressContainer}>
          <View style={styles.progressHeaderRow}>
            <Text
              style={[
                styles.progressLabelText,
                {
                  color: isZeroDebt || hasAdvance
                    ? '#16A34A'
                    : recoveryPercent > 0
                      ? theme.textSecondary
                      : '#DC2626',
                },
              ]}>
              {progressLabel}
            </Text>
          </View>
          <View
            style={[
              styles.progressBarTrack,
              {
                backgroundColor: settings.darkMode
                  ? 'rgba(255,255,255,0.08)'
                  : isZeroDebt || hasAdvance
                    ? '#DCFCE7'
                    : recoveryPercent > 0
                      ? '#E2E8F0'
                      : '#FEE2E2',
              },
            ]}>
            <View
              style={[
                styles.progressBarFill,
                {
                  width: `${recoveryPercent}%`,
                  backgroundColor: isZeroDebt || hasAdvance
                    ? '#16A34A'
                    : recoveryPercent > 0
                      ? '#16A34A'
                      : '#DC2626',
                },
              ]}
            />
          </View>
        </View>
      </View>

      {/* Right: Clean Bold Amount & Subtle Forward Arrow */}
      <View style={styles.balanceBlock}>
        <Text
          style={[
            styles.balanceAmount,
            {
              color: hasAdvance
                ? '#16A34A'
                : isSettled
                  ? theme.textSecondary
                  : '#DC2626',
            },
          ]}>
          {hasAdvance ? '+' : isSettled ? '' : '-'}
          {settings.currencySymbol}
          {hasAdvance
            ? advanceAmount.toLocaleString()
            : isSettled
              ? '0'
              : Math.max(0, customer.totalDebt).toLocaleString()}
        </Text>

        <View style={styles.chevronWrapper}>
          <Ionicons
            name="chevron-forward"
            size={14}
            color={theme.textMuted}
          />
        </View>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderCurve: 'continuous',
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarCheckBadge: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  nameBlock: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  primaryName: {
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  secondaryName: {
    fontSize: 12,
    fontWeight: '500',
  },
  metaLine: {
    fontSize: 12,
    fontWeight: '500',
  },
  progressContainer: {
    marginTop: 4,
    gap: 3,
    width: '95%',
  },
  progressHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressLabelText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  progressBarTrack: {
    height: 4.5,
    borderRadius: 999,
    overflow: 'hidden',
    width: '100%',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 999,
  },
  balanceBlock: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 4,
  },
  balanceAmount: {
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  chevronWrapper: {
    marginTop: 2,
  },
});
