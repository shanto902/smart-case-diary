import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { THEME } from '../constants/theme';

export interface OverflowMenuItem {
  key: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  danger?: boolean;
  onPress: () => void;
}

interface HeaderOverflowMenuProps {
  visible: boolean;
  items: OverflowMenuItem[];
  onClose: () => void;
}

export function HeaderOverflowButton({
  onPress,
}: {
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      style={styles.trigger}
      accessibilityRole="button"
      accessibilityLabel="আরও অপশন"
    >
      <Ionicons name="ellipsis-vertical" size={22} color="#FFFFFF" />
    </Pressable>
  );
}

export function HeaderOverflowMenu({
  visible,
  items,
  onClose,
}: HeaderOverflowMenuProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropTap} onPress={onClose} />
        <View style={styles.menu}>
          {items.map((item, index) => (
            <Pressable
              key={item.key}
              style={[
                styles.item,
                index < items.length - 1 && styles.itemBorder,
              ]}
              onPress={() => {
                onClose();
                item.onPress();
              }}
            >
              <Ionicons
                name={item.icon}
                size={18}
                color={item.danger ? THEME.danger : THEME.primary}
              />
              <Text
                style={[
                  styles.itemText,
                  item.danger && styles.itemTextDanger,
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  trigger: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginRight: 2,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 24, 39, 0.28)',
  },
  backdropTap: {
    ...StyleSheet.absoluteFill,
  },
  menu: {
    position: 'absolute',
    top: 56,
    right: 12,
    minWidth: 180,
    backgroundColor: THEME.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  itemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  itemText: {
    fontSize: 14,
    fontWeight: '700',
    color: THEME.text,
  },
  itemTextDanger: {
    color: THEME.danger,
  },
});
