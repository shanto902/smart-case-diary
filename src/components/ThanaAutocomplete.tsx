import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { THEME } from '../constants/theme';
import { KISHOREGANJ_THANAS } from '../services/extraction/dictionaries';

interface ThanaAutocompleteProps {
  value: string;
  onChangeText: (text: string) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  placeholder?: string;
  options?: string[];
  compact?: boolean;
}

/**
 * Normalizes visually identical Bangla decomposed/precomposed characters
 * (e.g. য় vs য+়, ড় vs ড+়) so keyboard input always matches dictionary items.
 */
function normalizeBanglaChars(input: string): string {
  return input
    .normalize('NFC')
    .replace(/য়/g, 'য়')
    .replace(/ড়/g, 'ড়')
    .replace(/ঢ়/g, 'ঢ়')
    .toLowerCase()
    .trim();
}

export function ThanaAutocomplete({
  value,
  onChangeText,
  onFocus,
  onBlur,
  placeholder = 'থানার নাম নির্বাচন বা লিখুন...',
  options = KISHOREGANJ_THANAS,
  compact = false,
}: ThanaAutocompleteProps) {
  const [isOpen, setIsOpen] = useState(false);

  const filteredOptions = useMemo(() => {
    const query = normalizeBanglaChars(value);
    if (!query) return options;
    return options.filter((item) =>
      normalizeBanglaChars(item).includes(query)
    );
  }, [value, options]);

  const handleSelect = (item: string) => {
    onChangeText(item);
    setIsOpen(false);
  };

  return (
    <View style={styles.wrapper}>
      <View style={[styles.inputRow, compact && styles.inputRowCompact]}>
        <TextInput
          style={[styles.input, compact && styles.inputCompact]}
          value={value}
          placeholder={placeholder}
          placeholderTextColor={THEME.textMuted}
          onChangeText={(text) => {
            onChangeText(text);
            if (!isOpen) setIsOpen(true);
          }}
          onFocus={() => {
            setIsOpen(true);
            onFocus?.();
          }}
          onBlur={() => {
            onBlur?.();
          }}
        />
        {!!value && (
          <Pressable
            onPress={() => {
              onChangeText('');
              setIsOpen(true);
            }}
            hitSlop={8}
            style={styles.iconBtn}
          >
            <Ionicons name="close-circle" size={17} color={THEME.textMuted} />
          </Pressable>
        )}
        <Pressable
          onPress={() => setIsOpen((prev) => !prev)}
          hitSlop={8}
          style={styles.iconBtn}
        >
          <Ionicons
            name={isOpen ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={THEME.primary}
          />
        </Pressable>
      </View>

      {isOpen && filteredOptions.length > 0 && (
        <View style={styles.dropdown}>
          <ScrollView
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            style={styles.dropdownScroll}
          >
            {filteredOptions.map((item) => {
              const isSelected =
                normalizeBanglaChars(item) === normalizeBanglaChars(value);
              return (
                <Pressable
                  key={item}
                  onPress={() => handleSelect(item)}
                  style={({ pressed }) => [
                    styles.optionRow,
                    isSelected && styles.optionRowSelected,
                    pressed && styles.optionRowPressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.optionText,
                      isSelected && styles.optionTextSelected,
                    ]}
                  >
                    {item}
                  </Text>
                  {isSelected && (
                    <Ionicons
                      name="checkmark"
                      size={16}
                      color={THEME.primary}
                    />
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    zIndex: 20,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  inputRowCompact: {
    backgroundColor: THEME.surfaceAlt,
    borderWidth: 0,
    borderRadius: 8,
    paddingHorizontal: 10,
  },
  input: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 14,
    color: THEME.text,
  },
  inputCompact: {
    paddingVertical: 8,
    fontSize: 12,
  },
  iconBtn: {
    paddingLeft: 6,
  },
  dropdown: {
    marginTop: 4,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    maxHeight: 190,
    overflow: 'hidden',
    elevation: 4,
  },
  dropdownScroll: {
    maxHeight: 190,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: THEME.surfaceAlt,
  },
  optionRowSelected: {
    backgroundColor: THEME.primaryLight,
  },
  optionRowPressed: {
    backgroundColor: THEME.surfaceAlt,
  },
  optionText: {
    fontSize: 14,
    color: THEME.text,
  },
  optionTextSelected: {
    fontWeight: '700',
    color: THEME.primary,
  },
});
