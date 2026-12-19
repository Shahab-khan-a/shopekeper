import { BorderRadius, Colors, Shadows, Spacing } from '@/constants/theme';
import { useShop } from '@/context/ShopContext';
import { playCashRegisterChime } from '@/utils/soundbox';
import { trackEvent, trackScreenView } from '@/services/telemetryService';
import { Ionicons } from '@expo/vector-icons';
import {
  CameraView,
  useCameraPermissions,
  type BarcodeScanningResult,
  type BarcodeType,
} from 'expo-camera';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  Vibration,
  View,
} from 'react-native';

interface ProductBarcodeModalProps {
  visible: boolean;
  onClose: () => void;
  onApplyBarcode: (code: string) => void;
  currentBarcode?: string;
  productIdToExclude?: string;
}

const RETAIL_BARCODE_TYPES: BarcodeType[] = [
  'ean13',
  'ean8',
  'upc_a',
  'upc_e',
  'code128',
  'code39',
  'code93',
  'itf14',
  'codabar',
  'qr',
];

export const ProductBarcodeModal: React.FC<ProductBarcodeModalProps> = ({
  visible,
  onClose,
  onApplyBarcode,
  productIdToExclude,
}) => {
  const { products, settings, t } = useShop();
  const theme = settings.darkMode ? Colors.dark : Colors.light;

  const [permission, requestPermission] = useCameraPermissions();
  const [torchOn, setTorchOn] = useState(false);
  const [duplicateError, setDuplicateError] = useState<{ code: string; name: string } | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const scannedLock = useRef(false);
  const dupTimeoutRef = useRef<any>(null);
  const deniedLoggedRef = useRef(false);

  useEffect(() => {
    if (visible) {
      trackScreenView('product_barcode_scanner');
    } else {
      deniedLoggedRef.current = false;
    }
  }, [visible]);

  useEffect(() => {
    if (!visible) {
      scannedLock.current = false;
      setTorchOn(false);
      setDuplicateError(null);
      setCameraError(null);
      if (dupTimeoutRef.current) clearTimeout(dupTimeoutRef.current);
      return;
    }

    scannedLock.current = false;
    setDuplicateError(null);
    setCameraError(null);

    // Request camera permission automatically when opening the scanner
    if (permission && !permission.granted) {
      if (permission.canAskAgain) {
        requestPermission()
          .then((res) => {
            if (!res.granted && !deniedLoggedRef.current) {
              deniedLoggedRef.current = true;
              trackEvent('camera_permission_denied', { context: 'product_barcode' });
            }
          })
          .catch(() => {});
      } else if (!deniedLoggedRef.current) {
        deniedLoggedRef.current = true;
        trackEvent('camera_permission_denied', { context: 'product_barcode' });
      }
    }
  }, [visible, permission, requestPermission]);

  const handleBarcodeScanned = useCallback(
    (result: BarcodeScanningResult) => {
      if (scannedLock.current) return;
      const data = (result?.data || '').trim();
      if (!data) return;

      scannedLock.current = true;

      const dup = products.find(
        (p) =>
          p.barcode?.trim().toLowerCase() === data.toLowerCase() &&
          p.id !== productIdToExclude
      );

      if (dup) {
        trackEvent('barcode_scanned', { context: 'product_form', found: true, duplicate: true });
        try {
          Vibration.vibrate([0, 70, 70, 70]);
        } catch {}
        setDuplicateError({ code: data, name: dup.name });
        if (dupTimeoutRef.current) clearTimeout(dupTimeoutRef.current);
        dupTimeoutRef.current = setTimeout(() => {
          setDuplicateError(null);
        }, 3500);
        setTimeout(() => {
          scannedLock.current = false;
        }, 1200);
        return;
      }

      try {
        Vibration.vibrate(55);
      } catch {}
      playCashRegisterChime();
      trackEvent('barcode_scanned', { context: 'product_form', found: true, duplicate: false });

      onApplyBarcode(data);
      onClose();
    },
    [products, productIdToExclude, onApplyBarcode, onClose]
  );

  const cameraReady = permission?.granted === true && !cameraError;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <Pressable style={styles.backdropPress} onPress={onClose} />
        <View
          style={[styles.modalCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          {/* Header */}
          <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
            <View style={styles.headerTitleWrap}>
              <View style={[styles.headerIconWrap, { backgroundColor: theme.primaryLight }]}>
                <Ionicons name="barcode-outline" size={20} color={theme.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalTitle, { color: theme.text }]}>
                  {t('scanTitle')}
                </Text>
                <Text style={[styles.modalSub, { color: theme.textMuted }]}>
                  {t('prodbarcodeAlignHint')}
                </Text>
              </View>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
              <Ionicons name="close" size={22} color={theme.textMuted} />
            </Pressable>
          </View>

          {/* Full Camera Viewfinder */}
          <View style={styles.body}>
            <View
              style={[
                styles.cameraBox,
                {
                  borderColor: duplicateError ? '#EF4444' : theme.border,
                  backgroundColor: cameraReady ? '#000000' : theme.surfaceSubtle,
                },
              ]}>
              {cameraError ? (
                <View style={styles.permissionWrap}>
                  <View style={[styles.permissionIconCircle, { backgroundColor: '#FEE2E2' }]}>
                    <Ionicons name="videocam-off-outline" size={28} color="#DC2626" />
                  </View>
                  <Text style={[styles.permissionTitle, { color: theme.text }]}>
                    {t('prodbarcodeCamPermTitle')}
                  </Text>
                  <Text style={[styles.permissionSub, { color: theme.textSecondary }]}>
                    {cameraError}
                  </Text>
                </View>
              ) : !permission ? (
                <ActivityIndicator color={theme.primary} size="large" />
              ) : !permission.granted ? (
                <View style={styles.permissionWrap}>
                  <View style={[styles.permissionIconCircle, { backgroundColor: theme.primaryLight }]}>
                    <Ionicons name="camera-outline" size={28} color={theme.primary} />
                  </View>
                  <Text style={[styles.permissionTitle, { color: theme.text }]}>
                    {t('prodbarcodeCamPermTitle')}
                  </Text>
                  <Text style={[styles.permissionSub, { color: theme.textSecondary }]}>
                    {t('prodbarcodeCamPermSub')}
                  </Text>
                  <Pressable
                    onPress={requestPermission}
                    style={({ pressed }) => [
                      styles.permissionBtn,
                      { backgroundColor: theme.primary },
                      pressed && { opacity: 0.88 },
                    ]}>
                    <Ionicons
                      name="shield-checkmark-outline"
                      size={16}
                      color="#FFFFFF"
                      style={{ marginRight: 6 }}
                    />
                    <Text style={styles.permissionBtnText}>
                      {t('prodbarcodeAllowCamera')}
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <>
                  <CameraView
                    style={{ width: '100%', height: '100%' }}
                    active={cameraReady}
                    facing="back"
                    enableTorch={torchOn}
                    barcodeScannerSettings={{ barcodeTypes: RETAIL_BARCODE_TYPES }}
                    onBarcodeScanned={cameraReady ? handleBarcodeScanned : undefined}
                    onMountError={(ev) => {
                      setCameraError(ev?.message || t('prodbarcodeCamPermSub'));
                    }}
                  />

                  {/* Targeting Frame */}
                  <View style={styles.viewfinderFrame} pointerEvents="none">
                    <View style={[styles.corner, styles.cornerTL]} />
                    <View style={[styles.corner, styles.cornerTR]} />
                    <View style={[styles.corner, styles.cornerBL]} />
                    <View style={[styles.corner, styles.cornerBR]} />
                    <View style={styles.scanLaserLine} />
                  </View>

                  <View style={styles.cameraHintPill} pointerEvents="none">
                    <Text style={styles.cameraHintText}>
                      {t('prodbarcodeAlignHint')}
                    </Text>
                  </View>

                  {Platform.OS !== 'web' && (
                    <Pressable
                      onPress={() => setTorchOn((v) => !v)}
                      style={[
                        styles.torchBtn,
                        { backgroundColor: torchOn ? theme.primary : 'rgba(15,23,42,0.72)' },
                      ]}>
                      <Ionicons
                        name={torchOn ? 'flash' : 'flash-outline'}
                        size={18}
                        color="#FFFFFF"
                      />
                    </Pressable>
                  )}
                </>
              )}
            </View>

            {duplicateError ? (
              <View style={[styles.warningBox, { backgroundColor: '#FEE2E2', borderColor: '#FCA5A5' }]}>
                <Ionicons name="alert-circle" size={18} color="#DC2626" />
                <Text style={styles.warningText}>
                  {t('prodbarcodeDupPre')}
                  {duplicateError.name}
                  {t('prodbarcodeDupPost')} ({duplicateError.code})
                </Text>
              </View>
            ) : null}

            <Pressable
              onPress={onClose}
              style={({ pressed }) => [
                styles.cancelBtn,
                { borderColor: theme.border, backgroundColor: theme.surfaceSubtle },
                pressed && { opacity: 0.75 },
              ]}>
              <Text style={[styles.cancelBtnText, { color: theme.text }]}>
                {t('cancel')}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.md,
  },
  backdropPress: {
    ...StyleSheet.absoluteFillObject,
  },
  modalCard: {
    width: '100%',
    maxWidth: 440,
    borderRadius: BorderRadius.xxl,
    borderWidth: 1,
    overflow: 'hidden',
    ...Shadows.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  headerIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  modalSub: {
    fontSize: 11.5,
    marginTop: 1,
  },
  closeBtn: {
    padding: 6,
    borderRadius: BorderRadius.full,
  },
  body: {
    padding: Spacing.md,
    gap: 12,
  },
  cameraBox: {
    height: 320,
    borderRadius: BorderRadius.xl,
    borderWidth: 1.5,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  permissionIconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  permissionWrap: {
    alignItems: 'center',
    paddingHorizontal: 24,
    gap: 8,
  },
  permissionTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    textAlign: 'center',
  },
  permissionSub: {
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 270,
  },
  permissionBtn: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: BorderRadius.full,
  },
  permissionBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  viewfinderFrame: {
    ...StyleSheet.absoluteFillObject,
    margin: 34,
    justifyContent: 'center',
  },
  scanLaserLine: {
    height: 2,
    backgroundColor: '#34D399',
    opacity: 0.78,
    borderRadius: 1,
  },
  corner: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderColor: '#34D399',
    borderWidth: 3.5,
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderRightWidth: 0,
    borderBottomWidth: 0,
    borderTopLeftRadius: 6,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
    borderTopRightRadius: 6,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderRightWidth: 0,
    borderTopWidth: 0,
    borderBottomLeftRadius: 6,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    borderBottomRightRadius: 6,
  },
  cameraHintPill: {
    position: 'absolute',
    bottom: 14,
    backgroundColor: 'rgba(15,23,42,0.72)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: BorderRadius.full,
  },
  cameraHintText: {
    color: '#E2E8F0',
    fontSize: 11.5,
    fontWeight: '700',
  },
  torchBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  warningText: {
    color: '#991B1B',
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  cancelBtn: {
    height: 46,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
