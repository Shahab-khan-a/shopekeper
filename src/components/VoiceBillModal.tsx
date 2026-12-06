import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useShop } from '@/context/ShopContext';
import { Colors } from '@/constants/theme';
import { parseVoiceBillText, ParsedVoiceItem } from '@/utils/voiceBillParser';
import { formatCompactPrice } from '@/utils/formatters';

interface VoiceBillModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirmItem: (item: { name: string; price: number }) => void;
}

export const VoiceBillModal: React.FC<VoiceBillModalProps> = ({
  visible,
  onClose,
  onConfirmItem,
}) => {
  const { settings, language } = useShop();
  const isUrdu = language === 'ur';
  const theme = settings.darkMode ? Colors.dark : Colors.light;

  const [spokenText, setSpokenText] = useState('');
  const [parsedItem, setParsedItem] = useState<ParsedVoiceItem | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);

  // Pulsing mic wave animation
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (!visible) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      setIsListening(false);
      setSpokenText('');
      setParsedItem(null);
      return;
    }

    // Check for native browser / webview Web Speech API
    const SpeechRecognition =
      typeof window !== 'undefined'
        ? (window as any).SpeechRecognition ||
          (window as any).webkitSpeechRecognition
        : null;

    if (SpeechRecognition) {
      setSpeechSupported(true);
      try {
        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang = isUrdu ? 'ur-PK' : 'en-PK';

        recognition.onstart = () => {
          setIsListening(true);
        };

        recognition.onresult = (event: any) => {
          const transcript = Array.from(event.results)
            .map((res: any) => res[0].transcript)
            .join(' ');
          setSpokenText(transcript);
          const parsed = parseVoiceBillText(transcript);
          setParsedItem(parsed);
        };

        recognition.onerror = () => {
          setIsListening(false);
        };

        recognition.onend = () => {
          setIsListening(false);
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch {
        setIsListening(false);
      }
    } else {
      setSpeechSupported(false);
    }

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, [visible, isUrdu]);

  // Pulse animation when listening
  useEffect(() => {
    if (!isListening) {
      pulseAnim.setValue(1);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.25,
          duration: 600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isListening, pulseAnim]);

  const handleManualTextChange = (text: string) => {
    setSpokenText(text);
    const parsed = parseVoiceBillText(text);
    setParsedItem(parsed);
  };

  const handleConfirm = () => {
    if (!parsedItem || parsedItem.price <= 0) return;
    onConfirmItem({ name: parsedItem.name, price: parsedItem.price });
    onClose();
  };

  const toggleMic = () => {
    if (!speechSupported || !recognitionRef.current) return;
    if (isListening) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
    } else {
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch {
        // ignore
      }
    }
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[
            styles.sheetCard,
            {
              backgroundColor: settings.darkMode ? '#111C2D' : '#FFFFFF',
              borderColor: settings.darkMode
                ? 'rgba(255,255,255,0.1)'
                : 'rgba(148, 163, 184, 0.3)',
            },
          ]}
          onPress={(e) => e.stopPropagation()}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTitleWrap}>
              <View style={styles.micBadge}>
                <Ionicons name="mic" size={18} color="#0284C7" />
              </View>
              <Text style={[styles.title, { color: theme.text }]}>
                {isUrdu ? 'آواز سے بل بنائیں' : 'Voice Bill Entry'}
              </Text>
            </View>

            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close voice modal">
              <Ionicons
                name="close-circle-outline"
                size={24}
                color={theme.textMuted}
              />
            </Pressable>
          </View>

          {/* Pulsing Visualizer */}
          <View style={styles.pulseArea}>
            <Animated.View
              style={[
                styles.pulseRing,
                {
                  transform: [{ scale: pulseAnim }],
                  backgroundColor: isListening
                    ? 'rgba(14, 165, 233, 0.18)'
                    : 'rgba(148, 163, 184, 0.12)',
                },
              ]}
            />
            <Pressable
              onPress={toggleMic}
              style={[
                styles.bigMicBtn,
                {
                  backgroundColor: isListening ? '#0284C7' : '#0F172A',
                },
              ]}>
              <Ionicons
                name={isListening ? 'mic' : 'mic-outline'}
                size={34}
                color="#FFFFFF"
              />
            </Pressable>
            <Text
              style={[
                styles.statusText,
                { color: isListening ? '#0284C7' : theme.textSecondary },
              ]}>
              {isListening
                ? isUrdu
                  ? 'سن رہے ہیں... بولیں'
                  : 'Listening... speak now'
                : isUrdu
                  ? 'بولنے کے لیے مائیک دبائیں یا لکھیں'
                  : 'Tap mic to speak or type below'}
            </Text>
          </View>

          {/* Live Spoken Input / Fallback Field */}
          <View
            style={[
              styles.inputWrap,
              {
                backgroundColor: settings.darkMode ? '#1E293B' : '#F8FAFC',
                borderColor: parsedItem
                  ? '#10B981'
                  : settings.darkMode
                    ? 'rgba(255,255,255,0.1)'
                    : '#CBD5E1',
              },
            ]}>
            <TextInput
              style={[styles.textInput, { color: theme.text }]}
              value={spokenText}
              onChangeText={handleManualTextChange}
              placeholder={
                isUrdu
                  ? 'مثلاً: چائے 150 یا چینی 240'
                  : 'e.g. "Chai 150" or "Sugar 240"'
              }
              placeholderTextColor={theme.textMuted}
              autoFocus={!speechSupported}
            />
            {spokenText.length > 0 && (
              <Pressable
                onPress={() => {
                  setSpokenText('');
                  setParsedItem(null);
                }}
                hitSlop={8}>
                <Ionicons name="close-circle" size={20} color="#94A3B8" />
              </Pressable>
            )}
          </View>

          {/* Quick Speech Examples */}
          <View style={styles.examplesRow}>
            {['Chai 150', 'Sugar 240', 'Milk 220', 'Pepsi 90'].map((sample) => (
              <Pressable
                key={sample}
                onPress={() => handleManualTextChange(sample)}
                style={({ pressed }) => [
                  styles.samplePill,
                  {
                    backgroundColor: settings.darkMode ? '#1E293B' : '#EFF6FF',
                    borderColor: settings.darkMode ? '#334155' : '#BFDBFE',
                  },
                  pressed && { opacity: 0.75 },
                ]}>
                <Text
                  style={[
                    styles.samplePillText,
                    { color: settings.darkMode ? '#7DD3FC' : '#0369A1' },
                  ]}>
                  {'"'}{sample}{'"'}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Parsed Result Card */}
          {parsedItem && parsedItem.price > 0 && (
            <View style={styles.parsedCard}>
              <View style={styles.parsedLeft}>
                <Text style={styles.parsedLabel}>
                  {isUrdu ? 'آئٹم:' : 'Detected:'}
                </Text>
                <Text style={styles.parsedName} numberOfLines={1}>
                  {parsedItem.name}
                </Text>
              </View>
              <View style={styles.parsedRight}>
                <Text style={styles.parsedPrice}>
                  {settings.currencySymbol}
                  {formatCompactPrice(parsedItem.price)}
                </Text>
              </View>
            </View>
          )}

          {/* Action Button */}
          <Pressable
            onPress={handleConfirm}
            disabled={!parsedItem || parsedItem.price <= 0}
            style={({ pressed }) => [
              styles.confirmBtn,
              {
                backgroundColor:
                  parsedItem && parsedItem.price > 0
                    ? '#10B981'
                    : settings.darkMode
                      ? '#1E293B'
                      : '#E2E8F0',
              },
              pressed &&
                parsedItem &&
                parsedItem.price > 0 && {
                  opacity: 0.88,
                  transform: [{ scale: 0.98 }],
                },
            ]}>
            <Ionicons
              name="add-circle"
              size={20}
              color={
                parsedItem && parsedItem.price > 0 ? '#FFFFFF' : theme.textMuted
              }
            />
            <Text
              style={[
                styles.confirmBtnText,
                {
                  color:
                    parsedItem && parsedItem.price > 0
                      ? '#FFFFFF'
                      : theme.textMuted,
                },
              ]}>
              {parsedItem && parsedItem.price > 0
                ? `${isUrdu ? 'بل میں شامل کریں' : 'Add to Bill'} · ${settings.currencySymbol}${formatCompactPrice(parsedItem.price)}`
                : isUrdu
                  ? 'نام اور رقم بولیں'
                  : 'Speak name & price to add'}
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
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  sheetCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    gap: 16,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  micBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
  },
  pulseArea: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    gap: 12,
  },
  pulseRing: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 48,
  },
  bigMicBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  statusText: {
    fontSize: 13,
    fontWeight: '600',
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 48,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
  },
  examplesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'center',
  },
  samplePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  samplePillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  parsedCard: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderColor: 'rgba(16, 185, 129, 0.35)',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  parsedLeft: {
    flex: 1,
    gap: 2,
  },
  parsedLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#059669',
    textTransform: 'uppercase',
  },
  parsedName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#065F46',
  },
  parsedRight: {
    paddingLeft: 12,
  },
  parsedPrice: {
    fontSize: 18,
    fontWeight: '900',
    color: '#059669',
  },
  confirmBtn: {
    height: 48,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  confirmBtnText: {
    fontSize: 15,
    fontWeight: '800',
  },
});

