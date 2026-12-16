import React, { useState } from 'react';
import { View, TextInput, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/theme';
import { useShop } from '@/context/ShopContext';

interface SearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  height?: number;
  onSubmitEditing?: () => void;
  returnKeyType?: 'search' | 'done' | 'go' | 'next';
  autoFocus?: boolean;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  value,
  onChangeText,
  placeholder = 'Search...',
  height = 50,
  onSubmitEditing,
  returnKeyType = 'search',
  autoFocus = false,
}) => {
  const { settings } = useShop();
  const [focused, setFocused] = useState(false);
  const theme = settings.darkMode ? Colors.dark : Colors.light;
  const effectiveHeight = Math.max(50, height);
  const idleBg = settings.darkMode ? Colors.dark.surfaceSubtle : '#E9EDF3';
  const focusBg = settings.darkMode ? '#123128' : '#EAF6F0';
  const iconColor = focused ? '#059669' : '#94A3B8';

  return (
    <View
      style={[
        styles.container,
        {
          height: effectiveHeight,
          backgroundColor: focused ? focusBg : idleBg,
          borderColor: focused ? '#059669' : 'transparent',
          borderWidth: 2,
        },
      ]}>
      <Ionicons name="search" size={20} color={iconColor} />
      <TextInput
        style={[styles.input, { color: theme.text }]}
        placeholder={placeholder}
        placeholderTextColor="#94A3B8"
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onSubmitEditing={onSubmitEditing}
        returnKeyType={returnKeyType}
        autoFocus={autoFocus}
        autoCorrect={false}
      />
      {value.length > 0 && (
        <Pressable
          onPress={() => onChangeText('')}
          style={({ pressed }) => [pressed && { opacity: 0.7 }]}
          hitSlop={8}>
          <Ionicons name="close-circle" size={18} color="#94A3B8" />
        </Pressable>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderRadius: 25,
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 16,
    fontWeight: '400',
  },
});
