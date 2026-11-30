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
import { normalizeBanglaForMatch } from '../utils/fuzzyMatch';

interface ThanaAutocompleteProps {
  value: string;
  onChangeText: (text: string) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  placeholder?: string;
  options?: string[];
  compact?: boolean;
  strictSelection?: boolean;
  focused?: boolean;
}

export function ThanaAutocomplete({
  value,
  onChangeText,
  onFocus,
  onBlur,
  placeholder = 'থানার নাম নির্বাচন বা লিখুন...',
  options = KISHOREGANJ_THANAS,
  compact = false,
  strictSelection = false,
  focused = false,
}: ThanaAutocompleteProps) {
  const [isOpen, setIsOpen] = useState(false);

  const filteredOptions = useMemo(() => {
    const query = normalizeBanglaForMatch(value);
    if (!query) return options;
    const tokens = query.split(' ').filter(Boolean);
    return options.filter((item) => {
      const normItem = normalizeBanglaForMatch(item);
      return tokens.every((t) => normItem.includes(t));
    });
  }, [value, options]);

  const handleSelect = (item: string) => {
    onChangeText(item);
    setIsOpen(false);
  };

  const handleBlur = () => {
    if (strictSelection && value.trim()) {
      const normVal = normalizeBanglaForMatch(value);
      const exact = options.find(
        (opt) => normalizeBanglaForMatch(opt) === normVal
      );
      if (exact) {
        if (exact !== value) onChangeText(exact);
      } else {
        onChangeText('');
      }
    }
    onBlur?.();
  };

  return (
    <View style={styles.wrapper}>
      <View
        style={[
          styles.inputRow,
          compact && styles.inputRowCompact,
          focused && styles.inputRowFocused,
        ]}
      >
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
          onBlur={handleBlur}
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

      {isOpen && (
        <View style={styles.dropdown}>
          {filteredOptions.length > 0 ? (
            <ScrollView
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              style={styles.dropdownScroll}
            >
              {filteredOptions.map((item) => {
                const isSelected =
                  normalizeBanglaForMatch(item) ===
                  normalizeBanglaForMatch(value);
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
          ) : (
            <Text style={styles.emptyOptionText}>
              তালিকায় কোনো মিল পাওয়া যায়নি
            </Text>
          )}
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
  inputRowFocused: {
    borderColor: THEME.primary,
    borderWidth: 1.5,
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
    maxHeight: 220,
    overflow: 'hidden',
    elevation: 4,
  },
  dropdownScroll: {
    maxHeight: 220,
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
    fontSize: 13,
    color: THEME.text,
    flex: 1,
    paddingRight: 8,
  },
  optionTextSelected: {
    fontWeight: '700',
    color: THEME.primary,
  },
  emptyOptionText: {
    fontSize: 12,
    color: THEME.textMuted,
    padding: 12,
    textAlign: 'center',
  },
});
