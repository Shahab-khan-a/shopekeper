import { Platform, Vibration } from 'react-native';

/**
 * High-Empathy Tour Sound & Haptics Engine:
 * Provides crisp tactile micro-feedback for each story beat of onboarding.
 * Prepared for plug-and-play local AAC audio files in v2.
 */
export const TourFeedback = {
  /**
   * Light tactile tick when a new story dialogue or speech bubble opens (15ms).
   */
  tickStep() {
    try {
      if (Platform.OS === 'android') {
        Vibration.vibrate(15);
      }
    } catch (_) {}
  },

  /**
   * Satisfying physical bump when the flying item particle lands in the bill (25ms).
   */
  bumpItemAdded() {
    try {
      if (Platform.OS === 'android') {
        Vibration.vibrate(28);
      }
    } catch (_) {}
  },

  /**
   * Distinctive double-tap when selecting the Udhaar/Credit ledger action.
   */
  doubleTapUdhaar() {
    try {
      if (Platform.OS === 'android') {
        Vibration.vibrate([0, 20, 35, 25]);
      }
    } catch (_) {}
  },

  /**
   * Celebratory success rhythm when completing the simulation and logging the bill.
   */
  celebrateVictory() {
    try {
      if (Platform.OS === 'android') {
        Vibration.vibrate([0, 35, 50, 40, 50, 60]);
      }
    } catch (_) {}
  },
};
