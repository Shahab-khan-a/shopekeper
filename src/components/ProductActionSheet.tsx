import { ProductImage } from '@/components/ProductImage';
import { Colors } from '@/constants/theme';
import { useShop } from '@/context/ShopContext';
import { Product } from '@/types';
import { productIconFor } from '@/utils/productIcon';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

/**
 * Two Doors sheet (Concept A — locked by user 2026-12-04, built exactly to
 * the approved design image): tapping a product opens this sheet — photo,
 * name, price, stock — with two big doors: Add Stock (emerald) and Edit
 * Product (outlined), plus a quiet Archive Item action underneath. Selling,
 * editing and stock are three separate jobs; this sheet is the junction.
 */
interface Props {
  product: Product | null;
  onClose: () => void;
  onAddStock: (p: Product) => void;
  onEdit: (p: Product) => void;
  onArchive: (p: Product) => void;
}

export const ProductActionSheet: React.FC<Props> = ({
  product,
  onClose,
  onAddStock,
  onEdit,
  onArchive,
}) => {
  const { settings, language } = useShop();
  const isDark = settings.darkMode;
  const theme = isDark ? Colors.dark : Colors.light;
  const isUrdu = language === 'ur';
  const cardBg = isDark ? theme.card : '#FFFFFF';
  const EMERALD = '#059669';

  if (!product) return null;
  const price = product.sellingPrice || product.price;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.card, { backgroundColor: cardBg }]}
          onPress={(e) => e.stopPropagation?.()}>
          <View style={[styles.photoWrap, { backgroundColor: isDark ? '#1E293B' : '#F8F7F1' }]}>
            <ProductImage
              uri={product.image || product.imageUri}
              productId={product.id}
              style={styles.photo}
              resizeMode="cover"
              fallbackColor={EMERALD}
              fallbackSize={44}
              iconName={productIconFor(product.name, product.category)}
            />
          </View>

          <Text style={[styles.name, { color: theme.text }]} numberOfLines={2}>
            {isUrdu && product.nameUrdu ? product.nameUrdu : product.name}
          </Text>
          <Text style={[styles.price, { color: theme.text }]}>
            {settings.currencySymbol} {price.toLocaleString()}
          </Text>
          <Text style={[styles.stock, { color: theme.textMuted }]}>
            {isUrdu
              ? `اسٹاک: ${product.stock} ${product.unit}`
              : `Stock: ${product.stock} ${product.unit}`}
          </Text>

          <Pressable
            onPress={() => onAddStock(product)}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.doorPrimary,
              pressed && { opacity: 0.88, transform: [{ scale: 0.985 }] },
            ]}>
            <Ionicons name="cube-outline" size={24} color="#FFFFFF" />
            <Text style={styles.doorPrimaryText}>
              {isUrdu ? 'اسٹاک شامل کریں' : 'Add Stock'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => onEdit(product)}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.doorSecondary,
              { borderColor: EMERALD },
              pressed && { opacity: 0.85, transform: [{ scale: 0.985 }] },
            ]}>
            <Ionicons name="pencil" size={21} color={EMERALD} />
            <Text style={[styles.doorSecondaryText, { color: EMERALD }]}>
              {isUrdu ? 'پروڈکٹ میں تبدیلی' : 'Edit Product'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => onArchive(product)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.archiveBtn, pressed && { opacity: 0.6 }]}>
            <Text style={[styles.archiveText, { color: theme.textMuted }]}>
              {isUrdu ? 'آرکائیو کریں' : 'Archive Item'}
            </Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(16,24,20,0.55)',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  card: {
    borderRadius: 28,
    borderCurve: 'continuous',
    paddingHorizontal: 22,
    paddingTop: 26,
    paddingBottom: 18,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  photoWrap: {
    width: 148,
    height: 148,
    borderRadius: 18,
    overflow: 'hidden',
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  photo: { width: '100%', height: '100%' },
  name: { fontSize: 27, fontWeight: '800', letterSpacing: -0.4 },
  price: {
    fontSize: 23,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginTop: 6,
  },
  stock: { fontSize: 15.5, fontWeight: '600', marginTop: 3, marginBottom: 20 },
  doorPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#059669',
    borderRadius: 16,
    height: 58,
  },
  doorPrimaryText: { color: '#FFFFFF', fontSize: 18.5, fontWeight: '800' },
  doorSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    borderWidth: 1.6,
    borderRadius: 16,
    height: 56,
    marginTop: 12,
  },
  doorSecondaryText: { fontSize: 17.5, fontWeight: '800' },
  archiveBtn: { alignSelf: 'center', paddingVertical: 12, paddingHorizontal: 16, marginTop: 6 },
  archiveText: { fontSize: 14.5, fontWeight: '600' },
});
